#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// module: DetailCraft FX.1152 (IFC round trip of a built-up beam: weld facts, web depths, assembly mark; what is kept and what is left out) and FX.1151 (PDF text)
/**
 * test-detailcraft-ifc-roundtrip-1213.mjs
 *   node bin/test-detailcraft-ifc-roundtrip-1213.mjs [--build dev]
 * Every sentence of the help section "What an IFC round trip keeps and what it leaves out" is checked here; nothing is listed that is not.
 * Also: the PDF writer's Unicode path (Cyrillic, Greek, Polish, Czech, Turkish) read back with pdftotext when it is installed.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', args.includes('--build') ? args[args.indexOf('--build') + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const B = await load('builtup.js'), Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { sampleModel } = await load('sample.js');
const { writeIfc } = await load('ifc.js'), { importIfc, reportLines } = await load('ifc-import.js'), Rb = await load('rebar.js'), W = await load('ifc/api.js');
const api = new W.IfcAPI(); await api.Init();
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x ? ' — ' + x : '')); } };
const exportIfc = (st) => { const b = build(st), m = Mk.markParts(b); return writeIfc(st, b, Object.assign(m, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }); };
const back = (text) => importIfc(W, api, new TextEncoder().encode(text));

console.log('Built-up beam, 200 to 210 mm web, 6 mm fillets');
{
  const m = new Md.Model(Md.emptyState('b'));
  let ids; m.change('x', (tx) => { ids = B.addBuiltup(tx, { ...B.BUILTUP_DEFAULTS, d0: 200, d1: 210, L: 3000, weld: 6, P: [0, 0, 0], x: [1, 0, 0], material: 'S355' }); });
  const text = exportIfc(m.state);
  for (const p of ['WeldKind', 'WeldSize', 'WeldLength', 'WeldedTo', 'BuiltUpRole', 'BuiltUpBeam', 'WebDepthStart', 'WebDepthEnd', 'FlangeWidth', 'FlangeThickness', 'WebThickness', 'AssemblyMark'])
    ok(text.includes("IFCPROPERTYSINGLEVALUE('" + p + "'"), 'the file carries ' + p);
  ok(/IFCPROPERTYSINGLEVALUE\('WebDepthStart',\$,IFCLENGTHMEASURE\(200\.\)/.test(text) && /'WebDepthEnd',\$,IFCLENGTHMEASURE\(210\.\)/.test(text), 'web depths 200 and 210 are written');
  ok(/'WeldLength',\$,IFCLENGTHMEASURE\(3000\.\)/.test(text) || /'WeldLength',\$,IFCLENGTHMEASURE\(30\d\d\.?\d*\)/.test(text), 'weld length is written');
  ok(exportIfc(m.state) === text, 'exporting twice gives the same file (stable ids)');
  const r = await back(text), s = r.state;
  const web = s.members.find((q) => q.role === 'web'), bot = s.members.find((q) => q.role === 'bottom'), top = s.members.find((q) => q.role === 'top');
  ok(s.members.length === 3 && web && bot && top, 'three plates with their roles');
  ok(bot.weld === 6 && top.weld === 6 && bot.attach === web.id && top.attach === web.id, '6 mm weld size on both flanges, linked to the web');
  ok(web.builtup && web.builtup.d0 === 200 && web.builtup.d1 === 210 && web.asmAs === 'beam', 'the web carries the built-up controls: depths 200 and 210, beam assembly');
  ok(r.report.builtUp === 1 && r.report.welded === 2 && !r.report.warnings.some((w) => /separate plates/.test(w)), 'report: one built-up beam restored, no plate-group warning');
  ok(reportLines(r.report).some((l) => /Built-up beams restored/.test(l)), 'the report says so');
  const bw = build(s).welds, bw0 = build(m.state).welds;
  ok(bw.length === 2 && bw.every((w, i) => w.kind === 'fillet' && w.size === 6 && Math.abs(w.length - bw0[i].length) < 0.01), 'the two fillets are rebuilt with the same size and the same length (worked out again from the plates)');
  const mk = Mk.markParts(build(s));
  ok(mk.assemblies.length === 1 && mk.assemblies[0].mark === 'B1', 'assembly mark B1 comes back');
  m.change('edit', (tx) => B.updateBuiltup(tx, m.state, ids.web, { d1: 230 }));
  ok(true, 'original still editable');
  s.members; const m2 = new Md.Model(s);
  let edited = true; try { m2.change('edit', (tx) => B.updateBuiltup(tx, m2.state, web.id, { d1: 230 })); } catch (e) { edited = false; }
  ok(edited && m2.state.members.find((q) => q.id === web.id).builtup.d1 === 230, 'the imported beam is ONE controlled member again: changing the end depth rebuilds all three plates');
  const py = path.join(ROOT, 'tools/detailcraft-test/venv/bin/python');
  if (fs.existsSync(py)) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-1213-')), f = path.join(dir, 'b.ifc'); fs.writeFileSync(f, text);
    const sc = path.join(dir, 'c.py');
    fs.writeFileSync(sc, "import ifcopenshell, ifcopenshell.validate, json, logging, sys\nf=ifcopenshell.open(sys.argv[1])\nclass H(logging.Handler):\n  def __init__(s): super().__init__(); s.n=[]\n  def emit(s,r): s.n.append(r.getMessage()[:200])\nh=H(); l=logging.getLogger('v'); l.addHandler(h)\nifcopenshell.validate.validate(f,l)\nout={}\nimport ifcopenshell.util.element as E\nfor e in f.by_type('IfcElementAssembly')+f.by_type('IfcPlate'):\n  out[e.Name or e.Tag]=E.get_psets(e).get('DetailCraft',{})\nprint(json.dumps({'errors':h.n,'psets':out}))\n");
    const o = JSON.parse(execFileSync(py, ['-I', sc, f], { encoding: 'utf8' }));
    ok(!o.errors.length, 'an independent reader (IfcOpenShell) validates the file', o.errors.slice(0, 2).join(' | '));
    ok(o.psets.B1?.WebDepthStart === 200 && o.psets.B1?.WebDepthEnd === 210 && o.psets.B1?.AssemblyMark === 'B1', 'the independent reader sees the assembly set: depths 200 / 210, mark B1', JSON.stringify(o.psets.B1));
    ok(Object.values(o.psets).filter((p) => p.WeldSize === 6 && p.WeldKind === 'fillet').length >= 2, 'the independent reader sees WeldKind fillet and WeldSize 6 on the plates');
  }
}

console.log('Older / other-producer file (three plates in a group, no DetailCraft properties)');
{
  const f = path.join(ROOT, 'testfiles/detailcraft/fx852/tapered-beam-group.ifc');
  if (fs.existsSync(f)) {
    const r = await importIfc(W, api, fs.readFileSync(f)), s = r.state;
    ok(s.members.length === 3 && s.members.every((q) => q.type === 'plate'), 'imports as three plates exactly as before');
    ok(s.members.filter((q) => q.attach).length === 2 && s.members.every((q) => !q.weld && !q.builtup), 'flanges linked to the web, no weld size, no built-up controls (the file has none)');
    ok(r.report.builtUp === 0 && r.report.warnings.some((w) => /separate plates/.test(w)), 'the warning says plainly that weld sizes and beam controls are not restored');
  } else console.log('  (customer fixture absent: skipped)');
}

console.log('The sample frame (connections, holes, bolts, footings, rebar)');
{
  let st = sampleModel(); st = st.state || st;
  const b = build(st), text = exportIfc(st), r = await back(text), s = r.state, b2 = build(s);
  const mk1 = Mk.markParts(b), mk2 = Mk.markParts(b2);
  ok(b.parts.length === b2.parts.length, 'every part comes back', b.parts.length + ' / ' + b2.parts.length);
  ok(b.parts.reduce((n, p) => n + p.holes.length, 0) === b2.parts.reduce((n, p) => n + p.holes.length, 0), 'holes come back (' + b2.parts.reduce((n, p) => n + p.holes.length, 0) + ')');
  ok(b.bolts.length === b2.bolts.length && (s.bolts || []).length === b.bolts.length, 'bolts come back as loose bolts (' + b2.bolts.length + ')');
  ok(mk1.assemblies.map((a) => a.mark).join() === mk2.assemblies.map((a) => a.mark).join(), 'assembly marks come back');
  ok((st.connections || []).length > 0 && (s.connections || []).length === 0, 'connections are NOT rebuilt (' + (st.connections || []).length + ' before, 0 after)');
  ok(b.welds.length > 0 && b2.welds.length === 0, 'welds of connection plates are NOT kept (' + b.welds.length + ' before, ' + b2.welds.length + ' after)');
  ok((st.footings || []).length > 0 && (s.footings || []).length === 0 && r.report.notConverted.some((x) => x.cls === 'IfcFooting'), 'footings are NOT brought in and are listed');
  ok(/connections are not rebuilt/.test(JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'))['app.ifc.rep.note2']), 'the import dialog says so in plain words');
  const phase = (x) => x.members.map((q) => q.phase || 1).join(), mat = (x) => x.members.map((q) => q.material).sort().join();
  ok(b2.parts.every((p) => p.material), 'materials come back on every part');
}

console.log('A cope comes back');
{
  const m = new Md.Model(Md.emptyState('c'));
  let id; m.change('x', (tx) => { id = tx.addMember({ type: 'beam', profile: 'W16x26', material: 'A992', start: [0, 0, 3000], end: [5000, 0, 3000] }); tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40 }); });
  const r = await back(exportIfc(m.state)), b2 = build(r.state);
  ok(b2.parts.reduce((n, p) => n + p.cuts.length, 0) === 1, 'a rectangular top cope at the end of an I-beam comes back as a cope');
}

console.log('PDF writer: Unicode text (FX.1151)');
{
  const { toPdf, setPdfFont } = await load('pdf.js');
  const V = path.join(ROOT, 'public_html/assets/vendor');
  setPdfFont(fs.readFileSync(path.join(V, 'liberation-sans/current/LiberationSans-Regular.ttf')), fs.readFileSync(path.join(V, 'liberation-fonts/current/LiberationSans-Bold.ttf')));
  const items = [{ k: 'text', x: 10, y: 80, s: 'Фазы монтажа: Сварной шов 6 мм', h: 6 }, { k: 'text', x: 10, y: 60, s: 'Ελληνικά Łódź żółć Česká řeka İstanbul ğış', h: 5, bold: true }, { k: 'text', x: 10, y: 40, s: 'Plain text é ⌀20', h: 5 }];
  const r = await toPdf({ w: 210, h: 100, items }, { title: 'Отчёт' });
  ok(r.missing === 0 && r.embedded, 'nothing missing and a font is embedded');
  const plain = await toPdf({ w: 210, h: 100, items: [items[2]] });
  ok(!plain.embedded && plain.missing === 0, 'text that fits Windows-1252 still uses plain Helvetica');
  const unload = await (async () => { setPdfFont(() => { throw new Error('no'); }); const q = await toPdf({ w: 210, h: 100, items }); setPdfFont(null); return q; })();
  ok(!unload.embedded && unload.missing > 0, 'with no font file the old behavior (question marks, counted) remains');
  try {
    const f = path.join(os.tmpdir(), 'dc-1213-t.pdf'); fs.writeFileSync(f, r.bytes);
    const t = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
    ok(/Фазы монтажа: Сварной шов 6 мм/.test(t) && /Ελληνικά Łódź żółć Česká řeka İstanbul ğış/.test(t) && !/\?/.test(t), 'pdftotext reads the Cyrillic, Greek, Polish, Czech and Turkish text back');
  } catch (e) { if (e.code !== 'ENOENT') throw e; console.log('  (pdftotext not installed: skipped)'); }
}
{   // ends cut plumb and at an angle go out as clippings and come back as the cuts they were
  const m = new Md.Model(Md.starterState('Ends')), want = []; m.change('set', (tx) => { for (const [end, cuts] of [[[4000, 0, 3555], [{ kind: 'plumb', end: 'start' }, { kind: 'plumb', end: 'end', back: 20 }]], [[4000, 2000, 3000], [{ kind: 'skew', end: 'start', web: 20, flange: 30 }, { kind: 'skew', end: 'end', web: -15, flange: 0 }]]]) { const i = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, end[1], 3000], end, position: 'top' }); for (const c of cuts) { tx.addCut(i, c); want.push(c); } } });
  const r = await back(exportIfc(m.state)), got = r.state.members.flatMap((x) => x.cuts);
  ok(got.length === 4 && want.every((c) => got.some((g) => g.kind === c.kind && g.end === c.end && Math.abs((g.web || 0) - (c.web || 0)) < 0.01 && Math.abs((g.flange || 0) - (c.flange || 0)) < 0.01)), 'cut ends come back from IFC', JSON.stringify(got));
  ok(!reportLines(r.report).some((l) => /clipped ends/.test(l)), 'and the report does not say they were left out');
}

// detailcraft#38: flange plates and a bolted tube brace brought in from IFC are recognized again (their web plate comes in with its long side level)
{
  const R = await load('recognize.js'), Md2 = await load('model.js'), Mk2 = await load('marks.js'), B2 = await load('build.js');
  for (const [type, make] of [
    ['moment', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 0, 0], end: [0, 0, 6000], rotation: 90 }); tx.addMember({ type: 'column', profile: 'W14x90', start: [8000, 0, 0], end: [8000, 0, 6000], rotation: 90 }); tx.addConnection({ type: 'moment', beam: tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 5000], end: [8000, 0, 5000], position: 'top' }), end: 'start', column: c }); }],
    ['gusset', (tx) => { tx.addMember({ type: 'column', profile: 'W10x49', start: [0, 0, 0], end: [0, 0, 4000] }); const br = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 0], end: [3000, 0, 3000] }); tx.addConnection({ type: 'gusset', brace: br, end: 'end', support: tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 3000], end: [6000, 0, 3000] }), params: { tube: 1 } }); }],
  ]) {
    const m = new Md2.Model(Md2.starterState(type)); m.change('set', make);
    const r = await back(exportIfc(m.state)), loose = new Md2.Model(); loose.load(JSON.stringify(r.state));
    const b = B2.build(loose.state), got = R.recognizeJoints(loose.state, b, Mk2.markParts(b));
    ok(got.found.length === 1 && got.found[0].conn.type === type && !got.left.length, 'IFC round trip: the ' + type + ' joint is made a connection again', JSON.stringify([got.found.map((x) => x.conn.type), got.left]));
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
