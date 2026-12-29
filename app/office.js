/* SPDX-License-Identifier: Apache-2.0 */
/**
 * office.js — the office's own words for the title blocks (Settings › DetailCraft): its name, up to three address lines and
 * who draws. They are kept as { key, label, value } fields, the shape of titleBlock.fields in a cc-office-standard record.
 * No DOM. Paper mm.
 *
 *   cleanFields(anything) → the well-formed fields that have a value
 *   withField(fields, key, label, value) → the fields with that one set, or left out when the value is empty
 *   officeWords(fields) → { name, address: [lines], drawnBy }: what a title block prints ('' and [] where nothing is set)
 *   officeTyped(fields, box, value, t) → the fields after one of the settings boxes (OFFICE_BOXES) was typed in
 *   officeFill(fields, q, active)   the fields into those boxes (q(name) → the input), but not the one being typed in
 *   officeBox({ P, T }, [x0, y0, x1, y1], office)   the name and address, in a box at the right end of a corner title block
 */
import { wrapText, safeWidth } from './sideblock.js';

export const OFFICE_BOX = 48;   // how much of a corner title block's width that box takes
/** The inputs of settings.inc: the field's key, and its label's string. */
export const OFFICE_BOXES = {
  dcOfficeFirm: ['firm', 'set.office.name'],
  dcOfficeAddress1: ['address1', 'set.office.address-line', { n: 1 }],
  dcOfficeAddress2: ['address2', 'set.office.address-line', { n: 2 }],
  dcOfficeAddress3: ['address3', 'set.office.address-line', { n: 3 }],
  dcOfficeDrawn: ['drawn', 'set.office.drawn'],
};
const ADDRESS = ['address1', 'address2', 'address3'];
const KEY_RE = /^[a-z][a-z0-9_]{0,31}$/;   // a field's key in cc-office-standard
// control and direction marks become spaces, as the office standard reads a value
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export function cleanFields(raw) {
  const out = [], seen = new Set();
  for (const f of Array.isArray(raw) ? raw : []) {
    const key = String(f?.key || ''), value = text(f?.value, 200);
    if (!KEY_RE.test(key) || seen.has(key) || !value || out.length >= 24) continue;
    seen.add(key);
    out.push({ key, label: text(f.label, 60) || key, value });
  }
  return out;
}

export function withField(fields, key, label, value) {
  const list = cleanFields(fields), at = list.findIndex((f) => f.key === key), field = { key, label, value };
  if (at < 0) list.push(field); else list[at] = field;
  return cleanFields(list);
}

export function officeWords(fields) {
  const v = new Map(cleanFields(fields).map((f) => [f.key, f.value]));
  return { name: v.get('firm') || '', address: ADDRESS.map((k) => v.get(k)).filter(Boolean), drawnBy: v.get('drawn') || '' };
}

export function officeTyped(fields, box, value, t) {
  const [key, label, params] = OFFICE_BOXES[box];
  return withField(fields, key, t(label, params), value);
}

export function officeFill(fields, q, active) {
  for (const [name, [key]] of Object.entries(OFFICE_BOXES)) {
    const input = q(name);
    if (input && input !== active) input.value = fields.find((f) => f.key === key)?.value || '';
  }
}

export function officeBox({ P, T }, [x0, y0, x1, y1], office) {
  P([[x0, y0], [x0, y1]], { w: 0.18 });
  const paras = [[office.name, 2.8, true], ...office.address.map((s) => [s, 1.9, false])];
  const wrap = (k) => paras.flatMap(([s, h, bold]) => wrapText(s, h * k, (x1 - x0 - 3) / (bold ? 1.1 : 1), bold, safeWidth).map((line) => [line, h * k, bold]));
  const tall = (lines) => lines.reduce((sum, [, h]) => sum + h * 1.45, 0);
  let k = 1, lines = wrap(k);
  while (k > 0.5 && tall(lines) > y1 - y0 - 1) { k -= 0.05; lines = wrap(k); }   // long words for a small box: all of it, written smaller
  let y = y1 - 0.5;
  for (const [s, h, bold] of lines) {
    y -= h * 1.45;
    if (y < y0 - 0.1) break;   // never out of its box
    T(s, x0 + 1.5, y + h * 0.35, h, { bold });
  }
}
