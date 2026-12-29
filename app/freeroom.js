/* SPDX-License-Identifier: Apache-2.0 */
/**
 * freeroom.js — the room left on a sheet, for a view that goes wherever it fits. No DOM. Paper mm.
 *
 *   freeRoom(boxes, area, score) → { x0, y0, x1, y1 } | null
 *     boxes  what is drawn already, [{ x0, y0, x1, y1 }];  area  the part of the sheet that may be used
 *     score  (width, height) → how good a room that size is (0 = no use): of all the largest empty rectangles, the best
 */
const CELL = 3;

export function freeRoom(boxes, area, score) {
  const nx = Math.floor((area.x1 - area.x0) / CELL), ny = Math.floor((area.y1 - area.y0) / CELL);
  if (nx < 1 || ny < 1) return null;
  const used = new Uint8Array(nx * ny), lim = (v, n) => Math.max(0, Math.min(n - 1, v));
  for (const b of boxes) {
    if (b.x1 < area.x0 || b.x0 > area.x1 || b.y1 < area.y0 || b.y0 > area.y1) continue;
    const i0 = lim(Math.floor((b.x0 - area.x0) / CELL), nx), i1 = lim(Math.floor((b.x1 - area.x0) / CELL), nx), j0 = lim(Math.floor((b.y0 - area.y0) / CELL), ny), j1 = lim(Math.floor((b.y1 - area.y0) / CELL), ny);
    for (let j = j0; j <= j1; j++) used.fill(1, j * nx + i0, j * nx + i1 + 1);
  }
  // row by row, how many empty cells stand under each column; every largest rectangle ends at a column where that number falls
  const high = new Int32Array(nx);
  let best = null, top = 0;
  for (let j = 0; j < ny; j++) {
    const stack = [];   // columns whose room is still open, lowest first: [from, height]
    for (let i = 0; i <= nx; i++) {
      const h = i < nx ? (high[i] = used[j * nx + i] ? 0 : high[i] + 1) : -1;
      let from = i;
      while (stack.length && stack[stack.length - 1][1] > h) {
        const [a, q] = stack.pop(), s = q > 0 ? score((i - a) * CELL, q * CELL) : 0;
        if (s > top) { top = s; best = { x0: area.x0 + a * CELL, y0: area.y0 + (j + 1 - q) * CELL, x1: area.x0 + i * CELL, y1: area.y0 + (j + 1) * CELL }; }
        from = a;
      }
      if (!stack.length || stack[stack.length - 1][1] < h) stack.push([from, h]);
    }
  }
  return best;
}
