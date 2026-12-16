#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-weld-list.mjs — MW.659: execution class and treatment (project, assembly, connection), the weld list rows with their
 * CSV and JSON, the spot weld CSV reader and the snap to the nearest plate, and the file round trip. DOM-free, light.
 *   node bin/test-detailcraft-weld-list.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), W = await load('weld-list.js');
const { sampleModel } = await load('sample.js'), { parseCsv } = await load('csv.js'), G = await load('geom.js'), Pl = await load('plate.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);

const m = sampleModel();
const made = () => { const built = build(m.state); return { built, marks: Mk.markParts(built) }; };
let { built, marks } = made();
let rows = W.weldRows(m.state, built, marks);
ok(rows.length === built.welds.length && rows.length > 4, 'one line per weld: ' + rows.length + ' of ' + built.welds.length);
ok(rows.every((r) => r.class === '' && r.treatment === '' && r.mark && r.parts.includes(' + ') && r.size > 0 && r.length > 0 && [r.x, r.y, r.z].every(Number.isFinite)), 'every line has mark, parts, size, length and a place');

// project EXC2, one connection EXC3 and ground flush; an assembly override under it
const conn = m.state.connections.find((c) => built.welds.some((w) => w.conn === c.id));
const mine = built.welds.filter((w) => w.conn === conn.id).length;
const main = marks.asmOf.get(built.welds.find((w) => w.conn === conn.id).between[1]);
m.change('q', (tx) => { tx.setWeldClass('EXC2'); tx.setWeldOverride('conn', conn.id, { cls: 'EXC3', treatment: 'Ground flush' }); });
({ built, marks } = made());
rows = W.weldRows(m.state, built, marks);
ok(rows.filter((r) => r.class === 'EXC3').length === mine && rows.filter((r) => r.class === 'EXC2').length === rows.length - mine, 'the list shows EXC2 and the one EXC3 connection');
ok(rows.filter((r) => r.treatment === 'Ground flush').length === mine, 'the treatment is on that connection only');
ok(W.effective(m.state, { conn: conn.id, asm: main }).cls === 'EXC3', 'connection first');
m.change('a', (tx) => tx.setWeldOverride('asm', main, { cls: 'EXC4', treatment: 'Peened' }));
ok(W.effective(m.state, { conn: conn.id, asm: main }).cls === 'EXC3', 'connection before assembly');
ok(W.effective(m.state, { conn: null, asm: main }).cls === 'EXC4' && W.effective(m.state, { conn: null, asm: main }).treatment === 'Peened', 'assembly before project');
m.change('a', (tx) => tx.setWeldOverride('asm', main, { cls: '', treatment: '' }));
ok(!m.state.weldQc.asm, 'an emptied override is dropped');
m.undo();
ok(m.state.weldQc.asm[main].cls === 'EXC4', 'undo brings it back');
m.redo();

// CSV reader
const rd = W.parseSpotCsv('﻿x,y,z,diameter,name\r\n1,2,3,6,"A, 1"\r\n1.5,-2,3e2\r\nfoo,1,2\r\n1,2,3,0\r\n\r\n');
ok(rd.points.length === 2 && rd.points[0].d === 6 && rd.points[0].name === 'A, 1' && rd.points[1].p[2] === 300 && !rd.points[1].d, 'header, quotes, exponent');
ok(rd.refused.map((r) => r.why + r.line).join() === 'number4,diameter5', 'refused lines are numbered');
ok(W.parseSpotCsv('1,2,3,S7').points[0].name === 'S7', 'x,y,z,name without a diameter');
ok(W.parseSpotCsv('1,5;2;3;8;a').points[0].p[0] === 1.5, 'semicolons with a decimal comma');
ok(W.parseSpotCsv('name;z;y;x\nq;3;2;1').points[0].p.join() === '1,2,3', 'a header sets the column order');
ok(W.parseSpotCsv('').points.length === 0, 'an empty file');

// five points on real plates, one off any plate
const plates = built.parts.filter((p) => p.type === 'plate');
const pick = plates.slice(0, 4).map((p) => G.toWorld(p.frame, p.length / 2, 0, p.profile.depth / 2 + 2, p.voff));   // 2 mm off the face
const csv = 'x,y,z,diameter,name\n' + pick.map((p, i) => p.join(',') + ',6,P' + (i + 1)).join('\n') + '\n99999,99999,99999,6,OFF\n';
const plan = W.planSpots(built.parts, [], csv);
ok(plan.add.length === 4 && plan.refused.length === 1 && plan.refused[0].why === 'off' && plan.refused[0].text.startsWith('OFF'), '4 taken, 1 refused and named: ' + JSON.stringify(plan.refused));
plan.add.forEach((s, i) => {
  const p = built.byId.get(s.on), l = G.toLocal(p.frame, s.p, p.voff);
  near(Math.abs(l.v), p.profile.depth / 2, 'spot ' + i + ' is on a face');
  ok(Math.hypot(...s.p.map((v, k) => v - pick[i][k])) <= 5, 'snapped within the tolerance');
});
ok(W.planSpots(built.parts, [], csv, 0).add.length === 0, 'tolerance 0 takes nothing that is 2 mm off');
m.change('s', (tx) => tx.addSpotWelds(plan.add));
ok(m.state.spotWelds.length === 4 && new Set(m.state.spotWelds.map((s) => s.id)).size === 4, 'stored with their own ids');
const again = W.planSpots(built.parts, m.state.spotWelds, csv);
ok(again.add.length === 0 && again.refused.filter((r) => r.why === 'dup').length === 4, 'the same file again adds nothing');

// a shaped plate: a point in the notch is off it
const L = new Md.Model(Md.starterState('L'));
L.change('p', (tx) => tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [200, 0, 0], outline: Pl.fitOutline({ pts: [[0, -100], [200, -100], [200, 0], [100, 0], [100, 100], [0, 100]] }).outline }));
const lb = build(L.state), lp = lb.parts[0];
ok(W.snapPoint(W.plateShapes(lb.parts), G.toWorld(lp.frame, 50, 50, 5, lp.voff)) !== null, 'on the shaped plate');
ok(W.snapPoint(W.plateShapes(lb.parts), G.toWorld(lp.frame, 150, 50, 5, lp.voff)) === null, 'in its notch: refused');

