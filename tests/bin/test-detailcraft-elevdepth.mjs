#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-elevdepth.mjs — DC.132, the depth of an elevation (dev/elevdepth.js, model.js, drawings.js, view3d.js's cut).
 *   node bin/test-detailcraft-elevdepth.mjs [--verbose]
 * The default is 1 m each side; a project default and a depth per elevation (one undo step each); old files open with 1 m; the
 * file keeps both; the elevation drawing shows what the depth reaches (and says it in its sub-title); the 3D elevation's cut
 * planes (the ones window selection reads) follow it; typed junk is refused before anything changes.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const E = await load('elevdepth.js');
const Md = await load('model.js');
const { build } = await load('build.js');
const Mk = await load('marks.js');
const Dw = await load('drawings.js');
const { sampleModel } = await load('sample.js');
const Ws = await load('winsel.js');

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };
const section = (s) => console.log('\n' + s);

section('the helper');
{
  ok(E.ELEV_DEPTH_DEFAULT === 1000 && E.ELEV_DEPTH_MIN === 50 && E.ELEV_DEPTH_MAX === 100000, 'default 1 m, from 50 mm to 100 m');
  ok(E.cleanElevDepth(500) === 500 && E.cleanElevDepth('3000') === 3000 && E.cleanElevDepth(6000.5) === 6000.5, 'numbers and number text in range pass');
  ok([null, undefined, '', 'x', NaN, 49, 100001, Infinity, -5].every((v) => E.cleanElevDepth(v) === null), 'blank, text, out of range: null');
  ok(E.elevDepthOf({}, { at: 0 }) === 1000 && E.elevDepthOf({ elevDepth: 2500 }, { at: 0 }) === 2500 && E.elevDepthOf({ elevDepth: 2500 }, { at: 0, depth: 500 }) === 500, 'a grid\'s own depth, else the project\'s, else 1000');
  ok(E.elevDepthOf(null, null) === 1000 && E.elevDepthOf({ elevDepth: 'x' }, { depth: 'y' }) === 1000, 'no state, or junk: 1000');
}

