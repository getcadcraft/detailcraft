/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-units.js — the units the drawings and the lists are written in (GitHub detailcraft#46; after marcel1983's fork,
 * app/dim-style.js). No DOM. One choice for the whole app: 'mm' (as always) or 'ftin' (feet and inches to the nearest
 * 1/16 in.: under a foot in inches, 5 5/8", from a foot 14'-9 3/16"; weights in pounds). The model and every value stay in
 * millimeters and kilograms: only what is written changes (a DWG / DXF dimension keeps the measured value and carries the
 * figure as its text). In millimeters every sheet and list is exactly as before.
 */
let units = 'mm';
export const SHEET_UNITS = ['mm', 'ftin'];
export function setSheetUnits(u) { units = u === 'ftin' ? 'ftin' : 'mm'; }
export const sheetUnits = () => units;
export const ftin = () => units === 'ftin';

/** Inches as a fabricator writes them, to the nearest 1/16: 5 5/8, 3/4, 12. */
export function inchText(inch) {
  const n = Math.round(Math.abs(inch) * 16), whole = Math.floor(n / 16);
  let f = n % 16, d = 16;
  while (f && f % 2 === 0) { f /= 2; d /= 2; }
  return (inch < 0 && n ? '-' : '') + (f ? (whole ? whole + ' ' : '') + f + '/' + d : String(whole));
}
const inFeet = (mm) => {
  const n = Math.round(Math.abs(mm) / 25.4 * 16), sg = mm < 0 && n ? '-' : '';
  if (n < 12 * 16) return sg + inchText(n / 16) + '"';
  const i = n % 192;
  return sg + Math.floor(n / 192) + "'-" + (i && i < 16 ? '0 ' : '') + inchText(i / 16) + '"';   // 1'-0 1/16", not 1'-1/16"
};
/** A length: whole millimeters, or feet and inches. */
export const lenText = (mm) => (units === 'ftin' ? inFeet(mm) : String(Math.round(mm)));
/** A length written to a tenth of a millimeter where the sheets did so (hole places, plate corners). */
export const tenthText = (mm) => (units === 'ftin' ? inFeet(mm) : String(Math.round(mm * 10) / 10 + 0));
/** A dimension figure read back to millimeters: a plain number (millimeters), or feet and inches as written above. NaN for any other text. */
export function lenValue(s) {
  const m = /^\s*(?:(\d+)'-\s*)?(?:(\d+)(?:\s+(?=\d+\/))?)??(?:(\d+)\/(\d+))?"\s*$/.exec(String(s));
  if (m && (m[2] || m[3])) return (Number(m[1] || 0) * 12 + Number(m[2] || 0) + (m[3] ? m[3] / m[4] : 0)) * 25.4;
  const t = String(s).replace(/\s/g, '');
  return t ? Number(t) : NaN;
}
/** A size the sheets and lists write as given in millimeters (a bolt, a weld, a plate's thickness). */
export const sizeText = (mm) => (units === 'ftin' ? inFeet(Number(mm)) : String(mm));
/** A plate's name: PL10x150 → PL3/8"x5 7/8"; any other name, and every name in millimeters, as it is. */
export function plateText(name) {
  const m = units === 'ftin' && /^PL(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(String(name));
  return m ? 'PL' + inFeet(+m[1]) + 'x' + inFeet(+m[2]) : name;
}
/** A sheet's sentence keeps no " mm" after a length that already carries its inch mark. */
export const unitText = (s) => (units === 'ftin' ? String(s).replace(/"\s*(?:mm\b|мм|مم|մմ|მმ|ມມ)/g, '"') : String(s));
const LB = 2.2046226218;
/** A weight given in kilograms: kilograms, or pounds. */
export const weightText = (kg, dec = 1) => (units === 'ftin' ? kg * LB : kg).toFixed(dec);
export const weightUnit = () => (units === 'ftin' ? 'lb' : 'kg');
/** Meters, or feet. */
export const metersText = (m, dec = 2) => (units === 'ftin' ? m / 0.3048 : m).toFixed(dec);
/** A column heading with its unit put in step; some languages write the units in their own letters. */
export const headText = (s) => (units !== 'ftin' ? s : String(s).replace(/[(（](?:mm|мм|مم|մմ|მმ|ມມ)[)）]/g, '(ft-in)').replace(/\((?:m|м|م)\)/g, '(ft)').replace(/\bk[gq]\b|кг|كجم/g, 'lb'));
