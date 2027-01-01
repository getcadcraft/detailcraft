#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-panel-sheet.mjs — the PDF sheet of a framing panel: the panel, its dimensions, its marks and the cut list never cover each other.
 * Every text is measured as a box and every line with its pen. Invented panels only. DOM-free, light.
 *   node bin/test-detailcraft-panel-sheet.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));

(await load('i18n.js')).init({ strings: strings('en') });
const F = await load('framing.js'), { textWidth, winAnsi } = await load('pdf.js'), { safeWidth } = await load('sideblock.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ': ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); } };

// a sheet with a letter outside Windows-1252 is printed in the embedded face; measured in it where the font is here, else by estimate
let printed = safeWidth;
try {
  const { readTtf, FontUse } = await load('report/pdf-font.js');
  const face = (f) => readTtf(new Uint8Array(fs.readFileSync(path.join(ROOT, 'public_html/assets/vendor', f))));
  const regular = face('liberation-sans/current/LiberationSans-Regular.ttf'), bold = face('liberation-fonts/current/LiberationSans-Bold.ttf');
  printed = (s, h, b) => new FontUse(b ? bold : regular).encode(s).width / 1000 * h;
} catch { console.log('note: the Liberation fonts are not here; other alphabets are measured by estimate'); }

const W = 420, H = 297, M = 12;
/** The box of a text: capitals and digits .72 of its size high, .21 below the line where a letter hangs down. */
function textBox(it, width) {
  const w = width(it.s, it.h, it.bold), up = 0.72 * it.h, down = /[gjpqyQ,;()]/.test(it.s) || winAnsi(it.s).missing ? 0.21 * it.h : 0.01 * it.h;
  const from = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0;
  return it.rot ? { x0: it.x - up, x1: it.x + down, y0: it.y + from, y1: it.y + from + w } : { x0: it.x + from, x1: it.x + from + w, y0: it.y - down, y1: it.y + up };
}
const meet = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1e-6 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1e-6;
/** Does a line from p to q with half a pen r come into the box? (Liang and Barsky's clipping against the box grown by r.) */
function crosses(p, q, r, b) {
  let t0 = 0, t1 = 1;
  for (const [i, lo, hi] of [[0, b.x0 - r, b.x1 + r], [1, b.y0 - r, b.y1 + r]]) {
    const d = q[i] - p[i];
    if (Math.abs(d) < 1e-9) { if (p[i] <= lo + 1e-6 || p[i] >= hi - 1e-6) return false; continue; }
    const a = (lo - p[i]) / d, c = (hi - p[i]) / d;
    t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
  }
  return t1 - t0 > 1e-6;
}
/** A page taken apart: its texts with their boxes, the lines of the drawing (without the frame and the foot's rule), and the box round what is drawn. */
function read(page, words) {
  const width = page.items.some((i) => i.k === 'text' && winAnsi(i.s).missing) ? printed : textWidth;
  const texts = page.items.filter((i) => i.k === 'text' && i.s).map((i) => ({ ...i, box: textBox(i, width) }));
  const lists = new Set(texts.filter((t) => t.s === words.piece || Object.values(words.kinds).includes(t.s)).map((t) => t.y));
  for (const t of texts) t.list = !t.rot && lists.has(t.y);
  const segs = [], drawn = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const it of page.items.filter((i) => i.k === 'path')) {
    const frame = it.closed && it.w === 0.5, rule = !it.closed && it.pts.every((p) => p[1] === M + 12), r = it.w / 2;
    it.pts.forEach((p, i) => {
      const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null);
      if (q) segs.push([p, q, r]);
      if (!frame && !rule) { drawn.x0 = Math.min(drawn.x0, p[0] - r); drawn.x1 = Math.max(drawn.x1, p[0] + r); drawn.y0 = Math.min(drawn.y0, p[1] - r); drawn.y1 = Math.max(drawn.y1, p[1] + r); }
    });
  }
  return { texts, segs, drawn };
}
/** What cannot be read on a page: [words]. */
function spoilt(page, words) {
  const { texts, segs, drawn } = read(page, words), bad = [], list = texts.filter((t) => t.list);
  const say = (t) => `"${t.s}"${t.list ? ' of the list' : ''}`;
  for (const t of list) if (meet(t.box, drawn)) { bad.push(`the panel is drawn through ${say(t)}`); break; }
  for (const t of texts) {
    if (t.box.x0 < M + 0.25 || t.box.x1 > W - M - 0.25 || t.box.y0 < M + 0.25 || t.box.y1 > H - M - 0.25) bad.push(`${say(t)} is not inside the frame`);
    if (segs.some(([p, q, r]) => crosses(p, q, r, t.box))) bad.push(`a line goes through ${say(t)}`);
  }
  if (drawn.x0 < M + 0.25 || drawn.x1 > W - M - 0.25 || drawn.y0 < M + 12) bad.push('the drawing is not inside the frame');
  texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => { if (meet(a.box, b.box) && !(a.s === b.s && a.x === b.x && a.y === b.y)) bad.push(`${say(a)} over ${say(b)}`); }));   // the plies of a header lie on each other, with one mark
  return bad;
}

