#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-nc1.mjs — DSTV NC1 fidelity: what DetailCraft writes, what it reads, and what an import keeps.
 *
 *   1. Export sweep: one member of every 7th catalog profile of each kind (I, channel, angle, rectangular and round HSS) with
 *      web, flange and plate holes and a cope where the kind takes one, plates of several sizes, a mitred I-shape pair, and every
 *      part mark of the sample frame (its connection plates too). Each file: no NaN or undefined, the 24 ST lines, every AK
 *      contour closed, counter-clockwise (DSTV p. 13) and on one face, every hole on a face that has a contour and inside it,
 *      as many BO rows as the part has holes (a rectangular HSS web hole is one row on v and one on h), read back with no notes.
 *   2. Real-file forms (fixtures/nc1/, made up in the shape the standard and D.E.V.'s published rules describe; no real files):
 *      spaced header fields, a short header, the saw-length header, number flags, a slot, arcs and a round cut-out, a punch mark,
 *      a face stuck to its number, an SI marking with words, a kept KA block, bevel values, and the files that must be refused.
 *   3. A clean file still reads to exactly the shape it always did (the Steel shop files add-on's test compares it byte for byte).
 *   4. Import losses: modelFromImport says what it did not keep, by reason (importLossCode, importLossText).
 *   5. A third black-box reader, when built: D.E.V.'s NC1 reader (tools/detailcraft-test/dstv-dev/build.sh; test-only, never in
 *      the app) reads every file of 1 and 2, and agrees with readNc1 on header, holes, contours and kept blocks.
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const VERBOSE = args.includes('--verbose');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', 'dev');
const FX = path.join(ROOT, 'fixtures/nc1');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'detailcraft-nc1-'));
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js');
const Md = await load('model.js');
const { build } = await load('build.js');
const Mk = await load('marks.js');
const Nc = await load('nc1.js');
const Cn = await load('connections.js');
const { sampleModel } = await load('sample.js');

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };
const section = (s) => console.log('\n' + s);
const fx = (n) => fs.readFileSync(path.join(FX, n), 'latin1');

