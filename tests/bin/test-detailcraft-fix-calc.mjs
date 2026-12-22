#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-fix-calc.mjs — the frame analysis and its strength checks against hand calculations: moments and axial forces on connections, load
 * combinations, deflection and braced length of a drawn member, free ends, each member's own steel, columns on beams, loads with no place, point
 * loads, tubes, paired fillets, concrete members and slabs, wind height, vertical motion. No browser, invented models only.
 *   node bin/test-detailcraft-fix-calc.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init, t, has } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const AN = await load('analysis.js'), FM = await load('frame/frame-model.js'), FS = await load('frame/frame-solve.js'), FP = await load('frame/frame-panel.js');
const FD = await load('frame/frame-design.js'), FC = await load('frame/frame-combos.js'), JE = await load('frame/frame-joint-en.js'), J = await load('joint-check.js');
const Md = await load('model.js'), { build } = await load('build.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name} threw: ${e.stack.split('\n').slice(0, 2).join(' | ')}`); } };

const mem = (id, type, profile, start, end, o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material: 'A992', ...o });
const st = (members, o = {}) => ({ name: 't', members, connections: [], profiles: [], plates: [], ...o });
/** One dead case (no own weight) with these loads: 1.0 D for strength and for service. */
const only = (loads, o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads }], combos: [{ id: 'S', name: 'S', limit: 'strength', factors: [{ case: 'D', f: 1 }] }, { id: 'V', name: 'V', limit: 'service', factors: [{ case: 'D', f: 1 }] }], ...o });
const RIGID = [1, 1, 1, 1, 1, 1], PIN = [1, 1, 1, 1, 0, 0], ROLL = [0, 1, 1, 0, 0, 0], US = { code: 'asce-aisc', grade: 'A992' }, EU = { code: 'en', grade: 'S355' };
const W12 = { d: 310, bf: 165, tw: 5.842, tf: 9.652, r: 7.6 };       // W12x26: Ix 204 in4 = 84.9e6 mm4, Zx 37.2 in3 = 609.6e3 mm3, Sx 33.4 in3 = 547.3e3
/** A straight line of nodes along X, one W12x26 piece between each two: pieces of the drawn member 'b'. */
function line(xs, supports, loads, o = {}) {
  const { model } = FM.cleanFrame({ format: FM.FORMAT, version: FM.VERSION, nodes: [...xs.map((x, i) => ({ id: 'n' + i, x, y: 0, z: 0 })), ...(o.nodes || [])],
    materials: [{ id: 'g1', name: o.mat ?? 'A992', E: 200000, G: 77000, rho: 7850 }], sections: [{ id: 's1', name: 'W12x26', A: 4935, Iy: 84.9e6, Iz: 7.2e6, J: 1.249e5, shape: { kind: 'I', ...W12 } }],
    members: [...xs.slice(1).map((x, i) => ({ id: 'b.' + (i + 1), i: 'n' + i, j: 'n' + (i + 1), section: 's1', material: 'g1', from: { app: 't', ref: 'b', part: 'b' } })), ...(o.members || []).map((m) => ({ section: 's1', material: 'g1', from: { app: 't', ref: m.id, part: m.id }, ...m }))],
    supports, cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 0, loads }], combos: [{ id: 'S', limit: 'strength', factors: [{ case: 'D', f: o.f ?? 1 }] }, { id: 'V', limit: 'service', factors: [{ case: 'D', f: 1 }] }] });
  const sol = FS.solveFrame(model);
  if (!sol.ok) throw new Error('not solved: ' + JSON.stringify(sol.error));
  return { model, sol, check: (d) => FD.checkFrame(model, sol, d) };
}
const udl = (xs, w) => xs.slice(1).map((_, i) => ({ type: 'udl', member: 'b.' + (i + 1), dir: 'Z', w: -w }));