const KINDS = ['stud', 'king', 'jack', 'header', 'cripple', 'sill', 'plate', 'joist', 'rim', 'blocking', 'rafter', 'ridge'];
const wordsOf = (s) => ({ sheet: s['frm.title'], ...Object.fromEntries(['mark', 'piece', 'size', 'length', 'count', 'total'].map((k) => [k, s['frm.col.' + k]])), scale: s['frm.pdf.scale'], pieces: s['frm.pdf.pieces'], note: s['frm.pdf.note'], kinds: Object.fromEntries(KINDS.map((k) => [k, s['frm.piece.' + k]])) });
const en = wordsOf(strings('en'));
const sheet = (panel, words = en) => F.panelPages(panel, { title: 'Sample panel', project: 'Sample job', words, date: '2026-01-15' });

/** n windows, each of its own width and height: 8 rows of the list for the first and some more for each other. */
const windows = (n, o = {}) => F.wallPanel({ length: 900 + n * 1800, openings: Array.from({ length: n }, (_, i) => ({ x: 600 + i * 1800, width: 700 + i * 20, height: 1100 - i * 25, sill: 700 + i * 13 })), ...o });
const PANELS = {
  'the wall the tab starts with': F.wallPanel({}),
  'a wall as high as it is wide': F.wallPanel({ length: 2400 }),
  'a wall with a door': F.wallPanel({ headerSize: '2x8', openings: [{ x: 1200, width: 900, height: 2100, sill: 0 }] }),
  'a square wall with a window': windows(1),
  'a wall with two windows': windows(2),
  'a wall with three windows, 21 rows': windows(3),
  'a high wall with three windows': windows(3, { height: 6000 }),
  'a long wall with fifteen windows, on two sheets': windows(15),
  'a long low wall': F.wallPanel({ length: 4800 }),
  'the longest wall': F.wallPanel({ length: 30000, topPlates: 3 }),
  'the longest and lowest wall': F.wallPanel({ length: 30000, height: 600, topPlates: 3 }),
  'the highest and narrowest wall': F.wallPanel({ length: 300, height: 8000 }),
  'the smallest wall': F.wallPanel({ length: 300, height: 600 }),
  'a small wall': F.wallPanel({ length: 1200, height: 1200, topPlates: 3 }),
  'a steel wall with a window': windows(1, { material: 'lgs', size: 'C92-1.2', headerSize: 'C200-1.5' }),
  'a small steel wall': F.wallPanel({ material: 'lgs', size: 'C92-1.2', headerSize: 'C200-1.5', length: 1200, height: 1200 }),
  'the floor the tab starts with': F.floorPanel({}),
  'a square floor with blocking': F.floorPanel({ width: 3600, span: 3600, blocking: true }),
  'a small floor with blocking': F.floorPanel({ width: 1500, span: 1500, blocking: true }),
  'the smallest floor': F.floorPanel({ width: 300, span: 600 }),
  'the largest floor': F.floorPanel({ width: 30000, span: 12000, blocking: true }),
  'the roof the tab starts with': F.roofPanel({}),
  'a small roof': F.roofPanel({ run: 1500, rise: 1500, overhang: 300 }),
  'the smallest and flattest roof, with a deep ridge': F.roofPanel({ run: 600, rise: 100, overhang: 0, ridge: '2x12' }),
  'a steep roof': F.roofPanel({ run: 600, rise: 12000, overhang: 0 }),
  'the largest roof': F.roofPanel({ run: 12000, rise: 12000, overhang: 2000, length: 30000 }),
};

// ---- every kind of panel: nothing covers anything
for (const [name, panel] of Object.entries(PANELS)) {
  const pages = sheet(panel), bad = pages.flatMap((p) => spoilt(p, en));
  ok(!panel.issues.length, name + ' can be framed', panel.issues);
  ok(!bad.length, name, bad.length + ' found, ' + bad.slice(0, 3).join('; '));
}

// ---- a panel that cannot be framed is still drawn where it belongs: its studs reach past its ends and its top, over each other, never over the list, a dimension or the frame
for (const [name, panel] of Object.entries({
  'an opening at the very end of a small wall': F.wallPanel({ length: 900, height: 900, openings: [{ x: 0, width: 400, height: 500, sill: 200 }] }),
  'an opening past the end': F.wallPanel({ openings: [{ x: 3400, width: 900, height: 2100, sill: 0 }] }),
  'an opening far past the end, and one too high': F.wallPanel({ openings: [{ x: 30000, width: 900, height: 2100, sill: 0 }, { x: 900, width: 900, height: 6000, sill: 600 }] }),
  'the door the tab puts in, too high for its header': F.wallPanel({ openings: [{ x: 900, width: 900, height: 2100, sill: 0 }] }),
})) {
  const page = F.panelPage(panel, { title: 'Sample panel', words: en }), { texts, drawn } = read(page, en), marks = new Set(panel.pieces.map((p) => p.mark));
  const bad = spoilt({ ...page, items: page.items.filter((i) => i.k !== 'text' || !marks.has(i.s) || texts.some((t) => t.list && t.x === i.x && t.y === i.y)) }, en);
  ok(panel.issues.length && !bad.length && drawn.x1 < W - M, name, bad.slice(0, 3).join('; '));
}

