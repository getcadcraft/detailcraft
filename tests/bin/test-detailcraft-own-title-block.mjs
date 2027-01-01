#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-own-title-block.mjs — a title block laid out by the office: its rows on general-arrangement, assembly and shop drawings,
 * in the corner and down the side; what is refused; the sheet set-up file; the form in Settings. Invented words only. No browser, light.
 *   node bin/test-detailcraft-own-title-block.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8').replace(/\r\n/g, '\n');
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(read('lang/en.json')) });
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' instead of ' + JSON.stringify(b));
const none = (list, m) => ok(!list.length, m, list.length + ': ' + list.slice(0, 4).join(' | '));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, e.stack || String(e)); } };
const done = () => { console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };

const Bl = await load('block-layout.js').catch(() => null), Ui = await load('block-layout-ui.js').catch(() => null);
ok(!!Bl && !!Ui, 'app/block-layout.js and app/block-layout-ui.js are there');
if (!Bl || !Ui) done();
const { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), Pa = await load('paper.js'), Su = await load('sheet-setup.js'), { toPdf } = await load('pdf.js'), { safeWidth } = await load('sideblock.js'), { sheetDxf } = await load('dwgout.js');

const state = sampleModel().state, b = build(state), k = markParts(b, {});
k.footingMark = markFootings(state.footings, {});
const KINDS = [['ga', (o, s = state) => Dw.drawingSet(s, b, k, { date: '2026-12-21', ...o }).sheets], ['shop', (o, s = state) => Sh.shopSet(b, k, { model: s.name, date: '2026-12-21', issues: s.issues, ...o }).sheets]];
const field = (key, value, label = key) => ({ key, label, value });
// a picture as far as its header goes: 400 × 100 pixels
const head = Buffer.alloc(40); head.set([137, 80, 78, 71, 13, 10, 26, 10]); head.writeUInt32BE(400, 16); head.writeUInt32BE(100, 20);
const LOGO = field('logo', 'data:image/png;base64,' + head.toString('base64'));
const OFFICE = [field('firm', 'Example Steel Design'), field('address1', '12 Sample Road'), field('address2', 'Exampleton EX1 2AB'), field('address3', 'example.com'), field('drawn', 'QXZ'), field('job1', '2417-A', 'Job no.'), field('job2', 'Sample Steel', 'Client'), LOGO];
const LONG = [field('firm', 'Example Structural Steelwork Detailing and Consulting Engineers of Exampleton'), ...[1, 2, 3].map((n) => field('address' + n, 'Sample Building, 1200 Example Trading Road, Exampletonshire-upon-the-Sample EX' + n)), field('drawn', 'Alexandra Pennyfeather-Hollingsworth QS'),
  ...[1, 2, 3, 4, 5, 6].map((n) => field('job' + n, 'A value as long as one field of a model may be, sixty letters.'.slice(0, 60), 'Label of a field no. ' + n)), LOGO];
