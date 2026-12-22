#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve.mjs — members rolled to an arc (curve.js): the arc, the part as cut before rolling, marks, the shop drawing, the NC file,
 * lists, plans and elevations, a mirror, the file version, and that nothing changes for a model without one.
 *   node bin/test-detailcraft-curve.mjs
 *
 * Worked by hand: a chord of 6000 with a rise of 1000 is an arc of R = (3000² + 1000²) / (2 × 1000) = 5000 whose center is 4000 under the chord
 * (3-4-5), so half its angle has the sine 0.6 and it is 2 × 5000 × asin 0.6 = 6435.01 long. 1600 from the start is 1400 from the middle: sine 0.28,
 * cosine 0.96 (7-24-25), so the arc stands 5000 × 0.96 − 4000 = 800 over the chord there, 5000 (asin 0.6 − asin 0.28) = 1798.54 along it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I18n = await load('i18n.js');
I18n.init({ strings: words('en') });
const C = await load('curve.js'), Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Pr = await load('profiles.js');
const Sh = await load('shop.js'), Nc = await load('nc1.js'), D = await load('drawings.js'), Rp = await load('report.js'), { kissFile } = await load('kiss.js'), { spliceZones } = await load('nest-splice.js'), { piecesFromMarks } = await load('nest.js');
const { transformRefs, mirrorXf, rotateXf, applyPt } = await load('transform.js'), { copyClip, readClip, pasteInto } = await load('clipboard.js'), { frame } = await load('geom.js'), { partSolid } = await load('solidview.js');
const { writeIfc } = await load('ifc.js'), Rb = await load('rebar.js'), { steelUsd } = await load('usd-detailcraft.js'), { selectionItems } = await load('winsel.js'), { textWidth } = await load('pdf.js'), { picks } = await load('erection.js');

const exportIfc = (st, b, k) => writeIfc(st, b, Object.assign(k, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date(0) });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ', not ' + b);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const make = (f) => { const m = new Md.Model(); let ids; m.change('x', (tx) => { ids = f(tx); }); const b = build(m.state); return { m, b, ids, k: markParts(b), p: b.byId.get([ids].flat()[0]) }; };
const beam = (tx, y, o = {}) => tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: [0, y, 3000], end: [6000, y, 3000], ...o });
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const up = { rise: 1000, axis: 'strong' }, down = { rise: -1000, axis: 'strong' }, out = { rise: 1000, axis: 'weak' }, back = { rise: -1000, axis: 'weak' };
const DEV = 6435.01, HOLE = 1798.54;

console.log('the arc');
{
  near(C.radiusOf(6000, 1000), 5000, 1e-9, 'radius');
  const c = C.partCurve(up, 6000, 0, 6000);
  near(c.dev, DEV, 0.01, 'developed length'); near(C.arcBetween(c, 0, 1600), HOLE, 0.01, 'along the arc to 1600');
  eq(C.bendPoint(c, 0, 0, 1600).map((v) => Math.round(v * 1e6) / 1e6), [0, 800, 1600], 'the center line there');
  // 100 over the center line at the start: 100 further from the center, along a radius with sine -0.6 and cosine 0.8
  eq(C.bendPoint(c, 0, 100, 0).map((v) => Math.round(v * 1e6) / 1e6), [0, 80, -60], 'a flange at the end turns with the section');
  eq(C.bendPoint(C.partCurve(back, 6000, 0, 6000), -100, 7, 3000).map((v) => Math.round(v * 1e6) / 1e6), [-1100, 7, 3000], 'about the weak axis, the other way');
  const xs = C.stations(c, 0, 6000); let sag = 0;
  for (let i = 1; i < xs.length; i++) { const [p, q] = [xs[i - 1], xs[i]].map((x) => C.bendPoint(c, 0, 0, x)), y = (p[1] + q[1]) / 2 + 4000, x = (p[2] + q[2]) / 2 - 3000; sag = Math.max(sag, 5000 - Math.hypot(x, y)); }
  ok(sag < 0.51 && Math.abs(xs[0]) < 1e-6 && Math.abs(xs[xs.length - 1] - 6000) < 1e-6, 'the stations draw it within half a millimeter: ' + sag);
  eq([C.cleanCurve(null), C.cleanCurve({ rise: 0 }), C.cleanCurve({ rise: 'x' }), C.cleanCurve({ rise: 1e9 })], [null, null, null, null], 'no curve'); eq(C.cleanCurve({ rise: '250', axis: '<b>' }), { rise: 250, axis: 'strong' }, 'an axis it does not know');
}

