#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-ncmark.mjs — markings in NC files: the part mark (SI) and the outlines of the plates welded to an I-shape (KO), the setting
 * that turns them on, and that everything is as it was without it. Coordinates worked by hand. Invented examples only.
 *   node bin/test-detailcraft-ncmark.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Nc = await load('nc1.js'), Sh = await load('shop.js');
const { writeIfc } = await load('ifc.js'), { mountExports } = await load('export-ui.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => { const s = JSON.stringify(a), t = JSON.stringify(b); ok(s === t, m + ': ' + s + ' vs ' + t); };
const model = (fn) => { const m = new Md.Model(Md.starterState('Example')), id = {}; m.change('make', (tx) => fn(tx, id)); return { m, id }; };
const r2 = (v) => Math.round(v * 100) / 100 + 0;
const outl = (list) => list.map((o) => [o.face, ...o.pts.map((q) => q.map(r2))]);
const blocks = (txt, type) => Nc.readNc1(txt).blocks.filter((b) => b.type === type);
const plate = (tx, on, profile, start, end, { holes = [], ...o } = {}) => { const id = tx.addMember({ type: 'plate', profile, position: 'middle', start, end, ...o }); for (const h of holes) tx.addHole(id, h); if (on) tx.setAttach([id], on, 6); return id; };
/** Everything NC export says and writes, through the app's own export. */
const run = async (m, settings = { ncMarks: true }) => {
  const built = build(m.state), marks = Mk.markParts(built), said = [], files = {};
  globalThis.window = { ccSendToMachine: async (o) => { for (const f of o.files) files[f.name.replace('.nc1', '')] = new TextDecoder().decode(f.bytes); return { ok: true }; }, cadcraftDesktop: { machines: {} } };
  await mountExports({ built, marks, model: m, settings: { nest: {}, ...settings }, print: (s) => said.push(s), safeName: () => 'x', nestResult: () => null }).sendNc();
  return { built, marks, said: said.join(' '), files };
};

// IPE300: 300 deep, 150 wide, web 7.1, flanges 10.7, fillets 15. Along x with its middle on the line: up is z, u is +y, so the front (v) is the
// side y = -3.55, the web's file y is z + 150 and a flange's is 75 - y.
const ipe = (tx, L = 3000, y = 0) => tx.addMember({ type: 'beam', profile: 'IPE300', position: 'middle', start: [0, y, 0], end: [L, y, 0] });
{
  const { m, id } = model((tx, id) => {
    id.b = ipe(tx);
    plate(tx, id.b, 'PL10x70', [1000, -38.55, -120], [1000, -38.55, 120]);   // stands on the front of the web: x 995 to 1005, z -120 to 120
    plate(tx, id.b, 'PL10x70', [2000, 38.55, -100], [2000, 38.55, 100]);     // and behind it
    plate(tx, id.b, 'PL12x100', [500, 20, 156], [800, 20, 156]);             // lies on the top flange, y -30 to 70: 5 to 105 from the +y edge
    plate(tx, id.b, 'PL12x200', [-50, 0, -156], [250, 0, -156]);             // under the bottom flange, past its end and its sides: cut off there
    plate(tx, id.b, 'PL10x80', [1500, 0, 150], [1500, 0, 250], { rotation: 45 });   // stands skew on the top flange
    plate(tx, null, 'PL10x70', [2500, -38.55, -100], [2500, -38.55, 100]);   // touches, and is not welded
    plate(tx, id.b, 'PL10x70', [2700, -60, -100], [2700, -60, 100]);         // welded, and touches no face (its edge is 21 mm off)
  });
  const b = build(m.state), o = Nc.ncOutlines(b.byId.get(id.b), b);
  // the skew one: half diagonals (40 +- 5)/sqrt 2 = 31.82 and 24.75 about x 1500, y 75; +45 or -45 to the beam is read off its frame
  const s = b.parts.find((p) => p.profileName === 'PL10x80').frame.u, up = s[0] * -s[1] > 0;
  const skew = up ? [[1468.18, 50.25], [1475.25, 43.18], [1531.82, 99.75], [1524.75, 106.82]] : [[1468.18, 99.75], [1524.75, 43.18], [1531.82, 50.25], [1475.25, 106.82]];
  eq(outl(o), [
    ['h', [1995, 50], [2005, 50], [2005, 250], [1995, 250]],
    ['o', [500, 5], [800, 5], [800, 105], [500, 105]],
    ['o', ...skew],
    ['u', [0, 0], [250, 0], [250, 150], [0, 150]],
    ['v', [995, 30], [1005, 30], [1005, 270], [995, 270]]], 'each welded plate where it sits, by hand');

  const { files, marks, said } = await run(m), txt = files.b1, rd = Nc.readNc1(txt);
  eq(rd.blocks.map((x) => x.type), ['AK', 'AK', 'AK', 'KO', 'KO', 'KO', 'KO', 'KO', 'SI', 'EN'], 'the blocks in the file');
  ok(!rd.notes, 'read back with no notes');
  eq(rd.blocks.filter((x) => x.type === 'KO').map((x) => [x.rows[0].face, ...x.rows.slice(0, 4).map((q) => q.nums.slice(0, 2))]), outl(o), 'the same places in the file');
  ok(rd.blocks.filter((x) => x.type === 'KO').every((x) => x.rows.length === 5 && x.rows[0].nums.join() === x.rows[4].nums.join() && x.rows.every((q) => q.nums[2] === 0)), 'each contour is closed, radius 0');
  const area = (rows) => rows.slice(0, -1).reduce((t, q, i) => t + (q.nums[0] * rows[i + 1].nums[1] - rows[i + 1].nums[0] * q.nums[1]) / 2, 0);
  ok(rd.blocks.filter((x) => x.type === 'KO').every((x) => area(x.rows) > 0), 'and counter-clockwise');
  // SI: 20 in, half the height of 300 less half the letters
  ok(txt.includes('\r\nSI\r\n  v       20.00      145.00        0.00 10r b1\r\nEN\r\n'), 'the part mark, 10 high, turning with the piece: ' + JSON.stringify(txt.slice(txt.indexOf('SI\r'))));
  ok(!/places|clear place/.test(said), 'nothing to say: ' + said);
  // the plates themselves: 240 x 70, the mark at the middle of the width; a plate has no outlines on it
  const p = marks.parts.find((q) => q.profile === 'PL10x70' && Math.abs(q.length - 240) < 1).mark;
  ok(files[p].includes('\r\nSI\r\n  v       20.00       30.00        0.00 10r ' + p + '\r\n') && !/^KO/m.test(files[p]), 'a plate carries its own mark only');
}

// a shaped plate lying on the flange: its own outline, not its box. Corners at (0,-50) (300,-50) (100,50) (0,50) of a box 300 x 100
{
  const { m, id } = model((tx, id) => { id.b = ipe(tx); id.t = plate(tx, id.b, 'PL10x100', [400, 0, 155], [700, 0, 155], { outline: { pts: [[0, -50, 0], [300, -50, 0], [100, 50, 0], [0, 50, 0]] } }); });
  const b = build(m.state);
  eq(outl(Nc.ncOutlines(b.byId.get(id.b), b)), [['o', [400, 25], [500, 25], [700, 125], [400, 125]]], 'a four-sided plate keeps its slanted side');
}

// a plate lying on the front of the web and standing 60 out over it where the top flange is coped away for 400: its outline up to the web's edge.
// 100 to 300 along, z 60 to 210: file y 210 to 300 (the face ends there), 360 without the cut
{
  const { m, id } = model((tx, id) => { id.b = ipe(tx); tx.addCut(id.b, { kind: 'cope', end: 'start', side: 'top', length: 400, depth: 30 }); plate(tx, id.b, 'PL10x200', [200, -8.55, 60], [200, -8.55, 210], { rotation: 90 }); });
  const b = build(m.state);
  eq(outl(Nc.ncOutlines(b.byId.get(id.b), b)), [['v', [100, 210], [300, 210], [300, 300], [100, 300]]], 'a plate past the edge of the web is cut off there, not lost');
}

// a shear tab on a column's flange: welded there; the beam it is bolted to, and a column with a bolted end plate, get none
{
  const { m, id } = model((tx, id) => {
    id.c = tx.addMember({ type: 'column', profile: 'HEB200', start: [0, 0, 0], end: [0, 0, 5000] });
    id.b = tx.addMember({ type: 'beam', profile: 'IPE300', start: [0, 0, 3000], end: [4000, 0, 3000] });
    id.d = tx.addMember({ type: 'column', profile: 'HEB200', start: [4000, 0, 0], end: [4000, 0, 5000] });
    id.tab = tx.addConnection({ type: 'sheartab', beam: id.b, end: 'start', column: id.c, params: { tp: 10 } });
    tx.addConnection({ type: 'endplate', beam: id.b, end: 'end', column: id.d });
  });
  const b = build(m.state), get = (i) => outl(Nc.ncOutlines(b.byId.get(i), b)), tab = b.byId.get(id.tab + '.plate'), h = Math.min(tab.profile.b, tab.length), o = get(id.c);
  ok(o.length === 1 && o[0][0] === 'o' && r2(o[0][3][1] - o[0][1][1]) === 10 && [tab.profile.b, tab.length].some((v) => r2(o[0][3][0] - o[0][1][0]) === r2(v)) && h > 0, 'one footprint on the flange toward the beam, as thick as the tab: ' + JSON.stringify(o));
  ok(o[0][1][0] > 2690 && o[0][3][0] < 3010, 'within the depth of the beam');
  eq([get(id.b), get(id.d)], [[], []], 'nothing on the beam, nor on the column the end plate is only bolted to');
}

// pieces with one mark: the stiffeners at the same places, at others, and at the same ones on a beam drawn the other way round
{
  const pair = (x2, flip, top = 120) => model((tx, id) => {
    id.a = ipe(tx, 3000, 0); plate(tx, id.a, 'PL10x70', [1000, -38.55, -120], [1000, -38.55, top]);
    id.b = tx.addMember({ type: 'beam', profile: 'IPE300', position: 'middle', start: [flip ? 3000 : 0, 4000, 0], end: [flip ? 0 : 3000, 4000, 0] });
    plate(tx, id.b, 'PL10x70', [x2, 4000 - 38.55, -120], [x2, 4000 - 38.55, top]);
  }).m;
  const same = await run(pair(1000)), far = await run(pair(1600)), turned = await run(pair(1000, true)), mirror = await run(pair(2000)), wrong = await run(pair(2000, false, 60)), slight = await run(pair(1000.6));
  ok([same, far, turned, mirror, wrong].every((x) => x.marks.parts.find((p) => p.mark === 'b1').count === 2), 'one part mark for the two beams');
  ok(blocks(same.files.b1, 'KO').length === 1 && !/same places/.test(same.said), 'at one place: marked');
  ok(blocks(slight.files.b1, 'KO').length === 1, 'within the marks\' own 1 mm: still one place');
  ok(!blocks(far.files.b1, 'KO').length && blocks(far.files.b1, 'SI').length === 1 && /same places: b1\. Set those plates/.test(far.said), '600 apart: no outline, and it is said: ' + far.said);
  ok(blocks(turned.files.b1, 'KO').length === 1 && !/same places/.test(turned.said), 'the other way round, the same steel: marked');
  // 1000 from the other end on the same side: a full stiffener comes there by turning the beam over end for end; one that is nearer the bottom does not
  ok(blocks(mirror.files.b1, 'KO').length === 1 && !/same places/.test(mirror.said), 'a turned over piece is the same piece');
  ok(!blocks(wrong.files.b1, 'KO').length && /same places: b1/.test(wrong.said), 'a mirrored one is not');
  // holes 899.6 and 899.4 from the start of beams 1000.3 long are one mark (100.7 and 100.9 from the end, both 101), though 900 and 899 seen as
  // they lie; the stiffeners are at one place, and at two
  const round = (x2) => model((tx) => { for (const [y, h, x] of [[0, 899.6, 500], [2000, 899.4, x2]]) { const b = ipe(tx, 1000.3, y); tx.addHole(b, { face: 'web', x: h, y: 0, d: 18 }); plate(tx, b, 'PL10x70', [x, y - 38.55, -120], [x, y - 38.55, 120]); } }).m;
  const near1 = await run(round(500)), far1 = await run(round(600));
  ok(near1.marks.parts.find((p) => p.mark === 'b1').count === 2 && blocks(near1.files.b1, 'KO').length === 1 && !/same places/.test(near1.said), 'one mark by rounding: one place is still one place');
  ok(!blocks(far1.files.b1, 'KO').length && /same places: b1/.test(far1.said), 'and two are two');
  const bare = await run(model((tx) => { plate(tx, ipe(tx), 'PL10x70', [1000, -38.55, -120], [1000, -38.55, 120]); ipe(tx, 3000, 4000); }).m);
  ok(!blocks(bare.files.b1, 'KO').length && /same places: b1/.test(bare.said), 'nor is one with no plate at all');
  // the mark keeps clear of the places either has: 995-1005 and 15-25 (x 20 is under the second's plate)
  const near = await run(pair(20)), at = blocks(near.files.b1, 'SI')[0].rows[0].nums;
  eq(at.slice(0, 2), [30, 145], 'the part mark is clear of an outline that is not written (its box ends at 25, 5 clear)');
}

// where the part mark goes
{
  const at = (part, mark = 'p1') => { const s = blocks(Nc.writeNc1(part, { order: 'o', mark, count: 1, sign: true }), 'SI')[0]; return s ? s.rows[0].nums.slice(0, 2) : null; };
  const one = (fn) => { const { m, id } = model((tx, id) => { id.x = fn(tx); }); return build(m.state).byId.get(id.x); };
  const pl = (w, L, o = {}) => one((tx) => plate(tx, null, 'PL10x' + w, [0, 0, 0], [L, 0, 0], o));
  const hole = (x, y, d = 22) => ({ face: 'plate', x, y, d });
  eq(at(pl(100, 300)), [20, 45], 'a plain plate');
  eq(at(pl(100, 300, { holes: [hole(40, 0)] })), [60, 45], 'past a hole at 40: 40 + 11 + 5 = 56, the next step is 60');   // p1 is 14 wide: 20 to 34 meets 29 - 5
  eq(at(pl(100, 55, { holes: [hole(27.5, 0, 18)] })), [20, 25], 'no room on the middle line: under the hole, at 0.3 of the width');
  ok(at(pl(40, 40, { holes: [hole(20, 0)] })) === null, 'a small plate round a hole has no place');
  ok(at(pl(10, 300)) === null, 'nor a strip narrower than the letters and their edges');
  // a right triangle, 300 x 200, its right angle at the lower far corner: at x 20 on the middle line there is no steel. The slanted side is at
  // y = x * 2/3; the box with 1 mm round it needs (x - 1) * 2/3 >= 106, so x >= 160
  eq(at(pl(200, 300, { outline: { pts: [[0, -100, 0], [300, -100, 0], [300, 100, 0]] } })), [160, 95], 'on the steel of a triangle, not outside it');
  const tri = Nc.writeNc1(pl(100, 300), { order: 'o', mark: 'p1', count: 1, sign: true });
  ok(/\r\nAK\r\n[^]*\r\nSI\r\n[^\r]*\r\nEN\r\n$/.test(tri), 'the last block before the end');
  // the other kinds: the middle of the front face's height
  eq(['C10x20', 'L4x4x3/8', 'HSS6x6x1/4', 'HSS6.000x0.250'].map((profile) => { const p = one((tx) => tx.addMember({ type: 'beam', profile, start: [0, 0, 0], end: [2000, 0, 0] })); const q = p.profile, H = { C: q.d, L: q.b, RHS: q.h, CHS: q.D }[q.kind], s = at(p, 'b1'); return !!s && s[0] === 20 && Math.abs(s[1] - (H / 2 - 5)) < 0.006; }), [true, true, true, true], 'channel, angle, square and round tube');
  // a letter the file cannot hold, and no mark
  ok(/10r \?1\r\n/.test(Nc.writeNc1(pl(100, 300), { order: 'o', mark: 'ñ1', count: 1, sign: true })) && !/^SI/m.test(Nc.writeNc1(pl(100, 300), { order: 'o', mark: ' ', count: 1, sign: true })), 'plain ASCII; an empty mark is not written');
  const { m } = model((tx) => { plate(tx, null, 'PL10x40', [0, 0, 0], [40, 0, 0], { holes: [hole(20, 0)] }); });
  const x = await run(m);
  ok(!/^SI/m.test(x.files.p1) && /no clear place for it on the front face: p1\./.test(x.said), 'and the export says which: ' + x.said);
}

// without the setting (an old file, an older app's settings): marks, drawings, NC files and IFC are what they were, byte for byte.
// The sums were made with the app as it was before the markings.
{
  const { m, id } = model((tx, id) => {
    id.c = [0, 6000].map((x) => tx.addMember({ type: 'column', profile: 'HEB200', start: [x, 0, 0], end: [x, 0, 5000] }));
    id.b = tx.addMember({ type: 'beam', profile: 'IPE300', start: [0, 0, 4000], end: [6000, 0, 4000] });
    tx.addConnection({ type: 'sheartab', beam: id.b, end: 'start', column: id.c[0] }); tx.addConnection({ type: 'endplate', beam: id.b, end: 'end', column: id.c[1] });
    id.c.forEach((c) => tx.addConnection({ type: 'baseplate', column: c, params: { stiffeners: 4 } }));
    const g = ipe(tx, 3000, 5000); plate(tx, g, 'PL10x70', [1000, 5000 - 38.55, -120], [1000, 5000 - 38.55, 120]);
    plate(tx, null, 'PL10x100', [0, 9000, 0], [300, 9000, 0], { outline: { pts: [[0, -50, 0], [300, -50, 0], [100, 50, 0], [0, 50, 0]] }, holes: [{ face: 'plate', x: 50, y: 0, d: 18 }] });
  });
  const sum = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
  const off = await run(m, {}), no = await run(m, { ncMarks: false }), on = await run(m);
  const names = Object.keys(off.files);
  const sheets = JSON.stringify(Sh.shopSet(off.built, off.marks), (k, v) => (["hash", "id", "number", "title", "rev", "partMarks", "adjust" /* not drawn: what can be moved or hidden on the sheet (dim-adjust.js) */, "of", "like", "orphanNotes" /* not drawn: what notes written on a sheet go by (sheet-notes.js) */].includes(k) ? undefined : v));
  const ifc = writeIfc(m.state, off.built, off.marks, null, {}).split('\n').filter((l) => /^#\d+=IFC(BEAM|COLUMN|PLATE|EXTRUDEDAREASOLID|CARTESIANPOINT|PROPERTYSINGLEVALUE)\(/.test(l)).map((l) => l.replace(/'[0-9A-Za-z_$]{22}'/g, '')).join('\n');
  const got = { marks: sum(JSON.stringify([[...off.marks.partMark.values()], [...off.marks.asmMark.values()]])), nc: sum(JSON.stringify(off.files)), sheets: sum(sheets), ifc: sum(ifc) };
  eq(got, { marks: '0f4ce2abbc7adc68', nc: 'db36ad71bff87d05', sheets: 'c5113bf2ae2ce346', ifc: 'f7e9d69ab4526147' }, 'marks, NC files, shop drawings and IFC as before');
  eq(no.files, off.files, 'the setting off is the same as never set');
  // and with it on, the file is the old one with blocks added before EN
  ok(names.every((n) => on.files[n].replace(/\r\n(KO|SI)\r\n[^]*(?=\r\nEN\r\n)/, '') === off.files[n]), 'on: the same file but for the markings');
  ok(/^KO/m.test(on.files.b2) && names.every((n) => /^SI/m.test(on.files[n])), 'which are there');
  eq(on.said.replace(/ Without the.*?: [^.]*\.( Set those plates[^.]*\.)?/g, ''), off.said, 'the same words but for them');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