await part('connections: kN and kN·m', () => {
  const m = new Md.Model(Md.starterState());
  const col = m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'HEB200', material: 'S235', start: [0, 0, 0], end: [0, 0, 3000] }));
  const id = m.change('b', (tx) => tx.addConnection({ type: 'baseplate', column: col, params: {} }));
  m.change('p', (tx) => tx.updateConnection(id, { plateGrade: 'S235', concrete: 'C20/25', boltClass: '8.8', tp: 30, length: 450, width: 400, sx: 350, sy: 300, rodD: 20 }));
  const base = m.state.connections.find((c) => c.id === id), r = J.checkOne(m.state, base, build(m.state), { NEd: -100, MEd: 60 });
  near(r.rows.find((x) => x.id === 'baseMoment').Ed, 60, 1e-9, '60 kN·m typed is 60 kN·m checked');
  near(r.rows.find((x) => x.id === 'concreteBearing').Ed, 100, 1e-9, 'and 100 kN is 100 kN, checked on the concrete with a moment too');
  // from the solved frame: 20 kN across the top of a 3 m cantilever column = 60 kN·m at its foot, 45 kN = 135 kN·m, more than the base has
  const all = (F, combos = [F]) => {
    const cases = combos.map((f, i) => ({ id: 'L' + i, name: 'L' + i, kind: 'dead', selfWeight: 0, loads: [{ type: 'node', at: [0, 0, 3000], F: f.map((v) => v * 1000).concat(0, 0, 0) }] }));
    m.change('a', (tx) => { tx.s.analysis = only([], { cases, combos: cases.map((q) => ({ id: q.id, name: q.id, limit: 'strength', factors: [{ case: q.id, f: 1 }] })), design: { code: 'en', grade: 'S235' } }); });
    const a = AN.analyse(m.state, m.state.analysis);
    return J.checkAll(m.state, build(m.state), a.frame, a.sol)[0];
  };
  near(all([20, 0, -100]).result.rows.find((x) => x.id === 'baseMoment')?.Ed ?? 0, 60, 1e-6, 'the moment of the analysis');
  ok(all([20, 0, -100]).status === 'ok' && all([45, 0, -100]).status === 'fail', '60 kN·m pass, 135 fail'); ok(all([0, 20, -100]).status === 'not-checked', 'about the weak axis it is no pass');
  // 30 mm plate: c = 89 mm, at most 378² = 142 900 mm² of it work at 8.889 MPa: 1270 kN
  ok(all([0, 0, -1500]).status === 'fail' && all([1, 0, -1500]).status === 'fail', 'too much on the concrete fails, with a small moment too');
  ok(all([40, 0, 100]).status === 'not-checked', 'uplift with 120 kN·m is no pass');
  ok(all(null, [[40, 0, 100], [0, 0, -1500]]).status === 'fail', 'a combination that fails is told, whatever an earlier one leaves unchecked');
});

await part('base plates', () => {
  const d = { type: 'baseplate', boltClass: '8.8', column: { hc: 200, bc: 200, tf: 15, tw: 9, A: 7808, Wpl: 642500, grade: 'S235' }, plate: { a: 450, b: 400, t: 25, grade: 'S235' },
    concrete: { class: 'C20/25', ar: 0, br: 0, h: 0 }, anchor: { d: 20, n: 4, ec: 75, ea: 50, eb: 80, p: 240 }, weldThroat: 5 };
  const go = (NEd, MEd, MzEd = 0) => JE.checkConnection(d, { NEd, MEd, MzEd }), row = (r, id) => r.rows.find((x) => x.id === id)?.ratio;
  // fjd = 2/3 · 20 / 1.5 = 8.889 MPa; c = 25 √(235 / (3 · 8.889)) = 74.2 mm; plate within c of the column: 348.4² less the two gaps beside the web,
  // 21.6 high and 191 wide together: 121 383 − 4 126 = 117 257 mm² → 1042.3 kN
  near(row(go(1500e3, 5e6), 'concreteBearing'), 1500 / 1042.3, 0.003, 'a small moment does not take the bearing away'); ok(!go(1500e3, 5e6).ok, 'it fails');
  const up = go(-300e3, 120e6);
  ok(!up.checked && up.notes.includes('notChecked.baseTensionMoment'), 'tension with moment is no pass: ' + up.notes); ok(go(-300e3, 0).checked, 'tension alone is checked as before');
  ok(!go(900e3, 5e6).checked && go(900e3, 5e6).notes.includes('notChecked.baseMoment'), 'a moment outside the method is no pass');
  ok(!go(0, 30e6, 30e6).checked && go(0, 30e6, 0).checked, 'nor is one about the weak axis');
  for (const n of ['axial', 'baseMoment', 'baseTensionMoment', 'baseWeakMoment']) ok(has('frame.joint.note.notchecked.' + n.toLowerCase()), 'worded: ' + n);
});

await part('shear connections with an axial force; gauge of a brace', () => {
  const tab = { type: 'sheartab', boltClass: '8.8', d: 20, d0: 22, n: 3, p1: 70, plate: { t: 10, h: 220, e: 50, e1: 40, e2: 50, grade: 'S275', a: 5 }, web: { t: 7.1, e1: 60, e2: 40, grade: 'S275' } };
  const go = (NEd) => JE.checkConnection(tab, { VEd: 50e3, NEd });
  ok(go(0).checked && go(0).ok && go(2e3).checked, 'shear alone passes'); ok(!go(150e3).checked && go(150e3).notes.includes('notChecked.axial'), '150 kN along the beam is no pass');
  const state = (profile, g) => ({ ...st([mem('b', 'brace', profile, [0, 0, 0], [3000, 0, 3000], { material: 'S275' }), mem('c', 'column', 'HEB200', [0, 0, 0], [0, 0, 3000])]), analysis: null });
  const e2 = (profile, braceGauge) => J.jointDesc(state(profile), { id: 'g', type: 'gusset', brace: 'b', support: 'c', end: 'start', params: { boltClass: '8.8', plateGrade: 'S275', boltD: 16, hole: 18, tp: 10, bolts: 2, bracePitch: 60, braceEdge: 40, braceGauge, weld: 6 } }).desc?.e2;
  near(e2('L100x100x10', 60), 40, 1e-9, 'an angle of 100 with its bolts 60 from the heel has 40 to the toe'); near(e2('L100x100x10', 0), 50, 1e-9, 'in the middle: 50');
  near(e2('PL10x100', 10), 40, 1e-9, 'a flat of 100 with its bolts 10 off the middle has 40');
});