const own = (rows = {}) => field('layout', rows), R = (h, ...cells) => ({ h, cells: cells.map(([kind, w = 100, more = {}]) => ({ k: kind, w, ...more })) });
const LOW = Pa.customKey(400, 210), PLACES = [['corner', 'A4'], ['corner', 'A1'], ['side', 'A4'], ['side', 'A3'], ['side', LOW], ['side', 'A1']];
const keyOf = (kind, paper, block) => kind + (block === 'side' && Pa.paperOf(paper).w >= 400 ? 'Side' : 'Corner');
const boxOf = (kind, paper, block) => { const p = Pa.paperOf(paper), strip = p.w > 500 ? 80 : 62; return keyOf(kind, paper, block).endsWith('Side') ? [p.w - strip - 10, 10, p.w - 10, p.h - 10] : [p.w - (kind === 'shop' ? 190 : 170), 10, p.w - 10, kind === 'shop' ? 64 : 52]; };
const words = (items) => items.filter((i) => i.k === 'text').map((i) => i.s);
const inside = (i, [x0, y0, x1, y1]) => (i.k === 'text' ? [[i.x, i.y]] : i.k === 'circle' ? [i.c] : i.pts).every(([x, y]) => x > x0 - 0.01 && x < x1 + 0.01 && y > y0 - 0.01 && y < y1 + 0.01);
const split = (sheet, box) => [sheet.items.filter((i) => !inside(i, box)), sheet.items.filter((i) => inside(i, box))];
const wordBox = (i) => [i.x, i.y - i.h * 0.2, i.x + safeWidth(i.s, i.h, i.bold), i.y + i.h * 0.72];
const cross = (p, q) => p[0] < q[2] - 0.02 && p[2] > q[0] + 0.02 && p[1] < q[3] - 0.02 && p[3] > q[1] + 0.02;
/** What is wrong with a block: words or a logo over its edge, over a line or over each other. */
function clashes(items) {
  const out = [], solid = items.filter((i) => i.k !== 'path').map((i) => [i.k === 'text' ? i.s : 'logo', i.k === 'text' ? wordBox(i) : [i.x, i.y, i.x + i.w, i.y + i.h]]);
  const lines = items.filter((i) => i.k === 'path').flatMap((i) => i.pts.map((p, j) => [p, i.pts[j + 1] || (i.closed ? i.pts[0] : null)])).filter(([, q]) => q).map(([p, q]) => [Math.min(p[0], q[0]) - 0.03, Math.min(p[1], q[1]) - 0.03, Math.max(p[0], q[0]) + 0.03, Math.max(p[1], q[1]) + 0.03]);
  solid.forEach(([name, r], i) => {
    if (lines.some((l) => cross(l, r))) out.push(name + ' on a line');
    solid.slice(i + 1).forEach(([other, q]) => { if (cross(r, q)) out.push(name + ' on ' + other); });
  });
  return out;
}

await part('a layout that starts as the standard block', () => {
  const wrong = { drawing: [], hash: [], room: [], clash: [], lost: [] }; let n = 0;
  const issues = KINDS.flatMap(([, make]) => make({ paper: 'A3' })).flatMap((s) => ['A', 'B'].map((rev, i) => ({ sheet: s.id, number: s.number, rev, date: '2026-12-0' + (i + 1), note: 'For approval ' + rev, hash: s.hash })));
  for (const s2 of [state, { ...state, issues }]) for (const [kind, make] of KINDS) for (const [block, paper] of PLACES) for (const [what, office] of [['an office', OFFICE], ['long words', LONG], ['no words', []]]) {
    const was = make({ paper, block, office }, s2), now = make({ paper, block, office: [...office, own()] }, s2), box = boxOf(kind, paper, block);
    now.forEach((sheet, i) => {
      n++;
      const at = [kind, block, paper, sheet.id, what].join(' '), [rest, mine] = split(sheet, box), [restWas, theirs] = split(was[i], box);
      // all that is not the block stays to the last item; the shop's corner block had its sheet number written on its line
      if (JSON.stringify(rest) !== JSON.stringify(restWas)) wrong.drawing.push(at);
      if (sheet.hash !== was[i].hash) wrong.hash.push(at);
      if (!mine.some((p) => p.k === 'path' && p.closed && p.w === 0.5 && JSON.stringify(p.pts) === JSON.stringify([[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]]))) wrong.room.push(at);
      const bad = clashes(mine.filter((p) => !p.dim)); if (bad.length) wrong.clash.push(at + ': ' + bad[0]);
      if (what !== 'an office') return;
      const said = words(mine).join(' '), need = words(theirs).filter((s) => s.trim()).flatMap((s) => s.split(/[\s:;]+/)).filter((w) => w && !said.includes(w));
      if (need.length || mine.filter((p) => p.k === 'image').length !== 1) wrong.lost.push(at + ': ' + need.join(' '));
    });
  }
  ok(n > 600, 'every sheet was looked at', String(n));
  none(wrong.drawing, 'nothing outside the block moves'); none(wrong.hash, 'an issued sheet does not show as changed');
  none(wrong.room, 'it has the box of the standard block'); none(wrong.clash, 'no word runs over a line, a word or the logo'); none(wrong.lost, 'it says all that the standard block says');
});

