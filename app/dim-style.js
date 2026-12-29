/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-style.js — how a set of part and assembly drawings is dimensioned: a few settings, the same for every sheet. No DOM.
 *
 *   DIM_DEFAULTS   { style: 'auto', group: true, h: 2.2, holes: true, edges: true, heights: true, overall: true }
 *     style    'auto'    as each row has always done it: a chain, and the positions from the first station under it along the member
 *              'chain'   a chain; the positions only where a figure has no room in it
 *              'running' the positions from the first station only (ordinate dimensions), no chain
 *              'both'    a chain and the positions, everywhere
 *     group    equal spaces in a row of three or more as one figure, "3 @ 75 = 225"
 *     h        the height of the figures, paper mm; the rows stand that much farther apart
 *     holes, edges, heights, overall   which groups are dimensioned: holes along the member, the edges of the parts welded to it
 *              (and a plate's corners), heights across it, the overall length and height
 *   cleanDims(o) → a whole, valid set (anything else in o is left out)
 *   withDims(o, fn)   runs fn with o as the set's style, then puts the one before back
 *   dimStyle() → the style in use; rowOrd(natural) → the `ord` of a row; spread(mm) → mm made farther apart for a larger figure
 *   offNotes(hasHoles) → i18n keys of the notes a sheet carries for what it leaves undimensioned, so nobody reads a gap as a choice
 *
 * The figures always come from the model: nothing here changes a value, only which ones are shown and how.
 */
export const DIM_DEFAULTS = Object.freeze({ style: 'auto', group: true, h: 2.2, holes: true, edges: true, heights: true, overall: true });
export const DIM_STYLES = ['auto', 'chain', 'running', 'both'];
export const DIM_HEIGHTS = [2.2, 2.5, 3, 3.5];
export const DIM_GROUPS = ['holes', 'edges', 'heights', 'overall'];

export function cleanDims(o) {
  const q = o && typeof o === 'object' ? o : {}, out = { ...DIM_DEFAULTS };
  if (DIM_STYLES.includes(q.style)) out.style = q.style;
  const h = Number(q.h);
  if (DIM_HEIGHTS.includes(h)) out.h = h;
  for (const k of ['group', ...DIM_GROUPS]) if (typeof q[k] === 'boolean') out[k] = q[k];
  return out;
}

let cur = DIM_DEFAULTS;
export const dimStyle = () => cur;
export function withDims(o, fn) {
  const was = cur;
  cur = cleanDims(o);
  try { return fn(); } finally { cur = was; }
}
/** A row's `ord` (dimrows.js) under the style: 'auto' keeps the one the row asks for. */
export const rowOrd = (natural) => (cur.style === 'auto' ? natural : cur.style === 'chain' ? 'need' : 'always');
/** A distance on the sheet between dimension lines, for the figure height in use. */
export const spread = (mm) => mm * cur.h / DIM_DEFAULTS.h;
export function offNotes(hasHoles) {
  const out = [];
  if (hasHoles && !cur.holes) out.push('dims.off.holes');
  if (!cur.heights) out.push('dims.off.heights');
  if (!cur.overall) out.push('dims.off.overall');
  return out;
}
