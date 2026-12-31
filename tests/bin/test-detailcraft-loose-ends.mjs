#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-loose-ends.mjs — a frame that can move: the analysis tells the member ends that touch no other member, the nearest one and the gap. No browser, invented models only.
 *   node bin/test-detailcraft-loose-ends.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const AN = await load('analysis.js'), { framePanel } = await load('frame/frame-panel.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };

const mem = (id, type, start, end) => ({ id, name: id, type, profile: type === 'column' ? 'W12x50' : 'W16x26', start, end, rotation: 0, material: 'A992' });
const col = (id, x, y, z = 4000) => mem(id, 'column', [x, y, 0], [x, y, z]), beam = (id, a, b) => mem(id, 'beam', a, b);
const st = (members) => ({ name: 't', members, connections: [], profiles: [], plates: [] });
const an = (o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), ...o });
/** The panel without a page: an element is its tag, what it was given and what is in it. */
const el = (tag, attrs, ...kids) => ({ tag, attrs: attrs || {}, kids: kids.flat().filter((k) => k !== null && k !== undefined && k !== false), append(...more) { this.kids.push(...more); } });
const text = (n) => (typeof n === 'object' ? n.kids.map(text).join('') : String(n));
const all = (n, f) => (typeof n !== 'object' ? [] : [...(f(n) ? [n] : []), ...n.kids.flatMap((k) => all(k, f))]);
/** Runs the analysis in the panel: the message, the rows of the list, and where the names lead. */
function told(members, o = {}) {
  const A = an(o), went = [], said = [], nop = () => {};
  const p = framePanel({ el, t, cls: {}, version: () => 1, analysis: () => A, setAnalysis: nop, analyse: () => AN.analyse(st(members), A), selection: () => [], member: (id) => { const m = members.find((q) => q.id === id); return m ? { label: 'name of ' + m.id, type: m.type, profile: m.profile, start: m.start, end: m.end } : null; }, memberLength: () => 0,
    select: (id) => went.push(id), print: (s) => said.push(s), download: nop, fileName: (s) => s, show: nop, hide: nop, sections: () => [], rerender: nop });
  p.run();
  const root = el('div', {}, ...p.panel()), box = all(root, (n) => n.attrs['data-fa-error'] !== undefined)[0], list = all(root, (n) => n.attrs['data-fa-loose'] !== undefined)[0];
  if (list) all(list, (n) => n.tag === 'button').forEach((b) => b.attrs.onclick());
  return { error: p.result.error?.code, box: box ? text(box) : '', said: said.join(' '), rows: list ? list.kids.map(text) : [], went };
}

const frame = [col('c1', 0, 0), col('c2', 6000, 0), col('c3', 0, 5000), col('c4', 6000, 5000), beam('b1', [0, 0, 4000], [6000, 0, 4000]), beam('b2', [0, 5000, 4000], [6000, 5000, 4000])];
{
  const r = told([...frame, beam('p', [3000, 281, 4000], [3000, 5000, 4000])], { beamEnds: 'pinned' });
  ok(r.error === 'mechanism' && r.box.startsWith('1 member end touches no other member and has no support. The nearest member is name of b1, 281 mm away. The frame can move'), 'a purlin that stops 281 mm short: ' + r.box);
  ok(r.said === r.box && r.box.indexOf('join it first') < r.box.indexOf('hold that place'), 'the same in the message line, and joining comes before a support');
  ok(r.rows.length === 1 && /3000, 281, 4000.*281 mm from name of b1$/.test(r.rows[0]) && r.went.join() === 'p', 'the list: ' + JSON.stringify(r.rows) + ' → ' + r.went);
}
{
  const r = told([...frame, beam('p', [3000, 281, 4000], [3000, 4900, 4000])]);
  ok(r.rows.length === 2 && r.rows[0].includes('100 mm from name of b2') && r.rows[1].includes('281 mm from name of b1') && r.box.startsWith('2 member ends touch'), 'both ends short, the nearest first: ' + JSON.stringify(r.rows));
}
{ // nothing is loose: the old advice
  const r = told(frame, { bases: 'pinned' });
  ok(r.error === 'mechanism' && r.box === t('frame.err.mechanism', { at: r.box.match(/ at (.*), turning/)?.[1], dof: 'turning about X' }) && !r.rows.length, 'pinned bases, every end joined: ' + r.box);
}
{ // the top of a post: only with a member near
  const post = (z) => told([...frame, col('k', 3000, 2500, z), beam('m', [0, 2500, 4000], [6000, 2500, 4000])], { bases: 'pinned' }).rows.filter((x) => x.includes('name of k'));
  ok(post(3790).length === 1 && post(3790)[0].includes('210 mm from name of m'), 'a post 210 mm under a beam: ' + JSON.stringify(post(3790)));
  ok(!post(2900).length && !post(9000).length, 'one 1100 mm under it, and one that goes on past it: ' + JSON.stringify([post(2900), post(9000)]));
}
{
  const r = told([beam('a', [0, 0, 0], [4000, 0, 0])], { supports: [{ at: [0, 0, 0], fix: [true, true, true, false, false, false] }] });
  ok(r.error === 'mechanism' && r.rows.length === 1 && r.rows[0].endsWith('there is no other member') && r.box.startsWith('1 member end') && !r.box.includes('nearest'), 'one member alone: ' + JSON.stringify([r.box, r.rows]));
  const many = told([...frame, ...Array.from({ length: 6 }, (_, i) => beam('p' + i, [1000 + 500 * i, 200, 4000], [1000 + 500 * i, 4800, 4000]))]);
  ok(many.rows.length === 9 && many.rows[8] === 'and 4 more' && many.box.startsWith('12 member ends'), 'twelve ends, eight listed: ' + many.rows.at(-1));
}
ok(!told([...frame, beam('k', [6000, 0, 4000], [8000, 0, 4000])]).error && !told([...frame, beam('k', [6000, 0, 4000], [8000, 0, 4000])]).rows.length, 'a cantilever in a frame that stands: nothing is said');
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
