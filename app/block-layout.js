/* SPDX-License-Identifier: Apache-2.0 */
/**
 * block-layout.js — a title block laid out by the office (Settings › DetailCraft › Title block content): rows from the top down, each with
 * its height and one to four cells, each cell with its share of the width and what it holds. It takes exactly the room of the standard
 * block in the same place, so no drawing moves for it. No DOM. Paper mm.
 *
 *   rows = [{ h, cells: [{ k, w, s, label }] }]   k: what the cell holds (CELLS) · w: its share of the row's width, beside the other shares
 *     s: the words of a 'text' cell, the label of a 'field' cell · label: false = without the small label over it
 *   There are four layouts: 'ga' (general-arrangement and assembly drawings) and 'shop', each in the 'Corner' and down the 'Side'.
 *   standardRows(key) → the standard block as rows: what a layout starts as
 *   cleanRows(raw, key) → rows, or null when one thing in them is wrong: read as untrusted, never taken in part
 *   cleanLayouts(raw) → { key: rows } of those that are right
 *   refusal(rows, key) → null, or [why, numbers]: why these rows cannot be a title block
 *   missing(rows, key) → what a reader of the drawing looks for in the block and these rows leave out (kinds)
 *   unprinted(rows, job) → the model's own fields ('label: value') that no cell prints
 *   layoutField(settings) → [the layouts as a field] or []: with the office's other fields (office.js) it goes to the drawings
 *   ownBlock({ P, T, I }, sheet, kind, office, facts)   draws it. office: officeWords with a layout · facts: the words of this sheet, by kind
 *   sampleBlock(key, office, paper, { model, date }) → { w, h, items }: it alone with made-up words, for the preview in Settings
 *
 * Room that the rows leave over goes to the revision table, else to a row left empty, else it stays empty above the last row.
 */
import { t } from './i18n.js';
import { ftin, unitText } from './sheet-units.js';
import { wrapText, safeWidth, fitText, revTable, withStrip } from './sideblock.js';
import { fieldText, LABEL_LENGTH } from './title-fields.js';
import { fitLogo, logoItem } from './logo.js';

export const LOW = 4, CELLS = 4, MAX_ROWS = 14, TEXT_LENGTH = 80;   // mm of the lowest row; cells in a row; rows; letters of a fixed text
const NARROW = 0.15, TABLE = 12, LABEL_OVER = 6.5;   // the least share of the width; the lowest revision table; from this height a label stands over its words
/** How high the rows of each may be together. Down the side: what the lowest sheet with a strip has (210 mm), so a layout fits every sheet. */
export const ROOM = { gaCorner: 38, gaSide: 180, shopCorner: 50, shopSide: 180 };
export const KEYS = Object.keys(ROOM);

/** What a cell can hold: [the name of its choice in Settings, the small label over it on the sheet]. */
const OFFICE = { office: ['set.layout.k.office'], logo: ['set.office.logo'], firm: ['set.office.name'], address: ['set.office.address'] };
const PEOPLE = { drawn: ['set.office.drawn', 'sheet.side.drawn'], checked: ['sheet.side.checked', 'sheet.side.checked'], approved: ['sheet.side.approved', 'sheet.side.approved'], signdate: ['set.layout.k.signdate', 'sheet.tb.date'] };
const SHEETS = { title: ['set.layout.k.title'], project: ['set.layout.k.project', 'sheet.tb.model'], fields: ['set.layout.k.fields'], field: ['set.layout.k.field', null], date: ['sheet.tb.date', 'sheet.tb.date'], sheet: ['sheet.tb.sheet', 'sheet.tb.sheet'] };
const FREE = { text: ['set.layout.k.text'], blank: ['set.layout.k.blank'], up: ['set.layout.k.up'] };
const GA = { number: ['set.layout.k.number', 'sheet.tb.drawing'], scale: ['sheet.tb.scale', 'sheet.tb.scale'], ref: ['sheet.tb.model-ref', 'sheet.tb.model-ref'], status: ['sheet.side.status', 'sheet.side.status'] };
const SHOP = {
  mark: ['set.layout.k.mark', 'shopdwg.tb.part-mark'], assembly: ['shopdwg.tb.assembly', 'shopdwg.tb.assembly'], profile: ['shopdwg.tb.profile', 'shopdwg.tb.profile'], material: ['shopdwg.tb.material', 'shopdwg.tb.material'],
  length: ['shopdwg.tb.length', 'shopdwg.tb.length'], quantity: ['shopdwg.tb.quantity', 'shopdwg.tb.quantity'], each: ['shopdwg.tb.weight-each', 'shopdwg.tb.weight-each'], total: ['shopdwg.tb.total', 'shopdwg.tb.total'],
};
const ALL = { ...SHEETS, ...GA, revs: ['set.layout.k.revs'], ...SHOP, ...OFFICE, ...PEOPLE, ...FREE };
const common = (own) => ['title', ...own, ...Object.keys(SHEETS).slice(1), ...Object.keys(OFFICE), ...Object.keys(PEOPLE), ...Object.keys(FREE)];
const KINDS = { gaCorner: common(Object.keys(GA)), gaSide: common([...Object.keys(GA), 'revs']), shopCorner: common(Object.keys(SHOP)), shopSide: common(Object.keys(SHOP)) };
export const kindsOf = (key) => KINDS[key];
export const kindName = (k) => t(ALL[k][0]);
/** The letters that a cell of this kind takes from the office: a fixed text, or which field; 0 for the others. */
export const wordsOf = (k) => ({ text: TEXT_LENGTH, field: LABEL_LENGTH })[k] || 0;
/** Those letters as a cell keeps them: a field's label without the colon that is printed after it. */
export const cellWords = (k, s) => fieldText(k === 'field' ? String(s ?? '').replace(/[\s:]+$/, '') : s, wordsOf(k));
const SIGN = ['checked', 'approved', 'signdate'];   // a box to fill in by hand: nothing but its label says what it is for
/** Can a cell of this kind do with or without a label? */
export const labelChoice = (k) => ALL[k].length > 1 && !SIGN.includes(k);

