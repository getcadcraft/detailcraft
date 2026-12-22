#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-fix-shop.mjs — marks, lists, shop drawings, clash check, DXF and IFC: each check is a defect that was in the app, with the figure
 * worked by hand or by another route. DOM-free, invented models.
 *   node bin/test-detailcraft-fix-shop.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Rc = await load('rc-detail.js');
const { kissFile } = await load('kiss.js'), { clashCheck } = await load('clash.js'), { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js');
const Dr = await load('drawings.js'), { shopDrawing } = await load('shop.js'), { sheetDxf } = await load('dwgout.js'), G = await load('geom.js');
const { fieldTypes } = await load('field-details.js'), PS = await load('plantsteel/plantsteel.js'), { exportInSchema } = await load('ifc/export-schema.js');
const W = await load('ifc/api.js'), api = new W.IfcAPI();
await api.Init();

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);

const all = (m, ids) => { const s = m.state, b = Object.assign(build(s), { rc: Rc.rcBuild(s) }); return { m, s, b, ids, k: Object.assign(Mk.markParts(b), { footingMark: Mk.markFootings(s.footings) }) }; };
const make = (fn) => { const m = new Md.Model(Md.emptyState('Example')); let ids; m.change('x', (tx) => { ids = fn(tx); }); return all(m, ids); };
const beam = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [0, 0, 3000], end: [6000, 0, 3000], ...o });
const column = (tx, o = {}) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', position: 'middle', start: [0, 0, 0], end: [0, 0, 4000], ...o });
const plate = (tx, y, o = {}) => tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'A36', position: 'middle', start: [0, y, 0], end: [400, y, 0], ...o });
const kiss = (q, o) => kissFile(q.s, q.b, q.k, o).lines;
const ifc = (q) => writeIfc(q.s, q.b, q.k, Rc.mergeSchedule(Rb.bendingSchedule(q.s.footings), q.b.rc), { now: new Date('2026-01-01T00:00:00Z') });
const read = async (text) => (await importIfc(W, api, new TextEncoder().encode(text))).state;

if (process.argv.includes('--plate-bar')) {   // run by the check at the end, which gives it 20 seconds
  const q = make((tx) => beam(tx, { profile: 'PL20x30', end: [400, 0, 3000] })), p = build(await read(ifc(q))).parts[0];
  console.log([p.profileName, p.length].join());
  process.exit(0);
}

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

// ---- stairs ----
{
  const stair = (stringer) => make((tx) => [tx.addStair({ gen: 1, x: 0, y: 0, z: 0, rise: 3000, stringer, endCuts: 'floor' })]);
  const flat = stair('PL12x250'), bar = flat.b.parts.find((p) => p.type === 'stringer');
  // its cut length is a matter of the climb and the depth: the generator works the same 6162.8 for the channel, whose build was right
  near(bar.length, 6162.8, 0.1, 'a flat-bar stringer cut to the floor: its length');
  const xs = (end) => [-125, 125].flatMap((u) => [-6, 6].map((v) => G.endX(bar, end, u, v)));
  near(Math.min(...xs('start')), 0, 0.01, 'its lowest corner is where the bar starts'); near(Math.max(...xs('end')), bar.length, 0.01, 'its highest corner is where it ends');
  ok(bar.holes.length > 10 && bar.holes.every((h) => h.face === 'plate'), 'its tread bolt holes are in its face');
  const d = shopDrawing(bar, { mark: 'st1' }), text = d.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(d.items.filter((i) => i.k === 'circle').length >= bar.holes.length && !text.includes('No holes.'), 'its shop drawing has the holes');
  // the outline: 4 corners, the slope of a level cut on a bar climbing at atan(4 / 7) is 250 x 7 / 4 = 437.5 long
  const o = d.items.find((i) => i.k === 'path' && i.closed && i.pts.length === 4 && i.w === 0.5 && i.pts[0][0] > 20), k = d.scale.length;
  near(Math.abs(o.pts[0][0] - o.pts[3][0]) * k, 437.5, 0.5, 'its shop drawing has the sloped end');
  ok(text.some((s) => /60\.3° from square/.test(s)), 'and says the angle', text.filter((s) => /square/.test(s)));

  // the stair sheet: a level cut on a C12x20.7 (304.8 deep) moves the start 152.4 x 7 / 4 = 266.7 back along the bar, and the first hole from 204.6 to 471.3
  const q = stair('C12x20.7'), part = q.b.parts.find((p) => p.type === 'stringer');
  near(part.holes[0].x, 471.3, 0.05, 'the first hole of the part');
  const set = Dr.drawingSet(q.s, q.b, q.k, {}), sheet = (set.sheets || set).find((s) => /^stair:/.test(s.id || '') || s.kind === 'stair'), said = sheet.items.filter((i) => i.k === 'text').map((i) => i.s).join('\n');
  const first = said.match(/: *([\d.,]+) {2}[\d.,]+ {2}/);
  near(Number(first?.[1].replace(',', '')), 471.3, 0.5, 'the stair sheet gives the same station');
}

