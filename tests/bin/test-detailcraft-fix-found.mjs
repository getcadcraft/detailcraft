#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-fix-found.mjs — footings, mats, pile groups and retaining walls, and the bars of concrete elements: strength checks that passed what
 * they should not, lengths, and bars that were drawn, counted or marked wrong. Every expected figure is worked by hand in the comment beside it, or
 * comes from another part of the app that already had it right. DOM-free (a small stand-in document where a panel is pressed), invented models only.
 *   node bin/test-detailcraft-fix-found.mjs [--build dev]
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
const F = await load('foundation.js'), { mountFoundation } = await load('foundation-ui.js'), R = await load('rebar.js'), CB = await load('corbel.js'), CG = await load('congestion.js');
const A = await load('rc/anchorage.js'), B = await load('rc/bars.js'), E = await load('rc/elements.js'), M = await load('rc/mesh.js'), Sh = await load('rc/sheets.js'), RD = await load('rc-detail.js'), UI = await load('rc-ui.js');
const Md = await load('model.js'), Mk = await load('marks.js'), G = await load('geom.js'), Ifc = await load('ifc.js'), { build } = await load('build.js'), { getProfile } = await load('profiles.js'), { constructability } = await load('constructability.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
const bar = (n) => R.BARS.get(n);

// ---------------------------------------------------------------- foundation checks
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

await part('a mat on springs, against the rigid check of the same 3 × 3 m footing', () => {
  const two = (H, service, soil) => { const f = foot({ L: 3000, B: 3000, H, mat: { sX: 150, sY: 150 } }), l = [col(0, { service, strength: null })]; return [F.checkFooting(f, l, { qa: 120, ...soil }), F.flexibleMat(f, l, { qa: 120, ks: 20000, ...soil })]; };
  const [r1, m1] = two(1000, { P: 900 }, { fill: 1000 });                 // 900 / 9 + 24 + 18 = 142 kPa
  near(by(r1, 'bearing').vars.q, 142, 0.1, 'rigid'); near(m1.qMax, 142, 2, 'the mat with its weight and the fill'); ok(by(m1, 'mat-bearing').status === 'fail', 'fails 120 too');
  near(two(1000, { P: 900, Vx: 200 })[1].qMax, 168.4, 3, 'a horizontal force on top tilts it');          // 124 + 6 · 200 · 1 / 27 = 168.4
  near(two(1000, { P: 900, Vy: 200 })[1].qMax, 168.4, 3, 'the other way too');
  const [r3, m3] = two(600, { P: 200, My: 250 });                          // N = 200 + 129.6, e = 0.758 m: 2 · 329.6 / (3 · 3 (1.5 − 0.758)) = 98.8
  near(by(r3, 'bearing').vars.q, 98.8, 0.2, 'rigid, part lifted'); near(m3.qMax, 98.8, 3, 'the soil does not pull the mat');
  near(m3.reaction, 200, 0.01, 'and it balances the load'); ok(by(m3, 'mat-liftoff'), 'the part that lifts is told');
  const over = two(600, { P: 200, My: 600 })[1]; ok(!over.ok && by(over, 'mat-lift').status === 'fail', 'one that turns over gives no numbers');
});

await part('one shear strength, one sign of Mx', () => {
  const f = { L: 6000, B: 6000, H: 600, concrete: 'C28/35', mat: { barX: '#6', barY: '#5', sX: 200, sY: 200, cover: 75, hooks: false } }, l = [{ x: 0, y: 0, cx: 400, cy: 400, service: { P: 1500 }, strength: { P: 2100 } }];
  const rigid = F.checkFooting(f, l, { ks: 30000 }).checks.filter((c) => c.id.startsWith('shear-')).map((c) => c.capacity / 6), mat = by(F.flexibleMat(f, l, { ks: 30000 }), 'mat-shear');
  near(mat.capacity, Math.min(...rigid), 1e-6, "the mat's shear strength per meter is the footing's, in its weaker direction");
  // 200 / 2 ± 100 · 1 / 2
  const g = F.pileGroup([{ x: 0, y: -1000 }, { x: 0, y: 1000 }], { P: 200, Mx: 100, My: 0 }), r = F.checkFooting(f, [{ x: 0, y: 0, service: { P: 900, Mx: 300 } }], {});
  ok(r.info.ey < 0 && g.reactions[0] === 150 && g.reactions[1] === 50, 'a positive Mx loads the −y side of a footing and of a pile group', [r.info.ey, g.reactions]);
});

await part('a retaining wall with a surcharge', () => {
  const w = F.retainingWall({ H: 3000, hb: 400, t: 300, toe: 400, heel: 1100 }, { gamma: 18, phi: 30, surcharge: 20, mu: 0.5, qa: 1000 });
  // W 17.28 + 21.6 + 59.4 = 98.28, Mr 15.55 + 11.88 + 74.25 = 101.7; Pa 34.68, Ps 22.67; Mo 39.3 + 38.53 = 77.8
  near(w.W, 98.28, 1e-6, 'weights without the surcharge'); near(by(w, 'wall-overturning').vars.fs, 1.31, 0.005, 'overturning'); near(by(w, 'wall-sliding').vars.fs, 0.86, 0.005, 'sliding'); ok(by(w, 'wall-overturning').status === 'fail', 'fails 1.5');
  // under the base: 98.28 at 0.243 m from the toe → 2 · 98.28 / (3 · 0.243) = 270; with its 22 kN/m, 120.28 at 0.427 → 188
  near(w.field.qmax, 270, 1.5, 'the worse base pressure is without that weight');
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

// ---------------------------------------------------------------- footing bars, congestion, corbels, welds
const footing = (o = {}) => { const D = structuredClone(R.FOOTING_DEFAULTS); return R.cleanFooting({ ...D, ...o, mat: { ...D.mat, ...o.mat }, starters: { ...D.starters, ...o.starters } }).footing; };
await part('hooks in a footing', () => {
  const p = R.footingProblems(footing({ L: 3000, B: 900, starters: { on: true, bar: '#8', nx: 1, ny: 2, sx: 250, sy: 500, projection: 600, hook: true } })).map((x) => x.text);
  const over = 250 + R.hookLeg(bar('#8')) - 25.4 / 2 - 450;                // 250 out, a 406 mm leg, the side at 450
  ok(over > 0 && p.some((x) => /past the side/.test(x) && x.includes(String(Math.round(over * 10) / 10))), 'a hook that leaves the short side is told, with how much', p);
  ok(!R.footingProblems(footing()).some((x) => /hook/i.test(x.text)), 'the footing the app starts with is clean');
  // depth 410, cover 75: 260 for the lower bars, 260 − 15.9 = 244.1 for the upper; a #5 hook needs 254
  const q = R.footingProblems(footing({ H: 410 })).map((x) => x.text);
  ok(q.length === 1 && /244\.1/.test(q[0]), 'the upper mat bars have one bar less of depth for their hooks', q);
});

await part('congestion on a large footing', () => {
  // #8 (25.4) at 50 leaves less than the 25.4 it needs; on the 8 m footing the cells are 50 wide too and all stand on bars
  for (const L of [2000, 8000, 12000]) {
    const f = footing({ L, B: L, H: 1500, mat: { barX: '#8', barY: '#8', sX: 50, sY: 50 } }), m = CG.congestion(f);
    const n = Math.ceil((L - 150 - 25.4) / 50) + 1, gap = (L - 150 - 25.4) / (n - 1) - 25.4;
    ok(Math.abs(m.worst.opening - gap) < 0.1 && CG.congestionProblems(m, { label: 'F', id: 'f', t, footing: f }).length === 1, L + ': the tight mat is found and told', [m.worst.opening, gap]);
  }
  ok(CG.congestionProblems(CG.congestion(footing()), { label: 'F', id: 'f', t, footing: footing() }).length === 0, 'the footing the app starts with has no problem');
});

await part('corbel', () => {
  // friction steel with fy 600 as with 420: 500000 / (0.75 · 420 · 1.4) = 1134 mm²; steel needed 2/3 · 1134 + 100000 / (0.75 · 600) = 978, three #6 are 852
  const r = CB.checkCorbel({ bw: 400, d: 450.5, h: 500, Vu: 500, Nuc: 100, av: 100, fy: 600, mainBar: '#6', mainN: 3 });
  near(r.figures.Avf, 1134, 1, 'Avf'); near(r.figures.Asc, 978, 2, 'Asc'); ok(by(r, 'main-steel').status === 'fail' && by(r, 'friction-fy'), 'three #6 do not do, and the lower fy is told');
  const c = (o) => by(CB.checkCorbel(CB.cleanCorbel({ ...CB.CORBEL_DEFAULTS, bw: 400, h: 500, h1: 300, av: 100, Vu: 500, Nuc: 100, fc: 35, ...o })), 'shear-max').status;
  ok(c({ surface: 'hardened' }) === 'ok' && c({ surface: 'hardened', Vu: 1500, Nuc: 300 }) === 'fail', 'the greatest shear is checked against hardened concrete too'); ok(c({ lambda: 0.75 }) === 'note', 'lightweight still says that it is not');
});

await part('fillet weld sizes', () => {
  const m = new Md.Model(Md.starterState());
  const add = (o) => m.change('p', (tx) => tx.addMember({ type: 'plate', profile: 'PL10x80', position: 'middle', start: [0, 0, 0], end: [500, 0, 0], ...o }));
  const a = add({}), lap = add({ start: [0, 0, 10], end: [500, 0, 10] }), tee = add({ profile: 'PL10x500', start: [250, 0, 5], end: [250, 0, 105] });
  const run = (w) => constructability(m.state, { ...build(m.state), welds: [{ kind: 'fillet', ...w }] }, {}).filter((p) => p.msg?.vars?.which);
  ok(run({ member: a, size: 10, between: [a, lap] }).some((p) => p.msg.vars.which === 'max'), '10 mm along the edge of a 10 mm plate that lies on another: over 8.4');
  ok(!run({ member: a, size: 10, between: [a, tee] }).length, 'where a plate stands on another there is no largest size');
  const s = run({ stair: 's7', size: 3, between: [a, tee] });
  ok(s.length === 1 && s[0].about.some((q) => q.kind === 'stair' && q.id === 's7'), "a stair's weld names the stair", s[0]?.about);
});

// ---------------------------------------------------------------- concrete elements
const run = (els, settings = {}, footings = [], loose = []) => RD.rcBuild({ rc: RD.cleanRc({ settings, elements: els.map((e, i) => ({ id: 'r' + i, ...e })), loose }), footings });
const one = (...a) => run(...a).items[0];
const get = (it, code) => it.checks.filter((c) => c.code === code);
const group = (it, role) => it.res.groups.filter((g) => g.role.startsWith(role));

await part('stirrups with 90° hooks', () => {
  // #4, 300 × 600 beam, cover 40: rc 2.5 · 12.7 = 31.75, tail 76.2. Centre lines 207.3 × 507.3; vertex path 2 · 714.6 + 2 · (76.2 + 31.75) = 1645.1;
  // each of five 90° bends saves 2 · 31.75 − π/2 · 31.75 = 13.63: cut 1577
  const it = one([{ kind: 'beam', a: [0, 0, 0], b: [6000, 0, 0], w: 300, h: 600, cover: 40, stir: { bar: '#4', hook: 90, s: 200 } }]), g = group(it, 'stir')[0];
  near(g.dims.A, 220, 0.1, 'width'); near(g.dims.B, 520, 0.1, 'height'); near(g.dims.C, 76.2, 0.1, 'the straight tail'); near(g.length, 1577, 1.5, 'cut length');
  const p = g.polys[0], leg = (i, j) => p[j].map((v, k) => v - p[i][k]), a = leg(0, 1), b = leg(1, 2);
  near(a.reduce((s, v, k) => s + v * b[k], 0) / Math.hypot(...a) / Math.hypot(...b), 0, 0.02, 'drawn as a 90° hook');
  near(group(one([{ kind: 'beam', a: [0, 0, 0], b: [6000, 0, 0], w: 300, h: 600, cover: 40, stir: { bar: '#4', hook: 135, s: 200 } }]), 'stir')[0].dims.C, 76.2, 0.1, 'a 135° one as before');
});

await part('lapped pieces', () => {
  // a 15 m beam from 12 m stock: every pair of bars at a section is a bar apart, centre to centre, and inside the stirrup
  const it = one([{ kind: 'beam', a: [0, 0, 0], b: [15000, 0, 0], w: 300, h: 600, cover: 40, bot: { bar: '#7', n: 4 }, top: { bar: '#7', n: 5 } }], { stock: 12000 });
  for (const role of ['bot', 'top']) {
    const runs = it.res.groups.filter((g) => g.role === role).flatMap((g) => g.polys).map((p) => p.slice(1).map((x, i) => [p[i], x]).sort((q, r) => Math.abs(r[1][0] - r[0][0]) - Math.abs(q[1][0] - q[0][0]))[0]);
    let least = Infinity;
    const lo = ([a, b]) => Math.min(a[0], b[0]), hi = ([a, b]) => Math.max(a[0], b[0]);
    runs.forEach((p, i) => runs.slice(i + 1).forEach((q) => { if (Math.min(hi(p), hi(q)) - Math.max(lo(p), lo(q)) > 10) least = Math.min(least, Math.hypot(p[0][1] - q[0][1], p[0][2] - q[0][2])); }));
    ok(runs.length > 5 && least > 22.1, role + ': no bar runs inside another', least);
  }
  // #6 in a 4 m slab: no lapped piece in the cover at the edge
  const g = group(one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 20000, B: 4000, t: 200, bot: { u: { bar: '#6', s: 150 }, v: { bar: '#4', s: 200 } }, top: { on: false } }], { stock: 12000 }), 'bot-u').flatMap((q) => q.polys);
  const edge = Math.max(...g.flat().map((p) => Math.abs(p[1]))); ok(edge <= 2000 - 20 - 19.05 / 2 + 0.1, 'nor in the cover at the edge of a slab', edge);
  // side bars of an 18 m beam: 4 bars, two pieces each
  const sk = group(one([{ kind: 'beam', a: [0, 0, 0], b: [18000, 0, 0], w: 300, h: 900, cover: 40, skin: { bar: '#4', n: 2 } }], { stock: 12000 }), 'skin');
  ok(sk.every((q) => q.length <= 12000) && sk.reduce((n, q) => n + q.count, 0) === 8, 'side bars are cut from the stock too', sk.map((q) => [q.count, Math.round(q.length)]));
});

