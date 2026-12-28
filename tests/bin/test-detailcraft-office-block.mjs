#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-office-block.mjs — the office's name, address lines and drawn by in the title blocks of general-arrangement,
 * assembly and shop drawings, in the corner and down the side, and the way from the settings boxes to the sheets.
 * Invented examples only. No browser, light.
 *   node bin/test-detailcraft-office-block.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const I18n = await load('i18n.js');
I18n.init({ strings: JSON.parse(read('lang/en.json')) });
const { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js'), Sh = await load('shop.js'), Pa = await load('paper.js'), { textWidth } = await load('pdf.js');
const Of = await load('office.js').catch(() => null);
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };

const state = sampleModel().state, b = build(state), k = markParts(b, {});
k.footingMark = markFootings(state.footings, {});
const setOf = (o = {}, s = state) => Dw.drawingSet(s, b, k, { date: '2026-12-21', ...o }).sheets;
const shopOf = (o = {}, s = state) => Sh.shopSet(b, k, { model: s.name, date: '2026-12-21', ...o }).sheets;
const texts = (s) => s.items.filter((i) => i.k === 'text');
const box = (i, width = textWidth) => {
  if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r];
  const w = i.k === 'text' && width(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0);
  const q = i.k === 'path' ? i.pts : [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]);
  return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))];
};
/** Where the title block is: GA and assembly, or a part's drawing; in the corner or down the side (under 400 mm wide: the corner). */
const blockOf = (paper, block, kind) => {
  const p = Pa.paperOf(paper), strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0;
  return strip ? [p.w - strip - 10, 10, p.w - 10, p.h - 10] : [p.w - (kind === 'shop' ? 190 : 170), 10, p.w - 10, kind === 'shop' ? 64 : 52];
};
const inside = (i, [x0, y0, x1, y1], width = textWidth) => { const q = box(i, width); return q[0] >= x0 - 0.05 && q[1] >= y0 - 0.05 && q[2] <= x1 + 0.05 && q[3] <= y1 + 0.05; };
/** Words printed over other words, or with a line of the title block through them. */
const spoilt = (s, to, width = textWidth) => {
  const w = texts(s).map((i) => [box(i, width), i.s]), bad = [];
  w.forEach(([a, sa], i) => w.slice(i + 1).forEach(([q, sq]) => { if (a[0] < q[2] - 0.3 && a[2] > q[0] + 0.3 && a[1] < q[3] - 0.3 && a[3] > q[1] + 0.3) bad.push(sa + ' on ' + sq); }));
  const lines = s.items.filter((i) => i.k === 'path' && inside(i, to)).flatMap((i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((p, j) => [i.pts[j], p]));
  for (const [a, sa] of w) for (const [[ax, ay], [bx, by]] of lines) {
    const flat = Math.abs(ay - by) < 0.01 && ay > a[1] + 0.3 && ay < a[3] - 0.3 && Math.min(ax, bx) < a[2] - 0.3 && Math.max(ax, bx) > a[0] + 0.3;
    const up = Math.abs(ax - bx) < 0.01 && ax > a[0] + 0.3 && ax < a[2] - 0.3 && Math.min(ay, by) < a[3] - 0.3 && Math.max(ay, by) > a[1] + 0.3;
    if (flat || up) bad.push(sa + ' crossed by a line');
  }
  return bad;
};
const added = (was, now) => { const a = new Set(was.items.map((x) => JSON.stringify(x))); return now.items.filter((x) => !a.has(JSON.stringify(x))); };

const field = (key, value, label = key) => ({ key, label, value });
const OFFICE = [field('firm', 'Example Steel Design', 'Office name'), field('address1', '12 Sample Road', 'Address line 1'), field('address2', 'Unit 3', 'Address line 2'), field('address3', 'Exampleton', 'Address line 3'), field('drawn', 'QXZ', 'Drawn by')];
const PAPERS = [...Pa.PAPER_KEYS];
const KINDS = [['set', setOf], ['shop', shopOf]];

// ---- on every sheet, size and layout: the words are printed, only the title block changes, and the sheets' hashes do not
{
  const missing = [], outside = [], hashes = [], over = []; let n = 0;
  for (const block of ['corner', 'side']) for (const paper of PAPERS) {
    for (const [kind, make] of KINDS) {
      const was = make({ paper, block }), now = make({ paper, block, office: OFFICE });
      now.forEach((s, i) => {
        n++;
        const at = block + ' ' + paper + ' ' + (s.id || s.mark), said = texts(s).map((x) => x.s), to = blockOf(paper, block, kind);
        const lost = OFFICE.filter((f) => !said.includes(f.value));
        if (lost.length) missing.push(at + ': ' + lost.map((f) => f.key).join(' '));
        const moved = [...added(was[i], s), ...added(s, was[i])].filter((x) => !inside(x, to));
        if (moved.length) outside.push(at + ': ' + JSON.stringify(moved[0]).slice(0, 90));
        if (s.hash !== was[i].hash) hashes.push(at);
        const bad = spoilt(s, to);
        if (bad.length) over.push(at + ': ' + bad[0]);
      });
    }
  }
  ok(n > 250 && !missing.length, 'name, address lines and drawn by on every sheet', n + ' sheets; ' + missing.slice(0, 3).join(' | '));
  ok(!outside.length, 'only the title block changes: it does not grow into the views', outside.slice(0, 3).join(' | '));
  ok(!hashes.length, 'an issued sheet does not show as changed', hashes.slice(0, 3).join(' | '));
  ok(!over.length, 'no words on other words or on the lines of the block', over.slice(0, 3).join(' | '));
}

// ---- long words: smaller, wrapped or cut; never over other words or lines, or out of the block
{
  const long = (name, line, who) => [field('firm', name), field('address1', line), field('address2', line.replace('Road', 'Lane')), field('address3', line.replace('Road', 'Yard')), field('drawn', who)];
  const cases = {
    'long names': long('Example Structural Steelwork Detailing and Consulting Engineers of Exampleton', 'Sample Building, 1200 Example Trading Road, Exampletonshire-upon-the-Sample EX1', 'Alexandra Pennyfeather-Hollingsworth QS'),
    'the widest letters': long('W'.repeat(80), 'W'.repeat(80), 'W'.repeat(40)),
    'Cyrillic capitals': long('ПРОЕКТНО БИРО ЗА ЧЕЛИЧНЕ КОНСТРУКЦИЈЕ ШИШКОВИЋ', 'УЛИЦА ПРИМЕРА ЖИКИЦЕ ЈОВАНОВИЋА ШПАНЦА БРОЈ 123', 'ШЩЮМЖ ЖЖЖЖЖ МММММ ЩЩЩЩЩ ЮЮЮЮЮ ШШШ'),
    'the widest Cyrillic letters': long('Щ'.repeat(80), 'Ж'.repeat(80), 'Ю'.repeat(40)),
  };
  // the face a PDF embeds for letters outside Latin, to measure with what will be printed
  let printed = textWidth, glyph = null;
  try {
    const { readTtf, FontUse } = await load('report/pdf-font.js');
    const faces = ['liberation-sans/current/LiberationSans-Regular.ttf', 'liberation-fonts/current/LiberationSans-Bold.ttf'].map((f) => readTtf(new Uint8Array(fs.readFileSync(path.join(ROOT, 'public_html/assets/vendor', f)))));
    glyph = (s, bold) => new FontUse(faces[bold ? 1 : 0]).encode(s);
    printed = (s, h, bold) => glyph(s, bold).width / 1000 * h;
  } catch { console.log('note: the Liberation fonts are not here; Cyrillic is measured by estimate'); }
  const { safeWidth } = await load('sideblock.js'), narrow = [];
  for (let c = 0x370; glyph && safeWidth && c <= 0x52f; c++) {
    const ch = String.fromCodePoint(c);
    if (/\p{L}/u.test(ch)) for (const bold of [false, true]) { const g = glyph(ch, bold); if (!g.missing && g.width / 1000 > safeWidth(ch, 1, bold) * 1.001) narrow.push(ch); }
  }
  ok(!!safeWidth && !narrow.length, 'no Greek or Cyrillic letter is measured narrower than it prints', narrow.slice(0, 20).join(' '));
  const name = 'EXAMPLE DISTRIBUTION CENTRE EXTENSION PHASE TWO STEELWORK, SAMPLE ROAD';   // a long model name, too
  for (const [what, office] of Object.entries(cases)) {
    const width = what.includes('Cyrillic') ? printed : textWidth, bad = [];
    // the block is the same on every size: a small sheet, one with the 62 mm strip and one with the 80 mm strip
    for (const block of ['corner', 'side']) for (const paper of ['A4', 'A3', 'A1']) for (const [kind, make] of KINDS) {
      const s2 = { ...state, name }, was = make({ paper, block }, s2);
      make({ paper, block, office }, s2).forEach((s, i) => {
        const more = added(was[i], s), to = blockOf(paper, block, kind), at = block + ' ' + paper + ' ' + (s.id || s.mark);
        const out = more.find((x) => !inside(x, to, width));
        if (out) bad.push(at + ' out: ' + (out.s || out.k));
        const hit = spoilt(s, to, width);
        if (hit.length) bad.push(at + ': ' + hit[0]);
        if (!more.some((x) => x.k === 'text' && x.h >= 1)) bad.push(at + ' nothing printed');
      });
    }
    ok(!bad.length, what, bad.slice(0, 3).join(' | '));
  }
  for (const [kind, make] of KINDS) {
    const words = texts(make({ office: cases['long names'] })[0]).map((x) => x.s).join('').replace(/ /g, '');
    ok(cases['long names'].slice(0, 4).every((f) => words.includes(f.value.replace(/ /g, ''))), kind + ': in the corner box the name and address are all there, however long', words.slice(-300));
  }
  // a bold name prints a little wider than textWidth counts: it still ends inside the frame
  {
    const who = 'Miller Consulting Building Partners', past = []; let seen = 0;
    for (const block of ['corner', 'side']) for (const paper of ['A3', 'A1']) for (const [kind, make] of KINDS) for (const s of make({ paper, block, office: [field('firm', who)] })) {
      for (const x of texts(s).filter((i) => i.bold && i.s.trim() && i.s.split(' ').every((w) => who.split(' ').includes(w)))) { seen++; if (!inside(x, blockOf(paper, block, kind), printed)) past.push(block + ' ' + paper + ' ' + (s.id || s.mark) + ': ' + x.s); }
    }
    ok(seen > 0 && !past.length, 'a bold office name ends inside the frame', past.slice(0, 3).join(' | ') || 'not found');
  }
  // names as long as people have them are printed whole, on a part's drawing too
  for (const who of ['Christopher Anderson-Smith', 'Щербаков Александр', 'Γεώργιος Παπαδόπουλος']) {
    const office = [...OFFICE.slice(0, 4), field('drawn', who)];
    const cut = ['corner', 'side'].flatMap((block) => KINDS.map(([, make]) => make({ paper: 'A1', block, office })[0])).filter((s) => !texts(s).some((x) => x.s === who));
    ok(!cut.length, who + ': printed whole', cut.map((s) => texts(s).map((x) => x.s).find((x) => x.startsWith(who.slice(0, 5)))).join(' | '));
  }
}

// ---- the office's box takes nothing from a part that belongs to many assemblies
{
  const part = b.parts.find((p) => !Sh.shopRefusal(p)), asmMark = Array.from({ length: 12 }, (_, i) => ['B' + (101 + i), 8 + i]);
  const list = (office) => texts(Sh.shopDrawing(part, { mark: 'b1', asmMark, office })).find((x) => x.s.startsWith('B101 ×8'))?.s;
  ok(!!list([]) && list(OFFICE) === list([]), 'the assembly list is as long with the office as without', list([]) + ' / ' + list(OFFICE));
}

// ---- the corner box is closed at the foot, and drawn by alone makes no empty box
{
  const w = Pa.paperOf().w, plan = setOf({ office: OFFICE })[0];
  ok(plan.items.some((x) => x.k === 'path' && x.pts.every((p) => Math.abs(p[1] - 14) < 0.01) && Math.max(...x.pts.map((p) => p[0])) > w - 10.1), 'GA: a line under the office box');
  const alone = setOf({ office: [field('drawn', 'QXZ')] })[0];
  ok(texts(alone).some((x) => x.s === 'QXZ') && alone.items.every((x) => x.k !== 'path' || x.pts.some((p) => Math.abs(p[0] - (w - 10 - 48)) > 0.01)), 'drawn by alone: no box for the name and address');
}

// ---- nothing typed: the sheets are as they were
{
  const same = (office) => ['corner', 'side'].every((block) => JSON.stringify([setOf({ block, office }), shopOf({ block, office })]) === JSON.stringify([setOf({ block }), shopOf({ block })]));
  ok(same([]) && same([field('firm', '   '), field('drawn', '')]) && same('not a list') && same([field('client', 'Example client')]), 'no office, blank boxes or another field: nothing changes');
}

// ---- a project's own drawn by takes the place of the office's
for (const block of ['corner', 'side']) {
  const s = setOf({ block, office: OFFICE, titleBlock: { use: true, project: 'Example hall', client: 'Example client', drawnBy: 'PJW', labels: { client: 'Client', drawn_by: 'Drawn by' } } })[0];
  const said = texts(s).map((x) => x.s), hit = spoilt(s, blockOf('A3', block, 'set'));
  ok(said.some((x) => x.includes('PJW')) && !said.some((x) => x.includes('QXZ')) && said.includes('Example Steel Design'), block + ": the project's drawn by, the office's name", said.slice(-30).join(' | '));
  ok(!hit.length, block + ': project and office, no words on others', hit.slice(0, 3).join(' | '));
}

// ---- the fields, as a cc-office-standard record keeps them, and the settings boxes they are typed in
{
  ok(!!Of, 'app/office.js is there');
  if (Of) {
    const clean = Of.cleanFields([field('firm', '  Example\tSteel\u202e Design '), field('Drawn By', 'x'), field('firm', 'twice'), field('address1', ''), { key: 'drawn', value: 'QXZ' }, null, 'x', field('client', 'y'.repeat(300), 'z'.repeat(90))]);
    ok(JSON.stringify(clean) === JSON.stringify([{ key: 'firm', label: 'firm', value: 'Example Steel Design' }, { key: 'drawn', label: 'drawn', value: 'QXZ' }, { key: 'client', label: 'z'.repeat(60), value: 'y'.repeat(200) }]), 'only well-formed fields with a value: { key, label, value }', JSON.stringify(clean).slice(0, 200));
    ok(Of.cleanFields(Array.from({ length: 30 }, (_, i) => field('f' + i, 'v'))).length === 24 && !Of.cleanFields(null).length && !Of.cleanFields({ key: 'firm' }).length, 'at most 24, and nothing from a value that is not a list');
    const boxes = [...read('settings.inc').matchAll(/name="(dcOffice\w*)"/g)].map((m) => m[1]);
    ok(JSON.stringify(boxes) === JSON.stringify(Object.keys(Of.OFFICE_BOXES)) && boxes.length === 5, 'settings.inc has a box for the name, three address lines and drawn by', boxes.join(' '));
    let typed = [field('client', 'kept')];
    for (const [i, name] of Object.keys(Of.OFFICE_BOXES).entries()) typed = Of.officeTyped(typed, name, ['Example Steel Design', '12 Sample Road', 'Unit 3', 'Exampleton', 'QXZ'][i], I18n.t);
    const w = Of.officeWords(typed);
    ok(w.name === 'Example Steel Design' && w.address.join('/') === '12 Sample Road/Unit 3/Exampleton' && w.drawnBy === 'QXZ' && typed[0].value === 'kept', 'what is typed in each box is printed in its place, and other fields are kept', JSON.stringify(w));
    ok(typed.map((f) => f.label).join('/') === 'client/Office name/Address line 1/Address line 2/Address line 3/Drawn by', 'each field has its label', typed.map((f) => f.label).join('/'));
    const inputs = Object.fromEntries(boxes.map((n) => [n, { value: 'old' }]));
    Of.officeFill(Of.officeTyped(typed, 'dcOfficeAddress2', '  ', I18n.t), (n) => inputs[n], inputs.dcOfficeDrawn);
    ok(boxes.map((n) => inputs[n].value).join('/') === 'Example Steel Design/12 Sample Road//Exampleton/old', 'the boxes are filled again, an emptied one stays empty, the one being typed in is left alone', boxes.map((n) => inputs[n].value).join('/'));
  }
  // these lines of the page need a browser to run
  const page = read('detailcraft.js');
  const lines = ['out.office = cleanFields(v.office);', 'officeFill(ST.settings.office, q, document.activeElement);', "else if (OFFICE_BOXES[t.name]) setSetting('office', officeTyped(ST.settings.office, t.name, t.value, tr));"];
  ok(/SET_DEFAULTS = \{[^\n]*\boffice: \[\]/.test(page) && lines.every((l) => page.includes(l)), 'the page resets, restores, shows and keeps the boxes', lines.filter((l) => !page.includes(l)).join(' | '));
}

// ---- the Drawings and Shop drawing windows print what the settings hold (drawings-ui.js, on a page made of stand-ins)
{
  const written = [];
  const canvas = new Proxy({ fillText: (s) => written.push(s) }, { get: (o, key) => o[key] || (() => {}), set: () => true });
  const node = () => { const n = { on: {}, value: '0', textContent: '', lastChild: {}, selectedOptions: [], classList: { toggle() {} }, addEventListener: (type, f) => { n.on[type] = f; }, replaceChildren() {}, append() {}, setAttribute() {}, querySelector: () => node(), querySelectorAll: () => [],   /* the lab's windows look inside themselves (issue boxes, the dimension bar) */ showModal() {}, close() {}, focus() {}, getBoundingClientRect: () => ({ width: 840, height: 594 }), getContext: () => canvas }; return n; };
  globalThis.document = { createElement: node, activeElement: null };
  globalThis.window = { devicePixelRatio: 1 };
  globalThis.requestAnimationFrame = (f) => f();
  const nothing = () => {};
  const ctx = { ui: new Proxy({}, { get: (o, key) => (o[key] ||= node()) }), print: nothing, fillPaper: nothing, setSetting: nothing, edit: nothing, selectedPart: () => null, safeName: () => 'x', download: nothing, restoreFocus: nothing, mm: String,
    model: { state }, built: b, marks: k, settings: { paper: 'A3', block: 'corner', office: OFFICE, cadLayers: 'dc' } };
  const ui = (await load('drawings-ui.js')).mountDrawings(ctx);
  ok(texts(ui.makeDrawings().sheets[0]).some((x) => x.s === 'Example Steel Design'), 'the Drawings window: the office from the settings');
  ui.openShop();
  ok(written.includes('Example Steel Design') && written.includes('QXZ'), 'the Shop drawing window: the office from the settings', written.slice(-12).join(' | '));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