const row = (h, ...cells) => ({ h, cells: cells.map(([k, w = 100]) => ({ k, w })) });
const signed = ['drawn', 'checked', 'approved'].map((k) => row(9, [k, 65], ['signdate', 35]));
const STANDARD = {
  gaCorner: [row(12.5, ['title', 55], ['fields', 45]), row(8.5, ['number', 50], ['scale', 20], ['office', 30]), row(8.5, ['project', 50], ['ref', 20], ['up', 30]), row(8.5, ['date', 25], ['drawn', 25], ['sheet', 20], ['up', 30])],
  gaSide: [row(28, ['office']), row(14, ['project']), row(12, ['fields']), row(20, ['title']), row(12, ['status']), row(20, ['revs']), ...signed, row(8.5, ['scale', 50], ['date', 50]), row(8.5, ['ref', 50], ['sheet', 50]), row(13, ['number'])],
  shopCorner: [row(9.5, ['mark', 50], ['assembly', 50]), row(8.7, ['profile', 50], ['material', 23], ['office', 27]), row(8.7, ['length', 50], ['quantity', 23], ['up', 27]), row(8.7, ['each', 50], ['total', 23], ['up', 27]),
    row(8.7, ['project', 40], ['date', 15], ['sheet', 18], ['drawn', 27]), row(5.7, ['fields'])],
  shopSide: [row(28, ['office']), row(14, ['project']), row(12, ['fields']), row(14, ['title']), row(4, ['blank']), ...signed,
    ...[['assembly', 'profile'], ['material', 'length'], ['quantity', 'each'], ['total', 'date']].map(([a, b]) => row(8.5, [a, 50], [b, 50])), row(8.5, ['sheet']), row(13, ['mark'])],
};
const copy = (rows) => rows.map((r) => ({ h: r.h, cells: r.cells.map((c) => ({ ...c })) }));
export const standardRows = (key) => copy(STANDARD[key]);

// what nobody finds elsewhere on the sheet, or looks for here first
const NEEDED = { gaCorner: ['number', 'scale', 'title'], gaSide: ['number', 'revs', 'scale', 'title'], shopCorner: ['mark', 'profile', 'material', 'length', 'quantity'], shopSide: ['mark', 'profile', 'material', 'length', 'quantity'] };
const has = (rows, k) => rows.some((r) => r.cells.some((c) => c.k === k));
export const missing = (rows, key) => NEEDED[key].filter((k) => !has(rows, k));

const sum = (list) => list.reduce((a, b) => a + b, 0);
export const heightOf = (rows) => Math.round(sum(rows.map((r) => r.h)) * 10) / 10;
/** Each cell's place in its row, as fractions of the width: [[from, to], …]. */
function places(cells) {
  const all = sum(cells.map((c) => c.w));
  let at = 0;
  return cells.map((c) => [at / all, (at += c.w) / all]);
}
const level = (a, b) => Math.abs(a[0] - b[0]) < 0.002 && Math.abs(a[1] - b[1]) < 0.002;