await part('lengths', () => {
  // a 3 m wall, #4, 28 / 420 MPa: 420 · 1.3 / (2.1 · 5.2915) · 12.7 = 624, class B 811; upright 1.3 · 480 = 624
  const L = one([{ kind: 'wall', a: [0, 0], b: [20000, 0], z0: 0, z1: 3000, t: 250, cover: 40, u: { bar: '#4', s: 300 }, v: { bar: '#4', s: 300 } }], { fc: 28, fy: 420, code: 'aci' }).res.info.layers[0].dirs;
  near(L.u.lap.req.value, 811, 2, 'a horizontal lap in a wall has over 300 mm of concrete below'); near(L.v.lap.req.value, 624, 2, 'an upright one as before');
  // EN 1992-1-1 Figure 8.2: poor bond past 250 mm
  const mat = { u: { bar: 'H12', s: 200 }, v: { bar: 'H12', s: 200 } }, top = (th) => one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 20000, B: 4000, t: th, bot: mat, top: { on: true, ...mat } }], { code: 'ec2', fc: 30, fy: 500 }).res.laps.find((l) => l.role === 'top-u').terms['η1'];
  ok(top(300) === 0.7 && top(250) === 1, 'EN: the top bars of a 300 slab are in poor bond', [top(300), top(250)]);
  // Table 8.2, H16, C30, cd 48 = 3φ: a hook has α1 = 1 and α2 = 1, all of lb,rqd = 572; cd 56: 0.7 · (1 − 0.15 · 8 / 16) = 370
  const o = { code: 'ec2', fc: 30, fy: 500, clear: 500 };
  near(A.hookDevelop(bar('H16'), { ...o, cover: 48 }).value, 572, 2, 'EN hook, cd 48'); near(A.hookDevelop(bar('H16'), { ...o, cover: 56 }).value, 370, 2, 'EN hook, cd 56'); near(A.develop(bar('H16'), { ...o, cover: 48 }).value, 572 * 0.7, 2, 'a straight bar as before');
  // ACI 318-19 25.5.5.1: over fy 550 a compression lap is no shorter than the tension lap
  const c = { fc: 28, cover: 50, clear: 100, confined: true };
  near(A.lap(bar('#8'), { ...c, fy: 690, compression: true }).value, A.lap(bar('#8'), { ...c, fy: 690 }).value, 1e-6, 'compression lap, fy 690'); near(A.lap(bar('#8'), { ...c, fy: 550, compression: true }).value, (0.13 * 550 - 24) * 25.4, 0.1, 'fy 550 as before');
  // a column of #8 on #5 starters, f'c 21: the #8 develops in 420 / (1.7 · 4.583) · 25.4 = 1369 mm
  const f = footing({ H: 500, starters: { on: true, bar: '#5', nx: 2, ny: 2, sx: 250, sy: 250, projection: 950, hook: true } });
  const lap = get(one([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 4000, w: 500, d: 500, cover: 40, long: { bar: '#8', nw: 3, nd: 3 } }], { code: 'aci', fc: 21, fy: 420, colLap: 'tension' }, [{ ...f, id: 'f1' }]), 'lap-base')[0];
  near(lap.req.value, 1369, 3, 'starters smaller than the column bars: the larger one decides'); ok(lap.status === 'fail', '950 is too short');
});

