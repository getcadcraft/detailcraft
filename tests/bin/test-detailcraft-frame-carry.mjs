#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-frame-carry.mjs — columns on beams, loads and supports with no place, the moment under a point load, what breaks first to second order, vertical motion.
 * No browser, invented models only.
 *   node bin/test-detailcraft-frame-carry.mjs [--build dev]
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
const RIGID = [1, 1, 1, 1, 1, 1], PIN = [1, 1, 1, 1, 0, 0], ROLL = [0, 1, 1, 0, 0, 0], US = { code: 'asce-aisc', grade: 'A992' };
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

await part('the moment under a point load', () => {
  const r = line([0, 6000], [{ node: 'n0', fix: PIN }, { node: 'n1', fix: ROLL }], [{ type: 'point', member: 'b.1', dir: 'Z', P: -1e5, a: 225 }]), e = FS.memberExtremes(r.sol.prep, r.sol.results['case:D'], 0);
  near(e.My.max, 1e5 * 225 * 5775 / 6000, 1, 'P a b / L, between two stations'); near(e.Vz.abs, 1e5 * 5775 / 6000, 1, 'P b / L');
});

await part('what breaks first, second order', async () => {
  const BF = await load('frame/frame-breakit.js'), B = await load('study/breakit.js');
  const { frame: F } = AN.analyse(st([mem('c', 'column', 'W8x31', [0, 0, 0], [0, 0, 5000])]), only([{ type: 'node', at: [0, 0, 5000], F: [8000, 0, -2e5, 0, 0, 0] }]));
  const so = FD.checkFrame(F.model, FS.solveFrame(F.model, { secondOrder: true }), US), b = await BF.breakFrame(F.model, US, { B, secondOrder: true }), first = await BF.breakFrame(F.model, US, { B });
  near(b.combo.util, so.max, 1e-9, 'it finds what the checks of a second-order run say'); ok(b.reserve.factor < 0.95 * first.reserve.factor, 'and less in reserve than to first order');
  ok(FD.designTables(so, t)[0].rows.some((x) => /^Second order/.test(x[1])), 'the report says second order');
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