section('the model: edits, undo, file');
{
  const sample = sampleModel();
  const m = new Md.Model(sample.state);
  ok(m.state.elevDepth === undefined && m.state.grids.y.every((g) => g.depth === undefined), 'a new model has neither: every elevation is 1000');
  m.change('d', (tx) => tx.setElevDepth(2500));
  ok(m.state.elevDepth === 2500 && E.elevDepthOf(m.state, m.state.grids.y[0]) === 2500, 'the project default is set');
  m.change('g', (tx) => tx.setGridDepth('y', 'A', 600));
  const A = m.state.grids.y.find((g) => g.label === 'A'), B = m.state.grids.y.find((g) => g.label === 'B');
  ok(A.depth === 600 && B.depth === undefined && E.elevDepthOf(m.state, B) === 2500, 'elevation A has its own depth, B follows the default');
  m.change('n', (tx) => tx.setGridDepth('x', '2', 3000));
  ok(m.state.grids.x.find((g) => g.label === '2').depth === 3000, 'a numbered line too');
  m.undo();
  ok(m.state.grids.x.find((g) => g.label === '2').depth === undefined && m.state.grids.y.find((g) => g.label === 'A').depth === 600, 'one undo takes back one edit');
  m.undo(); m.undo();
  ok(m.state.elevDepth === undefined && m.state.grids.y.every((g) => g.depth === undefined), 'and the rest, back to the old file\'s state');
  m.redo(); m.redo();
  ok(m.state.elevDepth === 2500 && m.state.grids.y.find((g) => g.label === 'A').depth === 600, 'redo brings them back');
  m.change('c', (tx) => tx.setGridDepth('y', 'A', null));
  ok(m.state.grids.y.find((g) => g.label === 'A').depth === undefined, 'empty clears the elevation\'s own depth');
  m.change('c', (tx) => tx.setElevDepth(null));
  ok(m.state.elevDepth === undefined, 'empty clears the default (back to 1000)');
  // refusals
  ok(throws(() => m.change('x', (tx) => tx.setElevDepth(10)), /millimeters from 50 to 100000/), 'a depth under 50 mm is refused with a message');
  ok(throws(() => m.change('x', (tx) => tx.setGridDepth('y', 'A', 'deep'))), 'text is refused');
  ok(throws(() => m.change('x', (tx) => tx.setGridDepth('y', 'Q', 800)), /no grid line Q/), 'a grid line that is not there is refused');
  ok(m.state.elevDepth === undefined, 'a refused edit changes nothing');
  // regenerate the grids: depths follow their labels
  m.change('d', (tx) => { tx.setGridDepth('y', 'A', 700); tx.setGridDepth('x', '1', 900); });
  const g2 = Md.gridsFromSpacings('1 2 3', '6000 6000', 'A B', '6000');
  m.change('grids', (tx) => tx.setGrids(g2));
  ok(m.state.grids.y.find((g) => g.label === 'A').depth === 700 && m.state.grids.x.find((g) => g.label === '1').depth === 900 && m.state.grids.y.find((g) => g.label === 'B').depth === undefined, 'applying the grids again keeps the depth of every line that keeps its label');
  // the file
  m.change('p', (tx) => tx.setElevDepth(1800));
  const back = Md.readModel(m.toJSON());
  ok(back.state.elevDepth === 1800 && back.state.grids.y.find((g) => g.label === 'A').depth === 700 && back.state.grids.x.find((g) => g.label === '1').depth === 900, 'save and open: the default and the depths of the elevations come back');
  // an old file
  const old = JSON.parse(m.toJSON()); delete old.elevDepth; for (const a of ['x', 'y']) for (const g of old.grids[a]) delete g.depth;
  const o2 = Md.readModel(JSON.stringify(old));
  ok(o2.state.elevDepth === undefined && [...o2.state.grids.x, ...o2.state.grids.y].every((g) => E.elevDepthOf(o2.state, g) === 1000), 'a file made before this opens with 1 m everywhere');
  // untrusted
  const bad = JSON.parse(m.toJSON()); bad.elevDepth = 'x'; bad.grids.y[0].depth = -5; bad.grids.x[0].depth = 1e9;
  const o3 = Md.readModel(JSON.stringify(bad));
  ok(o3.state.elevDepth === undefined && o3.state.grids.y[0].depth === undefined && o3.state.grids.x[0].depth === undefined, 'a file with a bad depth opens with the depth dropped, not refused');
}

