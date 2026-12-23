#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-panel-lift.mjs — framing panel sheets and ids, crane hook heights and crane ids. Expected figures are worked by hand, invented models only.
 *   node bin/test-detailcraft-panel-lift.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const source = (f) => fs.readFileSync(path.join(APP, f), 'utf8');

(await load('i18n.js')).init({ strings: JSON.parse(source('lang/en.json')) });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { getProfile } = await load('profiles.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const model = (name = 'Sample') => new Md.Model(Md.starterState(name));
const beam = (y = 0, o = {}) => ({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [3000, y, 3000], ...o });

await part('framing panels', async () => {
  const F = await load('framing.js');
  const wall = (n) => F.wallPanel({ length: 900 + n * 1800, openings: Array.from({ length: n }, (_, i) => ({ x: 600 + i * 1800, width: 700 + i * 20, height: 1100 - i * 25, sill: 700 + i * 13 })) });
  for (const n of [1, 5, 15]) {
    const p = wall(n), rows = F.cutList(p), pages = (F.panelPages || ((q, o) => [F.panelPage(q, o)]))(p, { title: 'Wall' }), T = pages.flatMap((g) => g.items.filter((i) => i.k === 'text' && i.h === 3.2));
    const lost = rows.filter((r) => !T.some((a) => a.s === r.mark && T.some((b) => b.y === a.y && b.x > a.x && b.x < a.x + 125 && b.s === String(Math.round(r.length * 10) / 10))));
    eq(lost.map((r) => r.mark), [], `${n} openings, ${rows.length} rows: all of them are on a sheet`);
  }
  const p = wall(1), o = p.spec.openings[0], svg = F.panelSvg(p), box = svg.match(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)" fill="none"/).slice(1).map(Number), M = Math.max(p.width, p.height) * 0.12;
  near(M + p.height - box[0] - box[1], o.sill, 0.2, 'the opening is drawn where its sill is cut, 700 up');
  // two panels, the first deleted: the next must not take the second's id, nor that of pieces that were placed
  const src = source('framing-ui.js');
  ok(!/'p' \+ \(x\.length \+ 1\)/.test(src), 'a new panel is not numbered by how many there are');
  const id = F.newPanelId({ framing: { panels: [{ id: 'p2w' }] }, members: [{ id: 'm1', panel: 'p3w' }] }, 'wall');
  eq(id, 'p4w', 'after p2w and placed pieces of p3w');
});
await part('lifts', async () => {
  const E = await load('erection.js'), W = getProfile('W12x26', []);
  const need = (position, rotation = 0) => { const m = model(); m.change('b', (tx) => tx.addMember(beam(0, { position, rotation }))); const b = build(m.state); return E.plan(m.state, b, markParts(b, {}), { cranes: [{ id: 'c1', at: [0, -5000], chart: [{ radius: 30, kg: 9000 }] }], headroom: 1000, clearance: 500 }).picks[0].hookNeed; };
  // line at 3000, headroom 1000, clearance 500: 4500 over the line, and what of the section is above it
  near(need('top'), 4500, 0.01, 'top of steel on the line'); near(need('middle'), 4500 + W.d / 2, 0.01, 'the middle on the line'); near(need('bottom'), 4500 + W.d, 0.01, 'the bottom on the line'); near(need('middle', 90), 4500 + W.bf / 2, 0.01, 'lying on its side');
  const ids = E.cleanSetup({ cranes: [{ id: 'c1' }, { id: 'c2' }, { id: 'c2' }] }).cranes.map((c) => c.id);
  ok(new Set(ids).size === 3 && ids[1] === 'c2', 'two cranes with one id are two: ' + ids);
  ok(E.freeCraneId([{ id: 'c2' }]) !== 'c2', 'as one added after another was deleted');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