await part('minimum steel of a slab', () => {
  // #4 (129 mm²) at 400 at most in 200 mm: 0.16 to 0.17 % against 0.18 %
  const at = (fy) => get(one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4000, B: 4000, t: 200, bot: { u: { bar: '#4', s: 400 }, v: { bar: '#4', s: 400 } }, top: { on: false } }], { fy }), 'rho-min');
  for (const fy of [300, 420, 550]) ok(at(fy).length && at(fy).every((c) => c.status === 'fail' && Math.abs(c.req.value - 0.18) < 1e-9), 'fy ' + fy + ': 0.0018 Ag', at(fy).map((c) => c.req.value));
  ok(/0\.1[67] ?%.*0\.18 ?%/.test(RD.checkText(at(420)[0])), 'the words show the two figures apart', RD.checkText(at(420)[0]));
});

await part('where stirrups and ties stand', () => {
  const st = one([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 3600, w: 400, d: 400, ties: { bar: '#3', hook: 135, s: 300, ends: { len: 600, s: 175 }, first: 50 } }]).res.info.stations;
  const at = st.findIndex((x, i) => i && x - st[i - 1] > 176); ok(st[at - 1] - st[0] >= 600 - 1e-6, 'the closer ties cover the whole zone of 600, not 525', st);
  const beam = (L, stir) => [{ kind: 'beam', a: [0, 0, 0], b: [L, 0, 0], w: 300, h: 600, cover: 40, stir: { bar: '#3', first: 50, hook: 135, ...stir } }];
  const b = one(beam(8000, { s: 200, rule: { k: 'nAt', n: 5 }, ends: { len: 1200, s: 125 } })).res.info.stations;
  ok(b.filter((x, i) => i && Math.abs(x - b[i - 1] - 200) < 1e-6).length === 4, 'a rule of five at 200 gives five', b);
  const s = one(beam(2000, { s: 250, ends: { len: 1200, s: 130 } })).res.info.stations;
  const near2 = E.stations(50, 566.4, 191.7, 128.9, 350);   // 4 · 128.9 = 515.6 of 516.4: not two stirrups 0.8 mm apart
  ok(near2.every((x, i) => !i || (x - near2[i - 1] > 100 && x - near2[i - 1] <= 128.9)), 'nor two of them on one another where the zones just miss', near2);
  // the same with a rule: 5 · 100 = 500 at each end of 1000.8 (the middle's rule, then the ends')
  for (const rules of [{ mid: { k: 'nAt', n: 3 } }, { ends: { k: 'nAt', n: 6 } }]) { const x = E.stations(0, 1000.8, 500, 100, 200, rules, 9.5); ok(x.length > 5 && x.every((v, i) => !i || v - x[i - 1] > 50), 'nor with a rule', x); }
  // three at 350 between zones 700.69 apart: the last is 0.69 mm from the zone's own stirrup
  const near3 = E.stations(0, 1216.29, 191.7, 128.9, 350, { mid: { k: 'nAt', n: 3 } }, 9.5); ok(near3.length === 7 && near3.every((v, i) => !i || v - near3[i - 1] > 100), "nor one of the middle's on an end zone's", near3);
  ok(s.every((x, i) => !i || (x - s[i - 1] > 50 && x - s[i - 1] <= 130 + 1e-6)), 'zones that meet are one run', s);
  // five fixed places in the middle: the drawing gives the spacing they have, not the 250 typed
  const it = one(beam(8000, { s: 250, rule: { k: 'fixed', n: 5 }, ends: { s: 100, len: 1200 } })), words = [];
  const o = { w: (k, v) => { if (k === 'rc.sheet.zone') words.push(String(v.s)); return k; }, bar, barLabel: (n) => n, shapeCode: (x) => x, scheduleDims: (q, d) => d, codeName: '', codesName: '', paper: { w: 420, h: 297, k: 1, key: 'A3' }, textWidth: (q, h) => q.length * h * 0.6, model: 'M', ref: 'R', date: '' };
  Sh.elementSheet({ el: it.el, res: it.res, marks: [], notes: [], n: 1, total: 1 }, o);
  ok(it.res.info.trueS.mid > 700 && Math.abs(Number(words[1].replace(/[^0-9.]/g, '')) - it.res.info.trueS.mid) < 2, 'the sheet gives the true spacing', [words, it.res.info.trueS.mid]);
});