await part('the rows of an office', async () => {
  const rows = {
    gaCorner: [R(10, ['text', 60, { s: 'Do not scale this drawing' }], ['field', 40, { s: 'client' }]), R(20, ['number', 50], ['scale', 50, { label: false }]), R(5, ['fields'])],
    shopSide: [R(6, ['profile']), R(20, ['mark', 2], ['logo', 1]), R(20, ['material', 2], ['up', 1])],
  };
  const sheet = KINDS[0][1]({ paper: 'A3', office: [...OFFICE, own(rows)] })[0], [, mine] = split(sheet, boxOf('ga', 'A3', 'corner')), said = words(mine);
  same(said.slice(1), ['Do not scale this drawing', 'client', 'Sample Steel', 'Drawing', sheet.number, sheet.scale, 'Job no.: 2417-A'], 'its own words, one field under its label, the others together, a value without its label');
  const at = (items, s) => items.find((i) => i.s === s), y = (s) => at(mine, s).y;
  ok(y('Do not scale this drawing') < 52 && y('Do not scale this drawing') > 42 && y(sheet.number) < 42 && y(sheet.number) > 22 && y('Job no.: 2417-A') < 19, 'rows from the top down, and the room left over above the last one');
  same(mine.filter((i) => i.k === 'path' && !i.closed).map((i) => i.pts.map((p) => p.map(Math.round))), [[[250, 14], [410, 14]], [[250, 22], [410, 22]], [[250, 42], [410, 42]], [[250, 19], [410, 19]], [[346, 42], [346, 52]], [[330, 22], [330, 42]]], 'its lines');
  const shop = KINDS[1][1]({ paper: 'A3', block: 'side', office: [...OFFICE, own(rows)] })[0], [, theirs] = split(shop, boxOf('shop', 'A3', 'side')), logo = theirs.find((i) => i.k === 'image');
  ok(words(theirs).some((s) => s.startsWith('Profile: ')), 'in a low row the label stands before the words', words(theirs).join(' | '));
  const lines = theirs.filter((i) => i.k === 'path' && !i.closed).map((i) => i.pts), upright = lines.filter(([p, q]) => p[0] === q[0]);
  ok(logo.y > 14 && logo.y + logo.h < 54 && Math.abs(logo.y + logo.h / 2 - 34) < 0.1 && upright.length === 1 && Math.round(upright[0][1][1] - upright[0][0][1]) === 40, 'a cell joined to the one above is one cell of both heights', JSON.stringify(upright));
  none(clashes(theirs), 'and no line goes through it');
  // other drawings have rows of their own, or the standard ones
  ok(words(KINDS[1][1]({ paper: 'A3', office: [...OFFICE, own(rows)] })[0].items).includes('Material'), 'shop drawings in the corner keep the rows of the standard block');
  const long = KINDS[0][1]({ paper: 'A3', office: [...LONG, own({ gaCorner: [R(4, ['firm', 15], ['fields', 85]), R(34, ['number'])] })] })[0], [, cut] = split(long, boxOf('ga', 'A3', 'corner'));
  ok(words(cut).filter((s) => s.endsWith('…')).length === 2 && !clashes(cut).length, 'what cannot fit is cut short, and that shows', words(cut).join(' | '));
  // a project of SuperCad Studio's export set, and feet and inches
  const project = { use: true, project: 'Sample Tower', client: 'Sample Steel', drawnBy: 'ABC', labels: { client: 'Client', drawn_by: 'Drawn by' } }, set = words(split(Dw.drawingSet(state, b, k, { date: '2026-12-21', paper: 'A3', titleBlock: project, office: [...OFFICE, own()] }).sheets[0], boxOf('ga', 'A3', 'corner'))[1]);
  ok(['Sample Tower', 'ABC', 'Job no.: 2417-A'].every((s) => set.includes(s)) && set.filter((s) => s.includes('Sample Steel')).length === 1 && !set.includes('QXZ') && !set.includes('Model'), 'a project\'s name, client and who drew', set.join(' | '));
  const client = words(split(Dw.drawingSet(state, b, k, { date: '2026-12-21', paper: 'A3', titleBlock: { ...project, client: 'Another Client' }, office: [...OFFICE, own({ gaCorner: [R(19, ['field', 100, { s: 'Client' }]), R(19, ['number'])] })] }).sheets[0], boxOf('ga', 'A3', 'corner'))[1]);
  ok(client.includes('Another Client') && !client.includes('Sample Steel'), 'a cell for the client has the project\'s own, as the standard block', client.join(' | '));
  const { setSheetUnits } = await load('sheet-units.js'); setSheetUnits('ftin');
  const feet = words(split(KINDS[1][1]({ paper: 'A3', office: [...OFFICE, own()] })[0], boxOf('shop', 'A3', 'corner'))[1]); setSheetUnits('mm');
  ok(feet.some((s) => /^\d+'-.*"$/.test(s)) && feet.some((s) => s.endsWith(' lb')) && feet.some((s) => s.includes('feet and inches')) && !feet.some((s) => /\bmm\b/.test(s)), 'feet and inches', feet.join(' | '));
  const issues = Array.from({ length: 30 }, (_, i) => ({ sheet: sheet.id, number: sheet.number, rev: 'R' + i, date: '2026-12-01', note: 'For approval', hash: sheet.hash }));
  const many = KINDS[0][1]({ paper: LOW, block: 'side', office: [own()] }, { ...state, issues })[0], revs = words(many.items).filter((s) => /^R\d+$/.test(s));
  ok(revs[0] === 'R29' && revs.length > 1 && revs.length < 30 && !clashes(split(many, boxOf('ga', LOW, 'side'))[1]).length, 'the latest revisions that fit in their row', revs.join());
});

await part('PDF and DXF', async () => {
  const sheet = KINDS[0][1]({ paper: 'A3', office: [...OFFICE.slice(0, -1), own({ gaCorner: [R(20, ['text', 50, { s: 'Example note' }], ['number', 50])] })] })[0];
  const pdf = await toPdf([sheet], { title: 'x', compress: false });
  ok(Buffer.from(pdf.bytes).toString('latin1').includes('(Example note)') && sheetDxf(sheet, { title: 'x' }).text.includes('Example note'), 'both carry the rows');
});

await part('what is refused', () => {
  for (const key of Bl.KEYS) { same(Bl.refusal(Bl.standardRows(key), key), null, key + ': the standard rows are a title block'); same(Bl.cleanRows(Bl.standardRows(key), key), Bl.standardRows(key), key + ': and stay as they are'); same(Bl.missing(Bl.standardRows(key), key), [], key + ': with nothing left out'); }
  const why = (rows, key = 'gaSide') => Bl.refusal(rows, key)?.[0] ?? null;
  same([why([]), why(Array(15).fill(R(4, ['blank']))), why([R(3.9, ['blank'])]), why([R(8, ['blank', 85], ['date', 14])]), why([R(8, ['text'])]), why([R(8, ['field'])])], ['rows', 'rows', 'low', 'narrow', 'words', 'words'], 'too many, too low, too narrow, no words');
  same([why([R(20, ['up'])]), why([R(20, ['date', 50], ['logo', 50]), R(20, ['date', 40], ['up', 60])]), why([R(20, ['date', 1], ['logo', 1]), R(20, ['date', 50], ['up', 50])])], ['up', 'up', null], 'a cell joined to nothing, to one of another width, to one of the same');
  same([why([R(20, ['revs', 50], ['date', 50])]), why([R(11, ['revs'])]), why([R(20, ['revs']), R(20, ['revs'])])], ['revs', 'revs', 'revs'], 'a revision table beside something, too low, or twice');
  same([why([R(38, ['number'])], 'gaCorner'), Bl.refusal([R(30, ['number']), R(8.5, ['scale'])], 'gaCorner')], [null, ['high', { sum: 38.5, room: 38 }]], 'rows higher than the block are refused, not squeezed');
  const good = [R(8, ['number'])], bad = { 'no list': {}, 'nothing': null, 'no cells': [{ h: 8 }], 'five cells': [R(8, ...Array(5).fill(['date', 20]))], 'a made-up kind': [R(8, ['constructor'])], 'a shop kind': [R(8, ['mark'])], 'a height in words': [{ ...good[0], h: '8' }], 'no number': [{ ...good[0], h: NaN }], 'a width in words': [R(8, ['number', '100'])], 'one good row and one bad': [...good, R(8, ['date', -1])] };
  for (const [what, raw] of Object.entries(bad)) same(Bl.cleanRows(raw, 'gaCorner'), null, what);
  same(Bl.cleanLayouts({ gaCorner: good, shopCorner: good, __proto__: { gaSide: good }, other: good }).shopCorner, undefined, 'a layout that is wrong is left out, the others stay');
  same(Bl.cleanRows([R(8, ['text', 100, { s: 'a\u202eb\u0000c' + 'x'.repeat(200), extra: 1 }])], 'gaSide')[0].cells[0], { k: 'text', w: 100, s: 'a b c' + 'x'.repeat(75) }, 'words without control marks and no longer than their box');
  same([Bl.cleanRows([R(8, ['field', 100, { s: ' Client : ' }])], 'gaSide')[0].cells[0].s, Bl.cleanRows([R(8, ['field', 100, { s: ' : ' }])], 'gaSide')], ['Client', null], 'a field is found with a colon typed after its label');
  same([Bl.missing([R(8, ['date'])], 'gaSide'), Bl.unprinted([R(8, ['field', 100, { s: 'Client' }])], ['Job no.: 1', 'Client: x']), Bl.unprinted([R(8, ['fields'])], ['Job no.: 1'])], [['number', 'revs', 'scale', 'title'], ['Job no.: 1'], []], 'what a layout leaves out');
  ok(Bl.KEYS.every((key) => Bl.kindsOf(key).every((x) => Bl.kindName(x).length > 2)) && !I18n.missing().length, 'every kind of cell has its name', I18n.missing().join());
  // the line at the foot has room in every language
  const { wrapText } = { wrapText: (s) => Math.ceil(safeWidth(s, 1.6) / 56) }, langs = fs.readdirSync(path.join(APP, 'lang')).filter((f) => f.endsWith('.json')).map((f) => [f, JSON.parse(read('lang/' + f))]);
  none(langs.filter(([, s]) => ['sheet.tb.footer', 'sheet.tb.footer.ft'].some((q) => s[q] && wrapText(s[q]) > 3)).map(([f]) => f), 'the line at the foot takes at most three lines down the side');
});

await part('the sheet set-up file', () => {
  const START = { paper: 'A3', block: 'corner', blockLayout: 'standard', blockRows: {}, asmDims: 'all', office: [] }, mine = [R(20, ['number', 60], ['text', 40, { s: 'Note' }])];
  const theirs = { ...START, blockLayout: 'own', blockRows: { gaCorner: mine } }, file = Su.setupText(theirs), { take, bad, unknown } = Su.readSetup(file), changes = Su.setupChanges(START, take);
  same([changes.map((c) => c.key), bad, unknown], [['blockLayout', 'blockRows.gaCorner'], [], 0], 'the layout is in the file');
  same([changes[1].what, changes[1].from, changes[1].to], ['Title block content (General-arrangement and assembly drawings; In the lower right corner)', 'Standard', 'Drawing number with its revision, Note'], 'in words for a person');
  const after = Su.withSetup(START, changes);
  same([after.blockLayout, after.blockRows, Su.withoutSetup(after, changes).blockRows, START.blockRows], ['own', { gaCorner: mine }, {}, {}], 'taken, and put back');
  same(Su.withSetup({ ...theirs }, Su.setupChanges(theirs, Su.readSetup(Su.setupText(START)).take)).blockRows, {}, 'a file with the standard rows puts them back');
  const odd = Su.readSetup(JSON.stringify({ format: 'detailcraft-sheet-setup', version: 1, settings: { blockLayout: 'mine', blockRows: { gaCorner: [R(90, ['number'])], gaSide: mine, far: 1 } } }));
  same([[...odd.take.keys()], odd.bad.length, odd.unknown], [['blockRows.gaSide'], 2, 1], 'rows that are no title block are left out whole and named');
  const full = (h, n) => Array.from({ length: n }, () => R(h, ...Array(4).fill(['text', 25, { s: '\u5B57'.repeat(Bl.TEXT_LENGTH) }]))), most = { gaCorner: full(4, 9), gaSide: full(4, 14), shopCorner: full(4, 12), shopSide: full(4, 14) };
  const text = Su.setupText({ ...theirs, blockRows: Bl.cleanLayouts(most), office: LONG });
  ok(Object.keys(Bl.cleanLayouts(most)).length === 4 && Buffer.byteLength(text) < Su.SETUP_BYTES, 'the largest layouts fit in the largest file that is read', Buffer.byteLength(text) + ' bytes');
});

// ---- the form, on stand-ins for the page
await part('Settings', async () => {
  const doc = { activeElement: null };
  const node = (tag = 'div') => ({
    tagName: tag.toUpperCase(), on: {}, kids: [], attrs: {}, dataset: {}, style: {}, hidden: false, disabled: false, checked: false, value: '', textContent: '',
    addEventListener(type, fn) { (this.on[type] ||= []).push(fn); }, append(...x) { this.kids.push(...x); }, replaceChildren(...x) { this.kids = x; }, setAttribute(a, v) { this.attrs[a] = v; }, removeAttribute(a) { delete this.attrs[a]; },
    focus() { doc.activeElement = this; }, fire(type) { if (type === 'click' && this.disabled) throw new Error('a button that is off'); (this.on[type] || []).forEach((fn) => fn()); },
  });
  globalThis.document = { createElement: node };
  const box = node(), dlg = { ...node(), open: false, querySelector: () => box }, painted = [], printed = [];
  const fresh = () => ({ paper: 'A3', block: 'corner', blockLayout: 'standard', blockRows: {}, titleLabels: null });
  let kept = fresh(), form = null;
  form = Ui.mountBlockLayout({ dlg, settings: () => kept, office: () => { if (!dlg.open) throw new Error('no model yet'); return OFFICE; }, model: () => 'Sample', labels: () => ['Job no.', 'Client'], set: (v) => { kept = { ...kept, blockRows: v }; form.refresh(); }, paint: (c, list) => painted.push(list), print: (s) => printed.push(s) });
  same([box.hidden, painted.length], [true, 0], 'with the standard block there is no form');
  kept = { ...kept, blockLayout: 'own' }; form.refresh(); dlg.open = true; form.refresh();
  const all = (n, out = []) => { for (const x of n.kids) if (typeof x === 'object') { out.push(x); all(x, out); } return out; }, find = (label) => all(box).find((n) => n.attrs['aria-label'] === label || n.kids[0] === label);
  const set = (label, v) => { const n = find(label); n.value = String(v); n.fire('change'); }, says = () => all(box).find((n) => n.attrs.role === 'status').textContent, last = () => all(box).filter((n) => n.attrs.className === undefined && n.className === 'shell-hint-text').at(-1).textContent, rows = () => kept.blockRows.gaCorner;
  same([box.hidden, find('Row 1: height in mm').value, find('Row 2, cell 1: what it holds').value, last(), painted.at(-1).w, kept.blockRows], [false, '12.5', 'number', '', 162, {}], 'it starts with the rows of the standard block, and a preview');
  ok(words(painted.at(-1).items).includes('Example Steel Design') && !clashes(painted.at(-1).items).length, 'the preview has the office\'s own words');

  set('Row 1: height in mm', 10.5); same([rows().map((r) => r.h), says()], [[10.5, 8.5, 8.5, 8.5], ''], 'a height is kept');
  set('Row 2, cell 2: what it holds', 'material'); set('Row 2, cell 2: what it holds', 'scale');
  const before = JSON.stringify(rows());
  set('Row 1: height in mm', 30);
  ok(says().startsWith('Not in use yet: the rows are 55.5 mm high together') && JSON.stringify(rows()) === before && find('Row 1: height in mm').value === '30', 'rows that do not fit are not kept, and stay in the form', says());
  set('Row 1: height in mm', 12); same([rows()[0].h, says()], [12, ''], 'until they do');
  set('Row 1: height in mm', 1000); ok(says().includes('from 4 to 180') && find('Row 1: height in mm').value === '12' && rows()[0].h === 12, 'an impossible number is refused', says());
  set('Row 1: height in mm', ''); same(find('Row 1: height in mm').value, '12', 'so is an empty box');
  set('Row 2, cell 3: parts of the width', 40); ok(says().includes('no cell of the same width above it'), 'a cell that others are joined to gets another width: they have to follow', says());
  find('Undo').fire('click'); same([find('Row 2, cell 3: parts of the width').value, says(), rows()[0].h], ['30', '', 12], 'Undo');
  set('Row 1, cell 2: what it holds', 'text'); ok(says().includes('type the words') && !find('Row 1, cell 2: its words').hidden, 'a fixed text asks for its words', says());
  set('Row 1, cell 2: its words', 'Example note'); same([rows()[0].cells[1], says()], [{ k: 'text', w: 45, s: 'Example note' }, ''], 'and has them');
  ok(last() === 'Fields of this model that it does not print: Job no.: 2417-A; Client: Sample Steel.', 'the fields that are no longer printed are named', last());
  set('Row 1, cell 2: what it holds', 'field'); set('Row 1, cell 2: its words', 'Client'); ok(last().endsWith('print: Job no.: 2417-A.'), 'one field in a cell of its own', last());
  const box1 = find('Row 2, cell 2: a small label over it'); box1.checked = false; box1.fire('change'); same(rows()[1].cells[1].label, false, 'a cell without its label');
  set('Row 2, cell 1: what it holds', 'date'); set('Row 2, cell 2: what it holds', 'blank');
  ok(last().startsWith('This layout leaves out: Drawing number with its revision, Scale. '), 'a layout without the drawing number or the scale says so', last());
  for (let i = 0; i < 2; i++) find('Undo').fire('click');
  ok(!last().includes('leaves out'), 'and not when they are back', last());

  find('Move row 2 up').fire('click'); ok(says().includes('no cell of the same width above it'), 'a row does not leave the cells that are joined to it', says()); find('Undo').fire('click');
  find('Move row 4 up').fire('click'); same([rows()[2].cells[0].k, rows()[3].cells[0].k, doc.activeElement === find('Row 3: height in mm'), says()], ['date', 'project', true, ''], 'a row moves'); find('Undo').fire('click');
  find('Take row 4 out').fire('click'); same(rows().length, 3, 'a row goes');
  find('Add a row').fire('click'); same([rows().length, rows()[3].cells, doc.activeElement === find('Row 4, cell 1: what it holds')], [4, [{ k: 'blank', w: 100 }], true], 'a new one comes');
  all(box).filter((n) => n.kids[0] === 'Add a cell')[3].fire('click'); same(rows()[3].cells.map((c) => c.w), [100, 100], 'a cell more'); find('Take out row 4, cell 1').fire('click'); same(rows()[3].cells.length, 1, 'and one less');

  set('Row 1: height in mm', 30); dlg.fire('close'); same([rows()[0].h, printed.at(-1)], [12, 'The title block rows that were not in use yet were not kept.'], 'closing Settings leaves the rows that fit, and says so');
  form.refresh(); ok(find('Undo').disabled && find('Row 1: height in mm').value === '12', 'and there is no step back any more');
  find('Start again from the standard block').fire('click'); same([kept.blockRows, find('Row 1: height in mm').value, find('Start again from the standard block').disabled], [{}, '12.5', true], 'the standard rows again');
  find('Undo').fire('click'); same(rows()[0].h, 12, 'also that can be undone');
  kept = { ...kept, blockRows: { gaCorner: [R(20, ['number'])] } }; form.refresh(); ok(find('Undo').disabled && all(box).find((n) => n.className === 'dc-set-rows').kids.filter((li) => !li.hidden).length === 1 && find('Row 1: height in mm').value === '20', 'rows from a set-up file');

  const which = all(box).find((n) => n.attrs.id === 'dc-set-layout-of'); which.value = 'shop'; which.fire('change');
  same([find('Row 1, cell 1: what it holds').value, find('Row 1, cell 1: what it holds').kids.some((o) => o.attrs.value === 'scale'), painted.at(-1).w], ['mark', false, 182], 'shop drawings have their own');
  kept = { ...kept, block: 'side' }; form.refresh(); same([find('Row 1, cell 1: what it holds').value, painted.at(-1).w], ['office', 64], 'and so has the block down the side');
  kept = { ...kept, paper: 'A4' }; form.refresh(); same(painted.at(-1).w, 182, 'on a sheet without room for the strip: the corner');
  kept = fresh(); dlg.fire('cc-settings-reset'); same(box.hidden, true, 'a reset of the settings');
  same(I18n.missing(), [], 'every word is there');
  ok(Ui.mountBlockLayout({ dlg: { querySelector: () => null } }).refresh() === undefined, 'a page without the form starts as before');
  const page = read('detailcraft.js'), inc = read('settings.inc');
  ok(inc.includes('data-block-layout') && inc.includes('name="dcBlockLayout"') && ["if (v.blockLayout === 'own') out.blockLayout = 'own';", 'out.blockRows = cleanLayouts(v.blockRows);', "t.name === 'dcBlockLayout') setSetting('blockLayout'", '.concat(layoutField(ST.settings))', 'ST.layoutForm?.refresh();', 'ST.layoutForm = mountBlockLayout({ dlg: settingsDlg,'].every((l) => page.includes(l)), 'the page mounts it, keeps it and hands it to the drawings');
});
done();
