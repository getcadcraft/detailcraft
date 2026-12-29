/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dimrows.js — a row of dimensions on a part or assembly drawing that stays readable when the stations sit close together. No DOM.
 *
 *   spacings(vals) → [{ a, b, n, label, each }]   the spaces between sorted positions: equal ones in a row become one, "3 @ 75 = 225"
 *   spread(at, gap, lo, hi) → [number]            the same places pushed apart to at least `gap`, each as near its own as it can be
 *   rowH(draw, o) / rowV(draw, o) → number        draws the row; returns how far out it reaches (paper mm), for what comes after it
 *     draw = { P(points, style), T(text, x, y, h, opts), rec(value, extra), dim?(dir, from, line, a, b, value) → opts for the figure }
 *     o = { vals (model mm, sorted), at (model → paper), line (the dimension line), from (the extension lines' start), ord, lo, hi }
 *     ord: 'always' | 'need' = running positions from the first station under the row, always or only when a figure has no room
 *
 * A figure with no room between its ticks is left out of the chain, never printed over its neighbour; the running positions then
 * give it. The figures of a chain add up to its overall length: each is the difference of two rounded positions. A repeated space
 * that is not a whole number keeps one decimal ("3 @ 63.5 = 190.5").
 */
import { textWidth } from './pdf.js';
import { ftin, lenText } from './sheet-units.js';

import { sigOf } from './dim-adjust.js';
import { dimStyle, rowOrd, spread as far } from './dim-style.js';
const THIN = { w: 0.18 }, TICK = { w: 0.35 };
const fig = () => dimStyle().h, gapOf = () => fig() + 0.5;
const SAME = 0.3;   // mm: spaces this close are the same space
const one = (v) => (ftin() ? lenText(v) : String(Math.round(v * 10) / 10));

export function spacings(vals, group = dimStyle().group) {
  const out = [], zero = vals[0], pos = (v) => Math.round(v - zero);
  for (let i = 1; i < vals.length;) {
    const d = vals[i] - vals[i - 1];
    let j = i;
    while (j + 1 < vals.length && Math.abs(vals[j + 1] - vals[j] - d) <= SAME) j++;
    const n = j - i + 1, a = vals[i - 1], b = vals[j], each = (b - a) / n, whole = Math.abs(each - Math.round(each)) < 0.05;
    if (group && (n >= 3 || (n === 2 && !whole))) {
      out.push({ a, b, n, each, label: n + ' @ ' + (whole ? lenText(Math.round(each)) : one(each)) + ' = ' + (whole ? lenText(Math.round(each) * n) : one(b - a)) });
      i = j + 1;
    } else {
      out.push({ a, b: vals[i], n: 1, each: d, v: pos(vals[i]) - pos(a), label: lenText(pos(vals[i]) - pos(a)) });
      i++;
    }
  }
  return out;
}

export function spread(at, gap, lo = -Infinity, hi = Infinity) {
  if (!at.length) return [];
  const g = Number.isFinite(hi - lo) && at.length > 1 ? Math.min(gap, (hi - lo) / (at.length - 1)) : gap;
  const groups = [];   // { at: the first one's place, n, sum of (place − its offset) }
  for (const v of at) {
    groups.push({ n: 1, sum: v });
    while (groups.length > 1) {
      const q = groups[groups.length - 1], p = groups[groups.length - 2];
      if (p.sum / p.n + p.n * g <= q.sum / q.n + 1e-9) break;
      groups.pop();
      p.sum += q.sum - q.n * p.n * g; p.n += q.n;
    }
  }
  const out = [];
  for (const q of groups) for (let i = 0; i < q.n; i++) out.push(q.sum / q.n + i * g);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i], lo + i * g);
  for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i], hi - (out.length - 1 - i) * g);
  return out;
}

