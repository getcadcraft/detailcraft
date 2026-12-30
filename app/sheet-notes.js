/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-notes.js — notes written on a drawing, kept in the model file (state.sheetNotes) so they come back each time the set
 * is made. No DOM. Paper mm.
 *
 *   cleanNote(x) → a valid { id, sheet, text, at: [fx, fy], of?: [part ids], like?, to?: { view, m: [u, v], on?, v? } } or null
 *   sheetNotes(notes, sheet) → the notes a sheet carries; sheet = { id, of?, like? }
 *   orphanNotes(notes, sheets, kinds) → the notes of those kinds of sheet that no sheet carries
 *   freeSpot(items, area, text) → where the words would cover nothing: for a note placed without a click
 *   drawNotes(notes, { w, h }, snaps, frames, keep, drawn) → { items, placed: [{ id, text, pos, box, arrow, adrift }], area: [w, h] }
 *     w, h: the drawing area (a title block down the side left out); pos: where the words start; keep: boxes { x0, y0, x1, y1 }
 *     no note is written over (the title block): a note over one of them, or over another note, is moved up or down clear; drawn: the id of the part the sheet is drawn from
 *   viewPrint(snaps, view) → what the points of one view are like
 *
 * A note on a part or assembly drawing remembers the parts that drawing was of (`of`), and goes with them: when the marks
 * are numbered again, it is on the drawing of its own part, not on whatever now has the old mark. A mark that splits in two
 * carries it on both. It also remembers what that piece was like (`like`, a fingerprint with no marks in it), so a piece
 * the same modelled later keeps the note when the first ones are changed. A note on any other sheet belongs to the sheet's id
 * (a plan's level, an elevation's grid).
 *
 * `at` is where the words start, as fractions of the drawing area, so a note keeps its place on another sheet size. `to` is
 * the point of the steel its arrow goes to, in the view's model coordinates (dim-adjust.js snaps). When no point is drawn
 * there any more, the words stay and the arrow is left out (`adrift`): an arrow is never moved to another point.
 */
import { textWidth } from './pdf.js';
import { safeWidth, wrapText } from './sideblock.js';
import { printOf } from './kept-marks.js';

export const MAX_TEXT = 200;     // characters in one note
export const MAX_NOTES = 2000;   // notes in one model
export const NOTE_H = 2.5;       // paper mm: the height of a note's words
const WRAP = 70;                 // paper mm: the widest a note is written
const LINE = 1.5 * NOTE_H;       // from one line of a note to the next
const EDGE = 11;                 // paper mm: a note stays inside the sheet's frame
const SNAP = 0.05;               // paper mm: the arrow's point is still drawn there

// control and direction marks become spaces (as office.js reads a value)
const tidy = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
const r4 = (v) => Math.round(v * 10000) / 10000;

export function cleanNote(x) {
  if (!x || typeof x !== 'object') return null;
  const sheet = typeof x.sheet === 'string' ? x.sheet.slice(0, 120) : '', text = typeof x.text === 'string' ? tidy(x.text).slice(0, MAX_TEXT).trim() : '';
  const at = x.at;
  if (!sheet || !text || typeof x.id !== 'string' || !/^[a-z]\d+$/.test(x.id) || !Array.isArray(at) || at.length !== 2 || !at.every((v) => Number.isFinite(v))) return null;
  const out = { id: x.id, sheet, text, at: at.map((v) => r4(Math.max(0, Math.min(1, v)))) };
  if (Array.isArray(x.of)) {
    const of = [...new Set(x.of.filter((v) => typeof v === 'string' && v && v.length <= 80))].slice(0, 2000);
    if (of.length) out.of = of;
  }
  if (out.of && typeof x.like === 'string' && /^(\d{1,4}:)?[0-9A-F]{16}$/.test(x.like)) out.like = x.like;
  const to = x.to;
  if (to && typeof to === 'object' && typeof to.view === 'string' && to.view.length <= 40 && Array.isArray(to.m) && to.m.length === 2 && to.m.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6)) {
    out.to = { view: to.view, m: [...to.m] };
    if (typeof to.on === 'string' && to.on && to.on.length <= 80) out.to.on = to.on;
    if (typeof to.v === 'string' && /^[0-9A-F]{16}$/.test(to.v)) out.to.v = to.v;
  }
  return out;
}

const kindOf = (id) => String(id).split(':')[0];
// numbering per phase puts the phase before a fingerprint: one written without it is the same piece
const likeSame = (a, b) => a === b || (!!a && !!b && a.includes(':') !== b.includes(':') && a.slice(a.indexOf(':') + 1) === b.slice(b.indexOf(':') + 1));
// sheet.like is read only for a note that has one: it is worked out when first asked for (drawings.js)
const carries = (sheet, note) => (note.of ? kindOf(sheet.id) === kindOf(note.sheet) && (!!sheet.of?.some((p) => note.of.includes(p)) || (!!note.like && likeSame(sheet.like, note.like))) : sheet.id === note.sheet);
const over = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

export const sheetNotes = (notes, sheet) => (notes || []).filter((n) => carries(sheet, n));
export const orphanNotes = (notes, sheets, kinds) => (notes || []).filter((n) => kinds.includes(kindOf(n.sheet)) && !sheets.some((s) => carries(s, n)));

/** The lines a note's words make, and how wide the widest is. */
function laid(text) {
  const lines = wrapText(text, NOTE_H, WRAP, false, safeWidth);
  return { lines, wide: Math.max(0, ...lines.map((s) => safeWidth(s, NOTE_H))), down: (lines.length - 1) * LINE };
}

