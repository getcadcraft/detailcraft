/* SPDX-License-Identifier: Apache-2.0 */
/** end-cut.js — an end that is not square, in words, for the part and the assembly drawings. No DOM. Millimeters. */
import { t } from './i18n.js';
import { endX } from './geom.js';

const fmtLen = (v) => String(Math.round(v));

/** A cut end in words (mitres 0.7.1 71.20, plumb and angled ends): its angles from square, and how far each corner is from the part's end. */
export function endCutNotes(part) {
  const out = [], deg = (k) => (Math.atan(Math.abs(k)) * 180 / Math.PI).toFixed(1), w = part.profile.width / 2, h = part.profile.depth / 2;
  for (const end of ['start', 'end']) {
    const c = part.endCuts && part.endCuts[end];
    if (!c || c.saddle) continue;   // a saddle cut has its own note and template (shop.js)
    if (part.profile.kind === 'PL') {   // a flat bar (a stair stringer) is seen on its face: one angle, in the plane of the bar
      out.push(t('shopdwg.endcut.flat', { end: t('shopdwg.end.' + end), angle: deg(c.ku) }));
      continue;
    }
    const at = (u, v) => fmtLen(Math.abs(endX(part, end, u, v) - (end === 'start' ? 0 : part.length))), both = Math.abs(c.ku) > 1e-3;
    out.push(t('shopdwg.endcut', { end: t('shopdwg.end.' + end), web: deg(c.kv), flange: deg(c.ku) }) + ' ' + (both ? t('shopdwg.endcut.four', { tf: at(-w, h), tb: at(w, h), bf: at(-w, -h), bb: at(w, -h) }) : t('shopdwg.endcut.two', { t: at(0, h), b: at(0, -h) })));
  }
  return out;
}