console.log('the member and its file');
const one = (curve, each) => make((tx) => { const id = beam(tx, 0, curve ? { curve } : {}); each?.(tx, id); return id; });
{
  const { m, p, ids } = one(up, (tx, id) => tx.addHole(id, { face: 'web', x: 1600, y: 0, d: 22 }));
  near(p.curve.dev, DEV, 0.01, 'the part has its developed length'); near(p.length, 6000, 1e-9, 'and its chord');
  near(p.weight, Pr.getProfile('W16x26').mass * 6.43501, 0.001, 'weighed by it'); near(Rp.paintArea(p), Pr.getProfile('W16x26').perimeter * 6435.01 / 1e6, 1e-4, 'painted by it');
  const no = (patch) => { try { m.change('n', (tx) => tx.updateMember(ids, patch)); return ''; } catch (e) { return e.message; } };
  ok(/half its length/.test(no({ curve: { rise: 3000, axis: 'strong' } })), 'a half circle is refused'); ok(/half its length/.test(no({ end: [1900, 0, 3000] })), 'and so is a chord too short for the rise'); eq(m.member(ids).curve, up, 'the member is as it was');
  const j = JSON.parse(m.toJSON()); eq([j.version, Md.VERSION_FORMED], [5, 5], 'written as version 5');
  ok(j.version > Md.VERSION_RULES, 'over the 4 an older app reads: it refuses the file as a newer one');
  eq(Md.readModel(m.toJSON()).state.members[0].curve, up, 'read back');
  j.members[0].curve = { rise: 5000, axis: 'strong' }; ok(!Md.readModel(JSON.stringify(j)).state.members[0].curve, 'a damaged file: a rise that does not fit is let go');
  j.members[0] = { ...j.members[0], type: 'plate', profile: 'PL10x100', curve: up }; ok(!Md.readModel(JSON.stringify(j)).state.members[0].curve, 'a plate is not rolled');
  const { clip } = copyClip(m.state, [{ kind: 'member', id: ids }]); m.change('p', (tx) => pasteInto(tx, readClip(JSON.stringify(clip)), [0, 2000, 0]));
  eq(m.state.members.map((q) => q.curve), [up, up], 'copied and pasted'); m.undo(); m.change('s', (tx) => tx.updateMember(ids, { curve: null }));
  ok(!('curve' in m.member(ids)) && JSON.parse(m.toJSON()).version === 2, 'made straight again: the old file version'); m.undo(); eq(m.member(ids).curve, up, 'undo');
}

console.log('a model without a rolled member is as it was');
{
  const set = (curved) => { const { m, ids } = make((tx) => { const id = beam(tx, 0, curved ? { curve: out } : {}); tx.addHole(id, { face: 'top', x: 700, y: 40, d: 18 }); tx.addCut(id, { kind: 'cope', end: 'end', side: 'top', length: 90, depth: 30 }); return id; }); if (curved) m.change('s', (tx) => tx.updateMember(ids, { curve: null })); return m; };
  const all = (m) => { const b = build(m.state), k = markParts(b), p = b.parts[0], w = { mark: 'b1', count: 1 }; return { file: m.toJSON().replace(/"seq":.*/, ''), forms: [...k.forms], nc: Nc.writeNc1(p, w), dwg: Sh.shopDrawing(p, w), set: D.drawingSet(m.state, b, k, {}).sheets.map((s) => s.items), ifc: exportIfc(m.state, b, k) }; };
  const a = all(set(false)), b = all(set(true)); for (const q of Object.keys(a)) if (q !== 'file') eq(String(JSON.stringify(a[q])).replace(/m-?[0-9a-z]+/g, 'm'), String(JSON.stringify(b[q])).replace(/m-?[0-9a-z]+/g, 'm'), 'the same ' + q);
  ok(!/roll|curve/i.test(JSON.stringify([a.forms, a.file])), 'and no word of it in the marks or the file'); const p = one(null).p; ok(C.straight(p) === p, 'a straight part is not even copied');
}

