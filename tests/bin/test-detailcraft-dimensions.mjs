#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-dimensions.mjs — dimensions as DIMENSION objects in DWG and DXF, and sheets whose content is as it was. Invented examples only. DOM-free, light.
 *   node bin/test-detailcraft-dimensions.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js');
I18n.init({ strings: strings('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), O = await load('dwgout.js');
const lib = (f) => import(pathToFileURL(fs.existsSync(path.join(APP, 'dwg', f)) ? path.join(APP, 'dwg', f) : path.join(ROOT, 'lib/dwg', f)).href);
const { writeDwg } = await lib('write.js'), { readDwg } = await import(pathToFileURL(path.join(ROOT, 'lib/dwg/read.js')).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);

const look = (state) => { const b = build(state), k = markParts(b, {}); k.footingMark = markFootings(state.footings, {}); return { state, b, k }; };
const setOf = ({ state, b, k }, o = {}) => Dw.drawingSet(state, b, k, { date: '2026-12-21', ...o });
const shopOf = ({ b, k }, o = {}) => Sh.shopSet(b, k, { model: 'Example', date: '2026-12-21', ...o }).sheets;
const sample = look(sampleModel().state);
// two beams 12 m long, 6 m apart, on the starting grids (1, 2, 3 at 0, 6000, 12000; A, B at 0, 6000)
const m = new Md.Model(Md.starterState('Two beams'));
m.change('a', (tx) => { for (const y of [0, 6000]) tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [12000, y, 4000] }); });
const two = look(m.state);

// ---- dimensions: what each measures
const plan = setOf(two).sheets.find((s) => s.kind === 'plan') || setOf(two).sheets[0], N = Number(/1:(\d+)/.exec(plan.scale)[1]);
{
  const { loose, dims } = O.dimsOf(plan);
  ok(loose.length + dims.reduce((s, d) => s + d.parts.length, 0) === plan.items.length && loose.every((i) => !i.dim), 'every item is on the sheet or in one dimension');
  ok(dims.length === plan.dims.length && dims.every((d) => d.parts.length === 6), 'each dimension: a line, two extension lines, two ticks and a figure');
  // grids 6000 and 6000 apart, 12000 in all, one way; 6000 the other way
  const got = (dir) => dims.filter((d) => d.dir === dir).map((d) => Math.round(d.measure)).sort((a, b) => a - b).join();
  ok(got('h') === '6000,6000,12000' && got('v') === '6000', 'the grids measure 6000, 6000 and 12000, and 6000', got('h') + ' / ' + got('v'));
  for (const d of dims) { near(d.lfac, N, 'model mm per paper mm is the view’s scale'); near(Math.hypot(d.x2[0] - d.x1[0], d.x2[1] - d.x1[1]) * N, d.measure, 'its two points are that far apart on the paper', 0.01); ok(d.text === '', 'its figure is its measure'); }
  // a figure that is not the measure, by hand: 100 paper mm at 1:20 are 2000
  const line = (id, value, s) => [{ k: 'path', pts: [[50, 80], [150, 80]], w: 0.18, dash: null, closed: false, fill: false, dim: id, dimRec: O.dimRec('h', 90, value, 100) }, { k: 'text', s, x: 100, y: 80.8, h: 2.2, align: 'center', rot: 0, bold: false, dim: id }];
  const by = O.dimsOf({ items: [...line(1, 2000, '2000'), ...line(2, 2000, '2000 TYP')] });
  ok(by.dims.map((d) => d.text).join('|') === '|2000 TYP' && by.dims.every((d) => d.lfac === 20 && d.measure === 2000 && d.x1.join() === '50,90' && d.def.join() === '150,80'), 'a figure that says more is kept as written', JSON.stringify(by.dims.map((d) => d.text)));
}

// ---- in DXF, read here from its group codes alone
const entities = (txt) => {
  const l = txt.split(/\r?\n/), out = []; let sec = '', blk = null;
  for (let i = 0; i + 1 < l.length; i += 2) {
    const c = Number(l[i]), v = l[i + 1];
    if (c === 0) { out.push({ type: v, sec, blk }); if (v === 'ENDBLK') blk = null; continue; }
    const e = out[out.length - 1];
    if (c === 2 && e.type === 'SECTION') { sec = v; continue; }
    if (e.type === 'BLOCK' && c === 2) blk = v;
    if (e[c] === undefined) e[c] = v;
  }
  return out;
};
{
  for (const layers of ['dc', 'ncs']) {
    const x = O.sheetDxf(plan, { title: 'Example', layers }), all = entities(x.text), D = all.filter((e) => e.type === 'DIMENSION'), styles = all.filter((e) => e.type === 'DIMSTYLE');
    ok(D.length === 4 && x.counts.DIMENSION === 4 && D.every((e) => e.sec === 'ENTITIES'), layers + ': four DIMENSION objects');
    ok(D.every((e) => e[8] === (layers === 'ncs' ? 'S-ANNO-DIMS' : 'DC-THIN')), layers + ': on the thin pen’s layer', D[0][8]);
    ok(styles.map((e) => e[2]).join() === 'STANDARD,DC-' + N && Number(styles[1][144]) === N, layers + ': one style, named after the scale, that multiplies by it');
    const len = D.map((e) => Math.round((Number(e[50]) ? Math.abs(e[24] - e[23]) : Math.abs(e[14] - e[13])) * Number(styles[1][144])));
    ok(len.sort((a, b) => a - b).join() === '6000,6000,6000,12000' && D.every((e) => e[1] === ''), layers + ': its points times the style’s factor are the lengths', len.join());
    const shown = D.map((e) => all.find((q) => q.type === 'TEXT' && q.blk === e[2])?.[1]);
    ok(shown.map(Number).sort((a, b) => a - b).join() === '6000,6000,6000,12000' && D.every((e) => all.filter((q) => q.blk === e[2] && q.type === 'LINE').length === 5), layers + ': its block shows the figure and the five lines of the PDF', shown.join());
    ok(!all.some((q) => q.sec === 'ENTITIES' && q.type === 'TEXT' && /^(6000|12000)$/.test(q[1])), layers + ': and they are not on the sheet twice');
  }
}

// ---- in DWG, written and read back
{
  const v3 = (p) => [p.x, p.y];
  for (const version of ['AC1015', 'AC1018', 'AC1021', 'AC1024', 'AC1027', 'AC1032']) {
    const { bytes, report } = writeDwg(O.sheetModel(plan, { title: 'Example' }), { version }), back = readDwg(bytes);
    const D = back.blocks.find((b) => b.name === '*Model_Space').entities.filter((e) => /^DIMENSION/.test(e.type)), style = back.tables.dimstyles.find((s) => s.name === 'DC-' + N);
    ok(!report.notes.length && D.length === 4 && D.every((e) => e.type === 'DIMENSION_LINEAR'), version + ': four linear dimensions, written without notes', JSON.stringify(report.notes));
    ok(style && Math.abs(style.vars.DIMLFAC - N) < 1e-9, version + ': the style of the scale');
    const len = D.map((e) => { const [a, b] = [v3(e.xline1), v3(e.xline2)]; return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * N); });
    ok(len.sort((a, b) => a - b).join() === '6000,6000,6000,12000', version + ': the lengths', len.join());
    ok(back.blocks.filter((b) => /^\*D\d+$/.test(b.name) && b.entities.filter((e) => e.type === 'LINE').length === 5 && b.entities.filter((e) => e.type === 'TEXT').length === 1).length === 4, version + ': each with its block');
  }
}

