#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-connection-forces.mjs — moments and axial forces on connections, base plates, the gauge of a brace, two fillets on one plate, against hand calculations.
 * No browser, invented models only.
 *   node bin/test-detailcraft-connection-forces.mjs [--build dev]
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
const AN = await load('analysis.js');
const JE = await load('frame/frame-joint-en.js'), J = await load('joint-check.js');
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
const W12 = { d: 310, bf: 165, tw: 5.842, tf: 9.652, r: 7.6 };       // W12x26: Ix 204 in4 = 84.9e6 mm4, Zx 37.2 in3 = 609.6e3 mm3, Sx 33.4 in3 = 547.3e3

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
  for (const n of ['axial', 'baseMoment', 'baseTensionMoment', 'baseWeakMoment', 'baseUplift']) ok(has('frame.joint.note.notchecked.' + n.toLowerCase()), 'worded: ' + n);
});

await part('base plate in uplift', () => {
  const d = (t, o = {}) => ({ type: 'baseplate', boltClass: '8.8', column: { hc: 200, bc: 200, tf: 15, tw: 9, A: 7808, Wpl: 642500, grade: 'S235' }, plate: { a: 450, b: 400, t, grade: 'S235' },
    concrete: { class: 'C20/25', ar: 0, br: 0, h: 0 }, anchor: { d: 20, n: 4, ec: 75, ea: 50, eb: 50, p: 300 }, weldThroat: 8 / Math.SQRT2, ...o });
  const go = (t, NEd, MEd = 0, o) => JE.checkConnection(d(t, o), { NEd, MEd }), row = (r, id) => r.rows.find((x) => x.id === id);
  // m = 75 - 0.8 * 8 = 68.6 mm; leff = half the width = 200 mm (the others are 218 or more); one side 2 * 200 t² * 235 / (4 * 68.6) = 342.6 t² N:
  // 12.3, 34.3 and 214.1 kN, twice that for the two. The four anchors: 4 * 0.9 * 245 * 800 / 1.25 = 564.5 kN whatever the plate
  for (const [t, Rd] of [[6, 24.7], [10, 68.5], [25, 428.2]]) {
    const r = go(t, -150e3), p = row(r, 'basePlateUplift');
    near(p?.Rd ?? 0, Rd, 0.1, `a plate of ${t} in uplift`); near(row(r, 'anchorTension').Rd, 564.5, 0.1, 'and its anchors');
    ok(r.checked && r.governing.id === 'basePlateUplift' && r.ok === (t === 25), `150 kN on a plate of ${t}: ${r.governing.ratio}`);
  }
  ok(go(25, -150e3).notes.includes('baseUpliftOnly') && has('frame.joint.note.baseupliftonly') && has('frame.joint.row.baseplateuplift'), 'what is left out is said');
  const near0 = go(25, -150e3, 0, { weldThroat: 70 });      // the weld reaches the anchors: no lever arm
  ok(!near0.checked && near0.notes.includes('notChecked.baseUplift'), 'anchors at the weld are no pass');
  ok(!go(10, -150e3, 10e6).ok && !go(25, -150e3, 10e6).checked, 'with a moment too: a plate that fails is told, one that does not is still no pass');
  // compression and moment as before
  for (const [N, M, id] of [[300e3, 0, 'concreteBearing'], [0, 30e6, 'baseMoment'], [0, 0, 'concreteBearing']]) ok(!row(go(25, N, M), 'basePlateUplift') && row(go(25, N, M), id) && !go(25, N, M).notes.includes('baseUpliftOnly'), 'no uplift row: ' + id);
  near(row(go(25, 300e3), 'concreteBearing').Rd, 1042.3, 1, 'the bearing'); near(row(go(25, 0, 30e6), 'baseMoment').Rd, 67.4, 0.1, 'the moment');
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

await part('two fillets on one plate', async () => {
  const FW = await load('frame/frame-weld.js');
  // 746 N/mm in the fillet on each face: the 5.842 mm web takes 2 · 746 against 0.75 · 0.6 · 450 · 5.842 = 1183 N/mm → 1.26
  const web = FW.perimeterSegments({ kind: 'I', ...W12 }, 5.842).find((s) => s.t === W12.tw), base = (s) => FW.segmentChecks(s, { qx: 0, qy: 0, qz: 746 }, FW.cleanWeldSettings({ code: 'asce-aisc' }), { fu: 450, fy: 345 }).find((c) => c.id === 'base-shear').ratio;
  near(base(web), 2 * 746 / 1183, 0.002, 'two fillets share the web'); near(base({ ...web, pair: undefined }), 746 / 1183, 0.002, 'a single one has all of it');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