console.log('as cut: shop drawing, NC file, lists');
const drill = (tx, id) => { tx.addHole(id, { face: 'web', x: 1600, y: 0, d: 22 }); tx.addCut(id, { kind: 'cope', end: 'end', side: 'top', length: 100, depth: 40 }); };
{
  const { m, b, k, p } = one(up, drill), q = C.straight(p);
  near(q.length, DEV, 0.01, 'its length'); near(q.holes[0].x, HOLE, 0.01, 'its hole'); ok(C.straight(q) === q, 'as cut once, not twice');
  const cope = 5000 * (Math.asin(0.6) - Math.asin(0.58)); near(q.cuts[0].length, cope, 1e-6, 'the last 100 of the chord, 2900 to 3000 from the middle, along the arc');   // 123.97
  const sheet = Sh.shopDrawing(p, { mark: 'b1', count: 2 }), t = texts(sheet).join(' ');
  ok(/ROLL TO R = 5000 mm, ABOUT THE STRONG AXIS/.test(t) && /Chord 6000, rise 1000 at mid-chord; cut to the developed length 6435 before rolling/.test(t), 'how to roll it and how to check it');
  eq(sheet.dims.filter((d) => d.dir === 'h').slice(0, 3).map((d) => d.value), [1799, 4636, 6435], 'dimensions of the straight bar');
  const nc = Nc.readNc1(Nc.writeNc1(p, { mark: 'b1' })), bo = nc.blocks.find((x) => x.type === 'BO').rows[0].nums;
  near(nc.header.length, DEV, 0.01, 'NC: the bar the saw cuts'); near(bo[0], HOLE, 0.01, 'NC: the hole on it'); ok(!/ROLL/.test(Nc.writeNc1(one(null).p, { mark: 'b2' })), 'NC: no such note for a straight beam');
  near(k.parts[0].length, DEV, 0.01, 'parts list'); near(Rp.phaseReport(m.state, b, k, { byFooting: new Map() }).phases[0].rows[0].length, DEV, 0.01, 'phase report');
  const kiss = kissFile(m.state, b, k, { date: new Date(0) }).text; ok(kiss.includes(',6435.01,') && kiss.includes(',' + cope.toFixed(2) + ','), 'KISS: length and cope');
  ok(new RegExp("'Length',\\$,IFCLENGTHMEASURE\\(6435\\.01").test(exportIfc(m.state, b, k)), 'IFC: the length it is cut to'); near(Number(/cadcraft:length = ([\d.]+)/.exec(String(steelUsd(b, k, { format: 'usda', name: 'x' }).data))?.[1]), DEV / 1000, 1e-4, 'USD: the same');
  const z = spliceZones(b, [p.id], 150); near(z[0][1], HOLE - 11 - 150, 0.01, 'a shop splice keeps clear of the hole on the bar'); near(z[1][1], DEV - cope - 150, 0.01, 'and of the cope');
  ok(piecesFromMarks(k, b).some((x) => Math.abs(x.length - DEV) < 0.01), 'the cut list');
}
{
  const say = (curve, profile = 'W16x26') => { const { p } = make((tx) => beam(tx, 0, { profile, curve })); return [texts(Sh.shopDrawing(p, { mark: 'b1' })).join(' '), Nc.writeNc1(p, { mark: 'b1' })]; };
  // the elevation has +v up and is seen from the -u side; NC faces: v on the -u side, o on top (a channel's top flange is u, an angle's u is the leg along v, its v the leg at the bottom)
  for (const [curve, dwg, nc] of [[up, 'THE TOP', 'o OUTSIDE'], [down, 'THE BOTTOM', 'o INSIDE'], [out, 'THE BACK', 'v INSIDE'], [back, 'THE SIDE FACING YOU', 'v OUTSIDE']]) {
    const [a, b] = say(curve); ok(new RegExp(dwg + ' [A-Z ]*OF? ?[A-Z ]*OUTSIDE OF THE BEND').test(a) || new RegExp(dwg + '.* IS THE OUTSIDE OF THE BEND').test(a), 'drawing: ' + dwg); ok(b.includes('FACE ' + nc), 'NC: ' + nc);
  }
  ok(say(up, 'C10x20')[1].includes('FACE u OUTSIDE') && say(up, 'L4x4x1/4')[1].includes('FACE v INSIDE') && say(back, 'L4x4x1/4')[1].includes('FACE u OUTSIDE'), 'a channel and an angle by their own faces'); ok(!/FACE/.test(say(up, 'HSS4.000x0.250')[1]), 'a round tube has none');
  for (const l of ['en', 'es-MX', 'es-ES']) for (const paper of ['A4', 'A3']) {
    I18n.init({ strings: { ...words('en'), ...words(l) } }); const s = Sh.shopDrawing(one(back).p, { mark: 'b1', paper }), bold = s.items.filter((i) => i.k === 'text' && i.bold && i.x === 30 && i.h === 2.5);
    ok(bold.length >= 3 && bold.every((i) => 30 + textWidth(i.s, 2.5, true) < s.w - 190 && i.y > 12), l + ' ' + paper + ': the notes are clear of the title block'); ok(Nc.writeNc1(one(back).p, { mark: 'b1' }).split('\r\n').slice(22, 26).every((x) => !x.includes('?') && x.trim().length <= 50), l + ': the NC text lines fit');
  }
  I18n.init({ strings: words('en') });
}

