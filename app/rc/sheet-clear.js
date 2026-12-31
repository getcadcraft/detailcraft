/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — layout only; the words come in with the sheet */
/**
 * sheet-clear.js — keeps the reinforcement drawings (sheets.js) readable: no words, dimension or bar line on the title block, on the
 * frame or on other words. No DOM. Paper mm.
 *
 *   clearSheet(draw, item, o) → sheet      draw(item, o) = the element's or the placed bar's drawing (sheets.js)
 *   pens(items) → { P, T, C }              paths, texts and circles drawn into a sheet's items; st.as goes to about
 *   drawDetail(pens, drawing, x, top, f)   a corbel's or dapped end's own drawing, f mm of paper to 1 mm
 *   about                                  what sheets.js says of what it draws: an item → { is: 'mark' | 'dim' | 'lap' | 'head' | 'note' |
 *                                          'title' | 'frame', … }, a sheet's items → { view: [x0, y0, x1, y1], section: index of its first item }
 *
 * A sheet on which nothing covers anything stays exactly as it is drawn. On another one the words that are in the way move first: a
 * dimension's figure along its line, a heading or a lap up, a long note on more lines beside the title block. Where that is not enough
 * (small sheets: the title block and the letters do not shrink with the paper), the view is drawn again higher up, at a smaller
 * standard scale if it must be (o.room = { scale, x0, y0, from: the scale it had }). Words are never cut short or left out. A bar's mark
 * stands on its bars, so lines may run through it. If no scale clears everything, the one with the least left in the way is taken; each
 * scale further down has to clear more than it costs.
 */
import { safeWidth, wrapText } from '../sideblock.js';

export const SCALES = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500];
export const about = new WeakMap();
const EDGE = 0.3, LOW = 13.2;   // as much of an overlap does not show; the lowest line of notes
const what = (i) => about.get(i)?.is;

export function pens(items) {
  const put = (it, st) => { items.push(it); if (st.as) about.set(it, st.as); };
  const P = (pts, st = {}) => put({ k: 'path', pts, w: st.w ?? 0.35, dash: st.dash || null, closed: !!st.closed, fill: !!st.fill }, st);
  const T = (s, x, y, h = 2.5, st = {}) => put({ k: 'text', s: String(s), x, y, h, align: st.align || 'left', rot: st.rot || 0, bold: !!st.bold }, st);
  const C = (c, r, st = {}) => put({ k: 'circle', c, r, w: st.w ?? 0.3, fill: !!st.fill }, st);
  return { P, T, C };
}

// ---------------------------------------------------------------- where things are

