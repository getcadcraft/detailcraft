/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cells.js — things kept by the cell of space, or of paper, they are in, so that only those near a place are looked at. No DOM.
 *   cellKey(x, y, z)       the key of a cell by its whole numbers: a number while it is unique as one (65,536 cells each way from the origin), else a text. No two cells share a key
 *   pointCells(size)       → { add(p, item), at(lo, hi) }: at() gives the items added at a point of the cells the box lo … hi goes through, those in the box and a few more, in no order;
 *                            when the box has more cells than there are points it gives them all
 */
const H = 65536, W = 2 * H, fits = (v) => v >= -H && v < H;
export const cellKey = (x, y, z = 0) => (fits(x) && fits(y) && fits(z) ? ((x + H) * W + y + H) * W + z + H : x + ',' + y + ',' + z);

export function pointCells(size) {
  const cells = new Map(), all = [], c = (v) => Math.floor(v / size);
  return {
    add(p, item) { all.push(item); const k = cellKey(c(p[0]), c(p[1]), c(p[2])), l = cells.get(k); if (l) l.push(item); else cells.set(k, [item]); },
    at(lo, hi) {
      const [a, b, d] = lo.map(c), [e, f, g] = hi.map(c), out = [];
      if (!((e - a + 1) * (f - b + 1) * (g - d + 1) <= all.length)) return all;
      for (let x = a; x <= e; x++) for (let y = b; y <= f; y++) for (let z = d; z <= g; z++) { const l = cells.get(cellKey(x, y, z)); if (l) for (const q of l) out.push(q); }
      return out;
    },
  };
}
