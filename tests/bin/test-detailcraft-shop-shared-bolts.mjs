#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-shared-bolts.mjs — two connections back to back on one web: one hole and one bolt at each place, with the grip worked by hand.
 * DOM-free, invented models.
 *   node bin/test-detailcraft-shop-shared-bolts.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js');
const Dr = await load('drawings.js'), { fieldTypes } = await load('field-details.js');

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);

const all = (m, ids) => { const s = m.state, b = build(s); return { m, s, b, ids, k: Mk.markParts(b) }; };
const make = (fn) => { const m = new Md.Model(Md.emptyState('Example')); let ids; m.change('x', (tx) => { ids = fn(tx); }); return all(m, ids); };
const beam = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [0, 0, 3000], end: [6000, 0, 3000], ...o });
const column = (tx, o = {}) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', position: 'middle', start: [0, 0, 0], end: [0, 0, 4000], ...o });

// ---- two connections back to back on one web ----
{
  const joints = (sides, change = {}, o = {}, y = 0) => make((tx) => {
    const c = column(tx, { ...o, start: [0, y, 0], end: [0, y, 4000] });
    return [c, ...sides.map((s, i) => { const b = beam(tx, { start: [0, y, 3000], end: [0, y + s * 4000, 3000] }); return tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { tp: 12, allowance: 30, ...(i ? change : {}) } }); })];
  });
  const one = joints([1]), two = joints([1, -1]), web = (q) => q.b.byId.get(q.ids[0]).holes, n = one.b.bolts.length;
  eq([web(two).length, two.b.bolts.length], [n, n], 'the web is drilled once and one bolt goes through both plates');
  // plate 12 + web 0.37 in + plate 12 = 33.4; the 55 bolt with the other plate's 12 more is 67, up to the next 5
  near(two.b.bolts[0].grip, 33.398, 0.01, 'their grip is both plates and the web'); eq(two.b.bolts[0].length, 70, 'and their length follows');
  near(one.b.bolts[0].grip, 21.398, 0.01, 'one side alone: as it was'); eq(one.b.bolts[0].length, 55, 'one side alone: the length as it was');
  eq(fieldTypes(two.s, two.b, two.k).map((g) => g.bolts.length), fieldTypes(two.s, two.b, two.k).map(() => n), 'both joints show their bolts on their details');
  eq(two.b.parts.filter((p) => p.type === 'beam').map((p) => Dr.assemblyGeometry(two.b, two.k, p.id).bolts.length), [n, n], 'and both beams list them on their assembly drawings');
  // a W14x730 web is 78 thick: from head to head 102, wherever the column stands
  eq([...Array(12).keys()].map((i) => joints([1, -1], {}, { profile: 'W14x730' }, i * 25).b.bolts.length), Array(12).fill(n), 'a thick web, at any place in the model');
  const cached = { }, a = build(two.s, { cache: cached }), b = build(two.s, { cache: cached });
  eq([a.bolts.length, b.bolts.length, b.byId.get(two.ids[0]).holes.length], [n, n, n], 'the same after an edit elsewhere');
  eq(joints([1, -1], { boltD: 24, hole: 27 }).b.bolts.length, 2 * n, 'bolts of two sizes are left to the person');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