// ---- the scale at the foot is the one the panel is drawn at, whatever the room; both overall dimensions stand on their lines
for (const [name, panel] of Object.entries(PANELS)) {
  const page = F.panelPage(panel, { words: en, project: 'Sample job' }), at = Number(page.items.find((i) => i.k === 'text' && / 1:\d/.test(i.s)).s.match(/ 1:(\d+)/)[1]);
  const lines = page.items.filter((i) => i.k === 'path' && !i.closed && i.w === 0.2 && i.pts.length === 2), across = lines.find((l) => l.pts[0][1] === l.pts[1][1]), up = lines.find((l) => l.pts[0][0] === l.pts[1][0]);
  const kx = (across.pts[1][0] - across.pts[0][0]) / panel.width, ky = (up.pts[1][1] - up.pts[0][1]) / panel.height;
  ok(Math.abs(kx - ky) < 1e-9 && Math.max(1, Math.round(1 / kx)) === at, name + ': the scale at the foot', [1 / kx, 1 / ky, at]);
}

// ---- as large as the room allows: the panel comes down where the sheet was empty, and up where the list is short
{
  const high = (panel) => { const { drawn } = read(F.panelPage(panel, { words: en }), en); return drawn.y1 - drawn.y0; };
  const short = high(F.wallPanel({ length: 2400 })), eight = high(windows(1, { length: 2400 })), full = high(windows(3, { height: 6000 }));
  ok(short > 213 && eight > 213, 'three rows and eight, side by side three deep: 213 mm of drawing and dimension or more', [short, eight]);
  ok(full > 190 && full < short, 'a full list of 24 leaves less, and the panel is smaller', full);
  const { drawn } = read(F.panelPage(F.wallPanel({ length: 4800 }), { words: en }), en);
  ok(drawn.x1 - drawn.x0 > 375, 'a long wall goes from side to side', drawn.x1 - drawn.x0);
}

// ---- every row of the list is there, in its order, and as many marks as before
{
  for (const [name, panel] of Object.entries(PANELS)) {
    const rows = F.cutList(panel), pages = sheet(panel), found = [];
    for (const p of pages) {
      const T = read(p, en).texts.filter((t) => t.list && !t.bold), by = new Map();
      for (const t of T) { const key = Math.floor((t.x - M) / 125) * 1e6 - t.y; by.set(key, [...(by.get(key) || []), t]); }
      for (const key of [...by.keys()].sort((a, b) => a - b)) found.push(by.get(key).sort((a, b) => a.x - b.x).map((t) => t.s).join('|'));
    }
    const want = rows.map((r) => [r.mark, en.kinds[r.kind], r.size, Math.round(r.length * 10) / 10, r.count, r.total].join('|'));
    ok(JSON.stringify(found) === JSON.stringify(want), name + ': the list', [found.slice(0, 4), want.slice(0, 4)]);
    // 0.17 marked a piece drawn 3.5 mm wide and 6 mm high; none of those loses its mark
    const k = Math.min(396 / panel.width, 193 / panel.height), marks = new Set(read(pages[0], en).texts.filter((t) => !t.list).map((t) => t.s));
    const lost = panel.pieces.filter((p) => p.kind === 'plate' || (p.kind !== 'rafter' && p.kind !== 'cripple' && p.w * k >= 3.5 && Math.max(p.h * k, 1.2) >= 6)).filter((p) => !marks.has(p.mark));
    ok(!lost.length, name + ': the marks', lost.map((p) => p.mark));
  }
}

// ---- every language the app speaks: the list's words stand clear of each other and of the panel
{
  const bad = [];
  let read = 0;
  for (const f of fs.readdirSync(path.join(APP, 'lang')).filter((x) => x.endsWith('.json'))) {
    const words = wordsOf({ ...strings('en'), ...strings(f.slice(0, -5)) });
    read++;
    for (const name of ['a wall with three windows, 21 rows', 'a square wall with a window', 'a square floor with blocking', 'a small roof']) {
      const found = sheet(PANELS[name], words).flatMap((p) => spoilt(p, words));
      if (found.length) bad.push(`${f} ${name}: ${found[0]}`);
    }
  }
  ok(read > 70 && !bad.length, `the sheets in ${read} languages`, bad.length + ' found, ' + bad.slice(0, 6).join('; '));
  // words far longer than any of them: smaller, still whole
  const long = { ...en, length: 'Zugeschnittene Einzellänge (Millimeter)', count: 'Stückzahl je Tafel', kinds: Object.fromEntries(KINDS.map((k) => [k, 'Zusammengesetzte Bezeichnung ' + k])) };
  const pages = sheet(PANELS['a wall with three windows, 21 rows'], long), found = pages.flatMap((p) => spoilt(p, long));
  ok(!found.length && pages[0].items.some((i) => i.s === long.length) && pages[0].items.some((i) => i.s === long.kinds.stud), 'words of forty letters', found.slice(0, 3).join('; '));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