// ---- the KISS file ----
{
  const holes = (profile, face) => kiss(make((tx) => { const b = beam(tx, { profile }); tx.addHole(b, { face, x: 500, y: 0, d: 22 }); })).filter((l) => l.startsWith('L,Holes')).map((l) => l.split(',')[4]);
  // 3/8 in = 9.525; an HSS6.625x0.280 has a design wall of 0.26 in = 6.604, two of them across
  eq([holes('L4x4x3/8', 'web'), holes('L4x4x3/8', 'bottom'), holes('HSS6.625x0.280', 'web'), holes('HSS6.625x0.280', 'top'), holes('W12x26', 'web')], [['9.52'], ['9.52'], ['13.21'], ['6.60'], ['5.84']], 'the steel a hole goes through');
  const stair = kiss(make((tx) => [tx.addStair({ x: 0, y: 0, z: 0, rise: 3000 })])), ladder = kiss(make((tx) => [tx.addPlant({ rec: PS.defaults('ladder', { code: 'AISC' }) })]));
  ok(![...stair, ...ladder].some((l) => /undefined|NaN/.test(l)), 'a stair and a ladder have names', stair.filter((l) => /undefined/.test(l)));
  eq(kiss(make((tx) => [beam(tx)]), { job: 'Año Ñu 7' })[1].split(',')[1], 'ANONU7', 'an accented letter in the job number is written plain, not dropped');
}

// ---- the clash check ----
{
  const clashes = (fn) => { const q = make(fn); return clashCheck(q.s, q.b).clashes.length; };
  const through = (web, bar, a, b) => clashes((tx) => { beam(tx, { profile: web }); tx.addMember({ type: 'brace', profile: bar, position: 'middle', start: a, end: b }); });
  const missed = [], touch = [], top = 3000 + 310.4 / 2;
  let n = 0;
  for (const web of ['W12x26', 'W8x31', 'IPE300']) for (const bar of ['HSS4x4x1/4', 'PL8x60', 'L3x3x1/4']) for (let i = 0; i < 8; i++) {
    const x = 2000 + i * 37.3, z = 2980 + i * 5.1, y = 1000 + i * 1.3;
    for (const [a, b] of [[[x, -y, z], [x, 1000, z]], [[x - 600, -1000, z], [x + 500 + i * 31, 1000, z]], [[x, -900, z - 500], [x, 900, z + 500 + i * 20]]]) { n++; if (through(web, bar, a, b) !== 1) missed.push(web + ' ' + bar + ' ' + i); }
  }
  ok(!missed.length, 'a bar through a beam\'s web, square, skewed and sloped, ' + n + ' places: found in every one', [missed.length, missed.slice(0, 4)]);
  for (let i = 0; i < 8; i++) if (through('W12x26', 'PL8x60', [2000 + i * 37.3, -500 - i, top + 4], [2000 + i * 77.3, 700, top + 4]) || through('W12x26', 'PL8x60', [2000, 2.93, 3000], [2000, 900, 3000 + i])) touch.push(i);
  ok(!touch.length, 'lying on the flange or butted to the web: none', touch);
  // a cope 60 deep and 150 long: a plate in it, 20 thick, with its middle 44 under the top of steel, or where the flange was
  const coped = (length, z = 3111) => clashes((tx) => { const b = beam(tx); tx.addCut(b, { kind: 'cope', end: 'start', side: 'top', length, depth: 60 }); tx.addMember({ type: 'plate', profile: 'PL20x100', position: 'middle', start: [60, -200, z], end: [60, 200, z] }); });
  eq([coped(150), coped(150, 3150), coped(60)], [0, 0, 1], 'a plate in a cope is clear of the steel that is gone, and is not where the cope is too short');
  eq(clashes((tx) => { tx.addPlant({ rec: PS.defaults('ladder', { code: 'AISC' }) }); }), 0, 'a ladder does not clash with itself');
}