await part('openings and wall ends', () => {
  const at = (y) => one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4000, B: 4000, t: 200, open: [{ x: 0, y, w: 600, h: 600 }], top: { on: false } }]), it = at(-1620), bad = get(it, 'trim-short');
  ok(bad.length && bad.every((c) => c.status === 'fail') && /trimmers/.test(RD.checkText(bad[0])), 'an opening near the edge: trimmers that do not fit are told', it.checks.map((c) => c.code));
  ok(!get(at(0), 'trim-short').length && get(at(0), 'trim').length === 2, 'one in the middle has them all');
  const door = (h) => get(one([{ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3500, t: 250, open: [{ at: 2500, sill: 0, w: 1000, h }] }]), 'trim-short');
  ok(!door(2100).length && door(3400).length, 'a door has no concrete under it to put trimmers in; over it they are still asked for', door(2100).map((c) => c.vars));
  const w = one([{ kind: 'wall', a: [0, 0], b: [4000, 0], z0: 0, z1: 3000, t: 250, u: { bar: '#4', s: 150 }, v: { bar: '#5', s: 400 } }]), n = (role) => group(w, role).reduce((s, g) => s + g.count, 0);
  ok(w.checks.length > 4 && w.checks.every((c) => !/rc\.role/.test(RD.checkText(c))), "a wall's checks name its bars in words", w.checks.map((c) => RD.checkText(c)).find((x) => /rc\.role/.test(x)));
  ok(n('f1-h') > 0 && n('edge') === 2 * n('f1-h'), 'a U-bar at each end of every horizontal bar of a wall', [n('f1-h'), n('edge')]);
});