section('the elevation drawing');
{
  const sample = sampleModel();
  const built = build(sample.state), marks = Mk.markParts(built);
  const gA = sample.state.grids.y.find((g) => g.label === 'A');
  const sub = (st, grid) => (Dw.elevationSheet(st, built, marks, grid, 'y', 0).S.items.find((i) => i.k === 'text' && /^Looking at grid/.test(i.s)) || {}).s || '';
  const sheetOf = (st, grid, axis) => { const set = Dw.drawingSet(st, built, marks, { date: '2026-11-26' }); return set.sheets.find((x) => x.title === 'Elevation on grid ' + grid.label && x.id.startsWith('elevation:' + axis)); };
  const count = (sh, text) => sh.labels.filter((l) => l === text).length;
  const s1 = sheetOf(sample.state, gA, 'y');
  const c1 = count(s1, 'C1 W12x50') + count(s1, 'C2 W12x50');
  ok(c1 === 3, `1 m: elevation on A shows A's three columns (${c1})`);
  ok(/shows members within 1000 of the line/.test(sub(sample.state, gA)), 'the sub-title says the depth: ' + sub(sample.state, gA));
  // 7 m deep reaches grid B (y = 6000 in the sample: 6000 or 7000 apart)
  const dist = Math.abs(sample.state.grids.y[1].at - gA.at);
  const st2 = JSON.parse(JSON.stringify(sample.state)); st2.grids.y.find((g) => g.label === 'A').depth = dist + 500;
  const s2 = sheetOf(st2, st2.grids.y.find((g) => g.label === 'A'), 'y');
  const c2 = count(s2, 'C1 W12x50') + count(s2, 'C2 W12x50');
  ok(c2 > c1, `depth ${dist + 500} on A: the columns on grid B show too (${c2} columns)`);
  const st3 = JSON.parse(JSON.stringify(sample.state)); st3.elevDepth = dist + 500;
  const s3 = sheetOf(st3, st3.grids.y.find((g) => g.label === 'A'), 'y');
  ok(count(s3, 'C1 W12x50') + count(s3, 'C2 W12x50') === c2, 'the project default does the same for every elevation');
  const sB = sheetOf(st2, st2.grids.y.find((g) => g.label === 'B'), 'y'), sB0 = sheetOf(sample.state, sample.state.grids.y.find((g) => g.label === 'B'), 'y');
  ok(sB.labels.length === sB0.labels.length, 'an elevation with no depth of its own keeps 1 m when only A has one');
  const st4 = JSON.parse(JSON.stringify(sample.state)); st4.grids.y.find((g) => g.label === 'A').depth = 500;
  const s4 = sheetOf(st4, st4.grids.y.find((g) => g.label === 'A'), 'y');
  ok(s4.labels.length <= s1.labels.length, '0.5 m shows no more than 1 m does');
  ok(/within 500 of the line/.test(sub(st4, st4.grids.y.find((g) => g.label === 'A'))) && /within 1000 of the line/.test(sub(st4, st4.grids.y.find((g) => g.label === 'B'))), 'each sub-title says its own depth: A 500, B 1000');
  const st5 = JSON.parse(JSON.stringify(sample.state)); st5.grids.x[0].depth = 4000;
  const sx = Dw.elevationSheet(st5, built, marks, st5.grids.x[0], 'x', 0), sx0 = Dw.elevationSheet(sample.state, built, marks, sample.state.grids.x[0], 'x', 0);
  ok(sx.S.items.some((i) => i.k === 'text' && /within 4000 of the line/.test(i.s)) && sx0.S.items.some((i) => i.k === 'text' && /within 1000 of the line/.test(i.s)), 'a numbered line\'s elevation has its depth too');
}

section('the 3D elevation: cut planes');
{
  // view3d.js needs three and a canvas: its depth rule is two small methods, checked here on the same code through a stand-in
  const src = fs.readFileSync(path.join(APP, 'view3d.js'), 'utf8');
  ok(/elevDepth\(\) \{ return Number\.isFinite\(this\.modeOpts\.depth\)/.test(src) && /dp = this\.elevDepth\(\)/.test(src) && !/y \+ 1000/.test(src), 'view3d.js reads the depth from the mode options in cutPlanes and applyClipping (no 1000 left)');
  const body = src.match(/elevDepth\(\) \{([^\n]*)\}\n/)[1];
  const fake = (opts) => ({ modeOpts: opts, elevDepth: new Function('return function () {' + body + '}')() });
  const ed = (o) => { const f = fake(o); return f.elevDepth.call(f); };
  ok(ed({}) === 1000 && ed({ depth: 2500 }) === 2500 && ed({ depth: -1 }) === 1000 && ed({ depth: NaN }) === 1000, 'the view\'s depth: the option, else 1000');
  // window selection with the planes the view makes for 2500 mm
  const sample = sampleModel(), built = build(sample.state);
  const items = Ws.selectionItems(sample.state, built);
  const front = (p) => ({ x: p[0] / 10, y: -p[2] / 10, behind: false });
  const rect = Ws.rectPath({ x: -200, y: -800 }, { x: 2000, y: 200 });
  const planes = (y, dp) => [{ n: [0, -1, 0], d: y + dp }, { n: [0, 1, 0], d: -(y - dp) }];
  const n1 = Ws.windowSelect(items, front, rect, 'window', planes(0, 1000)).length;
  const n2 = Ws.windowSelect(items, front, rect, 'window', planes(0, 8000)).length;
  ok(n2 > n1 && n1 > 0, `selection in the elevation on A: ${n1} things at 1 m, ${n2} at 8 m`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