await part('combinations', async () => {
  const cs = (...k) => k.map((x, i) => ({ id: x.toUpperCase() + i, name: x + i, kind: x })), gen = (code, list, o) => FC.generateCombos(code, list, o).combos;
  const f = (c, id) => c.factors.find((x) => x.case === id)?.f ?? 0;
  // EN 1990: dead, live, wind to +X and to −X. Two opposite winds must not cancel, and the live load must not hold the roof down
  const en = gen('en', cs('dead', 'live', 'wind', 'wind'));
  ok(en.every((c) => !(f(c, 'WIND2') && f(c, 'WIND3'))), 'one wind at a time');
  ok(en.some((c) => c.limit === 'strength' && f(c, 'DEAD0') === 1 && f(c, 'WIND2') === 1.5 && !f(c, 'LIVE1')), 'uplift: 1.0 G + 1.5 W with no live load');
  ok(en.some((c) => f(c, 'DEAD0') === 1.35 && f(c, 'LIVE1') === 1.5 && Math.abs(f(c, 'WIND3') - 0.9) < 1e-9), 'and 1.35 G + 1.5 Q + 1.5 · 0.6 W is still there');
  for (const code of FC.CODES) { const e = gen(code, cs('dead', 'seismic')).map((c) => f(c, 'SEISMIC1')); ok(e.some((x) => x > 0) && e.some((x) => x < 0), code + ': the earthquake pushes either way'); }
  // ASCE 7 with SDS 1.0, rho 1.3: 1.2 + 0.2 = 1.4 D, 0.9 − 0.2 = 0.7 D, 1.3 E
  const us = gen('asce-aisc', cs('dead', 'seismic'), { SDS: 1, rho: 1.3 });
  for (const D of [1.4, 0.7]) for (const E of [1.3, -1.3]) ok(us.some((c) => Math.abs(f(c, 'DEAD0') - D) < 1e-9 && f(c, 'SEISMIC1') === E), `${D} D and ${E} E`);
  // with too many, what goes first is a combination with some companions left out, never a kind of combination
  const many = FC.generateCombos('en', cs('dead', 'live', 'snow', 'roof', ...Array(12).fill('wind')));
  ok(many.combos.length === 190 && many.warnings.some((w) => w.code === 'too-many') && many.combos.some((c) => c.limit === 'service'), 'more than 190'); ok(has('frame.des.too-many'), 'and it is said');
});

await part('cases made again', async () => {
  const { replaceCases } = await load('frame/frame-concrete.js');
  const x = { cases: [{ id: 'D' }, { id: 'WX1', gen: 'wind', v: 1 }, { id: 'WY1', gen: 'wind' }], combos: [{ id: 'a', name: 'a', factors: [{ case: 'D', f: 1.2 }, { case: 'WX1', f: 1 }] }, { id: 'b', name: 'b', limit: 'strength', factors: [{ case: 'D', f: 0.9 }, { case: 'WY1', f: 1 }] }] };
  const put = replaceCases(x, 'wind', [{ id: 'WX1', gen: 'wind', v: 2 }]);
  ok(x.cases.length === 2 && x.cases[1].v === 2 && x.combos.length === 1 && x.combos[0].factors.length === 2, 'the wind keeps its factor when it is made again');
  ok(put.removed.length === 1 && put.removed[0].name === 'b', 'a combination whose case is gone is taken out and named, not left without its wind');
});