export function refusal(rows, key) {
  if (!rows.length || rows.length > MAX_ROWS) return ['rows', { n: MAX_ROWS }];
  for (const [i, { h, cells }] of rows.entries()) {
    const at = places(cells), n = i + 1;
    if (!(h >= LOW)) return ['low', { n, min: LOW }];
    if (cells.some((c) => !(c.w >= 1 && c.w <= 100)) || at.some(([a, b]) => b - a < NARROW - 1e-9)) return ['narrow', { n, min: Math.round(NARROW * 100) }];
    if (cells.some((c) => wordsOf(c.k) && !c.s)) return ['words', { n }];
    if (cells.some((c, j) => c.k === 'up' && !(i && places(rows[i - 1].cells).some((p) => level(p, at[j]))))) return ['up', { n }];
    if (cells.some((c) => c.k === 'revs') && (cells.length > 1 || h < TABLE || rows.slice(0, i).some((r) => r.cells[0].k === 'revs'))) return ['revs', { n, min: TABLE }];
  }
  return heightOf(rows) > ROOM[key] ? ['high', { sum: heightOf(rows), room: ROOM[key] }] : null;
}

export function cleanRows(raw, key) {
  if (!KEYS.includes(key) || !Array.isArray(raw) || raw.length > MAX_ROWS) return null;
  const rows = [];
  for (const r of raw) {
    if (!Number.isFinite(r?.h) || !Array.isArray(r.cells) || !r.cells.length || r.cells.length > CELLS) return null;
    const cells = [];
    for (const c of r.cells) {
      if (!KINDS[key].includes(c?.k) || !Number.isFinite(c.w)) return null;
      const s = wordsOf(c.k) && typeof c.s === 'string' ? cellWords(c.k, c.s) : '';
      cells.push({ k: c.k, w: Math.round(c.w), ...(s ? { s } : {}), ...(c.label === false && labelChoice(c.k) ? { label: false } : {}) });
    }
    rows.push({ h: Math.round(r.h * 10) / 10, cells });
  }
  return refusal(rows, key) ? null : rows;
}
export const cleanLayouts = (raw) => Object.fromEntries(KEYS.map((key) => [key, cleanRows(raw?.[key], key)]).filter(([, rows]) => rows));
export const layoutField = (settings) => (settings.blockLayout === 'own' ? [{ key: 'layout', label: '', value: settings.blockRows || {} }] : []);

// ---- the model's own fields: 'label: value', or a value alone
const fieldOf = (job, label) => job.find((s) => s.toLowerCase().startsWith(label.toLowerCase() + ': '));
const ownCells = (rows) => rows.flatMap((r) => r.cells).filter((c) => c.k === 'field' && c.s);
const others = (rows, job) => { const shown = ownCells(rows).map((c) => fieldOf(job, c.s)); return job.filter((s) => !shown.includes(s)); };   // those without a cell of their own
export const unprinted = (rows, job) => (has(rows, 'fields') ? [] : others(rows, job));

/** What stands in a cell: { label, ways: [words, …] (the first that fits is taken), pic }, words = [[text, height, bold], …]. */
function content(c, rows, office, f) {
  const firm = [[office.name, 3.2, true]], address = office.address.map((s) => [s, 2.2]), name = ALL[c.k][1], label = name && c.label !== false ? t(name) : '';
  const one = (s, h = 2.6, bold = false) => ({ label, ways: [[[s, h, bold]]] });
  switch (c.k) {
    case 'title': return { ways: [[[f.title, 3.6, true], [f.sub, 2.2]]] };
    case 'number': case 'mark': return one(f[c.k], 5.5, true);
    case 'project': return f.project?.length ? { ways: [f.project.map((s, i) => [s, i ? 2.2 : 3.2, !i])] } : one(f.model, 3.2, true);   // without a project: the model's name, and its label says so
    case 'fields': { const job = others(rows, f.fields); return { ways: [job.map((s) => [s, 2.2]), [[job.join('; '), 2.2]]] }; }
    case 'field': { const s = fieldOf([...(f.project || []), ...f.fields], c.s);   // a project names its own client: f.fields leaves that one out
      return { label: c.label === false ? '' : c.s, ways: [[[s ? s.slice(c.s.length + 2) : '', 2.6]]] }; }
    case 'office': return { ways: [[...firm, ...address]], pic: office.logo };
    case 'logo': return { ways: [[]], pic: office.logo };
    case 'firm': return { ways: [firm] };
    case 'address': return { ways: [address] };
    case 'text': return { ways: [[[c.s, 2.5]]] };
    case 'blank': return { ways: [[]] };
    case 'status': return one(f.status, 2.6, true);
    case 'assembly': case 'profile': case 'material': case 'length': case 'quantity': return one(f[c.k], 3);
    default: return one(f[c.k]);   // a box to sign has no words: f does not know it
  }
}

