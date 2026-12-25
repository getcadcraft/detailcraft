#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-footings.mjs — footings: tension on top, minimum steel, anchorage, factored loads that cannot be right, and the column loads taken
 * from the analysis. Every expected figure is worked by hand in the comment beside it, or comes
 * from another part of the app that already had it right. DOM-free (a small stand-in document where a panel is pressed), invented models only.
 *   node bin/test-detailcraft-footings.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
/** Just enough of a page for el() and for a press on a button found by its data attribute. */
class Node extends EventTarget {
  constructor(tag) { super(); this.tagName = String(tag).toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.style = {}; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  append(...list) { this.children.push(...list.filter((c) => c instanceof Node)); }
  appendChild(c) { this.append(c); return c; }
  replaceChildren(...list) { this.children = []; this.append(...list); }
  click() { this.dispatchEvent(new Event('click')); }
  find(key) { for (const c of this.children) { if (key in c.dataset) return c; const d = c.find(key); if (d) return d; } return null; }
}
globalThis.document = Object.assign(new EventTarget(), { createElement: (tag) => new Node(tag), createElementNS: (ns, tag) => new Node(tag), createTextNode: () => new Node('#text'), body: new Node('body'), activeElement: null });

const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const F = await load('foundation.js'), { mountFoundation } = await load('foundation-ui.js'), R = await load('rebar.js'), A = await load('rc/anchorage.js');
const Md = await load('model.js'), G = await load('geom.js'), { getProfile } = await load('profiles.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
const bar = (n) => R.BARS.get(n);
const foot = (o) => ({ id: 'F1', x: 0, y: 0, top: 0, rotation: 0, concrete: '28 MPa', starters: { on: false }, ...o, mat: { barX: '#6', sX: 125, barY: '#6', sY: 200, cover: 75, hooks: true, ...o.mat } });
const col = (P, o = {}) => ({ x: 0, y: 0, cx: 400, cy: 400, service: { P: 0.7 * P }, strength: { P }, ...o });
const by = (r, id) => r.checks.find((c) => c.id === id);

await part('a combined footing', () => {
  const r = F.checkFooting(foot({ L: 5800, B: 2000, H: 700 }), [col(850, { x: -1900 }), col(850, { x: 1900 })], { qa: 300 });
  // 1700 / 5.8 = 293.1 kN/m; in the middle 293.1 · 2.9² / 2 − 850 · 1.9 = −382.5 kN·m, over 2 m: 191.2; plain concrete 0.6 · 0.42 √28 · 700² / 6 = 108.9 kN·m/m
  const top = by(r, 'hogging-x');
  near(top.vars.Mu, 191.2, 0.2, 'tension on top between the columns'); near(top.ratio, 191.2 / 108.9, 0.01, 'against the plain concrete'); ok(top.status === 'fail', 'which fails: there are no top bars');
  // at the outer face of a column 0.8 m stand out: 146.55 · 0.8² / 2 = 46.9
  near(by(r, 'flexure-x').vars.Mu, 46.9, 0.3, 'the bottom bars have their own moment');
  ok(!by(r, 'hogging-y') && !by(F.checkFooting(foot({ L: 2000, B: 2000, H: 500 }), [col(700)], {}), 'hogging-x'), 'none across, nor under one column');
  ok(t('fnd.chk.hogging', { ...top.vars, dir: 'X', status: 'x' }).includes('191.2'), 'and it has words');
});

await part('minimum steel and anchorage of a footing', () => {
  // ACI 318-19 24.4.3.2: 0.0018 for every fy: 0.0018 · 1000 · 500 = 900 mm²/m
  for (const fy of [300, 420, 550]) near(by(F.checkFooting(foot({ L: 2000, B: 2000, H: 500 }), [col(100)], { fy }), 'flexure-x').vars.min, 900, 0.5, 'fy ' + fy + ': minimum steel');
  for (const b of ['#5', '#8', '#11']) for (const fy of [420, 550]) {
    near(F.hookDevelopment(bar(b), fy, 28), A.hookDevelop(bar(b), { fy, fc: 28 }).value, 1e-9, b + ' hook, as the concrete elements');
    near(F.developmentLength(bar(b), fy, 28, 1, 200, 75), A.develop(bar(b), { fy, fc: 28, clear: 200, cover: 75 }).value, 1e-9, b + ' straight');
  }
  // 420 · 1.6 · 1.25 (28 / 105 + 0.6) / (23 √28) · 25.4^1.5 = 765.7; 550 · 1.15 / (1.7 √28) · 25.4 = 1785.9
  near(F.hookDevelopment(bar('#8'), 420, 28), 765.7, 0.1, '#8 hook'); near(F.developmentLength(bar('#8'), 550, 28), 1785.9, 0.1, '#8 of fy 550');
  // a 2 m footing, 400 column: (2000 − 400) / 2 − 75 = 725 mm for a #8 hook of 766
  const c = (sX) => by(F.checkFooting(foot({ L: 2000, B: 2000, H: 700, mat: { barX: '#8', sX } }), [col(700)], {}), 'development-x');
  ok(c(125).status === 'fail' && c(125).vars.avail === 725, 'the footing check goes by them', c(125).vars);
  // Table 25.4.3.2: at 6 db (152.4 mm) apart or more ψr is 1.0: 765.7 / 1.6 = 478.6
  ok(c(200).status === 'ok' && c(200).vars.by === 'hook', 'hooks 200 apart need less', c(200).vars); near(c(200).demand, 478.6, 0.1, '#8 hooks 200 apart');
  // 153 typed is set out in 12 steps over 2000 − 150 − 25.4 = 1824.6: 152.05 apart, under 6 db
  ok(c(153).status === 'fail', 'the spacing is the one they are set out at', c(153).vars);
  const wall = (sY) => by(F.checkFooting(foot({ L: 2000, B: 2000, H: 700, mat: { barY: '#8', sY } }), [{ line: true, x: 0, y: 0, t: 400, wall: 'concrete', service: { P: 300 }, strength: { P: 420 } }], {}), 'development-y');
  ok(wall(153).status === 'fail' && wall(200).status === 'ok' && wall(200).vars.ld === 479, 'the same under a wall', [wall(153)?.vars, wall(200)?.vars]);
});

await part('factored loads that cannot be right', () => {
  const f = foot({ L: 2000, B: 2000, H: 400 });
  ok(by(F.checkFooting(f, [col(280, { service: { P: 800 } })], {}), 'strength-low')?.vars.Pu === 280, 'a factored load under the service load is told');
  // 0.9 dead with the wind weighs less and tilts more: 60 / 45 = 1.33 m against 36 / 50
  ok(!by(F.checkFooting(f, [col(0, { service: { P: 50, My: 5 }, strength: { P: 45, My: 14 } })], {}), 'strength-low'), 'one that tilts the footing more is no wrong pick');
  const wall = (service, strength) => by(F.checkFooting(f, [{ wall: 'concrete', y: 0, t: 200, service, strength }], {}), 'strength-low');
  ok(wall({ P: 100 }, { P: 60 }) && !wall({ P: 50, Mx: 5 }, { P: 45, Mx: 14 }), 'the same under a wall');
  const up = F.checkFooting(f, [col(-50)], {});
  ok(by(up, 'strength-uplift') && !by(up, 'strength-loads'), 'factored loads that pull are not called missing', up.checks.map((c) => c.id));
});

await part('the way a column lies on its footing', () => {
  const size = [178, 599], on = (rot, turned) => F.columnOnFooting(size, G.frame([0, 0, 0], [0, 0, 3000], rot).v, turned).join('x');
  ok(on(0, 0) === '599x178' && on(90, 0) === '178x599' && on(0, 90) === '178x599' && on(90, 90) === '599x178', 'depth along the way it points', on(0, 0));
});

await part("the column's size and the factored set from the analysis", () => {
  const m = new Md.Model(Md.starterState());
  m.change('m', (tx) => { tx.addMember({ type: 'column', profile: 'W24X55', material: 'A992', start: [0, 0, 0], end: [0, 0, 3000] }); tx.addFooting({ x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 500 }); });
  const id = m.state.footings[0].id, reactions = new Float64Array(6); reactions[2] = 1e5;
  const result = { frame: { model: { nodes: [{ id: 'n1', x: 0, y: 0, z: 0 }], supports: [{ node: 'n1' }], combos: [] } }, sol: { results: { 'case:1': { name: 'D', reactions } } } };
  const take = (profileSize) => { const said = [], ui = mountFoundation({ getModel: () => m, edit: (l, fn) => m.change(l, fn), print: (s) => said.push(s), rerender() {}, select() {}, label: () => 'F1', analysisResult: () => result, profileSize }), box = new Node('div'); box.append(...ui.panel()); box.find('fndTake').click(); return said.at(-1); };
  const said = take(() => null);
  ok(!m.state.foundation?.loads?.[id] && said === t('fnd.err.nosize', { list: 'F1' }), 'a column of unknown size: no loads with a made-up 300 × 300, and it says which', said);
  take((n) => { const p = getProfile(n, []); return [Math.round(p.width), Math.round(p.depth)]; });
  const l = m.state.foundation.loads[id][0], p = getProfile('W24X55', []);
  ok(l.cx === Math.round(p.depth) && l.cy === Math.round(p.width), 'a known one lies the way it is turned', [l.cx, l.cy]);
  ok(l.service.P === 100 && !l.strength, 'with no strength combination, an unfactored case does not pass for one', l);
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