await part('mesh round an opening', () => {
  const at = (open, Bs = 2440) => run([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4840, B: Bs, t: 200, top: { on: false }, open, mesh: { bottom: { type: { ...M.SHEET_EXAMPLE }, ...M.MESH_EXAMPLE } } }]).mesh;
  const whole = at([]), r = at([{ x: 0, y: 0, w: 600, h: 600 }]);
  ok(r.totals.count === 1 && Math.abs(r.totals.areaBought / 1e6 - 4.8 * 2.4) < 1e-6, 'an opening inside a sheet takes one sheet, not four', r.totals); ok(r.totals.weight < whole.totals.weight, 'with the hole cut out of it');
  // one that takes a bite out of the sheet's end: the cross wire at the sheet's very end (no overhang) stops at the opening too
  const sheet = at([{ x: 1950, y: 700, w: 900, h: 900 }]).laids[0], piece = sheet.pieces[0];
  const wires = M.meshWires({ O: [0, 0, 0], eu: [1, 0, 0], ev: [0, 1, 0], en: [0, 0, 1] }, sheet, piece).filter((w) => w[3] === 'C'), endWire = Math.max(...wires.map((w) => w[0][0]));
  const end = wires.filter((w) => w[0][0] > endWire - 1).map((w) => [w[0][1], w[1][1]].map(Math.round));
  ok(piece.cuts?.length === 1 && endWire > 4800 && end.join(' | ') === '20,1450 | 2390,2420', 'a cut-out at the end of a sheet takes the end wire', end);   // 1220 + 700 ± (450 + 20)
  // 7 m wide: the opening runs right across the second row's sheet and into its neighbors
  const wide = at([{ x: 0, y: -100, w: 600, h: 2600 }], 7000).laids[0].pieces;
  ok(wide.length === 5 && wide.filter((x) => x.cuts).length === 2, 'one right across a sheet leaves two pieces of it', wide.map((x) => [x.length, x.width]));
});