await part('wind made again in the panel', async () => {
  // a box with one floor, wind at 50 and then 70 m/s
  const L = 6000, h = 4000, xy = [[0, 0], [L, 0], [L, L], [0, L]], out = [], btns = {};
  const box = st([...xy.map(([a, b], i) => mem('c' + i, 'column', 'W14x90', [a, b, 0], [a, b, h])), ...xy.map(([a, b], i) => mem('b' + i, 'beam', 'W12x26', [a, b, h], [...xy[(i + 1) % 4], h]))]);
  let A = AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), concrete: { floors: [{ id: 'F1', name: 'F1', z: h, w: 100 }] }, loads: { wind: { V: 50, vUnit: 'ms' }, site: { Ss: 1, S1: 0.3, siteClass: 'C', mp: { periods: [0, 0.2, 1], ordinates: [0.4, 1, 0.3] } } } }), res = null;
  const inputs = {}, ui = { el: (tag, at) => { if (at?.['data-fa-site']) inputs[at['data-fa-site']] = at; return {}; }, t, C: {}, host: { print: (s) => out.push(s), version: () => 1 }, btn: (label, fn) => { btns[label] = fn; return {}; }, current: () => A, change: (l, fn) => { const y = structuredClone(A); fn(y); A = AN.cleanAnalysis(y); }, rerender() {}, result: () => res, stale: () => false, run: () => (res = AN.analyse(box, A)) };
  for (const k of ['sel', 'head', 'field', 'note', 'link', 'table', 'td']) ui[k] = () => ({});
  const panel = (await load('frame/frame-loads-panel.js')).loadsPanel(ui), press = (key) => { panel.blocks(); btns[t(key)](); };
  const shear = () => { ui.run(); return Math.max(...A.combos.filter((c) => c.limit).map((c) => Math.abs(res.sol.results['combo:' + c.id].reacted[0]))); };
  ui.run(); press('frame.ld.w.make'); press('frame.ld.c.make'); const V1 = shear();
  A.loads.wind.V = 70; press('frame.ld.w.make');
  ok(V1 > 1000, 'there is wind'); near(shear() / V1, (70 / 50) ** 2, 0.001, 'the combinations follow V²');
  panel.blocks(); inputs.Ss.onchange({ target: { value: '0.5' } });
  ok(A.loads.site.Ss === 0.5 && !A.loads.site.mp, 'another Ss drops the spectrum looked up for the old one');
});

await part('deflection of the drawn member', () => {
  const xs = [0, 3000, 6000, 9000], ends = [{ node: 'n0', fix: PIN }, { node: 'n3', fix: ROLL }];
  const r = line(xs, ends, udl(xs, 10), { nodes: [{ id: 's1', x: 3000, y: 2000, z: 0 }, { id: 's2', x: 6000, y: 2000, z: 0 }], members: [{ id: 'k1', i: 'n1', j: 's1' }, { id: 'k2', i: 'n2', j: 's2' }] });
  // cut by two secondary beams: 5 w L⁴ / 384 E I = 5 · 10 · 9000⁴ / (384 · 200 000 · 84.9e6) = 50.31 mm; the limit 9000 / 360 = 25 mm
  const D = r.check(US).members[0].defl;
  near(D.value, 50.31, 0.1, 'the whole span'); near(D.ratio, 50.31 / 25, 0.01, 'against L/360');
  near(FP.partResults(new Map([['b', [{ k: 0, s0: 0 }, { k: 1, s0: 3000 }, { k: 2, s0: 6000 }]]]), r.sol, 'combo:V', r.model).get('b').ext.defl.value, 50.31, 0.1, 'the results table says the same');
  // two equal spans, w on both: 0.00541 w L⁴ / E I = 1.306 mm over 4500
  const two = line([0, 4500, 9000], [{ node: 'n0', fix: PIN }, { node: 'n1', fix: ROLL }, { node: 'n2', fix: ROLL }], udl([0, 4500, 9000], 10)).check(US).members[0].defl;
  near(two.value, 1.306, 0.01, 'a continuous beam goes span by span'); near(two.L, 4500, 1e-6, 'over its own span');
  // an overhang of 2 m past a 6 m span, 40 kN at the tip: P a² (L + a) / 3 E I = 40e3 · 2000² · 8000 / (3 · 1.698e13) = 25.13 mm over 2 m
  const over = line([0, 6000, 8000], [{ node: 'n0', fix: PIN }, { node: 'n1', fix: ROLL }], [{ type: 'node', node: 'n2', F: [0, 0, -40e3, 0, 0, 0] }]).check(US).members[1].defl;
  near(over.value, 25.13, 0.05, 'the tip of an overhang'); near(over.L, 2000, 1e-6, 'over the overhang');
  // the load only on the 6 m span, nothing on the part past the support: 5 · 30 · 6000⁴ / (384 E I) = 29.81 mm, whether or not the beam runs on
  const past = (more, on) => line([0, 3000, 6000, 6000 + more], [{ node: 'n0', fix: PIN }, { node: 'n2', fix: ROLL }], udl([0, 3000, 6000, 6000 + more], 30).slice(0, on), { nodes: [{ id: 's', x: 3000, y: 2000, z: 0 }], members: [{ id: 'k', i: 'n1', j: 's' }] }).check(US).members[0].defl;
  near(past(500, 2).value, 29.81, 0.05, 'an unloaded end past the support does not hide the span'); near(past(500, 3).L, 6000, 1e-6, 'nor does a short loaded one');
  near(past(1500, 2).value, 30 * 6000 ** 3 / (24 * 1.698e13) * 1500, 0.05, 'a longer one turns with the support: w L³ / 24 E I · 1500 mm');
});