// ---------------------------------------------------------------------------
section('NC1 export sweep');
const files = [];   // { name, file, txt, part }
const write = (name, part) => {
  const txt = Nc.writeNc1(part, { order: 'SWEEP', mark: name, count: 1 });
  const file = path.join(OUT, name.replace(/[^\w.-]/g, '_') + '.nc1');
  fs.writeFileSync(file, txt);
  files.push({ name, file, txt, part });
};
{
  const kinds = {};
  for (const p of Pr.CATALOG.values()) (kinds[p.kind] ||= []).push(p.name);
  const HOLES = [{ face: 'web', x: 200, y: 0, d: 14 }, { face: 'top', x: 400, y: 0, d: 14 }, { face: 'bottom', x: 600, y: 0, d: 14 }, { face: 'plate', x: 300, y: 0, d: 14 }];
  let refused = 0;
  for (const [k, names] of Object.entries(kinds)) {
    for (const nm of names.filter((_, j) => j % 7 === 0)) {
      const m = new Md.Model(Md.starterState('S'));
      let id;
      m.change('s', (tx) => {
        id = tx.addMember({ type: 'beam', profile: nm, start: [0, 0, 0], end: [2000, 0, 0] });
        if (k !== 'CHS') for (const h of HOLES) if (!Pr.missesSteel(Pr.getProfile(nm), h)) tx.addHole(id, h);
        if (k !== 'L' && k !== 'CHS') tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 80, depth: 20 });
      });
      const part = build(m.state).byId.get(id);
      if (Nc.ncRefusal(part)) { refused++; continue; }
      write(k + '_' + nm, part);
    }
  }
  ok(refused === 0, 'every swept catalog member is written (angles and round HSS without copes, round HSS without holes)', String(refused));
  {   // up to 0.13 a round tube with a hole was written with NaN for the hole's y (it fell through to the I-shape branch)
    const m = new Md.Model(Md.starterState('T'));
    let id;
    m.change('t', (tx) => { id = tx.addMember({ type: 'brace', profile: 'HSS4.500X0.237', start: [0, 0, 0], end: [2000, 0, 0] }); tx.addHole(id, { face: 'web', x: 100, y: 0, d: 18 }); });
    const part = build(m.state).byId.get(id);
    ok(/round HSS\) has holes/.test(Nc.ncRefusal(part) || ''), 'a round HSS with holes is refused, with the reason (it was written with NaN)');
  }
  for (const [t, w] of [[6, 100], [10, 250], [25, 600], [50, 1200]]) {
    const m = new Md.Model(Md.starterState('P'));
    let id;
    m.change('p', (tx) => { id = tx.addMember({ type: 'plate', profile: Pr.plateName(t, w), start: [0, 0, 0], end: [800, 0, 0] }); tx.addHole(id, { face: 'plate', x: 100, y: w / 4, d: 18 }); tx.addHole(id, { face: 'plate', x: 700, y: -w / 4, d: 22 }); });
    write('PL' + t + 'x' + w, build(m.state).byId.get(id));
  }
  {   // a mitred corner: two I-shapes meeting in plan at 90°
    const m = new Md.Model(Md.starterState('M'));
    const ids = {};
    m.change('m', (tx) => {
      ids.a = tx.addMember({ type: 'beam', profile: 'IPE300', start: [0, 0, 3000], end: [3000, 0, 3000] });
      ids.b = tx.addMember({ type: 'beam', profile: 'IPE300', start: [3000, 0, 3000], end: [3000, 3000, 3000] });
    });
    m.change('j', (tx) => { tx.addConnection({ type: 'mitre', a: ids.a, aEnd: 'end', b: ids.b, bEnd: 'start', params: { ...Cn.MITRE_DEFAULTS, plates: 0 } }); });   // a plain mitre cut (no end plates: the corner is in plan)
    const b = build(m.state);
    const pa = b.byId.get(ids.a);
    ok(pa && pa.endCuts && !Nc.ncRefusal(pa), 'a mitred I-shape has a plane end cut and is written');
    if (pa) write('mitre_a', pa);
    if (b.byId.get(ids.b)) write('mitre_b', b.byId.get(ids.b));
  }
  const sm = sampleModel();
  const bs = build(sm.state || sm);
  for (const row of Mk.markParts(bs).parts) { const p = bs.byId.get(row.ids[0]); if (!Nc.ncRefusal(p)) write('sample_' + row.mark, p); }
  ok(files.length > 200, 'files written: ' + files.length);

  const area = (pts) => { let a = 0; for (let j = 0; j < pts.length - 1; j++) a += pts[j][0] * pts[j + 1][1] - pts[j + 1][0] * pts[j][1]; return a / 2; };
  const bad = { nan: [], st: [], open: [], cw: [], face: [], holeFace: [], holeOut: [], count: [], notes: [] };
  for (const f of files) {
    if (/NaN|undefined|Infinity/.test(f.txt)) bad.nan.push(f.name);
    const L = f.txt.split('\r\n');
    if (L.indexOf('AK') - L.indexOf('ST') - 1 - (L[1].startsWith('**') ? 1 : 0) !== 24) bad.st.push(f.name);
    const r = Nc.readNc1(f.txt);
    if (r.notes) bad.notes.push(f.name + ': ' + r.notes[0]);
    const ak = r.blocks.filter((b) => b.type === 'AK');
    for (const b of ak) {
      const pts = b.rows.map((x) => x.nums.slice(0, 2));
      if (!(pts.length > 3 && near(pts[0][0], pts.at(-1)[0]) && near(pts[0][1], pts.at(-1)[1]))) bad.open.push(f.name);
      if (!(area(pts) > 0)) bad.cw.push(f.name + ' ' + b.rows[0].face);
      if (new Set(b.rows.map((x) => x.face)).size !== 1) bad.face.push(f.name);
    }
    const bo = r.blocks.filter((b) => b.type === 'BO').flatMap((b) => b.rows);
    const want = f.part.holes.reduce((s, h) => s + (f.part.profile.kind === 'RHS' && h.face === 'web' ? 2 : 1), 0);
    if (bo.length !== want) bad.count.push(f.name + ' ' + bo.length + '/' + want);
    for (const h of bo) {
      const c = ak.find((b) => b.rows[0].face === h.face);
      if (!c) { bad.holeFace.push(f.name + ' ' + h.face); continue; }
      const xs = c.rows.map((x) => x.nums[0]), ys = c.rows.map((x) => x.nums[1]), [x, y, d] = h.nums;
      if (x - d / 2 < Math.min(...xs) - 1e-6 || x + d / 2 > Math.max(...xs) + 1e-6 || y - d / 2 < Math.min(...ys) - 1e-6 || y + d / 2 > Math.max(...ys) + 1e-6) bad.holeOut.push(f.name + ' ' + h.face + ' ' + h.nums.slice(0, 3));
    }
  }
  const sh = (a) => a.slice(0, 4).join('; ');
  ok(!bad.nan.length, 'no NaN, Infinity or undefined in any file', sh(bad.nan));
  ok(!bad.st.length, 'every ST block has the standard\'s 24 lines (p. 9)', sh(bad.st));
  ok(!bad.notes.length, 'DetailCraft\'s own files read back with no notes (the lenient reader stays strict about our output)', sh(bad.notes));
  ok(!bad.open.length, 'every AK contour is closed', sh(bad.open));
  ok(!bad.cw.length, 'every AK contour is counter-clockwise ("mathematic orientation", p. 13)', sh(bad.cw));
  ok(!bad.face.length, 'every AK contour lies on one face', sh(bad.face));
  ok(!bad.count.length, 'BO has one row per hole (two for a rectangular HSS web hole)', sh(bad.count));
  ok(!bad.holeFace.length, 'every hole is on a face that has a contour', sh(bad.holeFace));
  ok(!bad.holeOut.length, 'every hole lies within its face\'s contour', sh(bad.holeOut));
}