await part('the bending sheet of one element', () => {
  const r = run([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 3600 }, { kind: 'column', x: 6000, y: 0, z0: 0, z1: 3600 }]), rows = r.schedule.rows;
  const ui = UI.mountRc({ getModel: () => ({ version: 1, state: { name: 'test', rc: null, grids: { x: [], y: [] }, levels: [] } }), rb: () => r, schedule: () => ({ rows, rcRows: rows, byElement: r.schedule.byElement }), paper: () => 'A3', barLabel: (x) => x, shapeCode: (x) => x, scheduleDims: (s, d) => d });
  const texts = (x, o = []) => { if (typeof x === 'string') o.push(x); else if (x && typeof x === 'object') Object.values(x).forEach((y) => texts(y, o)); return o; }, last = (list) => texts(list[list.length - 1]);
  const all = last(ui.sheets()), mine = last(ui.sheets(r.items[0].el.id));
  ok(all.includes('16') && mine.includes('8') && !mine.includes('16'), 'counts 8 bars, not the 16 of both columns');
});

await part('bars from a file', async () => {
  const { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), api = new W.IfcAPI(); await api.Init();
  const make = (list) => { const m = new Md.Model(Md.starterState('A')); m.change('M', (tx) => tx.addLoose(list.map((pts) => ({ bar: 'H16', db: 16, rc: 0, mark: '', pts })))); return m; };
  const m = make([0, 100, 200].map((y) => [[0, y, 0], [3000, y, 0]])), b = Object.assign(build(m.state), { rc: RD.rcBuild(m.state) });
  const text = Ifc.writeIfc(m.state, b, Object.assign(Mk.markParts(b), { footingMark: new Map() }), b.rc.schedule, { now: new Date('2026-01-01T00:00:00Z') });
  const disks = [...text.matchAll(/(#\d+)=IFCSWEPTDISKSOLID/g)].map((x) => x[1]);
  // the first element holds all three bars, the other two one each
  const r = await importIfc(W, api, new TextEncoder().encode(text.replace("'AdvancedSweptSolid',(" + disks[0] + ')', "'AdvancedSweptSolid',(" + disks.join(',') + ')')));
  ok(disks.length === 3 && r.state.rc.loose.length === 5, 'three bars in one element are three', r.state.rc.loose.length);
  // the same legs (300, 300, 300) bent as a Z, as a U and out of plane; a Z turned round in space is still that Z
  const s = Math.SQRT1_2 * 300, Z = [[0, 0, 0], [300, 0, 0], [300 + s, s, 0], [600 + s, s, 0]];
  const rows = RD.rcBuild(make([Z, [...Z.slice(0, 3), [300 + s, s + 300, 0]], [...Z.slice(0, 3), [300 + s, s, 300]], Z.map((p) => [p[1] + 50, -p[0], p[2] + 700])]).state).schedule.rows;
  ok(rows.map((x) => x.count).join() === '2,1,1' && new Set(rows.map((x) => x.mark)).size === 3, 'one mark for each way of bending', rows.map((x) => [x.mark, x.count]));
  ok(/45° \/ −45°$/.test(rows[0].roles[0]) && /45° \/ 45°$/.test(rows[1].roles[0]), 'and the schedule gives the angles', rows.map((x) => x.roles));
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
