#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-load-combos.mjs — load combinations: one wind at a time, uplift, the earthquake both ways, cases made again, wind heights, against hand calculations.
 * No browser, invented models only.
 *   node bin/test-detailcraft-load-combos.mjs [--build dev]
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
const FC = await load('frame/frame-combos.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name} threw: ${e.stack.split('\n').slice(0, 2).join(' | ')}`); } };

const mem = (id, type, profile, start, end, o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material: 'A992', ...o });
const st = (members, o = {}) => ({ name: 't', members, connections: [], profiles: [], plates: [], ...o });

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

await part('Eurocode: what helps is left out', async () => {
  const list = (...k) => k.map((kind, i) => ({ id: kind[0].toUpperCase() + i, name: kind + i, kind })), f = (c, id) => c.factors.find((x) => x.case === id)?.f ?? 0;
  const strength = (cases, o) => FC.generateCombos('en', cases, o).combos.filter((c) => c.limit === 'strength');
  // kN at one support, up positive: dead -20, live -8 and +10 (the next span), wind +30 or -30. The live load of -8 must stay out: 1.5 · 30 + 1.5 · 0.7 · 10 - 20 = 35.5
  const at = { D0: -20, L1: -8, L2: 10, W3: 30, W4: -30 }, sum = (c) => c.factors.reduce((s, x) => s + x.f * at[x.case], 0);
  const one = strength(list('dead', 'live', 'live', 'wind')), two = strength(list('dead', 'live', 'live', 'wind', 'wind'));
  near(Math.max(...one.map(sum)), 35.5, 1e-9, 'the largest uplift'); near(Math.max(...two.map(sum)), 35.5, 1e-9, 'with the opposite wind too');
  near(Math.min(...two.map(sum)), -1.35 * 20 - 1.5 * 30 - 1.05 * 8, 1e-9, 'and the largest push down, without the live load that lifts');
  ok(two.every((c) => !(f(c, 'W3') && f(c, 'W4'))), 'opposite winds never together');
  ok(two.some((c) => f(c, 'L1') === 1.05 && f(c, 'L2') === 1.05 && f(c, 'W3') === 1.5) && two.some((c) => c.factors.length === 2 && f(c, 'D0') === 1 && f(c, 'W3') === 1.5), 'all of them, and none, are still there');
  // snow lifts, live holds: each kind on its own, not the two together
  ok(strength(list('dead', 'live', 'snow', 'wind')).some((c) => !f(c, 'L1') && f(c, 'S2') === 0.75 && f(c, 'W3') === 1.5), 'the snow without the live load');
  // more than are kept: each wind alone on the dead load, and with everything beside it, stay
  const w = Array.from({ length: 12 }, (_, i) => 'W' + (i + 4)), many = strength(list('dead', 'live', 'live', 'snow', ...Array(12).fill('wind')));
  ok(w.every((id) => many.some((c) => c.factors.length === 2 && f(c, 'D0') === 1 && f(c, id) === 1.5) && many.some((c) => c.factors.length === 5 && f(c, 'D0') === 1.35 && f(c, id) === 1.5)), 'the plain ones are kept');
  // a building with four winds has more than are kept: whichever wind lifts, its uplift is not among those left out
  const full = list('dead', 'live', 'live', 'snow', 'roof', 'wind', 'wind', 'wind', 'wind'), kept = strength(full);
  for (const id of ['W5', 'W6', 'W7', 'W8']) near(Math.max(...kept.map((c) => c.factors.reduce((s, x) => s + x.f * ({ D0: -20, L1: -8, L2: 10, S3: -5, R4: -6, [id]: 30 }[x.case] || 0), 0))), 35.5, 1e-9, 'uplift of a full building, ' + id);
});

await part('ASCE 7-16: the number of each combination', async () => {
  const cs = ['dead', 'live', 'snow', 'wind', 'seismic'].map((kind) => ({ id: kind === 'seismic' ? 'E' : kind[0].toUpperCase(), name: kind, kind })), { asce7Combos } = await load('frame/combos-asce7.js');
  const f = (c, id) => c.factors.find((x) => x.case === id)?.f ?? 0;
  const is = (list, D, id, v, re, m) => { const got = list.filter((c) => Math.abs(f(c, 'D') - D) < 1e-9 && f(c, id) === v); ok(got.length && got.every((c) => re.test(c.clause)), m + ': ' + got.map((c) => c.clause)); };
  for (const list of [FC.generateCombos('asce-aisc', cs, { service: false }).combos, asce7Combos(cs, { method: 'lrfd' }).combos]) {
    is(list, 0.9, 'W', 1, /2\.3\.1 \(5\)/, '0.9 D + W'); is(list, 1.2, 'E', 1, /2\.3\.6 \(6\)/, '1.2 D + E + L + 0.2 S'); is(list, 0.9, 'E', 1, /2\.3\.6 \(7\)/, '0.9 D + E');
  }
  const asd = asce7Combos(cs, { method: 'asd' }).combos;
  is(asd, 1, 'W', 0.45, /2\.4\.1 \(6\)/, 'D + 0.75 L + 0.45 W'); is(asd, 1, 'E', 0.7, /2\.4\.5 \(8\)/, 'D + 0.7 E'); is(asd, 1, 'E', 0.525, /2\.4\.5 \(9\)/, 'D + 0.525 E'); is(asd, 0.6, 'E', 0.7, /2\.4\.5 \(10\)/, '0.6 D + 0.7 E');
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

await part('wind height', async () => {
  const W = await load('frame/wind-asce7.js');
  const T = [0, -10000, 10000].map((base) => W.windStories({ V: 50, exposure: 'C', floors: [4000, 8000, 12000].map((z, i) => ({ id: i, z: base + z })), base, B: 10000, L: 10000 }).total);
  near(T[1], T[0], 1e-6, 'the same wind on a model drawn 10 m lower'); near(T[2], T[0], 1e-6, 'or higher');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
