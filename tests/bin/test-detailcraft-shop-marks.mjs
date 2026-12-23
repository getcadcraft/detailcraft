#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-marks.mjs — part and assembly marks, and the prints a revision cloud is drawn from: what makes a part another piece. DOM-free,
 * invented models.
 *   node bin/test-detailcraft-shop-marks.mjs [--build dev]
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
const Dr = await load('drawings.js');

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);

const all = (m, ids) => { const s = m.state, b = build(s); return { m, s, b, ids, k: Mk.markParts(b) }; };
const make = (fn) => { const m = new Md.Model(Md.emptyState('Example')); let ids; m.change('x', (tx) => { ids = fn(tx); }); return all(m, ids); };
const column = (tx, o = {}) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', position: 'middle', start: [0, 0, 0], end: [0, 0, 4000], ...o });
const plate = (tx, y, o = {}) => tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'A36', position: 'middle', start: [0, y, 0], end: [400, y, 0], ...o });

// ---- marks ----
{
  const pair = (fn) => { const q = make((tx) => [0, 1].map((i) => fn(tx, i))); return q.k.partMark.get(q.ids[0]) === q.k.partMark.get(q.ids[1]); };
  const shaped = { outline: { pts: [[0, -100], [400, -100], [400, 40], [300, 100], [0, 100]] } };
  for (const [name, o] of [['a rectangular plate', {}], ['a shaped plate', shaped]]) {
    const drilled = (tx, i, cone, x = 80) => { const p = plate(tx, i * 500, o), h = tx.addHole(p, { face: 'plate', x, y: 30, d: 22 }); if (cone) tx.setHoleCone(p, h, { D: 40, angle: 90, side: cone }); return p; };
    ok(!pair((tx, i) => drilled(tx, i, i && 'near')), name + ' with a countersunk hole is not the plain one');
    ok(!pair((tx, i) => drilled(tx, i, i ? 'near' : 'far')), name + ' countersunk from the other face, its hole off the middle, is another piece');
    ok(pair((tx, i) => drilled(tx, i, 'near')), name + ' countersunk alike: one mark');
    const beveled = (tx, i, edge, side = 'near', type = 'v') => { const p = plate(tx, i * 500, o); if (edge >= 0) tx.addPrep(p, { edge, type, angle: 30, land: 2, gap: 2, side }); return p; };
    ok(!pair((tx, i) => beveled(tx, i, i ? 0 : -1)), name + ' with a beveled edge is not the square-edged one');
    ok(!pair((tx, i) => beveled(tx, i, i)), name + ': a long edge is not an end');
    ok(pair((tx, i) => beveled(tx, i, 3)), name + ' beveled alike: one mark');
  }
  // a plain rectangle turned end for end: the far end becomes the start, seen from the same face or from the other
  const end = (edge, side) => (tx, i) => { const p = plate(tx, i * 500); tx.addPrep(p, { edge: i ? edge : 1, type: 'v', angle: 30, land: 2, gap: 2, side: i ? side : 'near' }); return p; };
  ok(pair(end(3, 'near')) && pair(end(3, 'far')) && pair(end(1, 'far')), 'one beveled end: the same plate whichever end and face it was drawn on');
  const both = (tx, i) => { const p = plate(tx, i * 500); for (const e of [1, 3]) tx.addPrep(p, { edge: e, type: 'v', angle: 30, land: 2, gap: 2, side: i && e === 3 ? 'far' : 'near' }); return p; };
  ok(!pair(both), 'both ends beveled from one face, or from opposite faces: two pieces');
  // a half disc: its straight edge and its arc have the same two ends
  const half = (edge) => (tx, i) => { const p = plate(tx, i * 500, { end: [100, i * 500, 0], outline: { pts: [[0, -100, 1], [0, 100]] } }); tx.addPrep(p, { edge: i ? edge : 0, type: 'v', angle: 30, land: 2, gap: 2, side: 'near' }); return p; };
  ok(!pair(half(1)) && pair(half(0)), 'a half disc beveled on its arc is not the one beveled on its straight edge');
  const plain = make((tx) => [plate(tx, 0)]);
  ok(!/cone|preps/.test(plain.k.forms.get('part:p1')), 'the form of a plain plate, which kept marks are found by, is as it was');
}
{
  // a column with a stub welded to it that has its own base plate: 424.07 kg in all, one piece to ship
  const q = make((tx) => { const c = column(tx), s = column(tx, { profile: 'W8x31', start: [300, 0, 0], end: [300, 0, 2000] }); tx.setAttach([s], c, 8); tx.addConnection({ type: 'baseplate', column: s, params: {} }); return [c, s]; });
  const base = q.b.parts.find((p) => p.conn), sum = q.b.parts.reduce((s, p) => s + p.weight, 0);
  eq(q.k.asmOf.get(base.id), q.ids[0], 'a plate on a welded-on part belongs to the main part');
  near(q.k.assemblies.reduce((s, a) => s + a.weight * a.count, 0), sum, 1e-9, 'the assemblies weigh what the parts weigh');
  ok(Dr.assemblyGeometry(q.b, q.k, q.ids[0]).subs.some((p) => p.id === base.id), 'and it is on the assembly drawing');
}

// ---- revision clouds ----
{
  const print = (fn) => { const q = make(fn); return Dr.partPrints(q.b, q.k).detail.get('part:' + q.ids[0]); };
  const shape = (y) => print((tx) => [plate(tx, 0, { outline: { pts: [[0, -100], [400, -100], [400, y], [300, 100], [0, 100]] } })]);
  ok(shape(40) !== shape(60) && shape(40) === shape(40), 'a corner cut deeper is a change of the plate');
  const edge = (land) => print((tx) => { const p = plate(tx, 0); if (land) tx.addPrep(p, { edge: 1, type: 'v', angle: 30, land, gap: 2, side: 'near' }); return [p]; });
  ok(new Set([edge(0), edge(2), edge(4)]).size === 3, 'an edge preparation and its root face are changes');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