/** The room a text takes: from under its letters (where one goes below the line) to the top of its capitals. → [x0, y0, x1, y1] */
function textBox(i, at = i) {
  const w = safeWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0;
  const c = Math.round(Math.cos(i.rot || 0)), s = Math.round(Math.sin(i.rot || 0)), low = /[^\p{Lu}\d\sabcdefhiklmnorstuvwxzäöüáéíóúñß@,;.:'"+=×#°²³<>*—–-]/u.test(i.s) ? -0.21 * i.h : 0;
  const q = [[dx, low], [dx + w, 0.73 * i.h]].map(([u, v]) => [at.x + u * c - v * s, at.y + u * s + v * c]);
  return around([[...q[0], ...q[0]], [...q[1], ...q[1]]]);
}
function boxOf(i) {
  if (i.k === 'text') return textBox(i);
  if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r];
  return around(i.pts.map((p) => [...p, ...p]));
}
const around = (boxes) => boxes.reduce((t, b) => [Math.min(t[0], b[0]), Math.min(t[1], b[1]), Math.max(t[2], b[2]), Math.max(t[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
const hit = (a, b, e = EDGE) => a[0] < b[2] - e && a[2] > b[0] + e && a[1] < b[3] - e && a[3] > b[1] + e;
const grown = ([x0, y0, x1, y1], x, y = x) => [x0 - x, y0 - y, x1 + x, y1 + y];
/** Does the line a–b run through a box? */
function through(a, b, r, e = EDGE) {
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 2; k++) {
    const d = b[k] - a[k], lo = r[k] + e - a[k], hi = r[k + 2] - e - a[k];
    if ((lo > 0 && lo > d) || (hi < 0 && hi < d)) return false;
    if (Math.abs(d) < 1e-9) continue;
    t0 = Math.max(t0, Math.min(lo / d, hi / d)); t1 = Math.min(t1, Math.max(lo / d, hi / d));
    if (t0 > t1) return false;
  }
  return true;
}
const legs = (i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((p, n) => [i.pts[n], p]);

/** A sheet by what is on it: the drawing with the title over it (all: what must keep clear), its words and lines, the title block. */
function scene(s) {
  const at = s.items.findIndex((i) => what(i) === 'frame'), drawn = s.items.slice(0, at), all = [...s.items.filter((i) => what(i) === 'title'), ...drawn];
  return { frame: boxOf(s.items[at]), corner: boxOf(s.items[at + 1]), drawn, all, notes: drawn.filter((i) => what(i) === 'note'), texts: all.filter((i) => i.k === 'text' && i.s.trim()), lines: drawn.filter((i) => i.k === 'path').flatMap(legs) };
}
const off = (b, z) => b[0] < z.frame[0] + EDGE || b[1] < z.frame[1] + EDGE || b[2] > z.frame[2] - EDGE || b[3] > z.frame[3] - EDGE;
/** The same words on the same place (both faces of a wall, a lap in both mats) read as one. */
const twins = (a, b) => a.s === b.s && Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05;
const crossed = (i, b, lines, e) => what(i) !== 'mark' && lines.some(([p, q]) => through(p, q, b, e));

/** How much is in the way on a sheet; 0 = every word can be read. Title block and frame weigh most, then words on words, then a line through one. */
function inTheWay(s) {
  const z = scene(s), words = z.texts.map((i) => [i, textBox(i)]);
  let n = 0;
  for (const i of z.all) {
    if (off(boxOf(i), z)) n += 10;
    if (i.k === 'path' ? legs(i).some(([p, q]) => through(p, q, z.corner)) : hit(boxOf(i), z.corner)) n += 10;
  }
  words.forEach(([i, b], k) => {
    for (const [j, c] of words.slice(k + 1)) if (hit(b, c) && !twins(i, j)) n += 3;
    if (crossed(i, b, z.lines)) n += 2;
  });
  return n;
}

// ---------------------------------------------------------------- moving words

const holds = (rect, i, y) => y > rect[1] + 0.4 && y + i.h * 0.73 < rect[3] - 0.4;
/** Other places for a text, the best first. */
function* ways(i) {
  const a = about.get(i);
  if (a.is === 'dim') {   // along its line, inside what it measures; where that is too short, as far as it still touches it, then on the other side
    const w = safeWidth(i.s, i.h, i.bold), len = Math.abs(a.b - a.a), mid = (a.a + a.b) / 2, up = a.dir === 'v', narrow = len < w + 1;
    for (const side of up ? [-0.8, 2.6, -3.6] : narrow ? [0.8, -3.2] : [0.8]) for (let d = 0; d <= (narrow ? (w + len) / 2 + 1 : (len - w) / 2); d += 0.5) for (const v of [mid + d, mid - d]) yield up ? { x: a.at + side, y: v } : { x: v, y: a.at + side };
  } else if (a.is === 'lap') {
    for (let n = 1; n <= 14; n++) yield { x: i.x, y: i.y + 2.8 * n };
  } else if (a.is === 'head') {
    for (let d = 1; d <= 400; d++) yield { x: i.x, y: i.y + d };   // over bars that stand out of the column too
  } else if (a.is === 'mark') {   // a mesh mark stays in its sheet, up and down or to a side, or else has a thin line to it
    const w = safeWidth(i.s, i.h, i.bold) / 2 + 0.4, [x0, , x1] = a.rect || [0, 0, 0];
    for (const inside of a.rect ? [true, false] : [false]) {
      for (let d = 0.5; d <= 18; d += 0.5) for (const y of [i.y + d, i.y - d]) if (!inside || holds(a.rect, i, y)) yield { x: i.x, y };
      if (inside) for (let d = 1; d <= (x1 - x0) / 2 - w; d++) for (const x of [i.x + d, i.x - d]) yield { x, y: i.y };
    }
  }
}

const RANK = { mark: 0, dim: 1, lap: 2, head: 3 };   // what finds its place first
/** Moves the words that are in the way, changing the sheet's items. */
function settle(s) {
  const z = scene(s), { lines } = z, words = z.texts.map((i) => ({ i, b: textBox(i) }));
  const clear = (i, b, others) => !off(b, z) && !hit(b, z.corner) && !others.some((q) => hit(b, q.b) && !twins(i, q.i)) && !crossed(i, b, lines);
  /** A new place has to be a little better than just clear. */
  const good = (i, at, b, others) => b[3] < z.frame[3] - 20.5 && !off(b, z) && !hit(b, z.corner, 0) && !others.some((q) => hit(b, q.b, -0.3) && !twins({ ...i, ...at }, q.i))
    && !crossed(i, grown(b, ...(i.rot ? [-0.15, 0.4] : [0.4, what(i) === 'head' ? 0.8 : -0.15])), lines, 0);
  const stuck = words.filter((q) => what(q.i) !== 'title' && !clear(q.i, q.b, words.filter((p) => p !== q)));
  const placed = words.filter((q) => !stuck.includes(q));
  for (const q of stuck.filter((p) => what(p.i) in RANK).sort((p, r) => RANK[what(p.i)] - RANK[what(r.i)])) {
    if (!clear(q.i, q.b, placed)) for (const at of ways(q.i)) {
      const b = textBox(q.i, at);
      if (good(q.i, at, b, placed)) { lead(s.items, q.i, at.y); Object.assign(q.i, at); q.b = b; break; }
    }
    placed.push(q);
  }
  if (stuck.some((q) => what(q.i) === 'note')) layNotes(s, z, (i, b) => clear(i, b, placed.filter((p) => what(p.i) !== 'note')));
}
/** The thin line from a bar, or from a small mesh sheet, to its mark follows the mark; one that stands on it or right beside it needs none. */
function lead(items, i, y) {
  const a = about.get(i);
  if (a.bar === undefined || (a.rect && (y === i.y || holds(a.rect, i, y)))) return;
  const n = items.indexOf(i), old = items[n - 1], had = Number(old?.k === 'path' && old.w === 0.13 && old.pts.length === 2 && old.pts[0][0] === i.x && old.pts[0][1] === a.bar);
  const low = y - 0.6, high = y + i.h * 0.73 + 0.4, line = low < a.bar && high > a.bar ? [] : [{ k: 'path', pts: [[i.x, a.bar], [i.x, low < a.bar ? high : low]], w: 0.13, dash: null, closed: false, fill: false }];
  items.splice(n - had, had, ...line);
  const p = about.get(items);
  if (p.section > n) p.section += line.length - had;
}
/** Notes: as they are but lower, else on more lines beside the title block, as high as they may; at the least from the foot of the sheet up. */
function layNotes(s, z, clear) {
  const list = z.notes, { x, h } = list[0], step = list.length > 1 ? list[0].y - list[1].y : 3.6, whole = list.map((i) => i.s);
  // a script that writes no spaces breaks after its commas, not inside a number
  const cut = whole.flatMap((l) => wrapText(l.replace(/([、，。；：])(?=\S)/gu, '$1 '), h, z.corner[0] - 4 - x, false, safeWidth)).map((l) => l.replace(/([、，。；：]) /gu, '$1'));
  const at = (lines, y) => lines.map((l, n) => { const i = { ...list[0], s: l, y: y - n * step }; about.set(i, { is: 'note' }); return i; });
  let laid = null;
  for (const lines of [whole, cut]) for (let y = list[0].y; !laid && y - (lines.length - 1) * step >= LOW; y -= 0.5) { const t = at(lines, y); if (t.every((i) => clear(i, grown(textBox(i), 0.8)))) laid = t; }   // a little away from the dimensions over them
  const first = s.items.indexOf(list[0]);
  for (const i of list) s.items.splice(s.items.indexOf(i), 1);
  s.items.splice(first, 0, ...(laid || at(cut, LOW + (cut.length - 1) * step)));
}

// ---------------------------------------------------------------- drawings of corbels and dapped ends

export function drawDetail({ P, T, C }, dr, x0, top, f) {
  const X = (v) => x0 + v * f, Y = (v) => top - v * f;
  for (const path of dr.paths) {
    const pts = [...String(path.d).matchAll(/([ML])\s*(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [X(Number(m[2])), Y(Number(m[3]))]);
    if (pts.length > 1) P(pts, { w: path.k === 'outline' ? 0.45 : path.k === 'dim' ? 0.13 : 0.3, dash: path.k === 'crack' ? [2, 1] : null, closed: /Z\s*$/i.test(path.d) });
  }
  for (const c of dr.circles || []) C([X(c.cx), Y(c.cy)], Math.max(0.4, c.r * f), { fill: true });
  for (const x of dr.texts) T(x.s, X(x.x), Y(x.y), Math.min(Math.max(22 * f, 1.5), 2.4), { align: x.a === 'middle' ? 'center' : x.a === 'end' ? 'right' : 'left', as: { is: 'mark' } });
}
/** The drawings of a small sheet in rows and columns, as large as the room lets them be, their check summary on as many lines as it takes. */
function drawDetails(pen, list, [x0, y0, x1, y1]) {
  let best = null;
  for (let cols = 1; cols <= list.length; cols++) {
    const w = (x1 - x0) / cols, h = (y1 - y0) / Math.ceil(list.length / cols);
    const cells = list.map((d) => ({ dr: d.drawing, title: wrapText(d.title, 3, w - 4, true, safeWidth), lines: (d.lines || []).flatMap((l) => wrapText(l, 2.2, w - 4, false, safeWidth)) }));
    const f = Math.min(...cells.map((c) => Math.min((w - 6) / c.dr.w, (h - 4 - 4 * c.title.length - 3.4 * c.lines.length) / c.dr.h)));
    if (!best || f > best.f) best = { cols, w, h, cells, f };
  }
  best.cells.forEach((c, n) => {
    const x = x0 + (n % best.cols) * best.w;
    let y = y1 - Math.floor(n / best.cols) * best.h - 2.2;
    for (const l of c.title) { pen.T(l, x, y, 3, { bold: true }); y -= 4; }
    y -= 0.6;
    for (const l of c.lines) { pen.T(l, x, y, 2.2); y -= 3.4; }
    drawDetail(pen, c.dr, x, y + 1.6, Math.max(best.f, 0.005));
  });
}

// ---------------------------------------------------------------- the sheet

export function clearSheet(draw, item, o) {
  const first = draw(item, o);
  if (!inTheWay(first)) return first;
  // each scale further down has to be worth it: a line through one figure is no reason for a view of a fifth of the size
  let best = null, least = Infinity, left = Infinity;
  const done = (s, steps) => { settle(s); const n = inTheWay(s); if (n + steps < least || (n + steps === least && n < left)) { best = s; least = n + steps; left = n; } return !n; };
  if (done(first, 0)) return first;
  // the view again: over the title block and the notes, under the title, as large as it was if that goes
  const details = item.details || [], upright = item.el?.kind === 'column', top = o.paper.h - 31, x0 = about.get(first.items).view[0];
  for (const [steps, scale] of SCALES.slice(SCALES.indexOf(first.scale)).entries()) {
    if (steps > least) break;
    const at = (y0) => {
      const s = draw({ ...item, details: [] }, { ...o, room: { scale, x0, y0, from: first.scale } });
      settle(s);
      const z = scene(s), { view, section = s.items.length } = about.get(s.items), mine = (from, to) => around(s.items.slice(from, to).filter((i) => z.drawn.includes(i) && what(i) !== 'note').map(boxOf));
      const own = mine(0, section), floor = Math.max(own[2] > z.corner[0] ? z.corner[3] + 1 : 12, ...z.notes.map((i) => textBox(i)[3] + 1.2));
      return { s, section, own, floor, right: Math.min(o.paper.w - 14, mine(section)[0] - 3), y: view[1], lo: view[1] + floor - own[1], hi: view[1] + top - (details.length && !upright ? 45 : 0) - own[3] };
    };
    let p = at();
    if (p.lo > p.hi + 0.05) continue;
    const y = Math.min(p.hi, Math.max(p.lo, p.y));
    if (Math.abs(y - p.y) > 0.05) p = at(y);
    if (details.length) {
      const list = [];
      drawDetails(pens(list), details, upright ? [p.own[2] + 5, p.floor + 1, p.right, top - 3] : [x0, p.own[3] + 2, p.right, top - 3]);
      p.s.items.splice(p.section, 0, ...list);
    }
    if (done(p.s, steps)) break;
  }
  return best;
}
