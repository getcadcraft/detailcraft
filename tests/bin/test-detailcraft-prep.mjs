#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// module: DetailCraft suite
/**
 * test-detailcraft-prep.mjs — FX.1153 weld edge preparation and FX.1154 cone (countersink) holes: the model (checks, one undo step, save and
 * reopen, cleaning on load, mirror, paste), the numbers, the shop and assembly drawings, the preparation list, the NC and DXF files.
 *   node bin/test-detailcraft-prep.mjs [--build dev] [--out dir]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', opt('--build', 'dev'));
const OUT = opt('--out', fs.mkdtempSync(path.join(os.tmpdir(), 'dc-prep-')));
fs.mkdirSync(OUT, { recursive: true });
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Pr = await load('prep.js'), Nc = await load('nc1.js');
const { shopDrawing } = await load('shop.js'), Dw = await load('drawings.js'), { plateDxf, cutFiles } = await load('cutfile.js'), Tf = await load('transform.js'), Cb = await load('clipboard.js');
const { parseCsv } = await load('csv.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);
const throws = (fn) => { try { fn(); return false; } catch { return true; } };

const m = new Md.Model(Md.emptyState('prep'));
let plate, shaped, beam, hole;
m.change('setup', (tx) => {
  plate = tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'S355', start: [0, 0, 0], end: [300, 0, 0], position: 'middle', rotation: 0 });
  shaped = tx.addMember({ type: 'plate', profile: 'PL12x200', material: 'S355', start: [0, 1000, 0], end: [500, 1000, 0], outline: { pts: [[0, -100], [500, -100], [500, 100], [0, 0]] }, position: 'middle', rotation: 0 });
  beam = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, 3000, 0], end: [2000, 3000, 0], position: 'middle', rotation: 0 });
  hole = tx.addHole(plate, { face: 'plate', x: 100, y: 0, d: 20 });
  tx.addHole(plate, { face: 'plate', x: 200, y: 50, d: 20 });
});
const mem = (id) => m.state.members.find((x) => x.id === id);

// ---- numbers
const g1 = { edge: 0, type: 'v', angle: 30, land: 2, gap: 2, side: 'near' };
let geo = Pr.prepGeo(g1, 20);
near(geo.depth, 18, 'single: bevel depth = t - land'); near(geo.run, 18 * Math.tan(Math.PI / 6), 'single: run = depth * tan(angle)', 0.001); near(geo.y, 2, 'single: Y = land');
geo = Pr.prepGeo({ ...g1, type: 'double-v', land: 4 }, 20);
near(geo.depth, 8, 'double: each bevel depth = (t - land) / 2'); near(geo.y, 12, 'double: Y = t - own depth');
near(Pr.coneDepth(20, { D: 32, angle: 90 }), 6, 'cone depth for D32 on a 20 hole at 90 degrees');
near(Pr.coneDepth(20, { D: 40, angle: 60 }), 10 / Math.tan(Math.PI / 6), 'cone depth at 60 degrees', 0.001);

// ---- model: checks, one undo step, values
ok(throws(() => m.change('x', (tx) => tx.addPrep(beam, g1))), 'a beam takes no edge preparation');
ok(throws(() => m.change('x', (tx) => tx.addPrep(plate, { ...g1, angle: 90 }))), 'angle 90 refused');
ok(throws(() => m.change('x', (tx) => tx.addPrep(plate, { ...g1, land: 20 }))), 'root face equal to the thickness refused');
ok(throws(() => m.change('x', (tx) => tx.addPrep(plate, { ...g1, edge: 7 }))), 'an edge the plate lacks refused');
ok(throws(() => m.change('x', (tx) => tx.addPrep(plate, { ...g1, type: 'u' }))), 'unknown type refused');
ok(!mem(plate).preps, 'refusals leave nothing behind');
const before = m.history ? m.history.length : null;
m.change('prep', (tx) => { tx.addPrep(plate, g1); tx.addPrep(plate, { ...g1, edge: 2, type: 'double-bevel', land: 4, side: 'far' }); tx.addPrep(shaped, { ...g1, edge: 3, side: 'far' }); });
ok(mem(plate).preps.length === 2 && mem(plate).preps[0].id.startsWith('g'), 'two preparations stored with ids');
m.change('replace', (tx) => tx.addPrep(plate, { ...g1, angle: 35 }));
ok(mem(plate).preps.length === 2 && mem(plate).preps.find((g) => g.edge === 0).angle === 35, 'a second preparation on the same edge replaces the first');
m.undo();
ok(mem(plate).preps.find((g) => g.edge === 0).angle === 30, 'undo brings back the first: one step');
ok(throws(() => m.change('x', (tx) => tx.setHoleCone(plate, hole, { D: 20, angle: 90 }))), 'cone not larger than the hole refused');
ok(throws(() => m.change('x', (tx) => tx.setHoleCone(plate, hole, { D: 60, angle: 30 }))), 'a cone deeper than the plate refused');
m.change('cone', (tx) => { tx.setHoleCone(plate, hole, { D: 32, angle: 90, side: 'near' }); tx.setHoleCone(plate, mem(plate).holes[1].id, { D: 34, angle: 90, side: 'far' }); });
ok(mem(plate).holes[0].cone.D === 32 && mem(plate).holes[1].cone.side === 'far', 'cones stored on the holes');

// ---- file: save, reopen, cleaning, old builds
const text = m.toJSON();
const back = new Md.Model(); back.load(text);
const st2 = back.state;
const p2 = st2.members.find((x) => x.type === 'plate' && x.profile === 'PL20x200');
ok(p2.preps.length === 2 && p2.holes.every((h) => h.cone) && p2.holes[0].cone.angle === 90, 'saved and reopened: preparations and cones survive');
const dirty = JSON.parse(text);
const dp = dirty.members.find((x) => x.profile === 'PL20x200');
dp.preps.push({ edge: 1, type: 'u', angle: 30 }, { edge: 0, type: 'v', angle: 30 }, { edge: 3, type: 'v', angle: 500 }, 'junk', { edge: 1, type: 'v', angle: 20, land: 1e9 });
dp.holes[0].cone = { D: 5, angle: 90 };   // smaller than its hole
dp.holes[1].cone = { D: 'x' };
dirty.members.find((x) => x.type === 'beam').preps = [{ edge: 0, type: 'v', angle: 30, land: 1, gap: 1 }];
const cleaned = new Md.Model(); cleaned.load(JSON.stringify(dirty)); const cs = cleaned.state;
const cp = cs.members.find((x) => x.profile === 'PL20x200');
ok(cp.preps.length === 2, 'on load: unknown type, duplicate edge, out-of-range values and junk dropped: ' + cp.preps.length);
ok(!cp.holes[0].cone && !cp.holes[1].cone, 'on load: a cone smaller than its hole, or not a number, is dropped');
ok(!cs.members.find((x) => x.type === 'beam').preps, 'on load: preparations on a beam are dropped');
ok(!('preps' in new Md.Model(Md.emptyState('x')).state), 'a model without any has no key');

// ---- built part, drawings
const mk = () => { const b = build(m.state); return { b, k: Mk.markParts(b) }; };
let { b, k } = mk();
const part = b.byId.get(plate), mark = k.partMark.get(plate);
ok(part.preps.length === 2 && part.holes.every((h) => h.cone), 'the built part carries both');
near(part.weight, 20 * 200 * 300 * 7.85e-6, 'weight stays gross (a bevel is not taken off)', 0.05);
const pp = Pr.partPreps(part);
ok(pp.length === 2 && pp[0].n === 1 && pp[0].len === 300 && pp[1].len === 300, 'edge 0 and 2 are the long edges: 300 mm');
const shop = shopDrawing(part, { mark, count: 1, model: 't', date: 'd' });
const texts = shop.items.filter((i) => i.k === 'text').map((i) => i.s);
ok(texts.includes(Pr.prepMark(mark, 1)) && texts.includes(Pr.prepMark(mark, 2)), 'shop sheet: both preparation marks in the face view');
ok(texts.some((s) => s.includes(Pr.prepMark(mark, 1) + ' edge 1') && s.includes('Single V 30') && s.includes('root face 2')), 'shop sheet: the row has mark, edge and values: ' + texts.filter((s) => s.includes('edge 1')).join('|'));
ok(texts.some((s) => /Double bevel 30.*root face 4/.test(s)), 'shop sheet: double bevel row');
ok(texts.some((s) => /2 x .*20 countersunk .*32 x 90/.test(s)) || texts.some((s) => /1 x .*countersunk .*32 x 90/.test(s)), 'shop sheet: hole schedule counts the cone holes: ' + texts.filter((s) => /countersunk/.test(s)).join('|'));
ok(texts.some((s) => /C1/.test(s)) && shop.items.some((i) => i.k === 'circle' && i.dash), 'shop sheet: cone circle (far side dashed) and its mark');
ok(shop.items.some((i) => i.k === 'path' && i.dash && i.pts.length === 2), 'shop sheet: dashed prepared edge');
const plain = shopDrawing(b.byId.get(plate), { mark });
{ const m2 = new Md.Model(Md.emptyState('p')); m2.change('a', (tx) => { const q = tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'S355', start: [0, 0, 0], end: [300, 0, 0], position: 'middle', rotation: 0 }); tx.addHole(q, { face: 'plate', x: 100, y: 0, d: 20 }); });
  const bb = build(m2.state), kk = Mk.markParts(bb); const sh = shopDrawing(bb.parts[0], { mark: kk.partMark.get(bb.parts[0].id), count: 1 });
  ok(!sh.items.some((i) => i.k === 'text' && /G1|countersunk|Edge preparation/.test(i.s)), 'a plate without any looks as before (no prep text)'); }
const sShaped = shopDrawing(b.byId.get(shaped), { mark: k.partMark.get(shaped), count: 1 });
ok(sShaped.items.some((i) => i.k === 'text' && /Single V 30/.test(i.s)), 'shaped plate sheet carries its preparation');
// assembly sheet: a built-up pair so the plate is in an assembly with a main part
const m3 = new Md.Model(Md.emptyState('asm'));
let main3, sub3;
m3.change('a', (tx) => { main3 = tx.addMember({ type: 'plate', profile: 'PL20x300', material: 'S355', start: [0, 0, 0], end: [1000, 0, 0], position: 'middle', rotation: 0 }); sub3 = tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'S355', start: [200, 0, 0], end: [500, 0, 0], position: 'middle', rotation: 90 }); tx.setAttach([sub3], main3, 6); tx.addPrep(sub3, { ...g1, edge: 0 }); });
{ const bb = build(m3.state), kk = Mk.markParts(bb), row = kk.asms ? kk.asms[0] : kk.parts.find((r) => r.ids[0] === main3);
  const rows = (kk.assemblies || kk.parts); const asmRow = (kk.assemblies || []).find((r) => r.ids?.[0] === main3) || row;
  let sheet; try { sheet = Dw.assemblySheet(bb, kk, asmRow, 0); } catch (e) { console.log('assemblySheet: ' + e.message); }
  ok(sheet && sheet.S.items.some((i) => i.k === 'text' && /on .*edge 1: Single V 30/.test(i.s)), 'assembly sheet: note line with the preparation, its mark and the part'); }

// ---- list
const rows = Pr.prepRows(b, k);
ok(rows.filter((r) => r.item === 'edge').length === 3 && rows.filter((r) => r.item === 'hole').length === 2, 'list: 3 edges and 2 cone holes');
const csv = parseCsv(Pr.prepCsv(rows));
ok(csv[0][0] === 'Mark' && csv.length === 6 && csv[1].length === Pr.COLUMNS.length, 'CSV: header and one line each');
const json = JSON.parse(Pr.prepJson(rows, 'x'));
ok(json.format === 'detailcraft-preparation-list' && json.items.length === 5 && json.items[0].type === 'v' && json.items[0].angle === 30 && json.items.find((r) => r.item === 'hole').cone === 32, 'JSON: fixed keys, numbers as numbers');
ok(rows.find((r) => r.item === 'hole' && r.cone === 32).depth === 6, 'list: cone depth');

// ---- NC
const nc = Nc.writeNc1(part, { order: 'O', mark, count: 1, phase: 1 });
const L = nc.split('\r\n');
const ak = L.slice(L.indexOf('AK') + 1, L.indexOf('EN')).filter((l) => /^ {2}v/.test(l) || /^ {2}\s*[-\d]/.test(l));
ok(L.indexOf('ST') === 0 && L.indexOf('BO') > 0, 'NC: ST, AK, BO, EN present');
const akRows = L.slice(L.indexOf('AK') + 1, L.indexOf('BO'));
const row0 = akRows[0].trim().split(/\s+/);
ok(row0.length === 6 && Number(row0[4]) === 30 && Number(row0[5]) === 2, 'NC: first point carries Phi 30 and Y 2 (single, near): ' + akRows[0]);
const row2 = akRows[2].trim().split(/\s+/);
ok(row2.length === 8 && Number(row2[4]) === 30 && Number(row2[6]) === -30 && Number(row2[5]) === 12 && Number(row2[7]) === 12, 'NC: edge 2 (double bevel) has two couples: ' + akRows[2]);
ok(akRows[1].trim().split(/\s+/).length === 4 && akRows[akRows.length - 1].trim().split(/\s+/).length === 4, 'NC: other points and the closing point are unchanged');
const boRows = L.slice(L.indexOf('BO') + 1, L.indexOf('EN'));
ok(boRows.length === 2 && boRows.every((r) => r.trim().split(/\s+/).length === 5), 'NC: cone holes are plain BO rows (the standard cannot hold the cone)');
ok(L.some((l) => /^ {2}PREP /.test(l)) && L.some((l) => /CSK \(BO plain\)/.test(l)), 'NC: header text lines carry the preparations and the cones: ' + L.slice(20, 26).join(' | '));
ok(nc === Nc.writeNc1(part, { order: 'O', mark, count: 1, phase: 1 }), 'NC: same input, same file');
const rt = Nc.readNc1(nc);
ok(rt && !rt.error, 'NC: our own reader reads it back');
{ const m4 = new Md.Model(Md.emptyState('p')); m4.change('a', (tx) => { const q = tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'S355', start: [0, 0, 0], end: [300, 0, 0], position: 'middle', rotation: 0 }); tx.addHole(q, { face: 'plate', x: 100, y: 0, d: 20 }); });
  const bb = build(m4.state); const t4 = Nc.writeNc1(bb.parts[0], { order: 'O', mark: 'B1', count: 1, phase: 1 }).split('\r\n');
  ok(t4.slice(t4.indexOf('AK') + 1, t4.indexOf('BO')).every((l) => l.trim().split(/\s+/).length === 4) && t4.slice(22, 26).filter((l) => l.trim() === '-').length === 4, 'NC: a plate without any is written exactly as before'); }

// ---- DXF
const dxf = plateDxf(part, mark);
ok(/PREP/.test(dxf) && /TEXT/.test(dxf) && dxf.includes('Single V 30'), 'DXF: layer PREP with TEXT notes');
ok(!/PREP/.test(plateDxf(b.byId.get(shaped).id === plate ? part : { ...part, preps: [], holes: part.holes.map((h) => ({ ...h, cone: undefined })) }, mark)), 'DXF: nothing added without any');
const files = cutFiles(b, k);
ok(files.length === 2 && files.some((f) => f.data.includes('PREP')), 'cut files: the plate with preparations has the notes, the set is unchanged');

// ---- mirror, paste
const G = await load('geom.js');
{ const m5 = new Md.Model(Md.emptyState('mir')); let a;
  m5.change('a', (tx) => { a = tx.addMember({ type: 'plate', profile: 'PL12x200', material: 'S355', start: [0, 0, 0], end: [500, 0, 0], outline: { pts: [[0, -100], [500, -100], [500, 100], [0, 0]] }, position: 'middle', rotation: 0 }); tx.addPrep(a, { ...g1, edge: 0 }); tx.addPrep(a, { ...g1, edge: 3 }); });
  const ends = (st) => { const p = build(st).byId.get(a); return Pr.partPreps(p).map((g) => [g.a, g.b].map(([x, y]) => G.toWorld(p.frame, x, y, 0, p.voff))); };
  const old = ends(m5.state);
  const xf = Tf.mirrorXf([0, 500], [1000, 900]);
  m5.change('mirror', (tx) => Tf.transformRefs(tx, m5.state, [{ kind: 'member', id: a }], xf));
  const now = ends(m5.state), want = old.map((e) => e.map((q) => Tf.applyPt(xf, q)));
  const same = (e, f) => (e.every((q, i) => Math.hypot(...q.map((v, j) => v - f[i][j])) < 0.01) || e.every((q, i) => Math.hypot(...q.map((v, j) => v - f[1 - i][j])) < 0.01));
  ok(now.length === 2 && want.every((w) => now.some((n) => same(n, w))), 'mirror: each preparation stays on the same physical edge');
  // rectangle too
  const m6 = new Md.Model(Md.emptyState('mir2')); let r;
  m6.change('a', (tx) => { r = tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'S355', start: [0, 0, 0], end: [300, 0, 0], position: 'middle', rotation: 0 }); tx.addPrep(r, { ...g1, edge: 0 }); tx.addPrep(r, { ...g1, edge: 1 }); });
  const ends6 = (st) => { const p = build(st).byId.get(r); return Pr.partPreps(p).map((g) => [g.a, g.b].map(([x, y]) => G.toWorld(p.frame, x, y, 0, p.voff))); };
  const o6 = ends6(m6.state); m6.change('mirror', (tx) => Tf.transformRefs(tx, m6.state, [{ kind: 'member', id: r }], xf));
  const n6 = ends6(m6.state), w6 = o6.map((e) => e.map((q) => Tf.applyPt(xf, q)));
  ok(n6.length === 2 && w6.every((w) => n6.some((n) => same(n, w))), 'mirror: a rectangular plate too');
  // paste
  const copy = Cb.copySelection ? null : null; void copy; }
// ---- paste (copy and paste keep them)
{ const clip = Cb.copyClip(m.state, [{ kind: 'member', id: plate }]);
  const m7 = new Md.Model(Md.emptyState('paste')); m7.change('p', (tx) => Cb.pasteInto(tx, clip.clip, [1000, 0, 0])); const q = m7.state.members[0];
  ok(q.preps?.length === 2 && q.holes[0].cone?.D === 32 && q.preps[0].id !== plate, 'paste: preparations and cones come along'); }
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