await part('free ends', () => {
  const xs = [0, 5000], fixed = [{ node: 'n0', fix: RIGID }], m = line(xs, fixed, udl(xs, 6), { f: 1.4 }).check(US).members[0];
  // w L⁴ / 8 E I = 6 · 5000⁴ / (8 · 200 000 · 84.9e6) = 27.61 mm; 5000 / 360 = 13.89 mm
  near(m.defl.value, 27.61, 0.05, 'the tip of a cantilever'); near(m.defl.ratio, 27.61 / 13.89, 0.01, 'against L/360');
  // Cb = 1: Lb 5000 > Lr 4540, Fcr = π² 200 000 / (5000 / 44.5)² · √(1 + 0.078 · 7.607e-4 · 112.4²) = 206.8 MPa, φMn = 0.9 · 206.8 · 547.3e3 = 101.9 kN·m;
  // Mu = 1.4 · 6 · 5² / 2 = 105 kN·m → 1.03
  const b = m.sets[0].checks.find((c) => c.id === 'bending-y');
  near(b.demand / 1e6, 105, 0.01, 'Mu'); near(b.ratio, 1.03, 0.02, 'with Cb = 1 it does not pass');
  ok(line(xs, fixed, udl(xs, 2), { mat: 'S355' }).check(EU).members[0].info.segs[0].C1 === 1, 'EN: C1 = 1');
});

await part('a point where only a load acts braces nothing', () => {
  const ends = (n) => [{ node: 'n0', fix: PIN }, { node: n, fix: ROLL }], P = [0, 0, -30e3, 0, 0, 0];
  const cut = line([0, 4000, 8000], ends('n2'), [{ type: 'node', node: 'n1', F: P }]).check(US), one = line([0, 8000], ends('n1'), [{ type: 'point', member: 'b.1', dir: 'Z', P: -30e3, a: 4000 }]).check(US);
  near(cut.members[0].lb, 8000, 1e-6, 'braced length'); near(cut.max, one.max, 1e-6, 'the same beam, the load put on a point or on the member');
  const held = line([0, 4000, 8000], ends('n2'), [{ type: 'node', node: 'n1', F: P }], { nodes: [{ id: 's', x: 4000, y: 2000, z: 0 }], members: [{ id: 'k', i: 'n1', j: 's' }] }).check(US).members[0];
  near(held.lb, 4000, 1e-6, 'a beam that lands there does');
});

await part('each member its own steel', async () => {
  const xs = [0, 4000], sup = [{ node: 'n0', fix: PIN }, { node: 'n1', fix: ROLL }], by = (mat, d = US) => line(xs, sup, udl(xs, 60), { mat }).check(d).members[0];
  // A36, Mu = 60 · 4² / 8 = 120 kN·m. Lp = 1.76 · 38.4 · √(200 000 / 250) = 1912, Lr about 5270; Mp = 250 · 609.6e3 = 152.4, 0.7 Fy Sx = 95.8 kN·m;
  // Cb = 1.136: Mn = 1.136 (152.4 − 56.6 (4000 − 1912) / (5270 − 1912)) = 133.1, φMn about 120 kN·m
  near(by('A36').sets[0].checks.find((c) => c.id === 'bending-y').ratio, 0.99, 0.02, 'A36, with A992 chosen in the panel');
  ok(by('A36').grade === 'A36' && by('steel').grade === 'A992', 'the chosen grade is for a member that names none');
  ok(by('S355J2', EU).grade === 'S355' && by('A36', EU).why === 'grade-other' && has('frame.des.why.grade-other'), 'EN: S355J2 is S355; A36 is not checked');
  // two members, the first one drawn of concrete: the steel one keeps the E of steel. W8x31, 6 m, 200 kN
  const col = mem('s', 'column', 'W8x31', [0, 0, 0], [0, 0, 6000]), other = mem('k', 'column', 'W14x90', [5000, 0, 0], [5000, 0, 6000]);
  const A = only([{ type: 'node', at: [0, 0, 6000], F: [0, 0, -200e3, 0, 0, 0] }], { concrete: { forms: { W14X90: { b: 300, h: 300, cover: 40 } } } });
  const util = (members) => { const r = AN.analyse(st(members), A); return FD.checkFrame(r.frame.model, r.sol, US).members.find((m) => m.id === 's').util; };
  near(util([col, other]), util([other, col]), 1e-9, 'the order drawn does not matter');
  const u = FD.utilByPart(new Map([['a', [{ k: 0 }, { k: 1 }]], ['b', [{ k: 1 }, { k: 2 }]]]), [{ util: 0.4 }, { util: null }, { util: 1.2 }]);
  ok(u.get('a') === null && u.get('b') === 1.2, 'a member with a piece that was not checked is not colored as passing');
});

