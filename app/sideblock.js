/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sideblock.js — the title block down the right side of the sheet, as the U.S. National CAD Standard has it. No DOM. Paper mm.
 *
 *   sideBlock({ P, T }, sheet, o)   draws it in sheet's strip (withStrip)
 *     o = { title, sub, project: [lines], status, revs: [{ rev, date, note }] (latest last), sign, rows: [[label, value]], number: [label, value] }
 *         sign   who drew it ('' = left blank), beside boxes for who checked and approved it
 *         revs   left out = no revision table
 * From the top: project, title, status, revisions; from the bottom: the drawing number, the rows two by two, the signatures.
 */
import { t } from './i18n.js';
import { textWidth } from './pdf.js';

/**
 * The sheet with room on its right for a title block down the side: `w` is what is left for the drawing, `strip`
 * the width taken. `block` 'corner' (or a sheet under 400 mm wide, which has no room for it) leaves the sheet as it is.
 */
export function withStrip(p, block) {
  const strip = block === 'side' && p.w >= 400 ? (p.w > 500 ? 80 : 62) : 0;
  return strip ? { ...p, w: p.w - strip, strip } : { ...p, strip: 0 };
}

/** Text cut into lines no wider than w; a word too long for a line is cut. */
export function wrapText(s, h, w, bold = false) {
  const out = [];
  let line = '';
  for (let word of String(s || '').split(/\s+/).filter(Boolean)) {
    if (line && textWidth(line + ' ' + word, h, bold) <= w) { line += ' ' + word; continue; }
    if (line) out.push(line);
    while (textWidth(word, h, bold) > w && word.length > 1) { let n = word.length - 1; while (n > 1 && textWidth(word.slice(0, n), h, bold) > w) n--; out.push(word.slice(0, n)); word = word.slice(n); }
    line = word;
  }
  if (line) out.push(line);
  return out;
}

export function sideBlock({ P, T }, sheet, o) {
  const x0 = sheet.w - 10, x1 = sheet.w + sheet.strip - 10, y0 = 10, y1 = sheet.h - 10, w = x1 - x0, mid = (x0 + x1) / 2, thin = { w: 0.18 };
  const line = (y, st = thin) => P([[x0, y], [x1, y]], st), label = (s, x, y) => T(s, x + 1.5, y - 2.8, 1.8);
  const fitted = (s, x, y, room, h, bold = false) => { let k = h; while (k > 1.5 && textWidth(s, k, bold) > room) k -= 0.1; T(s, x, y, k, { bold }); };   // a long value is written smaller, not over its neighbor
  P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { w: 0.5, closed: true });
  // from the bottom
  const foot = wrapText(t('sheet.tb.footer'), 1.6, w - 3);   // as many lines as the language needs
  foot.forEach((l, i) => T(l, x0 + 1.5, y0 + 1.2 + 2.1 * (foot.length - 1 - i), 1.6));
  let y = y0 + 1.9 + 2.1 * foot.length;
  line(y);
  label(o.number[0], x0, y + 13); fitted(o.number[1], x0 + 1.5, y + 2.8, w - 3, 5.5, true);
  y += 13; line(y, { w: 0.35 });
  for (let i = o.rows.length - 1 - (o.rows.length - 1) % 2; i >= 0; i -= 2) {
    const pair = o.rows.slice(i, i + 2);
    pair.forEach(([a, b], j) => { const x = j ? mid : x0; label(a, x, y + 8.5); fitted(String(b || ''), x + 1.5, y + 1.6, (pair.length === 1 ? w : w / 2) - 3, 2.5); });
    if (pair.length === 2) P([[mid, y], [mid, y + 8.5]], thin);
    y += 8.5; line(y);
  }
  for (const [k, who] of [['approved', ''], ['checked', ''], ['drawn', o.sign]]) {   // name and date, signed by people
    label(t('sheet.side.' + k), x0, y + 9); if (who) fitted(who, x0 + 1.5, y + 1.6, w * 0.65 - 3, 2.5);
    label(t('sheet.tb.date'), x0 + w * 0.65, y + 9); P([[x0 + w * 0.65, y], [x0 + w * 0.65, y + 9]], thin);
    y += 9; line(y);
  }
  // from the top
  let top = y1 - 5;
  const put = (lines, h, bold) => { for (const s of lines) { if (top - h < y + 8) return; T(s, x0 + 2, top - h * 0.7, h, { bold }); top -= h * 1.5; } };
  for (const [i, s] of (o.project || []).entries()) put(wrapText(s, i ? 2.2 : 3.2, w - 4, !i), i ? 2.2 : 3.2, !i);
  if (o.project?.length) { top -= 1; line(top); top -= 4; }
  put(wrapText(o.title, 3.6, w - 4, true), 3.6, true);
  if (o.sub) put(wrapText(o.sub, 2.2, w - 4), 2.2, false);
  top -= 1; line(top);
  if (o.status) { label(t('sheet.side.status'), x0, top); top -= 4.5; put(wrapText(o.status, 2.6, w - 4, true), 2.6, true); top -= 1; line(top); }
  if (o.revs) {
    const c1 = x0 + 9, c2 = x0 + 26, head = top;
    top -= 4.6;
    for (const [s, x] of [[t('dwg.rev.rev'), x0], [t('dwg.rev.date'), c1], [t('dwg.rev.desc'), c2]]) T(s, x + 1.5, top + 1.4, 1.8, { bold: true });
    line(top);
    for (const r of [...o.revs].reverse()) {
      const note = wrapText(r.note, 1.9, x1 - c2 - 3), h = Math.max(1, note.length) * 2.9 + 1.8;
      if (top - h < y + 2) break;
      T(r.rev, x0 + 1.5, top - 3.3, 2.1, { bold: true }); T(r.date, c1 + 1, top - 3.3, 1.8); note.forEach((s, i) => T(s, c2 + 1.5, top - 3.3 - 2.9 * i, 1.9));
      top -= h; line(top);
    }
    for (const x of [c1, c2]) P([[x, head], [x, top]], thin);
  }
}