// ---- DXF of a sheet ----
{
  const out = sheetDxf({ w: 420, h: 297, items: [{ k: 'path', pts: [[10, 10], [100, 10]], w: 0.25 }] }), L = (typeof out === 'string' ? out : out.text ?? new TextDecoder().decode(out.bytes ?? out)).split(/\r?\n/).map((s) => s.trim());
  const i = L.indexOf('CONTINUOUS'), codes = L.slice(i + 1, i + 11).filter((v, k) => k % 2 === 0);
  eq(codes, ['70', '3', '72', '73', '40'], 'the continuous line type has its number of dashes and its length');
}

// ---- revision clouds ----
{
  const print = (fn) => { const q = make(fn); return Dr.partPrints(q.b, q.k).detail.get('part:' + q.ids[0]); };
  const shape = (y) => print((tx) => [plate(tx, 0, { outline: { pts: [[0, -100], [400, -100], [400, y], [300, 100], [0, 100]] } })]);
  ok(shape(40) !== shape(60) && shape(40) === shape(40), 'a corner cut deeper is a change of the plate');
  const edge = (land) => print((tx) => { const p = plate(tx, 0); if (land) tx.addPrep(p, { edge: 1, type: 'v', angle: 30, land, gap: 2, side: 'near' }); return [p]; });
  ok(new Set([edge(0), edge(2), edge(4)]).size === 3, 'an edge preparation and its root face are changes');
}

// ---- IFC out ----
{
  const opening = (profile, face) => { const t = ifc(make((tx) => { const b = beam(tx, { profile }); tx.addHole(b, { face, x: 500, y: 0, d: 22 }); })).split('\n'), i = t.findIndex((l) => l.includes('IFCOPENINGELEMENT')); const pt = t.slice(0, i).filter((l) => /IFCCARTESIANPOINT\(\([^)]*,500\.\)\)/.test(l)).pop(); return [Number(pt?.match(/\(\(([^,]*)/)[1]), Number(t.slice(0, i).filter((l) => l.includes('IFCEXTRUDEDAREASOLID')).pop().match(/,([^,]*)\);$/)[1])]; };
  // from 1 mm outside the steel to 1 mm past it. The angle's leg: 101.6 / 2 + 1 = 51.8, 9.525 + 2 deep; the channel's web: 66.04 / 2 + 1 = 34.02, 6.096 + 2
  const [ax, ad] = opening('L4x4x3/8', 'web'), [cx, cd] = opening('C10x15.3', 'web');
  near(ax, -51.8, 0.001, 'an angle\'s hole starts at its leg'); near(ad, 11.525, 0.001, 'and goes through it');
  near(cx, -34.02, 0.001, 'a channel\'s hole starts at its web'); near(cd, 8.096, 0.001, 'and goes through it');

  const q = make((tx) => [0, 6000].map((x) => { const c = column(tx, { start: [x, 0, 0], end: [x, 0, 4000] }), b = beam(tx, { start: [x, 0, 3000], end: [x + 4000, 0, 3000] }); return tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: {} }); }));
  const bolts = (t) => [...t.matchAll(/IFCMECHANICALFASTENER\('([^']+)'/g)].map((x) => x[1]), before = bolts(ifc(q));
  q.m.change('x', (tx) => tx.removeConnections([q.ids[0]]));
  const after = bolts(ifc(all(q.m)));
  ok(new Set(before).size === before.length && after.length === before.length / 2 && after.every((x) => before.includes(x)), 'the bolts of a connection keep their ids when another one goes');

  const text = ifc(make((tx) => tx.addFooting({ x: 0, y: 0, top: 0 }))), lists = (t) => t.split('\n').filter((l) => l.includes('IFCCARTESIANPOINTLIST'));
  ok(lists(text).length > 0 && lists(text).every((l) => !l.includes('$')), 'IFC4: a point list has one attribute, its points', lists(text)[0]?.slice(-20));
  const v43 = await exportInSchema(text);
  ok(v43.converted && !v43.errors && lists(v43.text).every((l) => l.endsWith(',$);')), 'IFC 4.3: the place of its tags is there');
}

