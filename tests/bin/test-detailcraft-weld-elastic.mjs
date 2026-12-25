#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-weld-elastic.mjs — the fillet welds of the frame's weld check, AISC 360-16 J2.4: with the elastic method the strength is
 * 0.60 F_EXX whatever the angle of the load. Capacities and utilizations worked by hand. DOM-free, light.
 *   node bin/test-detailcraft-weld-elastic.mjs [--build dev]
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
const FW = await load('frame/frame-weld.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, m, tol = 0.05) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);

// an 8 mm fillet, E70 (482.6 MPa): 0.75 × 0.60 × 482.6 × 8 / √2 = 217.17 × 5.6569 = 1228.5 N/mm
const W = FW.cleanWeldSettings({ code: 'asce-aisc' }), seg = { id: 'w1', kind: 'fillet', size: 8, y1: 0, z1: 0, y2: 100, z2: 0 };
const cap = (f) => FW.segmentChecks(seg, { qx: 0, qy: 0, qz: 0, ...f }, W, { fu: 450, fy: 345 }).find((c) => c.id === 'fillet-weld');
near(cap({ qy: 500 }).capacity, 1228.5, 'load along the weld');
near(cap({ qx: 500 }).capacity, 1228.5, 'load across the weld, along the member');
near(cap({ qz: 500 }).capacity, 1228.5, 'load across the weld, in its plane');
near(cap({ qx: 300, qy: 400 }).capacity, 1228.5, 'load at an angle');
near(cap({ qx: 300, qy: 400 }).ratio, 500 / 1228.5, 'the ratio takes the whole resultant', 1e-4);

// a whole check: two 100 mm fillets 100 mm apart under a moment of 13.5 kN·m that bends the member across them: I = 2 × 100 × 50² = 500000 mm³,
// q = 13.5e6 × 50 / 500000 = 1350 N/mm, 1350 / 1228.5 = 1.099, so it fails (with the increase for the angle it read 0.733 and passed). The load does
// not go through the centroid, so J2.4(b)(1) does not allow the increase here
const model = { members: [{ id: 'm1' }], combos: [{ id: 'c1', name: '1.4D', limit: 'strength' }] };
const sol = { ok: true, results: { 'combo:c1': { ends: Float64Array.from([0, 0, 0, 0, 13.5e6, 0, 0, 0, 0, 0, -13.5e6, 0]) } } };
const group = [{ id: 'g1', member: 'm1', end: 'i', segments: [-50, 50].map((z, i) => ({ id: 'w' + i, kind: 'fillet', size: 8, y1: -50, z1: z, y2: 50, z2: z })) }];
const res = FW.checkWelds(model, sol, group, { code: 'asce-aisc' }), g = res.groups[0];
near(g.util, 1.0989, 'two fillets under a moment', 5e-4);
ok(g.status === 'fail' && res.counts.failed === 1, 'the group fails: ' + g.status);
ok(g.governs.clause.includes('J2-3') && !/J2-[45]/.test(res.sources.join(' ') + res.clauses.join(' ')), 'the clause named is the one used: ' + g.governs.clause);
const method = (r) => FW.weldTables(r, t)[0].rows.find((q) => q[0] === t('frame.weld.method'))[1];
ok(method(res).includes('without the increase of J2.4(b)'), 'the report says so: ' + method(res));

// EN 1993-1-8 4.5.3.3 is as it was: S355, 8 mm: a = 5.657, 490 / √3 / (0.9 × 1.25) × 5.657, with the fu of the steel table
const en = FW.checkWelds(model, sol, group, { code: 'en', grade: 'S355' }), e = en.groups[0].governs;
const { gradeProps } = await load('frame/frame-design.js');
near(e.capacity, gradeProps('en', 'S355', 0).fu / Math.sqrt(3) / (0.9 * 1.25) * 8 / Math.SQRT2, 'EN: simplified method');
ok(method(en) === t('frame.weld.method-text-en') && method(en).includes('EN 1993-1-8'), 'EN: its method text');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
