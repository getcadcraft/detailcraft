#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-mats.mjs — a mat on springs, pile groups and retaining walls. Every expected figure is worked by hand in the comment beside it, or comes
 * from another part of the app that already had it right. DOM-free, invented models only.
 *   node bin/test-detailcraft-mats.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const F = await load('foundation.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
const foot = (o) => ({ id: 'F1', x: 0, y: 0, top: 0, rotation: 0, concrete: '28 MPa', starters: { on: false }, ...o, mat: { barX: '#6', sX: 125, barY: '#6', sY: 200, cover: 75, hooks: true, ...o.mat } });
const col = (P, o = {}) => ({ x: 0, y: 0, cx: 400, cy: 400, service: { P: 0.7 * P }, strength: { P }, ...o });
const by = (r, id) => r.checks.find((c) => c.id === id);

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

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
