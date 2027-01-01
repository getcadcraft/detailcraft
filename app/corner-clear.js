/* SPDX-License-Identifier: Apache-2.0 */
/**
 * corner-clear.js — keeps a part's shop drawing (shop.js) off the title block in the sheet's lower right corner. No DOM. Paper mm, y up.
 *
 *   onCorner(items, sheet) → how many of a drawing's items stand on the block (0 with the block down the side: the drawing area ends before it)
 *   underFrame(items) → how many reach under the sheet's frame
 *   besideCorner(s, h, y, sheet, bold) → a line of the notes at the left, from NOTES_X at height y: [s], or broken into lines that end before the block
 *   lowOf(items) → the lowest point of the items
 */
import { textWidth } from './pdf.js';
import { wrapText } from './sideblock.js';

const CORNER_W = 190, NOTES_X = 30;
export const CORNER_TOP = 64;   // how high the block stands
const cornerOf = (sheet) => [sheet.w - CORNER_W, 10, sheet.w - 10, CORNER_TOP];

/** A text's four corners, turned as it is; figures and capitals are 0.7 of its height. */
function outline(i) {
  const w = textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0);
  return [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]);
}
const pointsOf = (i) => (i.k === 'text' ? outline(i) : i.k === 'circle' ? [[i.c[0] - i.r, i.c[1] - i.r], [i.c[0] + i.r, i.c[1] + i.r]] : i.pts);
const boxOf = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
const meet = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** Whether the line from p to q goes through the inside of a box. */
function crosses(p, q, box) {
  let from = 0, to = 1;
  for (const k of [0, 1]) {
    const d = q[k] - p[k];
    if (Math.abs(d) < 1e-9) { if (p[k] <= box[k] || p[k] >= box[k + 2]) return false; continue; }
    const a = (box[k] - p[k]) / d, b = (box[k + 2] - p[k]) / d;
    from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
  }
  return from < to;
}

export function onCorner(items, sheet) {
  if (sheet.strip) return 0;
  const block = cornerOf(sheet);
  return items.filter((i) => {
    const pts = pointsOf(i);
    if (!meet(boxOf(pts), block)) return false;
    return i.k !== 'path' || (i.closed ? [...pts, pts[0]] : pts).some((p, n, all) => n > 0 && crosses(all[n - 1], p, block));
  }).length;
}

export function besideCorner(s, h, y, sheet, bold = false) {
  const over = !sheet.strip && y < CORNER_TOP && y + h * 0.7 > 10 && NOTES_X + textWidth(s, h, bold) > sheet.w - CORNER_W;
  return over ? wrapText(s, h, sheet.w - CORNER_W - NOTES_X - 4, bold) : [s];
}

const bottom = (i) => boxOf(pointsOf(i))[1];
export const lowOf = (items) => Math.min(...items.map(bottom));
export const underFrame = (items) => items.filter((i) => bottom(i) < 9.99).length;
