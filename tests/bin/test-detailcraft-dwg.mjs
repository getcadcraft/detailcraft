#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-dwg.mjs — dimensions as DIMENSION objects in DWG and DXF, the sheet sizes (A0, ANSI E, upright, custom), the title block
 * down the side, and sheets that do not use any of it as they were. Invented examples only. DOM-free, light.
 *   node bin/test-detailcraft-dwg.mjs [--build dev]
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
const Dw = await load('drawings.js'), Sh = await load('shop.js'), O = await load('dwgout.js'), Pa = await load('paper.js'), Sb = await load('sideblock.js'), { textWidth } = await load('pdf.js'), Is = await load('issues.js');
const lib = (f) => import(pathToFileURL(fs.existsSync(path.join(APP, 'dwg', f)) ? path.join(APP, 'dwg', f) : path.join(ROOT, 'lib/dwg', f)).href);
const { writeDwg } = await lib('write.js'), { readDwg } = await import(pathToFileURL(path.join(ROOT, 'lib/dwg/read.js')).href);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b}`);

const look = (state) => { const b = build(state), k = markParts(b, {}); k.footingMark = markFootings(state.footings, {}); return { state, b, k }; };
const setOf = ({ state, b, k }, o = {}) => Dw.drawingSet(state, b, k, { date: '2026-12-21', ...o });
const shopOf = ({ b, k }, o = {}) => Sh.shopSet(b, k, { model: 'Example', date: '2026-12-21', ...o }).sheets;
const texts = (s) => s.items.filter((i) => i.k === 'text');
const sample = look(sampleModel().state);
// two beams 12 m long, 6 m apart, on the starting grids (1, 2, 3 at 0, 6000, 12000; A, B at 0, 6000)
const m = new Md.Model(Md.starterState('Two beams'));
m.change('a', (tx) => { for (const y of [0, 6000]) tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [12000, y, 4000] }); });
const two = look(m.state);

// ---- sheet sizes
{
  const P = (k) => { const p = Pa.paperOf(k); return [p.w, p.h]; };
  ok(P('A0').join() === '1189,841' && P('A3-P').join() === '297,420' && P('A0-P').join() === '841,1189', 'ISO 216: A0, and A3 and A0 upright');
  near(P('ANSI-E')[0], 1117.6, 'ANSI E: 44 in wide'); near(P('ANSI-E')[1], 863.6, 'and 34 in high');
  near(P('ANSI-C-P')[0], 431.8, 'ANSI C upright: 17 in wide'); near(P('ANSI-C-P')[1], 558.8, 'and 22 in high');
  ok(Pa.PAPER_KEYS.join() === 'A4,A3,A2,A1,A0,ANSI-B,ANSI-C,ANSI-D,ANSI-E,A3-P,A2-P,A1-P,A0-P,ANSI-C-P,ANSI-D-P,ANSI-E-P', 'the list: landscape, then upright from A3 and ANSI C up', Pa.PAPER_KEYS.join());
  // k: height over 297, at least 0.6; upright and custom also width over 420, the smaller
  for (const [key, k] of [['A4', 210 / 297], ['A3', 1], ['A1', 2], ['ANSI-C', 431.8 / 297], ['A3-P', 297 / 420], ['A1-P', 594 / 420], ['C-600x400', 400 / 297], ['C-420x2000', 1], ['C-2000x210', 210 / 297]]) near(Pa.paperOf(key).k, k, 'k of ' + key);
  ok(Pa.customKey(600, 400) === 'C-600x400' && Pa.customKey('600.4', '399.6') === 'C-600x400', 'a custom size, in whole millimeters');
  ok(Pa.customKey(100, 100) === 'C-297x210' && Pa.customKey(9000, 9000) === 'C-2000x2000', 'brought inside 297 to 2000 wide and 210 to 2000 high');
  ok([['', 400], ['x', 400], [600, NaN], [-5, 400], [600, 0]].every(([w, h]) => Pa.customKey(w, h) === null), 'no size from what is not one');
  ok(Pa.isPaperKey('C-600x400') && ['C-100x100', 'C-2001x400', 'C-600x', 'A4-P', 'ANSI-B-P', 'A9', '', null, undefined].every((k) => !Pa.isPaperKey(k)), 'keys a setting may hold');
  ok(['C-100x100', 'A4-P', 'A9', undefined].every((k) => Pa.paperOf(k).key === 'A3'), 'any other key is A3');
  ok(Pa.paperLabel('A3-P') === 'A3 (297 × 420 mm, upright)' && Pa.paperLabel('ANSI-E') === 'ANSI E (34 × 44 in)' && Pa.paperLabel('C-600x400') === '600 × 400 mm' && Pa.paperLabel('A3') === 'A3 (420 × 297 mm)', 'names in the lists');
  ok(Pa.paperName('ANSI-D-P') === 'ANSI D upright' && Pa.paperName('A1') === 'A1' && Pa.paperName('C-600x400') === '600 × 400 mm', 'names in the title block');
}

// ---- every sheet on every size, with the title block in the corner and down the side: inside the frame, and no words on others
{
  const box = (i) => {
    if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r];
    const w = i.k === 'text' && textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0);
    const q = i.k === 'path' ? i.pts : [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]);
    return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
  };
  const bad = []; let n = 0;
  for (const block of ['corner', 'side']) for (const paper of [...Pa.PAPER_KEYS, 'C-297x210', 'C-400x210', 'C-600x400', 'C-297x2000', 'C-2000x210', 'C-2000x2000']) {
    const p = Pa.paperOf(paper), strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0, x = p.w - strip - 10;   // where the strip starts
    for (const s of [...setOf(sample, { paper, block }).sheets, ...shopOf(sample, { paper, block })]) {
      n++;
      const at = block + ' ' + paper + ' ' + (s.id || s.mark), all = s.items.map(box);
      if (Math.abs(s.w - p.w) > 1e-9 || Math.abs(s.h - p.h) > 1e-9) bad.push(at + ' size');
      if (all.some((b) => b[0] < 9.9 || b[1] < 9.9 || b[2] > p.w - 9.9 || b[3] > p.h - 9.9)) bad.push(at + ' out of the frame');
      if (strip && all.some((b) => b[0] < x - 0.2 && b[2] > x + 0.2 && b[2] < p.w - 10.2)) bad.push(at + ' into the strip');
      const w = texts(s).map((i) => [box(i), i.s]);
      w.forEach(([a, sa], i) => w.slice(i + 1).forEach(([b, sb]) => { if (a[0] < b[2] - 0.3 && a[2] > b[0] + 0.3 && a[1] < b[3] - 0.3 && a[3] > b[1] + 0.3) bad.push(at + ': ' + sa + ' on ' + sb); }));
    }
  }
  ok(n > 700 && !bad.length, 'the sample model on every size, both title blocks', n + ' sheets; ' + bad.slice(0, 4).join(' | '));
}

// ---- nothing asked for: the sheets are as they were
{
  // each sheet's content hash as the code before this feature gives it (recorded from that code)
  const was = { A3: 'AF6C0211 DD13B2E1 B6E9A0B8 641C9C58 EC6369A8 7B7E00D5 FFA8EF72 8490BDED CDFB0CD8 E837A238 25A71651 281CF56E 8DDEAC1A', 'ANSI-C': '17866DBD 1463B47A 7E5B524A F5924D87 4056A08E D003EB1E DA3C7966 D2F2B969 9E81C410 D66C167C CDE9D266 AEDF19AD 39F69B6A' };
  for (const [paper, h] of Object.entries(was)) ok(setOf(sample, { paper }).sheets.map((s) => s.hash).join(' ') === h, paper + ': an issued sheet does not show as changed');
  const same = (a, b) => JSON.stringify(a.sheets || a) === JSON.stringify(b.sheets || b);
  ok(same(setOf(sample), setOf(sample, { paper: 'A3', block: 'corner' })) && same(shopOf(sample), shopOf(sample, { paper: 'A3', block: 'corner' })), 'A3 and the corner are what you get without asking');
  setOf(sample, { paper: 'A1', block: 'side' });
  ok(setOf(sample).sheets.map((s) => s.hash).join(' ') === was.A3, 'a set with the side block leaves nothing behind for the next');
  ok(same(setOf(sample, { paper: 'A4' }), setOf(sample, { paper: 'A4', block: 'side' })) && same(setOf(sample, { paper: 'A3-P' }), setOf(sample, { paper: 'A3-P', block: 'side' })), 'under 400 mm wide the block stays in the corner');
}

// ---- the title block down the side
{
  const st = structuredClone(sample.state), at = { ...sample, state: st }, say = (s) => texts(s).map((i) => i.s);
  const first = setOf(at, { block: 'side' }), plan = first.sheets[0], find = (set, s) => set.sheets.find((x) => x.id === s.id);
  ok(['Status', 'Drawn', 'Checked', 'Approved', 'Rev', plan.number].every((w) => say(plan).includes(w)), 'status, boxes to sign, revisions and drawing number', say(plan).slice(-25).join(' | '));
  // under Checked and Approved nothing is written but the word Date
  const lab = (w) => texts(plan).find((i) => i.s === w), under = (w) => texts(plan).filter((i) => i.x > 348 && i.y < lab(w).y - 0.1 && i.y > lab(w).y - 6);
  ok(!under('Checked').length && !under('Approved').length, 'who checked and approved is left for people to sign');
  const log = first.sheets.map((x) => ({ sheet: x.id, number: x.number, rev: 'A', date: '2026-12-01', note: 'For approval', hash: x.hash, parts: x.prints }));
  st.issues = log;
  const now = find(setOf(at, { block: 'side' }), plan);
  ok(say(now).filter((s) => s === 'For approval').length === 2 && now.hash === plan.hash, 'issued: the status and the revision row say what for, and it is not changed');
  st.issues = log.map((x) => ({ ...x, hash: '00000000' }));
  const changed = find(setOf(at, { block: 'side' }), plan), status = I18n.t('issue.st.changed', { rev: 'A', date: '2026-12-01' });
  ok(say(changed).filter((s) => s === 'For approval').length === 1 && Sb.wrapText(status, 2.6, 58, true).every((l) => say(changed).includes(l)), 'changed since: the status says so instead');
  st.issues = [];
  ok(find(setOf(at), plan).hash !== plan.hash || setOf(at).sheets.some((s, i) => s.hash !== first.sheets[i].hash), 'another title block is another sheet: some are laid out again');
  const own = find(setOf(at, { block: 'side', titleBlock: { use: true, project: 'Example hall', client: 'Example client', drawnBy: 'AB' } }), plan);
  ok(['Example hall', 'AB'].every((w) => say(own).some((s) => s.includes(w))), "the project's own title block fills the strip", say(own).slice(-25).join(' | '));
  const part = shopOf(sample, { block: 'side' })[0];
  ok(say(part).includes(part.mark) && !say(part).includes('Status') && !say(part).includes('Rev'), 'a part drawing has its mark there, and no status or revisions');
  for (const l of ['es-MX', 'es-ES']) {
    I18n.init({ strings: { ...strings('en'), ...strings(l) } });
    const es = say(setOf(sample, { block: 'side' }).sheets[0]);
    ok(es.includes('Estado') && !es.includes('Status') && !es.includes('Checked') && Pa.paperName('A3-P') === 'A3 vertical', l + ': the strip and the sheet names');
  }
  I18n.init({ strings: strings('en') });
  const lines = Sb.wrapText('one two ' + 'x'.repeat(60) + ' three', 3, 40);
  ok(lines.every((l) => textWidth(l, 3) <= 40) && lines.join('').replace(/ /g, '') === 'onetwo' + 'x'.repeat(60) + 'three' && !Sb.wrapText('', 3, 40).length, 'words cut into lines, all of them kept');
}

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

// ---- the model file keeps nothing of it
{
  const before = JSON.stringify(m.state);
  setOf(two, { paper: 'C-600x400', block: 'side' });
  ok(JSON.stringify(m.state) === before, 'making drawings writes nothing in the model');
  const st = structuredClone(m.state), side = setOf(two, { paper: 'A1', block: 'side' }).sheets;
  st.issues = side.map((x) => ({ sheet: x.id, number: x.number, rev: 'A', date: '2026-12-01', note: '', hash: x.hash, parts: x.prints }));
  const again = new Md.Model(JSON.parse(JSON.stringify(st)));
  ok(JSON.stringify(again.state.issues) === JSON.stringify(st.issues) && setOf(look(again.state), { paper: 'A1', block: 'side' }).sheets.every((s, i) => s.hash === side[i].hash), 'sheets issued on another size or block open again and are not changed');
  const status = Is.sheetStatus(setOf(look(again.state)).sheets, again.state.issues);
  ok([...status.values()].every((x) => x.issued && x.changed), 'on A3 with the corner block, as an older version makes them, they show as changed', JSON.stringify([...status.values()]));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