/** What both directions share: which figures fit, and whether the running positions are drawn. */
function plan({ vals, at, ord: asked }) {
  const H = fig(), ord = rowOrd(asked), chain = dimStyle().style !== 'running';
  const segs = spacings(vals).map((s) => ({ ...s, p: at(s.a), q: at(s.b), tw: textWidth(s.label, H) }));
  for (const s of segs) s.fits = Math.abs(s.q - s.p) >= s.tw + 1.4;
  const last = segs.length - 1;
  segs.forEach((s, i) => { s.out = !s.fits && segs.length > 1 && (i === 0 ? -1 : i === last ? 1 : 0); });   // the first and the last may stand outside the row
  // a repeated space too short for its figure: the figure stands in the space beside it when that one has room to spare
  segs.forEach((s, i) => {
    if (s.n < 2 || s.fits) return;
    const room = (o) => o && o.fits && Math.abs(o.q - o.p) >= o.tw + 2 * (s.tw + 2.4);
    const side = room(segs[i + 1]) ? 1 : room(segs[i - 1]) ? -1 : 0;
    if (side) { s.beside = side; s.out = 0; }
  });
  const tight = segs.some((s) => !s.fits && !s.out && !s.beside);
  return { segs: chain ? segs : [], H, running: vals.length > 2 && (!chain || ord === 'always' || (ord === 'need' && tight)) };
}
/** What makes a figure of the row a DIMENSION in DWG and DXF (dwgout.js), where the sheet asks for it: it carries what it measures. */
const measured = (draw, s, dir, from, line) => (s.n === 1 && Math.abs(Number(s.label) - (s.b - s.a)) > 0.5 ? {} : draw.dim?.(dir, from, line, s.p, s.q, s.b - s.a) || {});   // a figure rounded with its chain (up to 1 off its own space) stays text
const record = (draw, s) => { for (let i = 0; i < s.n; i++) draw.rec(s.n > 1 ? Math.round(s.each) : s.v ?? Number(s.label), s.n > 1 ? { run: s.label } : {}); };

/** Where a figure's middle goes along the line; null = no room for it. */
const place = (s) => (s.fits ? (s.p + s.q) / 2 : s.out || s.beside ? ((s.out || s.beside) < 0 ? s.p - s.tw / 2 - 1.2 : s.q + s.tw / 2 + 1.2) : null);

/** A row under a view: `line` and `from` are paper y, line below from. A draw with begin/end (dim-adjust.js) is told where it starts and ends. */
export function rowH(draw, o) { return tracked(draw, 'h', o, rowH0); }
/** A row beside a view: `line` and `from` are paper x; it grows away from the view, to either side. */
export function rowV(draw, o) { return tracked(draw, 'v', o, rowV0); }
function tracked(draw, dir, o, fn) {
  draw.begin?.(dir, o.from, 'r' + sigOf(o.vals));
  try { return fn(draw, o); } finally { draw.end?.(); }
}

function rowH0(draw, o) {
  const { vals, at, line: y, from, lo, hi } = o, { P, T } = draw, { segs, running, H } = plan(o);
  for (const v of vals) { P([[at(v), from], [at(v), y - 1.5]], THIN); P([[at(v) - 0.9, y - 0.9], [at(v) + 0.9, y + 0.9]], TICK); }
  P([[at(vals[0]), y], [at(vals[vals.length - 1]), y]], THIN);
  for (const s of segs) {
    record(draw, s);
    const c = place(s);
    if (c !== null) T(s.label, c, y + 0.8, H, { align: 'center', ...measured(draw, s, 'h', from, y) });
  }
  if (!running) return y - 1.5;
  const text = vals.map((v) => lenText(Math.round(v - vals[0])));
  if (!segs.length) for (const s of text.slice(1)) draw.rec(Number(s), { from: 0 });   // positions only: they are what is dimensioned
  const xs = spread(vals.map(at), gapOf(), lo, hi), a = far(3.7), b = far(4.2);
  vals.forEach((v, i) => { P([[at(v), y - 1.5], [xs[i], y - a]], THIN); T(text[i], xs[i] + far(0.8), y - b, H, { align: 'right', rot: Math.PI / 2 }); });
  return y - b - Math.max(...text.map((s) => textWidth(s, H)));
}

function rowV0(draw, o) {
  const { vals, at, line: x, from, lo, hi } = o, { P, T } = draw, { segs, running, H } = plan(o), sg = x < from ? -1 : 1;
  for (const v of vals) { P([[from, at(v)], [x + sg * 1.5, at(v)]], THIN); P([[x - 0.9, at(v) - 0.9], [x + 0.9, at(v) + 0.9]], TICK); }
  P([[x, at(vals[0])], [x, at(vals[vals.length - 1])]], THIN);
  for (const s of segs) {
    record(draw, s);
    const c = place(s);
    if (c !== null) T(s.label, x - 0.8, c, H, { align: 'center', rot: Math.PI / 2, ...measured(draw, s, 'v', from, x) });
  }
  if (!running) return x + sg * 1.5;
  const text = vals.map((v) => lenText(Math.round(v - vals[0])));
  if (!segs.length) for (const s of text.slice(1)) draw.rec(Number(s), { from: 0 });
  const ys = spread(vals.map(at), gapOf(), lo, hi), a = far(3.7), b = far(4.2);
  vals.forEach((v, i) => { P([[x + sg * 1.5, at(v)], [x + sg * a, ys[i]]], THIN); T(text[i], x + sg * b, ys[i] - far(0.8), H, { align: sg < 0 ? 'right' : 'left' }); });
  return x + sg * (b + Math.max(...text.map((s) => textWidth(s, H))));
}