// ---------------------------------------------------------------------------
section('NC1 read: forms real files use');
{
  const r = Nc.readNc1(fx('plate-dialect.nc1'));
  ok(r.header.order === 'JOB 24 NORTH' && r.header.profile === 'PL1 1/2' && r.header.piece === 'BP-1' && r.header.quantity === 2, 'header fields keep their spaces (a job name, PL1 1/2)');
  ok(r.header.length === 600 && Number.isNaN(r.header.kgPerM) && r.notes?.some((n) => /14 fields/.test(n)), 'a 14-line header reads, its missing fields empty, with a note');
  const bo = r.blocks.find((b) => b.type === 'BO').rows;
  ok(bo.length === 5 && bo[0].nums.length === 3 && !bo[0].flags, 'BO: a hole with no depth reads as before');
  const slot = Nc.slotOf(bo[2]);
  ok(slot && slot.dx === 60 && slot.dy === 0 && slot.angle === 0 && bo[2].flags[3] === 'l' && Nc.slotOf(bo[1]) === null, 'BO: a depth flagged l is a slot (run 60, 0; angle 0); a plain hole is not');
  ok(bo[4].nums[2] === 0, 'BO: a punch mark (diameter 0) is kept for the importer to name, not dropped by the reader');
  const ak = r.blocks.find((b) => b.type === 'AK').rows, ik = r.blocks.find((b) => b.type === 'IK').rows;
  ok(ak.length === 6 && ak[2].nums[2] === 40 && ik.length === 3 && ik[0].nums[2] === 30 && ik[1].nums[2] === 30, 'AK / IK: arc radii on the corner they leave (R40 corner; a round cut-out as two half circles)');
}
{
  const r = Nc.readNc1(fx('beam-dialect.nc1'));
  ok(r.header.length === 4000 && r.header.sawLength === 3996 && !r.notes, 'the saw-length header form 4000.00,3996.00 (CRLF file): length 4000, sawLength 3996');
  const bo = r.blocks.find((b) => b.type === 'BO').rows;
  ok(bo[0].nums[0] === 500 && bo[0].flags[0] === 's', 'a number\'s letters are kept as its flag (500.00s)');
  ok(bo[1].face === 'o' && bo[1].nums[0] === 1200, 'a face letter stuck to its number (o1200.00)');
  const si = r.blocks.find((b) => b.type === 'SI').rows[0];
  ok(si.face === 'v' && si.nums.length === 4 && si.text === 'b7' && si.flags[3] === 'r', 'SI: a marking\'s numbers, flag and words (b7)');
  ok(r.blocks.some((b) => b.type === 'KA' && b.rows.length === 1), 'a block DetailCraft does not use (KA) is kept with its rows');
}
{
  const r = Nc.readNc1(fx('plate-bevel.nc1'));
  const ak = r.blocks.find((b) => b.type === 'AK').rows;
  ok(r.header.drawing === '' && r.header.piece === 'PL9', 'an empty drawing field keeps the fields after it in place');
  ok(ak[0].nums.length === 5 && ak[0].nums[3] === 30 && ak[0].nums[4] === 2 && ak.at(-1).nums.length === 3, 'AK: bevel values after the radius (angle 30, land 2) are kept for the importer to report');
}
ok(throws(() => Nc.readNc1(fx('not-nc1.nc1')), /start with ST/), 'a file that is not NC1 is refused');
ok(throws(() => Nc.readNc1(fx('no-en.nc1')), /no EN/), 'a file with no EN is refused: one cut short would lose its last holes without a word');
{
  const base = Nc.writeNc1(files.find((f) => f.name.startsWith('PL')).part, { order: 'T', mark: 'p', count: 1 });
  const r = Nc.readNc1(base + 'garbage after the end\r\n');
  ok(r.notes?.some((n) => /after EN/.test(n)), 'lines after EN are ignored, with a note');
  const garbled = base.replace(/BO\r\n( {2}v[^\r]*)\r\n/, 'BO\r\n$1\r\n  v 1,5 2,5 18\r\n');
  const g = Nc.readNc1(garbled);
  ok(g.notes?.some((n) => /could not be read/.test(n)) && g.blocks.find((b) => b.type === 'BO').rows.length === 2, 'a BO line that is not numbers (decimal commas) is skipped with a note, never read as a wrong hole');
  ok(throws(() => Nc.readNc1('ST\n' + '  x\n'.repeat(Nc.NC_LIMITS.lines + 1)), /too large/), 'more lines than the limit: refused before reading');
  ok(throws(() => Nc.readNc1('ST\n  a\n  b\nEN\n'), /2 fields/), 'a header of 2 fields is refused');
}

