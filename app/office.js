/* SPDX-License-Identifier: Apache-2.0 */
/**
 * office.js — the office's own words for the title blocks (Settings › DetailCraft): its name, up to three address lines and
 * who draws. They are kept as { key, label, value } fields, the shape of titleBlock.fields in a cc-office-standard record.
 * No DOM. Paper mm.
 *
 *   cleanFields(anything) → the well-formed fields that have a value
 *   withField(fields, key, label, value) → the fields with that one set, or left out when the value is empty
 *   officeWords(fields) → { name, address: [lines], drawnBy, job: ['Client: …', …], logo }: what a title block prints ('' and [] where nothing
 *     is set); job is the model's own fields, which title-fields.js adds to the list; logo is { src, w, h } or null, which logo.js adds;
 *     layout is there when the office lays out its title blocks itself: block-layout.js adds it
 *   officeTyped(fields, box, value, t) → the fields after one of the settings boxes (OFFICE_BOXES) was typed in
 *   officeFill(fields, q, active)   the fields into those boxes (q(name) → the input), but not the one being typed in
 *   officeBox({ P, T, I }, [x0, y0, x1, y1], office)   the logo (office.logo, logo.js), the name and the address, in a box at the right end of
 *     a corner title block; hasOffice(office) → is there anything to put in it
 *   jobWords(office, project) → the model's own fields but those the project's line already says (its client)
 *   jobLines(words, w, [h, low], h2) → [[text, height], …]: words side by side for a corner title block, no wider than w: on one line,
 *     from height h down to low; else on two, from h2 down to 1.5 mm; at the very longest cut short
 */
import { wrapText, safeWidth, fitText } from './sideblock.js';
import { fieldText as text } from './title-fields.js';
import { cleanLogo, fitLogo } from './logo.js';
import { cleanLayouts } from './block-layout.js';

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
  const list = cleanFields(fields), v = new Map(list.map((f) => [f.key, f.value]));
  const job = list.filter((f) => /^job\d$/.test(f.key)).map((f) => (f.label === f.key ? f.value : f.label + ': ' + f.value));   // cleanFields calls a field without a label by its key
  const own = Array.isArray(fields) ? fields.find((f) => f?.key === 'layout') : null;
  return { ...(own ? { layout: cleanLayouts(own.value) } : {}), name: v.get('firm') || '', address: ADDRESS.map((k) => v.get(k)).filter(Boolean), drawnBy: v.get('drawn') || '', job, logo: cleanLogo(Array.isArray(fields) ? fields.find((f) => f?.key === 'logo')?.value : null) };
}

export function jobWords(office, project) {
  const label = (s) => s.slice(0, s.indexOf(': ') + 1).toLowerCase(), said = (project || []).map(label);
  return office.job.filter((s) => !label(s) || !said.includes(label(s)));
}

export function jobLines(words, w, [h, low], h2) {
  const gap = '   ', all = words.join(gap), steps = (from, to) => Array.from({ length: Math.round((from - to) * 10) + 1 }, (_, i) => Math.round(from * 10 - i) / 10);
  const pack = (k) => words.reduce((out, s) => { const last = out.pop(); return last === undefined ? [s] : safeWidth(last + gap + s, k) <= w ? [...out, last + gap + s] : [...out, last, s]; }, []);
  const one = steps(h, low).find((k) => safeWidth(all, k) <= w);
  if (one) return [[all, one]];
  const two = steps(h2, 1.5).find((k) => { const l = pack(k); return l.length < 3 && l.every((s) => safeWidth(s, k) <= w); });
  if (two) return pack(two).map((s) => [s, two]);
  const [first, ...rest] = pack(1.5);
  return [first, rest.join(gap)].filter(Boolean).map((s) => fitText(s, 1.5, w));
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

export const hasOffice = (office) => !!(office.logo || office.name || office.address.length);

export function officeBox({ P, T, I }, [x0, y0, x1, y1], office) {
  P([[x0, y0], [x0, y1]], { w: 0.18 });
  const paras = [[office.name, 2.8, true], ...office.address.map((s) => [s, 1.9, false])];
  const wrap = (k) => paras.flatMap(([s, h, bold]) => wrapText(s, h * k, (x1 - x0 - 3) / (bold ? 1.1 : 1), bold, safeWidth).map((line) => [line, h * k, bold]));
  const tall = (lines) => lines.reduce((sum, [, h]) => sum + h * 1.45, 0);
  let k = 1, lines = wrap(k), room = y1 - y0 - 1, pic = [0, 0], y = y1 - 0.5;
  const logo = (high) => { pic = office.logo && high > 0 ? fitLogo(office.logo, x1 - x0 - 3, high) : [0, 0]; room = y1 - y0 - 1 - (pic[1] && pic[1] + 1); };
  if (office.logo) logo(lines.length ? Math.max(9, Math.min(16, room - tall(lines) - 1)) : room - 2);   // what the words leave of the height, 9 to 16 mm
  while (k > 0.5 && tall(lines) > room) { k -= 0.05; lines = wrap(k); }   // long words for a small box: all of it, written smaller
  if (pic[1] && tall(lines) > room) logo(room + pic[1] - tall(lines));   // the very longest: the logo gives way, not the words
  if (pic[1] && lines.length) { I(office.logo, x0 + 1.5, y1 - 1 - pic[1], ...pic); y -= pic[1] + 1; }
  else if (pic[1]) I(office.logo, (x0 + x1 - pic[0]) / 2, (y0 + y1 - pic[1]) / 2, ...pic);
  for (const [s, h, bold] of lines) {
    y -= h * 1.45;
    if (y < y0 - 0.1) break;   // never out of its box
    T(s, x0 + 1.5, y + h * 0.35, h, { bold });
  }
}