console.log('part marks');
{
  const two = (a, b, o = {}, each = null) => { const { k, ids } = make((tx) => [a, b].map((curve, i) => { const id = beam(tx, i * 3000, { ...o, ...(curve ? { curve } : {}) }); each?.(tx, id, i); return id; })); return k.partMark.get(ids[0]) === k.partMark.get(ids[1]); };
  const nth = (v, i) => (Array.isArray(v) ? v[i] : v), hole = (face, x = 3000, y = 40) => (tx, id, i) => tx.addHole(id, { face: nth(face, i), x: nth(x, i), y: nth(y, i), d: 22 });
  ok(two(up, up) && !two(up, null) && !two(up, { rise: 900, axis: 'strong' }) && !two(up, out), 'rolled alike; one straight; another rise; another axis');
  ok(two(up, down), 'a plain beam is the same either way up'); ok(!two(up, down, {}, hole('top')), 'a hole outside the bend and one inside it'); ok(two(up, down, {}, hole(['top', 'bottom'])), 'the same beam turned over'); ok(two(up, up, {}, hole('web', [1600, 4400])), 'the same beam turned end for end'); ok(two(null, null, {}, hole('web', 1600, [40, -40])) && !two(up, up, {}, hole('web', 1600, [40, -40])), 'a hole over the middle of the web or under it: only a straight beam can be turned over to match');
  ok(!two(out, back, { profile: 'C10x20' }), 'a channel toes out and toes in'); ok(two(up, back, { profile: 'HSS4.000x0.250' }), 'a round tube rolled any way');
}
// bars of one length cut from beams whose arcs have their middles at different places: one set back at its start, one at its end
{
  const part = (id, profile, a, y, x) => ({ id, type: 'beam', profile: Pr.getProfile(profile), profileName: profile, material: 'A992', frame: { ...frame([0, y, 0], [5800, y, 0], 0), len: 5800 }, voff: 0, length: 5800, weight: 1, holes: x ? [{ face: 'web', x, y: 0, d: 22 }] : [], cuts: [], endCuts: null, curve: C.partCurve(out, 6000, a, 5800), start: [0, y, 0], end: [5800, y, 0] });
  const rib = (id, main, x, y, z = 0) => ({ id, type: 'plate', profile: Pr.getProfile('PL10x100'), profileName: 'PL10x100', material: 'A36', frame: { ...frame([x, y, z - 50], [x, y, z + 50], 0), len: 100 }, voff: 0, length: 100, weight: 1, holes: [], cuts: [], endCuts: null, start: [x, y, z - 50], end: [x, y, z + 50], attachTo: main });
  const mark = (parts) => markParts({ parts, byId: new Map(parts.map((p) => [p.id, p])) }), bars = (x2) => mark([part('a', 'W16x26', 200, 0, 1000), part('b', 'W16x26', 0, 5000, x2)]).parts.length;
  // 1000 along each: from the middle -2800 to -1800 and -3000 to -2000: 5000 (asin 0.56 - asin 0.36) = 1130.17 and 5000 (asin 0.6 - asin 0.4) = 1159.92
  near(C.straight(part('a', 'W16x26', 200, 0, 1000)).holes[0].x, 5000 * (Math.asin(0.56) - Math.asin(0.36)), 1e-6, 'one bar\'s hole'); near(C.straight(part('b', 'W16x26', 0, 0, 1000)).holes[0].x, 5000 * (Math.asin(0.6) - Math.asin(0.4)), 1e-6, 'the other\'s');
  eq([bars(1000), bars(4800)], [2, 1], 'marks: 30 mm apart on the bar they differ, at the mirrored place they do not');
  const asm = (x2) => { const k = mark([part('a', 'W16x26', 200, 0), part('b', 'W16x26', 0, 5000), rib('r1', 'a', 1000, 0), rib('r2', 'b', x2, 5000)]); return [k.partMark.get('a') === k.partMark.get('b'), k.asmMark.get('a') === k.asmMark.get('b')]; };
  eq([asm(4800), asm(1000)], [[true, true], [true, false]], 'and so for a plate welded to them');
  // a round tube: the plate outside the bend or beside it, whichever way the tube was rolled
  const tube = (id, y, curve) => ({ ...part(id, 'HSS4.000x0.250', 0, y), length: 6000, curve: C.partCurve(curve, 6000, 0, 6000) });
  // its frame has u = y and v = z: rolled about the strong axis the arc goes up, about the weak axis to +y. Each plate stands off the tube with its 100 across
  const f = tube('t', 0, out).frame; eq([f.u, f.v].map((q) => q.map((n) => Math.round(n) + 0)), [[0, 1, 0], [0, 0, 1]], 'the frame'); const flat = (id, main, y) => ({ ...rib(id, main, 1000, y), frame: { ...frame([1000, y - 50, 0], [1000, y + 50, 0], 90), len: 100 }, start: [1000, y - 50, 0], end: [1000, y + 50, 0] });
  const rails = (second) => mark([tube('a', 0, up), rib('r1', 'a', 1000, 0, 100), tube('b', 5000, out), second]).assemblies.length;
  eq([rails(flat('r2', 'b', 5100)), rails(flat('r2', 'b', 4900)), rails(rib('r2', 'b', 1000, 5000, 100))], [1, 2, 2], 'tubes with a plate outside the bend, inside it, beside it');
}