await part('a column on a beam; loads with no place', () => {
  const L = 6000, h = 4000, frame = [mem('c1', 'column', 'W14x90', [0, 0, 0], [0, 0, h]), mem('c2', 'column', 'W14x90', [L, 0, 0], [L, 0, h]), mem('g', 'beam', 'W24x76', [0, 0, h], [L, 0, h])];
  const post = mem('p', 'column', 'W14x90', [L / 2, 0, h], [L / 2, 0, 2 * h]), A = only([{ type: 'node', at: [L / 2, 0, 2 * h], F: [0, 0, -200e3, 0, 0, 0] }]);
  const { frame: F, sol } = AN.analyse(st([...frame, post]), A), k = F.model.nodes.findIndex((n) => n.x === 0 && n.z === 0);
  near(sol.results['combo:S'].reactions[6 * k + 2] / 1e3, 100, 0.01, 'each base takes half of the 200 kN on the post');
  // both ends of the beam fixed: P L / 8 = 150 kN·m; both pinned: P L / 4 = 300
  const M = FP.partResults(F.parts, sol, 'combo:S', F.model).get('g').ext.My.abs / 1e6; ok(M > 150 && M < 300, 'and the beam bends: ' + M);
  ok(F.warnings.some((w) => w.code === 'column-on-beam' && w.id === 'p') && has('frame.warn.column-on-beam'), 'it is said');
  ok(AN.frameOf(st([...frame, post], { connections: [{ id: 'j', type: 'baseplate', column: 'p', params: {} }] }), A).model.supports.length === 3, 'one with a base plate is a base');
  ok(AN.frameOf(st([...frame, mem('t', 'beam', 'W12x26', [0, 0, 0], [L, 0, 0])]), A).model.supports.length === 2, 'a tie beam between two bases leaves them');
  const beam = mem('v', 'beam', 'W12x26', [0, 0, 0], [6000, 0, 0]), held = (x, fix) => ({ at: [x, 0, 0], fix: fix.map(Boolean) });
  const r = AN.analyse(st([beam]), only([{ type: 'point', member: 'v', dir: 'Z', P: -1000, a: 7000 }, { type: 'node', at: [0, 0, 999], F: [0, 0, -1, 0, 0, 0] }, { type: 'udl', member: 'gone', dir: 'Z', w: -1 }, { type: 'udl', member: 'v', dir: 'Z', w: -1 }], { supports: [held(0, PIN), held(6000, ROLL), held(9999, RIGID)] }));
  const codes = r.frame.warnings.map((w) => w.code);
  ok(codes.filter((c) => c === 'load-lost').length === 3 && codes.includes('support-lost'), 'a load past the end, one in the air, one on a member that is gone and a support in the air are said: ' + codes);
  near(r.sol.results['case:D'].applied[2], -6000, 1e-6, 'what lies on the member is applied');
});

await part('one call for a whole frame', async () => {
  const P = await load('frame/frame-part.js'), SH = await import(pathToFileURL(path.join(ROOT, 'lib/shapes/sections.js')).href);
  // two posts and a beam; the beam an angle, which the member checks do not know
  const go = (beam) => P.checkThisFrame({ members: [{ id: 'p1', a: [0, 0, 0], b: [0, 0, 2000], section: 'HSS4X4X1/4' }, { id: 'p2', a: [2000, 0, 0], b: [2000, 0, 2000], section: 'HSS4X4X1/4' }, { id: 'b', a: [0, 0, 2000], b: [2000, 0, 2000], section: beam }],
    supports: [0, 2000].map((x) => ({ at: [x, 0, 0], fix: 'fixed' })), equipment: [{ id: 'q', mass: 100, cg: [1000, 0, 2200], mounts: [[500, 0, 2000], [1500, 0, 2000]] }] }, { findSection: SH.findSection, outline: SH.outline }, { code: 'asce-aisc' }).summary;
  ok(go('HSS4X4X1/4').pass, 'all checked: it passes'); const s = go('L4X4X1/4'); ok(s.memberNotChecked > 0 && !s.pass, 'a member not checked: no pass, ' + s.memberNotChecked);
});

await part('the moment under a point load', () => {
  const r = line([0, 6000], [{ node: 'n0', fix: PIN }, { node: 'n1', fix: ROLL }], [{ type: 'point', member: 'b.1', dir: 'Z', P: -1e5, a: 225 }]), e = FS.memberExtremes(r.sol.prep, r.sol.results['case:D'], 0);
  near(e.My.max, 1e5 * 225 * 5775 / 6000, 1, 'P a b / L, between two stations'); near(e.Vz.abs, 1e5 * 5775 / 6000, 1, 'P b / L');
});

