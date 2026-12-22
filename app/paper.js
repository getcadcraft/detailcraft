/* SPDX-License-Identifier: Apache-2.0 */
/**
 * paper.js — the sheet sizes drawings and shop drawings are made on (0.4 D3). No DOM. Millimeters.
 *
 * ISO 216 A4–A0 and ANSI/ASME Y14.1 B–E (11 × 17, 17 × 22, 22 × 34, 34 × 44 in, exactly 25.4 mm to the inch).
 * Each from A3 and ANSI C up also upright: its key and '-P' ('A3-P' is 297 wide, 420 high). And any size: 'C-<width>x<height>' in whole
 * millimeters, inside CUSTOM_MIN and CUSTOM_MAX ('C-600x400'). Under 297 mm wide the layouts' notes and tables do not fit: A4 and ANSI B stay landscape.
 * `k` is the sheet's height against A3's 297 mm (0.6 at least); on an upright or custom sheet, its width against 420 mm
 * where that is less. The drawing layouts grow their view rooms by it, so a bigger sheet draws the same assembly at a larger
 * standard scale. Text sizes never change with the sheet.
 */
import { t } from './i18n.js';

const IN = 25.4;
export const PAPERS = {
  A4: { key: 'A4', w: 297, h: 210, family: 'iso' },
  A3: { key: 'A3', w: 420, h: 297, family: 'iso' },
  A2: { key: 'A2', w: 594, h: 420, family: 'iso' },
  A1: { key: 'A1', w: 841, h: 594, family: 'iso' },
  A0: { key: 'A0', w: 1189, h: 841, family: 'iso' },
  'ANSI-B': { key: 'ANSI-B', w: 17 * IN, h: 11 * IN, family: 'ansi', inches: '11 × 17' },
  'ANSI-C': { key: 'ANSI-C', w: 22 * IN, h: 17 * IN, family: 'ansi', inches: '17 × 22' },
  'ANSI-D': { key: 'ANSI-D', w: 34 * IN, h: 22 * IN, family: 'ansi', inches: '22 × 34' },
  'ANSI-E': { key: 'ANSI-E', w: 44 * IN, h: 34 * IN, family: 'ansi', inches: '34 × 44' },
};
/** The standard sheets, landscape then upright: what lists offer. A custom size is a key of its own (customKey). */
export const PAPER_KEYS = [...Object.keys(PAPERS), ...Object.keys(PAPERS).filter((k) => PAPERS[k].h >= 297).map((k) => k + '-P')];
export const CUSTOM_MIN = [297, 210], CUSTOM_MAX = 2000;   // width, height; the largest either way
/** The key of a custom sheet, w × h mm rounded to whole millimeters and brought inside CUSTOM_MIN and CUSTOM_MAX; null when not numbers. */
export function customKey(w, h) {
  const f = (v, lo) => Math.min(CUSTOM_MAX, Math.max(lo, Math.round(Number(v))));
  return Number.isFinite(Number(w)) && Number.isFinite(Number(h)) && Number(w) > 0 && Number(h) > 0 ? 'C-' + f(w, CUSTOM_MIN[0]) + 'x' + f(h, CUSTOM_MIN[1]) : null;
}
/** A key a setting may hold: a standard sheet, upright or not, or a custom size inside its limits. */
export function isPaperKey(key) {
  if (PAPER_KEYS.includes(key)) return true;
  const m = /^C-(\d+)x(\d+)$/.exec(String(key));
  return !!m && customKey(m[1], m[2]) === key;
}
export const DEFAULT_PAPER = 'A3';
/** A sheet by key (unknown → A3), with k. */
export function paperOf(key) {
  const m = isPaperKey(key) && /^C-(\d+)x(\d+)$/.exec(key), up = !m && isPaperKey(key) && /-P$/.test(key) && PAPERS[key.slice(0, -2)];
  const p = m ? { key, w: Number(m[1]), h: Number(m[2]), family: 'custom' } : up ? { ...up, key, w: up.h, h: up.w, upright: true } : PAPERS[key] || PAPERS[DEFAULT_PAPER];
  return { ...p, k: Math.max(0.6, m || up ? Math.min(p.h / 297, p.w / 420) : p.h / 297) };
}
/**
 * The sheet with room on its right for a title block down the side (sideblock.js): `w` is what is left for the drawing, `strip`
 * the width taken. `block` 'corner' (or a sheet under 400 mm wide, which has no room for it) leaves the sheet as it is.
 */
export function withStrip(p, block) {
  const strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0;
  return strip ? { ...p, w: p.w - strip, strip } : { ...p, strip: 0 };
}
/** "A1 (841 × 594 mm)", "ANSI D (22 × 34 in)", "A3 (297 × 420 mm, upright)", "600 × 400 mm" — names for lists and title blocks (standard names; only "upright" is translated). */
export function paperLabel(key) {
  const p = paperOf(key), n = p.key.replace(/-P$/, '');
  if (p.family === 'custom') return p.w + ' × ' + p.h + ' mm';
  const up = p.upright ? ', ' + t('paper.upright') : '';
  if (p.family === 'ansi') return n.replace('-', ' ') + ' (' + p.inches + ' in' + up + ')';
  return n + ' (' + p.w + ' × ' + p.h + ' mm' + up + ')';
}
/** The same in a title block: "A1", "ANSI D", "A3 upright", "600 × 400 mm". */
export function paperName(key) {
  const p = paperOf(key);
  return p.family === 'custom' ? paperLabel(key) : p.key.replace(/-P$/, '').replace('-', ' ') + (p.upright ? ' ' + t('paper.upright') : '');
}
