#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-member-limits.mjs — buckling lengths by direction, ends free to sway, and no percentage where the main force was not checked, against hand
 * calculations. No browser, invented models only.
 *   node bin/test-detailcraft-member-limits.mjs [--build dev]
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
const AN = await load('analysis.js');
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
const US = { code: 'asce-aisc', grade: 'A992' }, EU = { code: 'en', grade: 'S355' }, TOP = [1, 1, 0, 0, 0, 0].map(Boolean), ALL = [1, 1, 1, 1, 1, 1].map(Boolean);
const run = (members, loads, supports = []) => AN.analyse(st(members), only(loads, { supports }));
/** The checks of the drawn member 'c', one row per piece. */
const check = (members, loads, supports, d = US) => { const r = run(members, loads, supports); return FD.checkFrame(r.frame.model, r.sol, d).members.filter((m) => m.id.split('.')[0] === 'c'); };
const col = (profile, h, o) => mem('c', 'column', profile, [0, 0, 0], [0, 0, h], o), down = (z, kN, more = [0, 0, 0]) => ({ type: 'node', at: [0, 0, z], F: [0, 0, -kN * 1e3, ...more] });
const top = (h) => ({ at: [0, 0, h], fix: TOP });
/** A strut at mid height along x or y, its far end fixed. */
const strut = { x: mem('sx', 'beam', 'W8X31', [0, 0, 4500], [3000, 0, 4500]), y: mem('sy', 'beam', 'W8X31', [0, 0, 4500], [0, 3000, 4500]) }, far = { x: { at: [3000, 0, 4500], fix: ALL }, y: { at: [0, 3000, 4500], fix: ALL } };
const row = (m, id) => m.sets[0].checks.find((c) => c.id === id);

// W12x50: A 9419 mm2 (14.6 in2), rx 131.6 mm (5.18 in), ry 49.8 mm (1.96 in), Fy 345
await part('a column held at mid height', () => {
  const held = (...ways) => check([col('W12X50', 9000), ...ways.map((w) => strut[w])], [down(9000, 900)], [top(9000), ...ways.map((w) => far[w])]);
  // held along x, the depth of the column: the weak axis keeps 9 m. KL/r = 180.7, Fe = 60.4, Fcr = 0.877 Fe = 53.0, phi Pn = 449 kN: 900 / 449 = 2.0
  for (const m of held('x')) { ok(m.status === 'fail' && m.Lcy === 4500 && m.Lcz === 9000, 'held in depth only: ' + m.status + ' ' + m.Lcz); near(row(m, 'compression').capacity / 1e3, 449, 5, 'phi Pn over 9 m'); }
  // held along y: weak 4500 / 49.8 = 90.4, strong 9000 / 131.6 = 68.4. Fe = 241.7, Fcr = 0.658^1.427 Fy = 189.8, phi Pn = 1609 kN: 0.56
  for (const m of [...held('y'), ...held('x', 'y')]) { ok(m.status === 'ok' && m.Lcz === 4500 && m.util < 0.6, 'held sideways: ' + m.status + ' ' + m.util); near(row(m, 'compression').capacity / 1e3, 1609, 15, 'phi Pn over 4.5 m'); }
  ok(held('y')[0].Lcy === 9000 && held('x', 'y')[0].Lcy === 4500, 'the strong axis goes by its own points');
  // the same strut with nothing at its far end holds nothing
  ok(check([col('W12X50', 9000), strut.y], [down(9000, 900)], [top(9000)])[0].Lcz === 9000, 'a loose stub does not hold');
});

await part('a column drawn in two pieces', () => {
  const two = (...ways) => check([mem('c', 'column', 'W12X50', [0, 0, 0], [0, 0, 4500]), mem('d', 'column', 'W12X50', [0, 0, 4500], [0, 0, 9000]), ...ways.map((w) => strut[w])], [down(9000, 900)], [top(9000), ...ways.map((w) => far[w])])[0];
  ok(two().status === 'partial' && two().partial.includes('spliced-length'), 'nothing holds the joint: ' + two().status);
  ok(two('x').partial.includes('spliced-length') && two('x', 'y').status === 'ok', 'held one way it is still partly checked, both ways it is not');
});