// ---------------------------------------------------------------------------
section('NC1 read: a clean file keeps its old shape');
{
  const f = files.find((x) => x.name.startsWith('I_'));
  const r = Nc.readNc1(f.txt);
  const keys = new Set(Object.keys(r));
  const rowKeys = new Set(r.blocks.flatMap((b) => b.rows.flatMap((x) => Object.keys(x))));
  ok(keys.size === 2 && keys.has('header') && keys.has('blocks') && !('sawLength' in r.header), 'result: { header, blocks } only (no notes) for DetailCraft\'s own file');
  ok(rowKeys.size === 2 && rowKeys.has('face') && rowKeys.has('nums'), 'rows: { face, nums } only (no flags, no text)');
  ok(JSON.stringify(Object.keys(r.header)) === JSON.stringify(['order', 'drawing', 'phase', 'piece', 'steel', 'quantity', 'profile', 'code', 'length', 'height', 'flangeWidth', 'flangeThickness', 'webThickness', 'radius', 'kgPerM', 'paintPerM']), 'header keys in their old order');
}

// ---------------------------------------------------------------------------
// s-3087 (2026-12-17): 35 invented inputs, numbered as reported (13b and 13c included), and one long number.
section('NC1 read: doubtful, broken and refused inputs');
{
  const BASE = ['ST', '  ORD', '  DRW', '  1', '  B1', '  S355', '  1', '  IPE300', '  I', '  4000.00', '  300.00', '  150.00', '  10.70', '  7.10', '  15.00', '  42.20', '  1.16',
    '  0.00000', '  0.00000', '  0.00000', '  0.00000', '  -', '  -', '  -', '  -', 'BO', '  v 500.00 150.00 22.00 0.00', 'AK', '  v 0.00 0.00 0.00', '  v 4000.00 0.00 0.00',
    '  v 4000.00 300.00 0.00', '  v 0.00 300.00 0.00', '  v 0.00 0.00 0.00', 'EN'];
  const join = (l) => l.join('\r\n') + '\r\n';
  const NO_AK = [...BASE.slice(0, 27), 'EN'];
  const set = (changes, from = BASE) => { const l = [...from]; for (const [n, s] of Object.entries(changes)) l[n - 1] = s; return join(l); };
  const row = (s) => set({ 27: s });
  const unindented = (changes) => join(BASE.map((s, i) => ((i >= 1 && i <= 8) || (i >= 21 && i <= 24) ? s.slice(2) : s)).map((s, i) => changes[i + 1] ?? s));
  const read = (s) => { try { return Nc.readNc1(s); } catch (e) { return { err: e.message }; } };
  const base = read(join(BASE));
  const J = JSON.stringify;
  const same = (r) => J(r) === J(base);
  const bo = (r) => r.blocks?.find((b) => b.type === 'BO')?.rows;
  const notes = (r, n, re) => (r.notes?.length || 0) === n && (!re || r.notes.every((x) => re.test(x)));
  const t = (no, text, test) => { const r = read(text); ok(test(r), 'input ' + no, J(r.err ?? { h: r.header, n: r.notes, bo: bo(r) }).slice(0, 400)); };
  const refused = (re) => (r) => !!r.err && re.test(r.err);

  t('01 (the base file)', join(BASE), (r) => !r.notes && r.header.length === 4000 && r.header.height === 300 && bo(r).length === 1 && r.blocks.find((b) => b.type === 'AK').rows.length === 5);
  t('02 (byte-order mark)', '\ufeff' + join(BASE), same);
  t('03 (CR line ends)', BASE.join('\r') + '\r', same);
  ok(same(read(BASE.join('\r\r\n') + '\r\r\n')), 'CR CR LF line ends read as the base file');
  t('04 (decimal comma length)', set({ 10: '  4000,50' }), (r) => r.header.length === 4000 && r.header.sawLength === 50 && notes(r, 1, /saw length/));
  for (const [no, v] of [['05', ''], ['06', '1e999'], ['07', '0x10'], ['08', 'abc']]) t(no + ' (length ' + J(v) + ')', set({ 10: '  ' + v }), refused(/length/));
  t('09 (unindented text, code RO)', unindented({ 9: 'RO' }), (r) => !r.err && !r.notes && r.header.code === 'RO' && r.header.order === 'ORD' && r.header.length === 4000);
  t('10 (unindented text)', unindented({}), same);
  for (const [no, s] of [['11', '  v 500,00 150,00 22,00 0,00'], ['12', '  v 500.00 150.00 abc 22.00 0.00'], ['16', '  v 1.5e3 150.00 22.00 0.00'], ['17', '  V 500.00 150.00 22.00 0.00'], ['19', '  v 50\x000.00 150.00 22.00 0.00']]) {
    t(no + ' (a bad row)', row(s), (r) => bo(r).length === 0 && notes(r, 1, /skipped/));
  }
  t('13 (** in a free text line)', set({ 22: '** HDG' }), same);
  t('13b (** as the order)', set({ 2: '  ** HDG job' }, NO_AK), (r) => r.header.order === 'DRW' && Number.isNaN(r.header.quantity) && r.header.length === 300 && notes(r, 1, /field 6 .*IPE300/));
  t('13c (order with spaces)', set({ 2: '  HDG job' }, NO_AK), (r) => !r.notes && r.header.order === 'HDG job' && r.header.length === 4000 && r.header.height === 300);
  t('14 (no EN)', join(BASE.slice(0, 33)), refused(/no EN/));
  t('15 (text after EN)', join(BASE) + 'garbage after the end\r\n', (r) => notes(r, 1, /after EN/) && bo(r).length === 1);
  t('18 (nan and inf rows)', join([...BASE.slice(0, 26), '  v nan 150.00 22.00 0.00', '  v inf 150.00 22.00 0.00', ...BASE.slice(27)]), (r) => bo(r).length === 0 && notes(r, 2, /skipped/));
  t('20 (a slot)', row('  v 500.00 150.00 22.00 0.00l 60.00 0.00 0.00'), (r) => !r.notes && Nc.slotOf(bo(r)[0])?.dx === 60);
  t('21 (slot flag with no run)', row('  v 500.00 150.00 22.00 0.00l'), (r) => notes(r, 1, /slot/) && bo(r)[0].flags[3] === 'l' && Nc.slotOf(bo(r)[0]) === null);
  t('22 (face against a negative number)', row('  v-500.00 150.00 22.00 0.00'), (r) => !r.notes && bo(r)[0].face === 'v' && bo(r)[0].nums[0] === -500);
  t('23 (tabs)', row('\tv\t500.00\t150.00\t22.00\t0.00'), same);
  t('24 (G-code)', 'G90 G21\r\nG0 X0 Y0\r\n', refused(/start with ST/));
  t('25 (short header)', join(['ST', '  A', '  B', '  1', '  M', '  S', '  1', '  PL', '  B', '  100.00', 'BO', '  v 10.00 10.00 5.00 0.00', 'EN']),
    (r) => r.header.quantity === 1 && r.header.length === 100 && Number.isNaN(r.header.height) && Number.isNaN(r.header.paintPerM) && notes(r, 1, /9 fields/));
  t('26 (header on one line)', join(['ST', "  ORD DRW 1 B1 S355 1 'PL 10*100' B 100.00 100.00 10.00 10.00 10.00 0.00 78.50 2.00", 'BO', '  v 10.00 10.00 5.00 0.00', 'EN']), refused(/1 fields/));
  t('27 (no face letter)', row('  500.00 150.00 22.00 0.00'), (r) => bo(r)[0].face === null && notes(r, 1, /no face/));
  t('28 (SC and TO blocks)', join([...BASE.slice(0, 25), 'SC', '  v 1.00 2.00', 'TO', '  v 3.00', ...BASE.slice(25)]), (r) => !r.notes && ['SC', 'TO'].every((c) => r.blocks.find((b) => b.type === c)?.rows.length === 1));
  t('29 (words after BO)', set({ 26: 'BO extra words' }, NO_AK), (r) => !r.notes && bo(r).length === 1);
  t('30 (blank drawing)', set({ 3: '' }, NO_AK), (r) => !r.notes && r.header.drawing === '' && r.header.phase === '1' && r.header.length === 4000);
  t('31 (order PL, indented)', set({ 2: '  PL' }, NO_AK), (r) => !r.notes && r.header.order === 'PL');
  t('32 (order PL, unindented)', set({ 2: 'PL' }, NO_AK), (r) => !r.err && !r.notes && r.header.order === 'PL' && r.header.length === 4000);
  t('33 (drawing AB 12, unindented)', set({ 3: 'AB 12' }, NO_AK), (r) => !r.err && !r.notes && r.header.drawing === 'AB 12' && r.header.length === 4000);

  // F5 and the trim loop: each of these took seconds with a quadratic regex; the bound is wide for a loaded machine
  const quick = (s) => { const t0 = performance.now(); read(s); return performance.now() - t0; };
  const long = quick(row('  v ' + '1'.repeat(200000) + '! 5.00 10.00 0.00'));
  ok(long < 2000, 'a number of 200,000 digits and a ! reads in linear time', Math.round(long) + ' ms');
  const gap = quick(row('  v 500.00' + ' '.repeat(200000) + '150.00 22.00 0.00'));
  ok(gap < 2000, '200,000 spaces inside a line: linear time', Math.round(gap) + ' ms');

  // F3, the writer: a name that starts with ** must not be written as a comment line
  const part = files.find((f) => f.name.startsWith('PL')).part;
  for (const name of ['** HDG job', '  ** HDG job']) {
    const r = read(Nc.writeNc1(part, { order: name, mark: 'p', count: 1 }));
    ok(!r.notes && r.header.order === '* * HDG job' && r.header.drawing === 'p' && r.header.quantity === 1, 'writer: order ' + J(name) + ' keeps every header field in place', J(r.header ?? r.err));
  }
}