// export rows
rows = W.weldRows(m.state, built, marks);
ok(rows.length === built.welds.length + 4 && rows.slice(-4).every((r) => r.kind === 'spot' && r.size === 6 && r.length === '' && r.mark && r.class && r.name), 'spot welds follow with mark, size and class');
const table = parseCsv(W.weldCsv(rows));
ok(table.length === rows.length + 1 && table[0].join() === 'Mark,Parts,Kind,Size (mm),Length (mm),Class,Treatment,x,y,z,Name' && table.every((r) => r.length === 11), 'CSV: a header and one line per weld');
const j = JSON.parse(W.weldJson(rows, m.state.name));
ok(j.units === 'mm' && j.welds.length === rows.length && Object.keys(j.welds[0]).join() === W.COLUMNS.join() && typeof j.welds[0].x === 'number' && j.welds.at(-1).length === null, 'JSON: the same lines, numbers as numbers');

// file round trip, and an untrusted file
const file = m.toJSON(), back = new Md.Model();
back.load(file);
ok(JSON.stringify(back.state.weldQc) === JSON.stringify(m.state.weldQc) && JSON.stringify(back.state.spotWelds) === JSON.stringify(m.state.spotWelds), 'saved and read back');
const bad = JSON.parse(file);
bad.weldQc = { cls: 'EXC9', conn: { '__proto__': { cls: 'EXC1' }, j1: { cls: 'x' } }, treatments: 'no' };
bad.spotWelds = [{ id: 'q1', p: [1, 2, null] }, { p: 'x' }, { id: 'zzz', p: [1, 2, 3], d: 1e9 }];
back.load(JSON.stringify(bad));
ok(!back.state.weldQc && back.state.spotWelds.length === 2 && !back.state.spotWelds[1].d, 'bad values are left out: ' + JSON.stringify([back.state.weldQc, back.state.spotWelds]));
m.change('rm', (tx) => tx.removeSpotWelds(null));
ok(!('spotWelds' in m.state), 'removing all drops the key');

