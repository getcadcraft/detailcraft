#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-title-fields.mjs — a model's own title block fields (a job number, a client, any label): kept in the model, typed in
 * the Model panel, printed in the title blocks of general-arrangement, assembly and shop drawings on every sheet size.
 * Invented examples only. No browser, light.
 *   node bin/test-detailcraft-title-fields.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;   // what a live session loads, as the page's import map has it
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true }; const m = /^@noble\\/(\\w+)\\/(.*)$/.exec(s); return m ? { url: '${VENDOR}/noble-' + m[1] + '/2.4.0/' + m[2], format: 'module', shortCircuit: true } : n(s, c); }`));

(await load('i18n.js')).init({ strings: JSON.parse(read('lang/en.json')) });
const { Model, starterState, recoverText } = await load('model.js');
const { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), Pa = await load('paper.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' instead of ' + JSON.stringify(b));
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, String(e.stack).split('\n').slice(0, 2).join(' | ')); } };
const Tf = await load('title-fields.js').catch(() => ({}));

const f = (label, value) => ({ label, value });
const JOB = [f('Job no.', '2417-A'), f('Client', 'Sample Steel'), f('Location', 'Exampleton')], SAID = ['Job no.: 2417-A', 'Client: Sample Steel', 'Location: Exampleton'];
const OFFICE = [['firm', 'Example Steel Design'], ['address1', '12 Sample Road'], ['address2', 'Unit 3'], ['address3', 'Exampleton'], ['drawn', 'QXZ']].map(([key, value]) => ({ key, label: key, value }));

await part('the model keeps them', async () => {
  const m = new Model(starterState('One')), was = m.toJSON();
  ok(!('titleFields' in m.state) && !was.includes('titleFields'), 'a model without them has nothing of them in its file');
  m.change('t', (tx) => tx.setTitleFields(JOB));
  same(m.state.titleFields, JOB, 'set');
  const back = new Model(); back.load(m.toJSON());
  same(back.state.titleFields, JOB, 'saved and opened again');
  m.undo(); ok(!('titleFields' in m.state), 'one undo takes them back');
  m.redo(); same(m.state.titleFields, JOB, 'and redo brings them back');
  m.change('t', (tx) => tx.setTitleFields([f('Client', '  ')])); ok(!('titleFields' in m.state), 'with the last value cleared the model is as one that never had any');
  const text = (raw) => { const j = JSON.parse(was); j.titleFields = raw; const r = new Model(); r.load(JSON.stringify(j)); return r.state.titleFields; };
  same(text([f(' Client:  ', ' Sample\n Steel\u202e '), f('Empty', ''), null, 'x', f(7, 2417), { value: 'alone' }]), [f('Client', 'Sample Steel'), f('7', '2417'), f('', 'alone')], 'a file is read with care: words on one line, no empty ones');
  same([text('x'), text({}), text([])], [undefined, undefined, undefined], 'and what is not a list is left out');
  const many = text(Array.from({ length: 9 }, () => f('L'.repeat(90), 'V'.repeat(900))));
  ok(many.length === 6 && many[0].label.length === 24 && many[0].value.length === 60, 'at most six, of 24 and 60 letters');
  const open = (n) => { const j = JSON.parse(was); j.titleFields = Array.from({ length: n }, (_, i) => f('F' + i, 'v')); return new Model().load(JSON.stringify(j)); };
  same([open(6).cut, open(7).cut, open(7).warnings.length], [false, true, 1], 'a file with more of them than that says so, and is not saved over');
  const a = new Model(starterState('One')), journal = a.autosaveJournal(), first = await journal.base(); first.commit();
  a.change('t', (tx) => tx.setTitleFields(JOB)); const then = await journal.delta();
  const again = new Model(); again.load(recoverText({ data: first.data, segments: [then.data] })); same(again.state.titleFields, JOB, 'they are in the copy a crash is recovered from');
});

await part('the rows to fill in', () => {
  const L = ['Job no.', 'Client', 'Location'], { titleRows, withTitleField, withLabel, cleanLabels } = Tf;
  same(titleRows(undefined, L), [f('Job no.', ''), f('Client', ''), f('Location', ''), f('', '')], 'the office\'s labels, empty, and one row more');
  same(titleRows([f('CLIENT', 'X'), f('Contract', '9')], L), [f('Job no.', ''), f('CLIENT', 'X'), f('Location', ''), f('Contract', '9'), f('', '')], 'the model\'s fields in their order, with the office\'s other labels where they stand');
  same(titleRows(Array.from({ length: 6 }, (_, i) => f('F' + i, 'v')), L).length, 6, 'six fields: no more rows');
  const rows = titleRows([f('Client', 'X')], L), type = (list, i, now, shown = rows) => withTitleField(list, shown.slice(0, i), shown[i], now);
  same(type([f('Client', 'X')], 0, f('Job no.', '1')), [f('Job no.', '1'), f('Client', 'X')], 'a value above another goes above it');
  same(type([f('Client', 'X')], 2, f('Location', 'Y')), [f('Client', 'X'), f('Location', 'Y')], 'and one under it, under it');
  same(type([f('Client', 'X')], 1, f('Client', '')), [], 'a cleared value is taken out');
  same(type([f('Job no.', '7'), f('Client', 'Z')], 1, f('Client', 'Y')), [f('Job no.', '7'), f('Client', 'Y')], 'someone else\'s field typed meanwhile is kept');
  const six = 'ABCDEF'.split('').map((x) => f(x, x)); same(withTitleField(six, [], f('', ''), f('New', '1')), six, 'no room for a seventh: none of the six is pushed out');
  same(withLabel(L, 'Client', 'Customer'), ['Job no.', 'Customer', 'Location'], 'a label typed over');
  same([withLabel(L, '', 'Contract:'), withLabel(L, 'Client', ''), withLabel(L, 'Client', 'location')], [[...L, 'Contract'], ['Job no.', 'Location'], ['Job no.', 'location']], 'a new one, one cleared, one there already (once, as typed)');
  same([cleanLabels(undefined), cleanLabels('x'), cleanLabels([]), cleanLabels(['A', ' a ', null, 5])], [null, null, [], ['A', '5']], 'labels out of the browser\'s store');
});

// ---- the sheets
const state = sampleModel().state, b = build(state), k = markParts(b, {});
k.footingMark = markFootings(state.footings, {});
const setOf = (o = {}, s = state) => Dw.drawingSet(s, b, k, { date: '2026-12-21', ...o }).sheets;
const shopOf = (o = {}, s = state) => Sh.shopSet(b, k, { model: s.name, date: '2026-12-21', ...o }).sheets;
const KINDS = [['set', setOf], ['shop', shopOf]];
const officeOf = (fields, office = []) => (Tf.blockFields ? Tf.blockFields(office, fields) : [...office, ...fields.map((x, i) => ({ key: 'job' + (i + 1), ...x }))]);
const texts = (s) => s.items.filter((i) => i.k === 'text');
const box = (i) => {
  if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r];
  const w = i.k === 'text' && textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0);
  const q = i.k === 'path' ? i.pts : [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]);
  return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
};
/** Where the title block is: GA and assembly, or a part's drawing; in the corner or down the side (under 400 mm wide: the corner). */
const blockOf = (paper, block, kind) => {
  const p = Pa.paperOf(paper), strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0;
  return strip ? [p.w - strip - 10, 10, p.w - 10, p.h - 10] : [p.w - (kind === 'shop' ? 190 : 170), 10, p.w - 10, kind === 'shop' ? 64 : 52];
};
const inside = (i, [x0, y0, x1, y1]) => { const q = box(i); return q[0] >= x0 - 0.05 && q[1] >= y0 - 0.05 && q[2] <= x1 + 0.05 && q[3] <= y1 + 0.05; };
/** Words printed over other words, or with a line of the title block through them. */
const spoilt = (s, to) => {
  const w = texts(s).map((i) => [box(i), i.s]), bad = [];
  w.forEach(([a, sa], i) => w.slice(i + 1).forEach(([q, sq]) => { if (a[0] < q[2] - 0.3 && a[2] > q[0] + 0.3 && a[1] < q[3] - 0.3 && a[3] > q[1] + 0.3) bad.push(sa + ' on ' + sq); }));
  const lines = s.items.filter((i) => i.k === 'path' && inside(i, to)).flatMap((i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((p, j) => [i.pts[j], p]));
  for (const [a, sa] of w) for (const [[ax, ay], [bx, by]] of lines) {
    const flat = Math.abs(ay - by) < 0.01 && ay > a[1] + 0.2 && ay < a[3] - 0.2 && Math.min(ax, bx) < a[2] - 0.3 && Math.max(ax, bx) > a[0] + 0.3;
    const up = Math.abs(ax - bx) < 0.01 && ax > a[0] + 0.3 && ax < a[2] - 0.3 && Math.min(ay, by) < a[3] - 0.3 && Math.max(ay, by) > a[1] + 0.3;
    if (flat || up) bad.push(sa + ' crossed by a line');
  }
  return bad;
};
const added = (was, now) => { const a = new Set(was.items.map((x) => JSON.stringify(x))); return now.items.filter((x) => !a.has(JSON.stringify(x))); };
/** Every sheet of both kinds in both layouts, with the fields and without: whole = the words that must be on it. */
function onSheets(papers, fields, office, whole, s2 = state) {
  const out = { n: 0, missing: [], outside: [], hashes: [], over: [] };
  for (const block of ['corner', 'side']) for (const paper of papers) for (const [kind, make] of KINDS) {
    const was = make({ paper, block, office }, s2);
    make({ paper, block, office: officeOf(fields, office) }, s2).forEach((s, i) => {
      out.n++;
      const at = block + ' ' + paper + ' ' + (s.id || s.mark), to = blockOf(paper, block, kind), said = texts(s).filter((x) => inside(x, to)).map((x) => x.s).join(' ').replace(/ +/g, ' ');
      const lost = whole.filter((w) => !said.includes(w)); if (lost.length) out.missing.push(at + ': ' + lost.join(', '));
      const moved = [...added(was[i], s), ...added(s, was[i])].find((x) => !inside(x, to)); if (moved) out.outside.push(at + ': ' + JSON.stringify(moved).slice(0, 90));
      if (s.hash !== was[i].hash) out.hashes.push(at);
      const bad = spoilt(s, to).filter((x) => !spoilt(was[i], to).includes(x)); if (bad.length) out.over.push(at + ': ' + bad[0]);
    });
  }
  return out;
}
await part('every sheet, size and layout', () => {
  for (const [what, office] of [['alone', []], ['with the office\'s name and address', OFFICE]]) {
    const r = onSheets([...Pa.PAPER_KEYS], JOB, office, SAID);
    ok(r.n > 250 && !r.missing.length, what + ': the fields are in the title block of every sheet', r.n + ' sheets; ' + r.missing.slice(0, 3).join(' | '));
    ok(!r.outside.length, what + ': nothing but the title block changes', r.outside.slice(0, 3).join(' | '));
    ok(!r.hashes.length, what + ': an issued sheet does not show as changed', r.hashes.slice(0, 3).join(' | '));
    ok(!r.over.length, what + ': no words on other words or on the lines', r.over.slice(0, 3).join(' | '));
  }
});
await part('many and long fields', () => {
  const s2 = { ...state, name: 'EXAMPLE DISTRIBUTION CENTRE EXTENSION PHASE TWO STEELWORK, SAMPLE ROAD' };
  const six = [f('Job no.', '2417-A'), f('Client', 'Sample Steel Fabrication Ltd'), f('Location', '12 Sample Road, Exampleton'), f('Contract', 'C-118/2'), f('Your ref.', 'HS 77-1'), f('Architect', 'Example & Partners')];
  const r = onSheets(['A4', 'A3', 'A1'], six, OFFICE, six.map((x) => x.label + ': ' + x.value), s2);
  ok(!r.missing.length && !r.over.length && !r.outside.length, 'six fields as people have them are printed whole', [...r.missing, ...r.over, ...r.outside].slice(0, 3).join(' | '));
  for (const [what, letter] of [['the longest there can be', 'W'], ['the widest Cyrillic letters', 'Щ']]) {
    const long = Array.from({ length: 6 }, () => f(letter.repeat(24), letter.repeat(60))), q = onSheets(['A4', 'A3', 'A1'], long, OFFICE, [], s2);
    ok(!q.over.length && !q.outside.length, what + ': cut short, never over other words or out of the block', [...q.over, ...q.outside].slice(0, 3).join(' | '));
  }
  const small = KINDS.flatMap(([, make]) => make({ office: officeOf(six, OFFICE) }).flatMap((s) => texts(s).filter((x) => x.s.includes('Contract: ')).map((x) => x.h)));
  ok(small.length > 5 && Math.min(...small) >= 1.5, 'and never under 1.5 mm', String(Math.min(...small)));
  const alone = setOf({ office: officeOf([f('', 'For the use of Sample Steel only')]) })[0];
  ok(texts(alone).some((x) => x.s.endsWith('For the use of Sample Steel only') && !x.s.includes('job1')), 'a value without a label is printed alone');
});
await part('nothing typed', () => {
  for (const block of ['corner', 'side']) same([setOf({ block, office: officeOf([], OFFICE) }), shopOf({ block, office: officeOf([], OFFICE) })], [setOf({ block, office: OFFICE }), shopOf({ block, office: OFFICE })], block + ': the sheets are as they were');
});
await part('a project of the export set', () => {
  for (const block of ['corner', 'side']) {
    const s = setOf({ block, office: officeOf(JOB, OFFICE), titleBlock: { use: true, project: 'Example hall', client: 'Example client', drawnBy: 'PJW', labels: { client: 'Client', drawn_by: 'Drawn by' } } })[0];
    const said = texts(s).map((x) => x.s).join(' '), hit = spoilt(s, blockOf('A3', block, 'set'));
    ok(said.includes('Example client') && said.includes(SAID[0]) && !said.includes('Sample Steel') && !hit.length, block + ': the project\'s client is not printed twice; the job number is there', said.slice(-300) + hit);
  }
});

await part('a live session', async () => {
  const { createLive } = await load('live.js');
  const wire = (L) => { const sent = []; L.bind({ c: 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }); return sent; };
  const a = new Model(starterState('One')), A = createLive(() => a), c = new Model(starterState('Two')), C = createLive(() => c); C.load(A.snapshot()); const sent = wire(A);
  const go = () => { while (sent.length) { const s = sent.shift(); ok(!C.validate(s.ops), 'the edit is let in'); C.apply(s.ops, 'remote'); } };
  a.change('t', (tx) => tx.setTitleFields(JOB)); go(); same(c.state.titleFields, JOB, 'the others get the fields');
  a.change('t', (tx) => tx.setTitleFields([])); go(); ok(!c.state.titleFields?.length && !Tf.cleanTitleFields(c.state.titleFields).length, 'and lose them when they are cleared');
});

await part('the fold of the Model panel', async () => {
  const doc = { activeElement: null };   // a page made of stand-ins
  const node = (tag) => ({ tag, on: {}, attrs: {}, dataset: {}, kids: [], value: '', hidden: false, ownerDocument: doc, append(x) { this.kids.push(x); }, after(x) { this.next = x; }, setAttribute(n, v) { this.attrs[n] = v; }, addEventListener(type, fn) { this.on[type] = fn; } });
  globalThis.document = { createElement: node };
  const { mountTitleFields } = await load('title-fields-ui.js');
  let model = new Model(starterState('One')), kept = null;
  const head = node('section'), steps = [];
  const form = mountTitleFields({ after: head, model: () => model, edit: (name, fn) => { steps.push(name); model.change(name, fn); form.render(); }, labels: () => kept, setLabels: (v) => { kept = v; } });
  const rows = head.next.kids[1].kids.map((li) => ({ li, label: li.kids[0], value: li.kids[1] })), seen = () => rows.filter((r) => !r.li.hidden).map((r) => r.label.value + '=' + r.value.value).join(' | ');
  const type = (i, box, v) => { const n = rows[i][box]; doc.activeElement = n; n.value = v; n.on.change(); doc.activeElement = null; };
  same(seen(), 'Job no.= | Client= | Location= | =', 'three labels and an empty row to start');
  type(1, 'value', ' Sample  Steel '); same([model.state.titleFields, steps, kept], [[f('Client', 'Sample Steel')], ['Change title block fields'], null], 'a value goes into the model, one undo step; the labels stay as they come');
  type(0, 'value', '2417-A'); same(model.state.titleFields, JOB.slice(0, 2), 'in the order of the rows');
  type(3, 'label', 'Contract'); same([steps.length, kept, seen()], [2, ['Job no.', 'Client', 'Location', 'Contract'], 'Job no.=2417-A | Client=Sample Steel | Location= | Contract= | ='], 'a label alone is kept in the browser and does not touch the model');
  type(3, 'value', 'C-118'); type(3, 'label', 'Contract no.'); same([model.state.titleFields[2], kept[3], steps.length], [f('Contract no.', 'C-118'), 'Contract no.', 4], 'typed over with a value beside it, it changes in both');
  type(3, 'value', 'C-118'); same(steps.length, 4, 'the same value again is no step');
  model.undo(); form.render(); same(seen().includes('Contract=C-118'), true, 'undo is shown');
  rows[2].value.value = 'half typ'; doc.activeElement = rows[2].value; form.render(); same(rows[2].value.value, 'half typ', 'what is being typed stays when something else redraws the panel');
  rows[2].value.on.keydown({ key: 'f' }); const before = model.state.titleFields.length; rows[2].value.on.keydown({ key: 's', ctrlKey: true });
  same([before, model.state.titleFields.length, model.state.titleFields[2]], [3, 4, f('Location', 'half typ')], 'and Ctrl+S saves it with the rest');
  // a live session: someone else's field comes into the row that is being typed in
  model = new Model(starterState('Shared')); kept = null; form.render();
  doc.activeElement = rows[3].label; rows[3].label.value = 'Your ref.'; model.change('theirs', (tx) => tx.setTitleFields([f('Contract', '9')])); form.render();
  rows[3].label.on.change(); doc.activeElement = null; rows[3].label.on.blur(); same(model.state.titleFields, [f('Contract', '9')], 'their field keeps its label and its value');
  doc.activeElement = rows[3].value; rows[3].value.value = '77'; rows[3].value.on.change(); doc.activeElement = null; same([...model.state.titleFields].sort((x, y) => (x.label < y.label ? -1 : 1)), [f('Contract', '9'), f('Your ref.', '77')], 'and the one typed here goes beside it');
  doc.activeElement = rows[1].value; rows[1].value.value = 'half'; model.change('theirs', (tx) => tx.setTitleFields([])); form.render(); rows[1].value.value = ''; doc.activeElement = null; rows[1].value.on.blur(); ok(!seen().includes('=9'), 'a box left as it was: the rows show what the others did meanwhile');
  doc.activeElement = rows[1].value; rows[1].value.value = 'half'; model.state = starterState('Joined'); form.render(); same(rows[1].value.value, '', 'a session joined: what was half typed for the last model does not go into this one'); doc.activeElement = null;
  kept = ['Job no.', 'Client', 'Location', 'Contract no.'];
  model = new Model(starterState('Two')); form.render(); same(seen(), 'Job no.= | Client= | Location= | Contract no.= | =', 'another model opened: the office\'s labels and none of the first one\'s values');
  type(1, 'value', 'Y'); same(model.state.titleFields, [f('Client', 'Y')], 'and what is typed goes into the one that is open');
});

await part('the page', () => {
  // these lines of the page need a browser to run
  const page = read('detailcraft.js');
  const lines = ['out.titleLabels = cleanLabels(v.titleLabels);', 'office: blockFields(ST.settings.office, ST.model.state.titleFields)', 'ST.titleForm = mountTitleFields({ after: ui.name.closest(\'section\'), model: () => ST.model, edit,', 'syncSettingsForm(); ST.titleForm?.render(); });'];
  ok(/SET_DEFAULTS = \{[^\n]*\btitleLabels: null/.test(page) && lines.every((l) => page.includes(l)), 'the panel is on the page, and the drawing windows get the model\'s fields', lines.filter((l) => !page.includes(l)).join(' | '));
  const windows = read('drawings-ui.js');
  ok((windows.match(/office: ctx\.settings\.office/g) || []).length === 2, 'both drawing windows print what they are given');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
