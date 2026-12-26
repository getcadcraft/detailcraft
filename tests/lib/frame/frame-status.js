/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-status.js — may a member show a percentage when one of its forces has no check? DOM-free, imports nothing. It calculates no strength: when the force nobody
 * looked at is the member's main one, frame-design.js says "not checked" with the reason; when it is a small one, "partly checked".
 *
 *   axialCounts(N, A, fy)            the axial force stresses the gross section over SMALL (1 %) of Fy
 *   torsionShare(shape, J, T, fy)    the shear stress of Saint-Venant's torsion over 0.6 Fy: T t / J (I), T / (2 Am t) (rectangular tube), T D / 2 J (round tube)
 *   isMain(share, util, most)        share = how much of the member a force with no check uses, as far as can be told; util = the highest ratio of what was checked
 *   MOST                             over these shares it is a main force whatever util says: torsion a fifth (as AISC 360-16 H3.2), compression 5 % of the buckling strength
 *   resultText(row, t)               what the table says beside the percentage: the check that governs, or why there is none, and what else is missing
 */
export const SMALL = 0.01;
export const MOST = Object.freeze({ torsion: 0.2, compression: 0.05 });

export const axialCounts = (N, A, fy) => Math.abs(N) / A >= SMALL * fy;

export function torsionShare(shape, J, T, fy) {
  const m = Math.abs(T);
  if (!(m > 1000)) return 0;                      // under 1 N·m: left over by the arithmetic
  const tau = shape.kind === 'RHS' ? m / (2 * (shape.b - shape.t) * (shape.h - shape.t) * shape.t)
    : shape.kind === 'CHS' ? m * shape.D / 2 / J : m * Math.max(shape.tf, shape.tw) / J;
  return tau / (0.6 * fy);
}

export const isMain = (share, util, most) => share > SMALL && (share > util || share > most);

export function resultText(row, t) {
  const why = (code) => t('frame.des.why.' + code, { t: String(Number(((row.torsion || 0) / 1e6).toPrecision(3))) });
  const lead = row.status === 'not-checked' ? why(row.why) : t('frame.des.check.' + row.check.id) + ' · ' + row.check.clause;
  return lead + (row.partial?.length ? ' · ' + t('frame.des.partial', { why: row.partial.map(why).join('; ') }) : '');
}