/** The boxes [x0, y0, x1, y1] of what is drawn: each stroke of a line by itself, so the frame round the sheet fills nothing. */
function taken(items) {
  const out = [];
  for (const it of items) {
    if (it.k === 'text') {
      const wide = safeWidth(it.s, it.h, it.bold), from = it.align === 'center' ? -wide / 2 : it.align === 'right' ? -wide : 0;
      if (Math.abs(Math.sin(it.rot || 0)) > 0.5) out.push([it.x - it.h, it.y + from, it.x + 0.3 * it.h, it.y + from + wide]);
      else out.push([it.x + from, it.y - 0.3 * it.h, it.x + from + wide, it.y + it.h]);
    } else if (it.k === 'circle') out.push([it.c[0] - it.r, it.c[1] - it.r, it.c[0] + it.r, it.c[1] + it.r]);
    else (it.closed ? [...it.pts, it.pts[0]] : it.pts).forEach((b, i, all) => { const a = all[i - 1]; if (a) out.push([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]); });
  }
  return out;
}

export function freeSpot(items, [w, h], text) {
  const { wide, down } = laid(tidy(text)), boxes = taken(items);
  // from the top down, left to right; under the sheet's heading first
  for (let y = h - 30; y - down >= EDGE + 2; y -= 4) {
    for (let x = 16; x + wide <= w - EDGE - 2; x += 8) {
      if (!boxes.some(([x0, y0, x1, y1]) => x0 < x + wide + 2 && x1 > x - 2 && y0 < y + NOTE_H + 2 && y1 > y - down - 2)) return [x, y];
    }
  }
  return [16, h - 30];
}

export const viewPrint = (snaps, view) => printOf([...new Set(snaps.filter((s) => s.view === view).map((s) => s.m.map((v) => Math.round(v * 10) / 10).join()))].sort().join(';'));

export function drawNotes(notes, { w, h }, snaps = [], frames = [], keep = [], drawn = '') {
  const items = [], placed = [];
  for (const note of notes) {
    const { lines, wide, down } = laid(note.text);
    if (!lines.length) continue;
    const x = Math.max(EDGE, Math.min(w - EDGE - wide, note.at[0] * w)), top = h - EDGE - NOTE_H, boxAt = (b) => ({ x0: x, y0: b - down - 0.3 * NOTE_H, x1: x + wide, y1: b + NOTE_H });
    const start = Math.max(EDGE + down, Math.min(top, note.at[1] * h));
    let y = start, box = boxAt(y), way = 0, turned = false;
    // clear of the title block and of the notes before it: up where there is room, else down; from where it was put the
    // other way when that runs off the sheet
    for (let i = 0; i < 80; i++) {
      const hit = keep.find((b) => over(box, b)) || placed.find((q) => over(box, q.box))?.box;
      if (!hit) break;
      const up = hit.y1 + 0.3 * NOTE_H + down + 0.5;
      way ||= up <= top ? 1 : -1;
      const next = way > 0 ? up : hit.y0 - NOTE_H - 0.5;
      if (next > top || next - down < EDGE) {
        if (turned) break;
        turned = true; way = -way; y = start; box = boxAt(y);
        continue;
      }
      y = next; box = boxAt(y);
    }
    const mine = lines.map((s, i) => ({ k: 'text', s, x, y: y - i * LINE, h: NOTE_H, align: 'left', rot: 0, bold: false, note: note.id }));
    let arrow = null, adrift = false;
    if (note.to) {
      const f = frames.find((q) => q.view === note.to.view), p = f && [f.ax + f.bx * note.to.m[0], f.ay + f.by * note.to.m[1]];
      // drawn from another piece of the mark (turned end for end, say), the same place can be another hole: the arrow is
      // kept there only when that view's points are as they were
      const same = !note.to.on || note.to.on === drawn || note.to.v === viewPrint(snaps, note.to.view);
      if (same && p && snaps.some((s) => s.view === note.to.view && Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) < SNAP)) arrow = leader(mine, note.id, box, y + 0.35 * NOTE_H, p);
      else adrift = true;
    }
    items.push(...mine);
    placed.push({ id: note.id, text: note.text, pos: [x, y], box, arrow, adrift });
  }
  return { items, placed, area: [w, h] };
}

/** A note's arrow: a short level stroke from the side of the words nearer the point, then straight to it. Returns the point. */
function leader(items, id, box, y, p) {
  const left = p[0] < (box.x0 + box.x1) / 2, from = [left ? box.x0 - 0.8 : box.x1 + 0.8, y], knee = [from[0] + (left ? -2 : 2), y];
  const d = Math.hypot(knee[0] - p[0], knee[1] - p[1]);
  if (d < 2.5 || (p[0] > box.x0 && p[0] < box.x1 && p[1] > box.y0 && p[1] < box.y1)) return null;   // the words are on the point
  const u = [(knee[0] - p[0]) / d, (knee[1] - p[1]) / d], wing = (a) => [p[0] + 2.2 * (u[0] * Math.cos(a) - u[1] * Math.sin(a)), p[1] + 2.2 * (u[0] * Math.sin(a) + u[1] * Math.cos(a))];
  const path = (pts) => ({ k: 'path', pts, w: 0.18, dash: null, closed: false, fill: false, note: id });
  // two strokes, not a filled head: a DXF R12 file has no fills
  items.push(path([from, knee, p]), path([wing(0.32), p, wing(-0.32)]));
  return p;
}