// ---- IFC in ----
{
  const holesOf = (s) => build(s).parts[0].holes.map((h) => [h.face, Math.round(h.x), Math.round(h.y), h.d]).sort((a, b) => String(a).localeCompare(String(b)));
  const angle = ifc(make((tx) => { const b = beam(tx, { profile: 'L6x4x1/2' }); tx.addHole(b, { face: 'web', x: 400, y: 20, d: 20.6375 }); tx.addHole(b, { face: 'bottom', x: 700, y: 10, d: 22 }); }));
  eq(holesOf(await read(angle)), [['bottom', 700, 10, 22], ['web', 400, 20, 20.64]], 'an angle\'s holes come back where they were, 13/16 in to the hundredth');
  const bolt = make((tx) => tx.addBolt({ d: 19.05, length: 63.5, grade: 'A325', head: [0, 0, 0], axis: [0, 0, 1] }));
  eq((await read(ifc(bolt))).bolts.map((b) => [b.d, b.length]), [[19.05, 63.5]], 'a 3/4 in bolt keeps its size');

  // a tube 152.4 wide and 101.6 high, as another program writes it: the catalog's HSS6x4x1/4 with its two sides changed over
  const text = ifc(make((tx) => beam(tx, { profile: 'HSS6x4x1/4' }))), sect = text.match(/IFCRECTANGLEHOLLOWPROFILEDEF\([^;]*;/)[0];
  const size = (s) => { const p = build(s).parts[0], up = Math.abs(p.frame.v[2]) > 0.9; return [p.profileName, ...[up ? p.profile.width : p.profile.depth, up ? p.profile.depth : p.profile.width].map((v) => Math.round(v * 10) / 10)]; };
  eq(size(await read(text)), ['HSS6x4x1/4', 101.6, 152.4], 'a tube that stands');
  eq(size(await read(text.replace(sect, sect.replace(/(#\d+),([\d.]+),([\d.]+),/, '$1,$3,$2,')))), ['HSS6x4x1/4', 152.4, 101.6], 'a tube that lies on its side');

  // one opening run on through the whole depth of the beam: a hole in each flange
  const flange = ifc(make((tx) => { const b = beam(tx); tx.addHole(b, { face: 'bottom', x: 500, y: 40, d: 22 }); })), solid = [...flange.matchAll(/=IFCEXTRUDEDAREASOLID\(#\d+,#\d+,#\d+,([\d.]+)\);/g)].pop();
  eq(holesOf(await read(flange)).map((h) => h[0]), ['bottom'], 'an opening in one flange: one hole');
  eq(holesOf(await read(flange.replace(solid[0], solid[0].replace(solid[1] + ')', '400.)')))), [['bottom', 500, 40, 22], ['top', 500, 40, 22]], 'an opening through both flanges: two');

  // the material given to the element's type, not to the element
  const own = ifc(make((tx) => beam(tx, { material: 'S355' }))), rel = own.match(/#\d+=IFCRELASSOCIATESMATERIAL\([^;]*\((#\d+)\),(#\d+)\);/), last = Math.max(...[...own.matchAll(/^#(\d+)=/gm)].map((x) => Number(x[1])));
  const typed = own.replace(rel[0], rel[0].replace('(' + rel[1] + ')', '(#' + (last + 1) + ')')).replace(/ENDSEC;\nEND-ISO/, `#${last + 1}=IFCBEAMTYPE('0000000000000000000001',$,'W12x26',$,$,$,$,$,$,.BEAM.);\n#${last + 2}=IFCRELDEFINESBYTYPE('0000000000000000000002',$,$,$,(${rel[1]}),#${last + 1});\nENDSEC;\nEND-ISO`);
  eq([own, typed].map((t) => t.includes('IFCBEAMTYPE')), [false, true], 'the two files');
  eq((await read(typed)).members[0].material, 'S355', 'a grade given to the type is the element\'s');

  eq((await read(ifc(make((tx) => { beam(tx, { phase: 4 }); })))).members[0].phase, 4, 'a part comes back in its phase');
  const rc = make((tx) => { tx.setRcSettings({ code: 'ec2', fc: 40, fy: 500, stock: 6000 }); tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [8000, 0, 3000], w: 300, h: 500 }); });
  const again = await read(ifc(rc)), bars = (s) => Rc.rcBuild(s).items.map((i) => i.res.groups.map((g) => [g.bar, g.count, Math.round(g.length)]));
  eq([again.rc.settings.code, again.rc.settings.fc, bars(again)], ['ec2', 40, bars(rc.s)], 'concrete comes back with the settings its bars were made with');
}
{
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), '--plate-bar'], { timeout: 20000, encoding: 'utf8' });
  eq([r.status, String(r.stdout).trim()], [0, 'PL20x30,400'], 'a thick flat bar called PL20x30 comes back, and the reading ends');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