// ---------------------------------------------------------------------------
section('NC1 import: what is not kept is named');
{
  const got = {
    name: 'Shop files',
    members: [
      { type: 'plate', profile: Pr.plateName(20, 300), length: 600, holes: [{ face: 'plate', x: 60, y: 0, d: 22 }, { face: 'plate', x: 100, y: 50, d: 0 }, { face: 'top', x: 200, y: 0, d: 18 }, { face: 'plate', x: 300, y: 0, d: 18, slot: { dx: 60, dy: 0, angle: 0 } }], cuts: [] },
      { type: 'beam', profile: 'IPE300', length: 4000, holes: [{ face: 'web', x: 100, y: 0, d: 400 }], cuts: [{ kind: 'mitre', end: 'start' }, { kind: 'cope', end: 'start', side: 'top', length: 0, depth: 20 }] },
    ],
    notes: [],
  };
  const { model, dropped, losses } = Md.modelFromImport(got);
  const by = Object.fromEntries(losses.map((l) => [l.code, l.n]));
  ok(model.state.members.length === 2 && dropped === 5, 'two members; five holes and cuts refused (' + dropped + ')');
  ok(by['hole-mark'] === 1 && by['hole-face'] === 1 && by['hole-size'] === 1 && by['hole-slot'] === 1 && by['cut-kind'] === 1 && by['cut-other'] === 1, 'losses by reason: punch mark, flange hole on a plate, 400 mm hole, slot made round, mitre, zero-length cope', JSON.stringify(by));
  const txt = Md.importLossText(losses);
  ok(/^Not kept as the file has it: /.test(txt) && /1 punch mark \(diameter 0\)/.test(txt) && /1 slot made a round hole/.test(txt) && /1 end cut other than a cope/.test(txt), 'the status line names each loss: ' + txt);
  ok(Md.importLossText([]) === '' && Md.importLossText([{ code: 'hole-mark', n: 3 }]).includes('3 punch marks'), 'nothing lost: no text; plural forms');
}

