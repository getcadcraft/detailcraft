#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-concrete-limits.mjs — concrete columns, beams and slab bars against hand calculations.
 * No browser, invented models only.
 *   node bin/test-detailcraft-concrete-limits.mjs [--build dev]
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
const FM = await load('frame/frame-model.js'), FS = await load('frame/frame-solve.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name} threw: ${e.stack.split('\n').slice(0, 2).join(' | ')}`); } };

const RIGID = [1, 1, 1, 1, 1, 1];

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

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