const LINE = 1.45, LEAST = 1.5;   // from line to line, in letter heights; the smallest letters, mm
const EAST = /[\u2e80-\u9fff\uac00-\ud7ff\uf900-\ufaff]/;   // writing without spaces may go on in the next line anywhere
/** Words in a room: written smaller, down to 1.5 mm, until each is whole and all of them fit; then cut short, and that shows. → { k, lines: [[text, height, bold]], cut } */
function flow(words, w, room) {
  const size = (h, k) => Math.max(Math.min(h, LEAST), h * k), wide = (bold) => (bold ? w / 1.1 : w);
  const at = (k) => words.flatMap(([s, h, bold]) => wrapText(s, size(h, k), wide(bold), bold, safeWidth).map((l) => [l, size(h, k), bold]));
  const whole = (k) => words.every(([s, h, bold]) => s.split(/\s+/).every((x) => EAST.test(x) || safeWidth(x, size(h, k), bold) <= wide(bold)));
  const fits = (lines) => sum(lines.map(([, h]) => h * LINE)) <= room + 0.01;
  let lines = [];
  for (let k = 1; k > 0.22; k -= 0.05) { lines = at(k); if (fits(lines) && whole(k)) return { k, lines }; }
  if (fits(lines)) return { k: 0.1, lines };   // a word longer than its cell, in pieces
  while (lines.length > 1 && !fits(lines)) lines.pop();
  let [s, h, bold] = lines.pop();
  while (s && safeWidth(s + '…', h, bold) > wide(bold)) s = [...s].slice(0, -1).join('');
  return { k: 0, lines: [...lines, [s + '…', h, bold]], cut: true };
}

function fill({ T, I }, { x0, y0, x1, y1 }, { label = '', ways, pic }) {
  const w = x1 - x0 - 3, over = y1 - y0 >= LABEL_OVER, x = x0 + 1.5;
  let top = y1 - 0.6;
  if (label && over) { const [s, h] = fitText(label, 1.8, w); T(s, x, y1 - 2.8, h); top = y1 - 3.4; }
  let said = ways.map((words) => words.filter(([s]) => s).map(([s, h, bold]) => [unitText(s), h, !!bold]));
  if (label && !over) said = said.map((words) => (words.length ? [[label + ': ' + words[0][0], words[0][1], words[0][2]], ...words.slice(1)] : [[label + ':', 2.2, false]]));
  const room = top - y0 - 0.5, logo = pic && room >= (said[0].length ? 8 : 3);   // a low row has room for the words only
  const lines = said.map((words) => flow(words, w, logo && words.length ? Math.max(room / 2, room - 19) : room)).reduce((a, b) => (b.k > a.k ? b : a)).lines, high = sum(lines.map(([, h]) => h * LINE));
  if (logo) {
    const [pw, ph] = fitLogo(pic, w, lines.length ? Math.min(18, room - high - 1) : room - 0.5);
    if (lines.length) { I(pic, x, top - 0.4 - ph, pw, ph); top -= ph + 0.8; }
    else I(pic, (x0 + x1 - pw) / 2, (y0 + y1 - ph) / 2, pw, ph);
  } else top -= Math.min(1.5, (room - high) / 2);
  for (const [s, h, bold] of lines) { top -= h * LINE; T(s, x, top + h * 0.35, h, { bold }); }
}

/** The row that takes the room that is left: [its number, 'in' it or 'over' it]. */
function spareRow(rows) {
  const at = [(r) => r.cells[0].k === 'revs', (r) => r.cells.every((c) => c.k === 'blank')].map((is) => rows.findIndex(is)).find((i) => i >= 0);
  if (at !== undefined) return [at, 'in'];
  let last = rows.length - 1;
  while (last > 0 && rows[last].cells.some((c) => c.k === 'up')) last--;   // not through a cell that spans two rows
  return [last, 'over'];
}