await part('formulas', async () => {
  const EN = await load('frame/frame-design-en.js'), H = await load('frame/frame-design-hollow.js'), W = await load('frame/wind-asce7.js'), FW = await load('frame/frame-weld.js');
  const k = (cls) => { const q = EN.interaction({ NEd: 5e5, My: 5e7, Mz: 0 }, { NRk: 1.7e6, MyRk: 2e8, MzRk: 5e7 }, { chiY: 0.9, chiZ: 0.6, lamY: 0.5, lamZ: 1 }, { chiLT: 1 }, { y: 0.95, z: 0.95, LT: 0.95 }, cls, { gammaM0: 1, gammaM1: 1 }, true); return q.kzy / q.kyy; };
  near(k(3), 0.8, 1e-9, 'kzy of a class 3 member that cannot twist'); near(k(2), 0.6, 1e-9, 'class 2');
  // a square tube 200 × 10: Aw = 2 (200 − 3 · 10) 10 = 3400 mm², 0.9 · 0.6 · 345 · 3400 = 633.4 kN
  const v = H.AISC.shear(H.props({ kind: 'RHS', h: 200, b: 200, t: 10, ro: 20 }, { A: 7600, Iy: 4.5e7, Iz: 4.5e7, J: 7e7 }), 345, 200000);
  near(v.z.phiVn / 1e3, 633.4, 0.1, 'shear of a tube'); near(v.y.phiVn / 1e3, 633.4, 0.1, 'the same across');
  const T = [0, -10000, 10000].map((base) => W.windStories({ V: 50, exposure: 'C', floors: [4000, 8000, 12000].map((z, i) => ({ id: i, z: base + z })), base, B: 10000, L: 10000 }).total);
  near(T[1], T[0], 1e-6, 'the same wind on a model drawn 10 m lower'); near(T[2], T[0], 1e-6, 'or higher');
  // 746 N/mm in the fillet on each face: the 5.842 mm web takes 2 · 746 against 0.75 · 0.6 · 450 · 5.842 = 1183 N/mm → 1.26
  const web = FW.perimeterSegments({ kind: 'I', ...W12 }, 5.842).find((s) => s.t === W12.tw), base = (s) => FW.segmentChecks(s, { qx: 0, qy: 0, qz: 746 }, FW.cleanWeldSettings({ code: 'asce-aisc' }), { fu: 450, fy: 345 }).find((c) => c.id === 'base-shear').ratio;
  near(base(web), 2 * 746 / 1183, 0.002, 'two fillets share the web'); near(base({ ...web, pair: undefined }), 746 / 1183, 0.002, 'a single one has all of it');
});

await part('what breaks first, second order', async () => {
  const BF = await load('frame/frame-breakit.js'), B = await load('study/breakit.js');
  const { frame: F } = AN.analyse(st([mem('c', 'column', 'W8x31', [0, 0, 0], [0, 0, 5000])]), only([{ type: 'node', at: [0, 0, 5000], F: [8000, 0, -3e5, 0, 0, 0] }]));
  const so = FD.checkFrame(F.model, FS.solveFrame(F.model, { secondOrder: true }), US), b = await BF.breakFrame(F.model, US, { B, secondOrder: true }), first = await BF.breakFrame(F.model, US, { B });
  near(b.combo.util, so.max, 1e-9, 'it finds what the checks of a second-order run say'); ok(b.reserve.factor < 0.95 * first.reserve.factor, 'and less in reserve than to first order');
  ok(FD.designTables(so, t)[0].rows.some((x) => /^Second order/.test(x[1])), 'the report says second order');
});

await part('concrete members', async () => {
  const RD = await load('frame/rc-design.js'), AC = await load('frame/rc-aci318.js'), Ig = 400 ** 4 / 12, rc = { fc: 28, k: 1, betaDns: 0.6 };
  // equal end moments bend a column in one curve: k ℓu / r = 3600 / 120 = 30 is over 34 − 12 = 22; bent in two curves the limit is 40
  const mg = (Ms, L) => RD.magnifyNonSway({ Ms, Pu: 1e6, dim: 400, Ig, L, rc });
  ok(mg([1e8, 1e8, 1e8], 3600).slender && mg([1e8, 1e8, 1e8], 3600).limit === 22, 'single curvature: 22'); ok(!mg([1e8, 0, -1e8], 4200).slender, 'double curvature: 40');
  const run = (b, h, bars, len, F, vertical, extra = {}) => {
    const { model } = FM.cleanFrame({ format: FM.FORMAT, version: FM.VERSION, nodes: [{ id: 'a', x: 0, y: 0, z: 0 }, vertical ? { id: 'b', x: 0, y: 0, z: len } : { id: 'b', x: len, y: 0, z: 0 }], materials: [{ id: 'c', E: 24870, G: 10362, rho: 0 }],
      sections: [{ id: 'B', name: 'c', A: b * h, Iy: b * h ** 3 / 12, Iz: h * b ** 3 / 12, J: 3e9 }], members: [{ id: 'm', i: 'a', j: 'b', section: 'B', material: 'c' }], supports: [{ node: 'a', fix: RIGID }], cases: [{ id: 'D', loads: [{ type: 'node', node: 'b', F }] }], combos: [{ id: 'U', limit: 'strength', factors: [{ case: 'D', f: 1 }] }] });
    return RD.checkRcFrame(model, FS.solveFrame(model), { code: 'aci318', fc: 28, fy: 420, fyt: 420, ...extra, sections: { B: { b, h, bars, ties: { Av: 157, s: 150 } } } }).members[0];
  };
  // a beam pulled with 1000 kN: φ fy Ast = 0.9 · 420 · 1570 = 593.5 kN → 1.685
  const bars = [[-90, 190], [90, 190], [-90, -190], [90, -190]].map(([y, z]) => ({ y, z, A: 392.5 })), tie = run(300, 500, bars, 4000, [1000e3, 0, 0, 0, 0, 0]);
  near(tie.util, 1.685, 0.001, 'a beam in tension'); ok(run(300, 500, bars, 4000, [300e3, 0, 0, 0, 60e6, 0]).util > 300 / 593.5 + 0.1, 'worse with a moment');
  // a column of 6 m, 1800 kN: Pc = π² (0.4 · 24 870 · 2.133e9 / 1.6) / 6000² = 3636 kN, δ = 1 / (1 − 1800 / (0.75 · 3636)) = 2.94 > 1.4
  const cage = [-140, 0, 140].flatMap((y) => [-140, 0, 140].filter((z) => y || z).map((z) => ({ y, z, A: 510 }))), c = run(400, 400, cage, 6000, [0, 0, -1.8e6, 0, 60e6, 0], true, { sway: false, k: 1 }).sets[0].checks.find((x) => x.id === 'rc-second-order');
  ok(c && Math.abs(c.demand - 2.94) < 0.02 && c.ratio > 1 && has('frame.rc.check.rc-second-order'), 'a moment that grows 2.9 times is over 1.4: ' + c?.demand);
  // d 540, b 300: a = 3000 · 420 / 7140 = 176.5, c = 207.6, εt = 0.0048 < 0.0021 + 0.003; 2000 mm²: 0.0087
  const at = (As) => AC.beamFlexure({ b: 300, h: 600, layers: [{ d: 540, As }], fc: 28, fy: 420 }).ductile; ok(!at(3000) && at(2000), 'tension-controlled (9.3.3.1)');
});