// MW.705: several at once
{
  const n = new Md.Model(JSON.parse(JSON.stringify(sampleModel().state)));
  let b = build(n.state), k = Mk.markParts(b);
  const welded = n.state.connections.filter((c) => b.welds.some((w) => w.conn === c.id)).slice(0, 3);
  ok(welded.length === 3, 'three welded connections in the sample');
  n.change('one', (tx) => tx.setWeldOverride('conn', welded[0].id, { cls: 'EXC3' }));
  const refs = welded.map((c) => ({ kind: 'conn', id: c.id }));
  let mt = W.manyTargets(n.state, b, k, refs);
  ok(mt.targets.length === 3 && !mt.skipped.length && new Set(mt.targets.map((x) => x.own.cls)).size === 2, 'three targets, class differs');
  n.change('all', (tx) => tx.setWeldOverrides(mt.targets, { cls: 'EXC2' }));
  const cls = () => W.weldRows(n.state, b, k).filter((_, i) => true).map((r) => r.class);
  ok(cls().filter((x) => x === 'EXC2').length === b.welds.filter((w) => refs.some((r) => r.id === w.conn)).length, 'all three say EXC2');
  n.undo();
  ok(n.state.weldQc.conn[welded[0].id].cls === 'EXC3' && Object.keys(n.state.weldQc.conn).length === 1, 'one undo restores EXC3 on the one');
  // two assemblies: two members of one assembly count once; a footing and a member without welds are skipped
  const mains = [...new Set(b.welds.map((w) => k.asmOf.get(w.between[1])))].filter((id) => n.state.members.some((x) => x.id === id)).slice(0, 2);
  const bare = n.state.members.find((x) => !b.welds.some((w) => k.asmOf.get(w.between[1]) === x.id));
  mt = W.manyTargets(n.state, b, k, [...mains, mains[0], bare.id].map((id) => ({ kind: 'member', id })).concat({ kind: 'footing', id: 'f1' }));
  ok(mt.targets.length === 2 && mt.targets.every((x) => x.scope === 'asm') && mt.skipped.map((r) => r.id).join() === [bare.id, 'f1'].join(), 'two assemblies, the rest skipped');
  n.change('flush', (tx) => tx.setWeldOverrides(mt.targets, { treatment: 'Ground flush' }));
  const flush = W.weldRows(n.state, b, k).filter((r) => r.treatment === 'Ground flush');
  ok(mains.every((id) => flush.some((r) => r.mark === k.asmMark.get(id))) && W.weldCsv(flush).includes('Ground flush'), 'both assemblies in the list and CSV');
  // "project default" takes the own choice off again
  n.change('def', (tx) => tx.setWeldOverrides(mt.targets, { treatment: '' }));
  ok(!n.state.weldQc?.asm, 'emptied overrides are dropped');
  // a bolted splice has no welds
  const sp = new Md.Model(Md.starterState('S'));
  let beam, a, c2;
  sp.change('s', (tx) => {
    a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 0], end: [3000, 0, 0] });
    c2 = tx.addMember({ type: 'beam', profile: 'W16x26', start: [3000, 0, 0], end: [6000, 0, 0] });
    beam = tx.addConnection({ type: 'splice', a, b: c2 });
  });
  const sb = build(sp.state);
  mt = W.manyTargets(sp.state, sb, Mk.markParts(sb), sp.state.connections.map((x) => ({ kind: 'conn', id: x.id })));
  ok(sp.state.connections.length === 1 && !mt.targets.length && mt.skipped.length === 1, 'a bolted splice is skipped');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