export function ownBlock({ P, T, I }, sheet, kind, office, f) {
  const side = !!sheet.strip, shop = kind === 'shop', key = kind + (side ? 'Side' : 'Corner'), rows = office.layout[key] || STANDARD[key], thin = { w: 0.18 };
  const x0 = side ? sheet.w - 10 : sheet.w - (shop ? 190 : 170), x1 = side ? x0 + sheet.strip : sheet.w - 10, y0 = 10, y1 = side ? sheet.h - 10 : shop ? 64 : 52;
  P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { w: 0.5, closed: true });
  // at the foot, always: what made the drawing, and its units
  const made = shop && !side ? t(ftin() ? 'shopdwg.tb.footer.ft' : 'shopdwg.tb.footer') : t(ftin() ? 'sheet.tb.footer.ft' : 'sheet.tb.footer');
  const foot = side ? wrapText(made, 1.6, x1 - x0 - 3).map((s) => [s, 1.6]) : [fitText(made, 1.7, x1 - x0 - 3)], low = side ? y0 + 1.9 + 2.1 * foot.length : y0 + 4;
  foot.forEach(([s, h], i) => T(s, x0 + 1.5, y0 + 1.2 + 2.1 * (foot.length - 1 - i), h));
  P([[x0, low], [x1, low]], thin);

  const cells = [], lines = [], spare = y1 - low - heightOf(rows), [at, how] = spareRow(rows);
  let y = y1, above = [];
  rows.forEach((r, i) => {
    if (i === at && how === 'over' && spare > 0.01) { if (i) P([[x0, y], [x1, y]], thin); y -= spare; }
    const top = y, bottom = y - r.h - (i === at && how === 'in' ? spare : 0), here = places(r.cells);
    let line = null;   // over the cells of this row, but not through one that is joined to the row above
    above = r.cells.map((c, j) => {
      const over = c.k === 'up' && above.find((q) => level(q.place, here[j]));
      if (over) { over.y0 = bottom; line = null; return over; }
      const [a, b] = here[j].map((v) => x0 + v * (x1 - x0)), cell = { c, place: here[j], x0: a, x1: b, y0: bottom, y1: top };
      if (line) line[1][0] = b; else if (top < y1 - 0.01) lines.push(line = [[a, top], [b, top]]);
      cells.push(cell);
      return cell;
    });
    y = bottom;
  });
  for (const line of lines) P(line, thin);
  for (const q of cells) if (q.x0 > x0 + 0.01) P([[q.x0, q.y0], [q.x0, q.y1]], thin);
  for (const q of cells) if (q.c.k === 'revs') revTable({ P, T }, q.x0, q.x1, q.y1, q.y0, f.revs); else fill({ T, I }, q, content(q.c, rows, office, f));
}

export function sampleBlock(key, office, paper, { model, date }) {
  const side = key.endsWith('Side'), shop = key.startsWith('shop'), items = [], dy = 9;   // the block's lower left corner comes to 1, 1
  const high = side ? Math.max(heightOf(office.layout[key] || STANDARD[key]) + 14, 60) : (shop ? 54 : 42);
  const sheet = { w: side ? 11 : shop ? 191 : 171, h: high + 20, strip: side ? withStrip(paper, 'side').strip : 0 };
  const P = (pts, o = {}) => items.push({ k: 'path', pts: pts.map(([x, y]) => [x, y - dy]), w: o.w ?? 0.35, dash: null, closed: !!o.closed, fill: false });
  const T = (s, x, y, h, o = {}) => items.push({ k: 'text', s, x, y: y - dy, h, align: 'left', rot: 0, bold: !!o.bold });
  const I = (pic, x, y, w, h) => items.push(logoItem(pic, x, y - dy, w, h));
  const no = (number) => t('dwg.rev.number', { number, rev: 'A' }), words = { model, date, fields: office.job, drawn: office.drawnBy, sheet: t('sheet.tb.sheet-of', { n: 1, total: 12 }) };
  ownBlock({ P, T, I }, sheet, shop ? 'shop' : 'ga', office, shop
    ? { ...words, title: t('shopdwg.title', { mark: 'p1' }), mark: no('p1'), assembly: 'B1', profile: 'W16x26', material: 'A992', length: '6000 mm', quantity: '4', each: '232.2 kg', total: '928.7 kg' }
    : { ...words, title: t('set.layout.k.title'), sub: t('sheet.sub.ga'), number: no('GA-01'), scale: '1:50', ref: '3F9A61C2', status: t('issue.st.current', { rev: 'A', date }), revs: [{ rev: 'A', date, note: '' }] });
  return { w: (side ? sheet.strip : sheet.w - 11) + 2, h: high + 2, items };
}
