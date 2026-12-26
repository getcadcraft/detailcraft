#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-drawn-members.mjs — deflection and braced length of a drawn member, free ends, each member's own steel, tubes, kzy, against hand calculations.
 * No browser, invented models only.
 *   node bin/test-detailcraft-drawn-members.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init, has } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const AN = await load('analysis.js'), FM = await load('frame/frame-model.js'), FS = await load('frame/frame-solve.js'), FP = await load('frame/frame-panel.js');
const FD = await load('frame/frame-design.js');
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
  const held = line([0, 4000, 8000], [...ends('n2'), { node: 's', fix: RIGID }], [{ type: 'node', node: 'n1', F: P }], { nodes: [{ id: 's', x: 4000, y: 2000, z: 0 }], members: [{ id: 'k', i: 'n1', j: 's' }] }).check(US).members[0];
  near(held.lb, 4000, 1e-6, 'a beam that lands there and is held itself does');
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

await part('one call for a whole frame', async () => {
  const P = await load('frame/frame-part.js'), SH = await import(pathToFileURL(path.join(ROOT, 'lib/shapes/sections.js')).href);
  // two posts and a beam; the beam an angle, which the member checks do not know
  const go = (beam) => P.checkThisFrame({ members: [{ id: 'p1', a: [0, 0, 0], b: [0, 0, 2000], section: 'HSS4X4X1/4' }, { id: 'p2', a: [2000, 0, 0], b: [2000, 0, 2000], section: 'HSS4X4X1/4' }, { id: 'b', a: [0, 0, 2000], b: [2000, 0, 2000], section: beam }],
    supports: [0, 2000].map((x) => ({ at: [x, 0, 0], fix: 'fixed' })), equipment: [{ id: 'q', mass: 100, cg: [1000, 0, 2200], mounts: [[500, 0, 2000], [1500, 0, 2000]] }] }, { findSection: SH.findSection, outline: SH.outline }, { code: 'asce-aisc' }).summary;
  ok(go('HSS4X4X1/4').pass, 'all checked: it passes'); const s = go('L4X4X1/4'); ok(s.memberNotChecked > 0 && !s.pass, 'a member not checked: no pass, ' + s.memberNotChecked);
});

await part('formulas', async () => {
  const EN = await load('frame/frame-design-en.js'), H = await load('frame/frame-design-hollow.js');
  const k = (cls) => { const q = EN.interaction({ NEd: 5e5, My: 5e7, Mz: 0 }, { NRk: 1.7e6, MyRk: 2e8, MzRk: 5e7 }, { chiY: 0.9, chiZ: 0.6, lamY: 0.5, lamZ: 1 }, { chiLT: 1 }, { y: 0.95, z: 0.95, LT: 0.95 }, cls, { gammaM0: 1, gammaM1: 1 }, true); return q.kzy / q.kyy; };
  near(k(3), 0.8, 1e-9, 'kzy of a class 3 member that cannot twist'); near(k(2), 0.6, 1e-9, 'class 2');
  // a square tube 200 × 10: Aw = 2 (200 − 3 · 10) 10 = 3400 mm², 0.9 · 0.6 · 345 · 3400 = 633.4 kN
  const v = H.AISC.shear(H.props({ kind: 'RHS', h: 200, b: 200, t: 10, ro: 20 }, { A: 7600, Iy: 4.5e7, Iz: 4.5e7, J: 7e7 }), 345, 200000);
  near(v.z.phiVn / 1e3, 633.4, 0.1, 'shear of a tube'); near(v.y.phiVn / 1e3, 633.4, 0.1, 'the same across');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