await part('slab layers', async () => {
  const PM = await load('frame/plate-mesh.js'), SD = await load('frame/slab-design.js'), a = 4000, b = (d, s) => ({ d, s });
  const json = { format: FM.FORMAT, version: FM.VERSION, nodes: [], materials: [{ id: 'c', E: 24870, G: 10362, rho: 0 }], sections: [], members: [], supports: [], cases: [], combos: [] };
  PM.slabPlates(json, { id: 's', outline: [[0, 0], [a, 0], [a, a], [0, a]], z: 0, t: 200, material: 'c', size: 500 });
  json.supports = json.nodes.filter((p) => p.y < 1).map((p) => ({ node: p.id, fix: RIGID }));
  json.cases = [{ id: 'q', kind: 'live', loads: json.plates.map((p) => ({ type: 'area', plate: p.id, dir: 'Z', p: -0.012 })) }]; json.combos = [{ id: 'U', factors: [{ case: 'q', f: 1 }], limit: 'strength' }];
  const { model } = FM.cleanFrame(json), sol = FS.solveFrame(model), go = (fy) => SD.slabDesign(model, sol, { h: 200, cover: 25, fc: 28, fy, bottomX: b(10, 200), bottomY: b(10, 200), topX: b(25, 200), topY: b(16, 100) }).max;
  near(go(420).ty.d, 200 - 25 - 25 - 8, 1e-9, 'the top y bars lie inside the 25 mm top x bars'); near(go(550).bx.min, 0.0018 * 1000 * 200, 1e-9, 'least steel 0.0018 for fy 550 too');
});

await part('ground motion', async () => {
  const { DYN } = await load('fem/frame-dyn.js');
  const { frame: F } = AN.analyse(st([mem('c1', 'column', 'W12x26', [0, 0, 0], [0, 0, 3000]), mem('c2', 'column', 'W12x26', [6000, 0, 0], [6000, 0, 3000]), mem('b1', 'beam', 'W14x90', [0, 0, 3000], [3000, 0, 3000]), mem('b2', 'beam', 'W14x90', [3000, 0, 3000], [6000, 0, 3000])]), only([]));
  const f = F.model, k = f.nodes.findIndex((n) => Math.abs(n.x - 3000) < 1), m = DYN.modal(f, { n: 8, masses: [{ node: k, m: [5, 5, 5] }] });
  const go = (method) => DYN.timeHistory(m, f, { record: DYN.syntheticMotion('sine', { amp: 3, f: 5, cycles: 5 }), unit: 'ms2', dir: 'Z', method, damping: { kind: 'modal', xi: 0.05 }, nModes: 8 }).series.roof.peak.value, a = go('modal');
  ok(a > 0.01, 'a vertical motion moves the top up and down: ' + a); near(go('direct'), a, 0.15 * a, 'the same by direct integration');
  ok(!/process\.env/.test(fs.readFileSync(path.join(APP, 'fem/frame-push.js'), 'utf8')), 'no Node-only name is left in the pushover');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