console.log('drawings');
{
  const { m, b, k, p } = make((tx) => { tx.setGrids({ x: [{ label: '1', at: 0 }, { label: '2', at: 6000 }], y: [{ label: 'A', at: 0 }] }); tx.setLevels([{ name: 'L0', z: 0 }, { name: 'L1', z: 3000 }]); const id = beam(tx, 0, { curve: up }); beam(tx, 400, { curve: { rise: 1000, axis: 'weak' } }); return id; });
  const set = D.drawingSet(m.state, b, k, {}), tall = (id) => { const s = set.sheets.find((q) => q.id === id), n = Number(/1:(\d+)/.exec(s.scale)[1]); return s.items.filter((i) => i.k === 'path' && i.closed && i.w === 0.35 && i.pts.length > 12).map((i) => (Math.max(...i.pts.map((q) => q[1])) - Math.min(...i.pts.map((q) => q[1]))) * n); };
  // from the lowest corner at an end (the section turned, cosine 0.8) to the top at mid-chord: 1000 + d / 2 + 0.8 d / 2, and b for the flanges in plan
  const pr = p.profile, elev = tall('elevation:y:A'), plan = tall('plan:L1');
  ok(elev.some((h) => Math.abs(h - (1000 + 0.9 * pr.d)) < 1), 'an elevation shows the arc: ' + elev + ' of ' + (1000 + 0.9 * pr.d)); ok(plan.some((h) => Math.abs(h - (1000 + 0.9 * pr.bf)) < 1), 'a plan too: ' + plan + ' of ' + (1000 + 0.9 * pr.bf));
  // its label stands by the crown of the arc: within the width it is drawn with and the labels' own steps, not 1000 away on the line between its ends
  const sheet = set.sheets.find((q) => q.id === 'elevation:y:A'), n = Number(/1:(\d+)/.exec(sheet.scale)[1]), label = sheet.items.find((i) => i.k === 'text' && i.s === k.partMark.get(p.id) + ' W16x26' || i.k === 'text' && i.s === k.asmMark.get(p.id) + ' W16x26');
  const arc = sheet.items.find((i) => i.k === 'path' && i.closed && i.pts.length > 12), top = Math.max(...arc.pts.map((q) => q[1])); ok(label && Math.abs(label.y - top) < pr.d / n + 8 && 1000 / n > 8, 'its label is by the arc: ' + label?.y + ' at ' + top);
  ok(set.sheets.some((s) => texts(s).some((q) => q.includes('is rolled to R = 5000 mm'))), 'the assembly drawing says it is rolled');
}
{
  const { b, k, p } = one(up, (tx, id) => { tx.addHole(id, { face: 'web', x: 1600, y: 0, d: 22 }); tx.addMember({ type: 'plate', profile: 'PL10x100', start: [1600, 60, 2900], end: [1600, 60, 3100], attach: id }); }), G = D.assemblyGeometry(b, k, p.id), xs = G.boxes[0].pts.map((q) => q[0]);
  near(G.ext[0][1] - G.ext[0][0], DEV, 0.01, 'an assembly is as long as the bar'); near(G.holes[0].c[0], HOLE, 0.01, 'its hole where the part\'s own drawing has it'); near(G.boxes[0].center[0], HOLE, 0.01, 'a plate goes along'); near(Math.max(...xs) - Math.min(...xs), 10, 0.01, 'as thick as it is');
  const print = (curve) => { const q = one(curve), r = D.partPrints(q.b, q.k); return [r.detail.get('part:' + q.ids), r.ga.get('part:' + q.ids)]; }, a = print(up), c = print(down); ok(a[0] !== c[0] && a[1] !== c[1], 'a revision cloud when it is rolled the other way');
}

