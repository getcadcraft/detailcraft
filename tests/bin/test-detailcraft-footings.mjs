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
  // 1700 / 5.8 = 293.1 kN/m; in the middle 293.1 · 2.9² / 2 − 850 · 1.9 = −382.5 kN·m, over 2 m: 191.25; plain concrete 0.6 · 0.42 √28 · 700² / 6 = 108.9 kN·m/m
  const top = by(r, 'hogging-x');
  near(top.vars.Mu, 191.2, 0.2, 'tension on top between the columns'); near(top.ratio, 191.2 / 108.9, 0.01, 'against the plain concrete'); ok(top.status === 'fail', 'which fails: there are no top bars');
  // at the outer face of a column 0.8 m stand out: 146.55 · 0.8² / 2 = 46.9
  near(by(r, 'flexure-x').vars.Mu, 46.9, 0.3, 'the bottom bars have their own moment');
  ok(!by(r, 'hogging-y') && !by(F.checkFooting(foot({ L: 2000, B: 2000, H: 500 }), [col(700)], {}), 'hogging-x'), 'none across, nor under one column');
  ok(t('fnd.chk.hogging', { ...top.vars, dir: 'X', status: 'x' }).includes(String(top.vars.Mu)), 'and it has words');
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

await part('two footings whose hooks are too short by ACI 318-19 (GitHub issue 13)', () => {
  // 4000 psi, 75 mm cover, hooks on, the mat the same both ways, one 400 column, service P = factored / 1.4, 300 kPa. Available: L/2 − 200 − 75.
  for (const [L, H, b, s, P, avail, ldh] of [[1800, 600, '#8', 150, 900, 625, 768], [2000, 650, '#11', 250, 1000, 725, 804]]) {
    const r = F.checkFooting(foot({ L, B: L, H, concrete: '4000 psi', mat: { barX: b, sX: s, barY: b, sY: s } }), [col(P, { service: { P: P / 1.4 } })], { qa: 300, fy: 420 });
    for (const d of ['x', 'y']) { const c = by(r, 'development-' + d); ok(c.status === 'fail' && c.vars.avail === avail && c.vars.ldh === ldh, b + ' ' + d + ': the hook does not reach', c.vars); }
    ok(r.checks.every((c) => c.status !== 'fail' || c.id.startsWith('development')), b + ': nothing else fails');
  }
  // the table of the issue: fy 420, 4000 psi, ψo 1.25, at 6 db or more and closer
  const fc = 4000 * 0.00689476, want = { '#5': [237, 379], '#6': [312, 499], '#7': [393, 629], '#8': [480, 768], '#9': [575, 920], '#10': [687, 1099], '#11': [804, 1286] };
  for (const [n, [wide, close]] of Object.entries(want)) {
    const b = bar(n), six = 6 * b.db;
    for (const [s, v] of [[six + 1, wide], [six - 1, close]]) {
      near(F.hookDevelopment(b, 420, fc, 1, s, 75), v, 0.5, n + ' Foundation tab');
      near(A.hookDevelop(b, { fc, fy: 420, spacing: s, sideCover: 75 }).value, v, 0.5, n + ' Concrete tab, the same hook');
    }
  }
  // Table 25.4.3.2 ψo: 1.0 from 6 db of side cover (#4: 76.2 mm), 1.25 under it
  near(F.hookDevelopment(bar('#4'), 550, fc, 1, 200, 80) * 1.25, F.hookDevelopment(bar('#4'), 550, fc, 1, 200, 75), 0.5, '#4 with 6 db of side cover');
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

await part("the strength of the concrete, as its text says it", () => {
  // 1 psi = 0.00689476 MPa, 1 kgf/cm² = 0.0980665 MPa
  for (const [text, fc] of [['28 MPa', 28], ['28,5 MPa', 28.5], ['4000 psi', 27.579], ['3,000 psi', 20.684], ['4,500 psi', 31.026], ['4 500 psi', 31.026], ['175 kg/cm2', 17.162], ['280 kgf/cm²', 27.459], ['C30/37', 30]]) near(F.fcOf(text), fc, 0.001, text);
  for (const text of ['see notes', '', 'C25', '4 ksi', '0 MPa']) ok(F.fcOf(text) === null, '"' + text + '" gives no strength', F.fcOf(text));
  const at = (concrete, o = {}) => F.checkFooting(foot({ L: 2000, B: 2000, H: 450, concrete, mat: { barX: '#5', sX: 200 }, ...o }), [col(950, { service: { P: 700 } })], { qa: 250 });
  // d = 450 − 75 − 15.9 / 2 = 367; 950 / 4 · 2 · (1 − 0.2 − 0.367) = 205.6 kN; 0.75 · 0.66 λs ∛ρ √fc · 2000 · d with λs = √(2 / (1 + 0.004 · 367)) = 0.900 and ρ = 995 / (1000 · 367)
  near(by(at('28 MPa'), 'shear-x').ratio, 0.851, 0.003, 'shear with 28 MPa'); near(by(at('175 kg/cm2'), 'shear-x').ratio, 0.851 * Math.sqrt(28 / 17.162), 0.004, 'and with 175 kg/cm2, as the square root says');
  ok(by(at('28 MPa'), 'shear-x').status === 'ok' && by(at('175 kg/cm2'), 'shear-x').status === 'fail', 'which does not carry it');
  const r = at('see notes'), ids = r.checks.map((c) => c.id);
  ok(by(r, 'concrete')?.status === 'note' && by(r, 'concrete').vars.conc === 'see notes', 'no strength: it is told', ids);
  ok(!ids.some((i) => /^(flexure|hogging|shear|punching|development)/.test(i)), 'and nothing that goes by it is given', ids);
  ok(JSON.stringify(by(r, 'bearing')) === JSON.stringify(by(at('28 MPa'), 'bearing')) && by(r, 'depth').status === 'ok', 'the rest is as it was');
  // 0.0018 · 1000 · 450 = 810 mm²/m; a #5 is 199 or 200 mm²: 1000 at 200, 667 at 300
  ok(by(r, 'least-x').status === 'ok' && by(at('see notes', { mat: { barX: '#5', sX: 300 } }), 'least-x').status === 'fail', 'the least steel is checked all the same');
  const wall = F.checkFooting(foot({ L: 2000, B: 2000, H: 450, concrete: 'see notes' }), [{ wall: 'concrete', y: 0, t: 200, service: { P: 200 }, strength: { P: 280 } }], { qa: 250 });
  ok(['bearing', 'concrete', 'least-y', 'steel-along', 'depth', 'punching'].every((i) => by(wall, i)) && !by(wall, 'shear-y') && !by(wall, 'flexure-y'), 'the same under a wall', wall.checks.map((c) => c.id));
  const mat = F.flexibleMat(foot({ L: 2000, B: 2000, H: 450, concrete: 'see notes' }), [col(950)], { ks: 20000 });
  ok(!mat.ok && mat.reason === 'fc' && by(mat, 'mat-fc'), 'no mat on springs without it', mat.reason);
  for (const c of [by(r, 'concrete'), by(r, 'least-x'), by(mat, 'mat-fc')]) { const k = 'fnd.chk.' + c.id.replace(/-x$/, ''); ok(t(k, { ...c.vars, status: '' }) !== k, k + ' has words'); }
});

await part('the worst combination for a footing', () => {
  // 600 kN dead, 200 kN live: 1.4 D = 840, 1.2 D + 1.6 L = 1040. d = 400 − 75 − 19.05 − 9.5 = 296 across: 1040 / 4 · 2 · (1 − 0.2 − 0.296)
  const f = foot({ L: 2000, B: 2000, H: 400 }), only = (P) => ({ x: 0, y: 0, cx: 400, cy: 400, strength: { P } }), sets = [840, 1040, 540].map((P) => [only(P)]);
  const y = (s) => by(F.checkFooting(f, s, {}), 'shear-y').ratio;
  near(y(sets[1]) / y(sets[0]), 1040 / 840, 1e-6, 'shear goes by the load'); near(by(F.checkFooting(f, sets[1], {}), 'shear-y').vars.Vu, 262, 0.7, 'the shear by hand');
  ok(F.worstSet(f, sets).i === 1 && F.worstSet({ ...f, concrete: 'see notes' }, sets).i === 1, 'the heaviest here, also when the strength is not known');
  const up = F.worstSet(f, [[only(-50)], ...sets, [only(-90)]]);
  ok(up.i === 2 && up.uplift.join() === '4,0', 'the ones that pull it up are told apart, the hardest first', up);
  // many of them, with moments that lift part of the base too
  const many = Array.from({ length: 40 }, (_, k) => [{ ...only(500 + 7 * k), strength: { P: 500 + 7 * k, Mx: 60 * Math.sin(k), My: 60 * Math.cos(2 * k) } }]);
  const top = many.map((s) => Math.max(...F.checkFooting(f, s, {}).checks.filter((c) => c.status !== 'note' && c.id !== 'overturning').map((c) => c.ratio)));
  near(top[F.worstSet(f, many).i], Math.max(...top), 1e-9, 'of 40 combinations');
  const serve = [[{ ...only(0), service: { P: 600 } }], [{ ...only(0), service: { P: 500, My: 150 } }]];
  ok(F.worstSet(f, serve, { qa: 300 }, 'service').i === 1 && F.worstSet(f, serve, {}, 'service').i === 1, 'the service set that presses hardest, with an allowable pressure or without');
});

await part('the tab starts from the worst combination', () => {
  const m = new Md.Model(Md.starterState()); let id;
  m.change('m', (tx) => { tx.addMember({ type: 'column', profile: 'W10X49', material: 'A992', start: [0, 0, 0], end: [0, 0, 3000] }); id = tx.addFooting({ x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 400, concrete: '28 MPa' }); });
  const set = (name, P) => ({ name, reactions: Float64Array.from([0, 0, P * 1000, 0, 0, 0]) }), combos = [['s1', '1.4 D', 'strength', 840], ['s2', '1.2 D + 1.6 L', 'strength', 1040], ['s3', '0.9 D + W', 'strength', -30], ['v1', 'D', 'service', 600], ['v2', 'D + L', 'service', 800]];
  const result = { frame: { model: { nodes: [{ id: 'n1', x: 0, y: 0, z: 0 }], supports: [{ node: 'n1' }], combos: combos.map(([c, , limit]) => ({ id: c, limit })) } }, sol: { results: { 'case:1': set('D', 600), ...Object.fromEntries(combos.map(([c, n, , P]) => ['combo:' + c, set(n, P)])) } } };
  const said = [], ui = mountFoundation({ getModel: () => m, edit: (l, fn) => m.change(l, fn), print: (s) => said.push(s), rerender() {}, select() {}, label: () => 'F1', analysisResult: () => result, profileSize: () => [254, 254] }), box = new Node('div');
  box.append(...ui.panel()); box.find('fndTake').click();
  const l = m.state.foundation.loads[id][0];
  ok(l.service.P === 800 && l.strength.P === 1040, 'each kind has its worst', [l.service.P, l.strength.P]);
  ok(said.at(-1).includes('F1: D + L / 1.2 D + 1.6 L') && said.at(-1).includes('F1 (0.9 D + W)'), 'they are named, and the one that pulls it up', said.at(-1));
  m.change('m', (tx) => { tx.s.footings = tx.s.footings.map((f) => ({ ...f, concrete: 'see notes' })); });
  const p = ui.problems().find((x) => x.code === 'fnd.concrete');
  ok(p?.severity === 'warning' && p.text.includes('“see notes”'), 'a concrete with no strength is among the problems', p?.text);
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