await part('an end free to sway', () => {
  // 9 m, K = 2: KL/r = 361, Fe = 15.1, phi Pn = 112 kN. With K = 1, 449 kN: 300 / 449 = 0.67, which is no answer
  const m = check([col('W12X50', 9000)], [down(9000, 300)])[0];
  ok(m.util === null && m.why === 'free-end-k', '300 kN: ' + m.util + ' ' + m.why);
  const k2 = check([col('W12X50', 9000)], [down(9000, 300)], [], { ...US, ky: 2, kz: 2 })[0];
  ok(k2.status === 'fail', 'with K = 2 it fails'); near(k2.util, 300 / 112, 0.05, 'by this much');
  const low = check([col('W12X50', 9000)], [down(9000, 60)])[0], low2 = check([col('W12X50', 9000)], [down(9000, 60)], [], { ...US, ky: 2, kz: 2 })[0];
  ok(low.status === 'partial' && low.partial.join() === 'free-end-k' && low2.status === 'ok', '60 kN passes either way: partly checked with K = 1, whole with K = 2');
  // the end of a column over its beams, with next to nothing on it (0.1 kN)
  ok(check([col('W12X50', 4650), strut.x, strut.y], [down(4650, 0.1)], [far.x, far.y]).every((q) => q.status === 'ok'), 'a short end over the top beams is not partly checked for its own weight');
  // a strut half way up, along x: sideways the whole 9 m is free, not its upper half
  const half = check([col('W12X50', 9000), strut.x], [down(9000, 300)], [far.x]);
  ok(half.every((q) => q.why === 'free-end-k'), 'held one way at mid height: ' + half.map((q) => q.why ?? q.util));
});

await part('a force that has no check', () => {
  // J = 1.71 in4 = 0.712e6 mm4, tf = 16.3 mm: T t / J = 50e6 * 16.3 / 0.712e6 = 1145 MPa, over 0.6 Fy = 207
  const twist = (kNm) => check([col('W12X50', 4000)], [down(4000, 0, [0, 0, kNm * 1e6])])[0], big = twist(50);
  ok(big.util === null && big.why === 'torsion', '50 kN.m of torsion: ' + big.util);
  ok(twist(0.005).status === 'ok', '0.005 kN.m, 0.05 % of the yield in shear, is of no account');
  // 0.5 kN.m is 11 MPa, 5.5 %, beside a beam bent to about a half
  const arm = check([mem('c', 'beam', 'W12X50', [0, 0, 0], [4000, 0, 0])], [{ type: 'node', at: [4000, 0, 0], F: [0, 0, -40e3, 0.5e6, 0, 0] }], [{ at: [0, 0, 0], fix: ALL }])[0];
  ok(arm.status === 'partial' && arm.partial.join() === 'torsion' && arm.util > 0.3, 'a small one beside bending: ' + arm.status + ' ' + arm.partial);
  // HSS12x12x1/4: b / t = 48.5 over 1.40 sqrt(E / Fy) = 33.7; IPE400 in S355: the web is class 4 in compression
  const us = check([col('HSS12X12X1/4', 12000)], [down(12000, 16)])[0], eu = check([col('IPE400', 12000, { material: 'S355' })], [down(12000, 16)], [], EU)[0];
  ok(us.util === null && us.why === 'slender-compression', 'HSS12x12x1/4: ' + us.util); ok(eu.util === null && eu.why === 'class-4', 'IPE400: ' + eu.util);
  // W16x26: h / tw = 56.8 over 35.9, a slender web, which E7 judges. Held at the top: KL/ry = 12000 / 28.4 = 423, Fe = 11.0, Fcr = 0.877 Fe = 9.7: at so low a stress the whole area works
  // (56.8 under 35.9 sqrt(345 / 9.7) = 214), phi Pn = 0.9 x 9.7 x 4959 = 43 kN: 16 / 43 = 0.37
  const thin = check([col('W16X26', 12000)], [down(12000, 16)], [top(12000)])[0]; ok(thin.status === 'ok', 'W16x26: ' + thin.status); near(row(thin, 'compression').capacity / 1e3, 43, 1, 'phi Pn of W16x26');
  for (const w of ['torsion', 'free-end-k', 'spliced-length']) ok(has('frame.des.why.' + w), 'words for ' + w);
});

await part('what the report and the other tools say', async () => {
  const r = run([col('W12X50', 9000), strut.x], [down(9000, 900)], [top(9000), far.x]), res = FD.checkFrame(r.frame.model, r.sol, US);
  ok(FD.designTables(res, t)[1].rows.find((q) => q[0] === 'c.1')[7] === '4500 / 9000', 'the report shows the lengths used');
  const tw = run([col('W12X50', 4000)], [down(4000, 0, [0, 0, 50e6])]), cells = FD.designTables(FD.checkFrame(tw.frame.model, tw.sol, US), t)[1].rows[0];
  ok(cells[3] === '' && /Torsion of 50 kN/.test(cells[5]), 'no percentage, and the reason: ' + cells[5]);
  const BF = await load('frame/frame-breakit.js'), B = await load('study/breakit.js'), free = run([col('W12X50', 9000)], [down(9000, 60)]);
  const b = await BF.breakFrame(free.frame.model, US, { B });
  ok(b.findings.find((f) => f.kind === 'member').status === 'partial' && b.counts.partial === 1, 'what breaks first says that the weakest was partly checked');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
