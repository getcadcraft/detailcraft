/* SPDX-License-Identifier: Apache-2.0 */
/**
 * numtext.js — what a person types into a number box of DetailCraft's panels (0.6 DF.3): a number, a fraction (1/2, 6-1/2,
 * 6 1/2) or arithmetic over them (2*450, 4500/3, (1200-2*25)/2) through lencalc.js (a copy of CadCraft's: never eval,
 * tools/lencalc/sync.mjs). DOM-free; tools/lencalc/test.mjs runs it.
 * A length typed with its unit is turned into millimeters: feet and inches (12'-6 1/2", 12'6, 3/4", 6 in, 3 ft 6 in, 2'), or
 * metric (450mm, 45 cm, 1.2 m). A number with no unit is a number, as before: in a length box, millimeters.
 *
 *   readNum(raw) → { ok: true, value } | { ok: false, code, pos, text }   (lencalc.js codes; the panel words them calc.err.*)
 */
import { calc } from './lencalc.js';

const NUM = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i;

/** One number as typed: 12, 12.5, 1/2, 6-1/2, 6 1/2 → its value, else null. */
function one(s) {
  const t = String(s).trim();
  let m;
  if (NUM.test(t)) return +t;
  if ((m = /^(\d+)[- ](\d+)\/(\d+)$/.exec(t)) && +m[3] > 0) return +m[1] + m[2] / m[3];
  if ((m = /^(\d+)\/(\d+)$/.exec(t)) && +m[2] > 0) return m[1] / m[2];
  return null;
}

// a number as it is typed in a length: 6, 6.5, .5, 6 1/2, 6-1/2, 1/2
const NF = String.raw`(?:\d+(?:\.\d*)?|\.\d+)|\d+[- ]\d+\/\d+|\d+\/\d+`;
const IMPERIAL = new RegExp(String.raw`^(?:(${NF})\s*')?\s*-?\s*(?:(${NF})\s*("|''|in\.?|inch|inches)?)?$`, 'i');
const METRIC = new RegExp(String.raw`^(${NF})\s*(mm|cm|m)$`, 'i');
const MM = { mm: 1, cm: 10, m: 1000 };
const r6 = (v) => Math.round(v * 1e6) / 1e6;

/** Every way a foot or an inch mark is typed or pasted (curved quotes, primes, ft, feet) as the plain ' and " that lencalc.js
 *  knows, so that 12’-6” and 12ft-6in are lengths and not subtractions. The text keeps its length: a refusal's place stays true. */
const plainMarks = (s) => s.replace(/[‘’‛′´ʹʼ]/g, "'").replace(/[“”‟″ʺ]/g, '"')
  .replace(/(\d)(\s*(?:feet|foot|ft\.?))(?![a-z])/gi, (_, d, w) => d + "'".padStart(w.length));

/** One length with its unit, in millimeters, else null (a number with no unit too: it is not a length by itself). */
export function lengthMm(s) {
  const t = plainMarks(String(s)).trim();
  let m = METRIC.exec(t);
  if (m) { const v = one(m[1]); return v === null ? null : r6(v * MM[m[2].toLowerCase()]); }
  m = IMPERIAL.exec(t);
  if (!m || (!m[1] && !m[3])) return null;
  const ft = m[1] ? one(m[1]) : 0, inch = m[2] ? one(m[2]) : 0;
  return ft === null || inch === null ? null : r6((ft * 12 + inch) * 25.4);
}

/** One operand of a calculation: a plain number, or a length with its unit. */
function atom(s) {
  const v = one(s), mm = v === null ? lengthMm(s) : null;
  return v !== null ? { value: v, unit: false } : mm !== null ? { value: mm, unit: true } : null;
}

export function readNum(raw) {
  const s = String(raw ?? '').trim(), r = calc(plainMarks(s), atom);
  return r.ok ? { ok: true, value: r.value } : { ...r, text: s.substr(r.pos, r.text.length) };   // the text as it was typed
}

/** A box that counts things (bolt rows, bars, plates) takes a whole number: a fraction is refused (code 'count', worded
 *  calc.err.count), never rounded to another count. The box's own limits are its caller's. */
export function readCount(raw) {
  const r = readNum(raw);
  if (!r.ok) return r;
  const n = Math.round(r.value);   // 0.1*30 is 3, give or take the last bit
  return Math.abs(r.value - n) < 1e-9 ? { ok: true, value: n } : { ok: false, code: 'count', pos: 0, text: String(raw).trim() };
}