console.log('the lift');
{
  const { m, b, k, ids } = one(up), [l] = picks(m.state, b, k), s = one(null), [t] = picks(s.m.state, s.b, s.k), v = one(out), [w] = picks(v.m.state, v.b, v.k);
  // the middle of an arc is R sin(a) / a from its center: 5000 × 0.6 / asin 0.6 = 4662.0, so 662.0 over the chord
  const over = 5000 * 0.6 / Math.asin(0.6) - 4000; near(over, 662, 0.05, 'worked');
  near(l.hi[2], 4000, 0.6, 'the hook clears the top of the arc, not the chord'); near(l.cg[2], 3000 + over, 0.6, 'its center of gravity'); near(l.cg[0], 3000, 1e-6, 'half way along'); near(w.cg[1], over, 0.6, 'bent sideways: the load hangs off the line'); eq([t.cg, t.boxes.length], [[3000, 0, 3000], 1], 'a straight one is one box, as before');
  ok(l.id === ids && l.boxes.every((q, i) => !i || dist(q.a, l.boxes[i - 1].b) < 1e-9), 'its boxes run on along the arc');
  // an end mitred to a post: its boxes are still square ones along the arc, as a straight member's are (the last leaned over with the cut)
  for (const curve of [up, down]) {
    const c = one(curve, (tx, id) => { const post = tx.addMember({ type: 'column', profile: 'W16x26', position: 'middle', start: [6000, 0, 0], end: [6000, 0, 3000], rotation: 0 }); tx.addConnection({ type: 'mitre', a: id, aEnd: 'end', b: post, bEnd: 'end' }); }), q = picks(c.m.state, c.b, c.k).find((x) => x.id === c.ids);
    ok(c.p.endCuts, 'its end is cut: ' + JSON.stringify(c.b.problems));
    ok(q.boxes.length > 5 && q.boxes.every((x) => { const d = x.b.map((v, k) => v - x.a[k]), L = Math.hypot(...d); return L > 1 && Math.abs(d.reduce((t, v, k) => t + v * x.v[k], 0)) < 1e-3 * L; }), `rise ${curve.rise}: its boxes are square`);
  }
}

console.log('the solid, a window, a mirror');
{
  const { p, m, b, ids } = one(up), d = p.profile.d, O = [3000, 0, -1000], reach = (q) => Math.hypot(q[0] - O[0], q[2] - O[2]);   // the center: 4000 under the chord at z = 3000
  const pts = partSolid(p).edges.flatMap((e) => [e.a, e.b]); near(Math.max(...pts.map(reach)), 5000 + d / 2, 0.01, 'the outside flange is on the larger circle'); near(Math.min(...pts.map(reach)), 5000 - d / 2, 0.01, 'the inside one on the smaller');
  const segs = selectionItems(m.state, b).find((i) => i.ref.id === ids).segs.flat(); near(Math.max(...segs.map((q) => q[2])), 4000 + d / 2, 0.6, 'a selection window finds it where it is drawn');
  const mid = (q) => C.rolledPoint(q, 1600, 0, 0);
  for (const profile of ['W16x26', 'C10x20', 'L4x4x1/4', 'L6x4x3/8', 'HSS6x4x1/4']) for (const curve of [up, down, out, back]) for (const [xf, name] of [[mirrorXf([0, 0], [0, 1000]), 'mirror across'], [mirrorXf([0, 500], [1000, 500]), 'mirror along'], [rotateXf([0, 0], 30), 'rotation']]) {
    const { m: q, ids: id } = make((tx) => beam(tx, 0, { profile, curve, rotation: 25 })), at = () => build(q.state).byId.get(id), want = applyPt(xf, mid(at())); q.change('m', (tx) => transformRefs(tx, tx.s, [{ kind: 'member', id }], xf));
    const now = at(); ok(Math.min(dist(mid(now), want), dist(C.rolledPoint(now, 4400, 0, 0), want)) < 0.01, name + ' of ' + profile + ' ' + JSON.stringify(curve));
  }
}

console.log(`\ndetailcraft curve: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