// ---------------------------------------------------------------------------
section('NC1 read by D.E.V.\'s reader (test-only black box)');
{
  const BIN = path.join(ROOT, 'tools/detailcraft-test/dstv-dev/bin/dev-nc1-runner');
  if (!fs.existsSync(BIN)) console.log('  (D.E.V. NC1 runner not built: run tools/detailcraft-test/dstv-dev/build.sh — skipped)');
  else {
    const fixtures = fs.readdirSync(FX).filter((n) => n.endsWith('.nc1')).map((n) => path.join(FX, n));
    const run = (list) => execFileSync(BIN, list, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim().split('\n').map((l) => JSON.parse(l));
    const res = run(files.map((f) => f.file));
    const off = [];
    for (const f of files) {
      const o = res.find((x) => x.file === f.file), r = Nc.readNc1(f.txt), h = r.header;
      if (!o || !o.ok || o.notes.length || o.other.length) { off.push(f.name + ': ' + (o ? o.error || o.notes.concat(o.other.map((x) => x.code)).join() : 'no result')); continue; }
      const hdr = ['length', 'height', 'flangeWidth', 'flangeThickness', 'webThickness', 'radius'].every((k) => near(h[k], o.header[k])) && h.code === o.header.code && h.piece === o.header.piece && h.quantity === o.header.quantity;
      const bo = r.blocks.filter((b) => b.type === 'BO').flatMap((b) => b.rows);
      const holes = bo.length === o.holes.length && bo.every((x, i) => x.face === o.holes[i][0] && x.nums.slice(0, 3).every((v, j) => near(v, o.holes[i][j + 1])));
      const ak = r.blocks.filter((b) => b.type === 'AK');
      const cont = ak.length === o.outlines.length && ak.every((b, i) => b.rows.length === o.outlines[i].length && b.rows.every((x, j) => x.face === o.outlines[i][j][0] && near(x.nums[0], o.outlines[i][j][1]) && near(x.nums[1], o.outlines[i][j][2])));
      if (!(hdr && holes && cont)) off.push(f.name + (hdr ? '' : ' header') + (holes ? '' : ' holes') + (cont ? '' : ' contours'));
    }
    ok(!off.length, 'D.E.V.\'s reader reads all ' + files.length + ' exported files with no note, and agrees with readNc1 on header, holes and contours', off.slice(0, 4).join('; '));
    const fr = run(fixtures);
    const of = (n) => fr.find((x) => x.file.endsWith(n));
    ok(of('not-nc1.nc1') && !of('not-nc1.nc1').ok, 'both refuse a file that is not NC1');
    ok(of('no-en.nc1')?.ok === true, 'contrast: D.E.V.\'s reader accepts a file with no EN; readNc1 refuses it (above)');
    const pd = of('plate-dialect.nc1'), rd = Nc.readNc1(fx('plate-dialect.nc1'));
    ok(pd.ok && pd.header.profile === rd.header.profile && pd.header.order === rd.header.order && pd.holes.length === rd.blocks.find((b) => b.type === 'BO').rows.length && pd.cutouts.length === 1 && near(pd.cutouts[0][0][3], 30), 'plate-dialect: both read the spaced fields, 5 BO rows and the cut-out\'s R30 arcs');
    const sl = pd.holes[2];
    ok(Array.isArray(sl[4]) && sl[4][1] === 'l' && sl[5] === 60 && near(Nc.slotOf(rd.blocks.find((b) => b.type === 'BO').rows[2]).dx, sl[5]), 'plate-dialect: both read the slot flag and its run');
    const bd = of('beam-dialect.nc1'), rb = Nc.readNc1(fx('beam-dialect.nc1'));
    ok(bd.ok && bd.header.length === rb.header.length && bd.holes[1][0] === 'o' && bd.other.map((x) => x.code).join() === 'SI,KA' && rb.blocks.filter((b) => b.type === 'SI' || b.type === 'KA').length === 2, 'beam-dialect: both read the saw-length line\'s length, the stuck face and keep SI and KA');
  }
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
fs.rmSync(OUT, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