// ---- all the sample's sheets: the figure on the paper is what CAD will measure
{
  let n = 0; const bad = [], scales = new Set();
  for (const s of [...setOf(sample).sheets, ...shopOf(sample)]) {
    const all = entities(O.sheetDxf(s).text), f = new Map(all.filter((e) => e.type === 'DIMSTYLE').map((e) => [e[2], Number(e[144])]));
    for (const e of all.filter((q) => q.type === 'DIMENSION')) {
      n++; scales.add(e[3]);
      const len = Math.abs(Number(e[50]) ? e[24] - e[23] : e[14] - e[13]) * f.get(e[3]), shown = all.find((q) => q.type === 'TEXT' && q.blk === e[2])[1];
      if (Math.abs(len - Number(shown)) > 0.51) bad.push((s.number || s.mark) + ' ' + shown + ' measures ' + len);
    }
  }
  ok(n > 100 && scales.size > 3 && !bad.length, 'every figure is its measure, within the rounding to a millimeter', n + ' in ' + scales.size + ' scales; ' + bad.slice(0, 3).join(' | '));
}

// ---- the sheets themselves are as they were: only the DWG and DXF files change
{
  // each sheet's content hash as the code before this change gives it (recorded from that code)
  const was = { A3: 'AF6C0211 DD13B2E1 B6E9A0B8 641C9C58 EC6369A8 7B7E00D5 FFA8EF72 8490BDED CDFB0CD8 E837A238 25A71651 281CF56E 8DDEAC1A', 'ANSI-C': '17866DBD 1463B47A 7E5B524A F5924D87 4056A08E D003EB1E DA3C7966 D2F2B969 9E81C410 D66C167C CDE9D266 AEDF19AD 39F69B6A' };
  for (const [paper, h] of Object.entries(was)) ok(setOf(sample, { paper }).sheets.map((s) => s.hash).join(' ') === h, paper + ': an issued sheet does not show as changed');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
