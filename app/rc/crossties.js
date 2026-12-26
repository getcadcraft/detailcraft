/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes, roles and clause names; the words a person reads come from the app's language file (rc.*) */
/**
 * crossties.js — cross-ties of a rectangular concrete column (RC.3): which middle bars get one, the bars, and the check. No DOM, mm.
 *
 *   cleanCrossTies(x, long)              → { mode: 'auto' } | { mode: 'hand', w, d } | null (none)   untrusted input
 *   crossTiesNeeded(n, s, db, code)      → the middle bars of a face of n bars, s between centres, that the code has held
 *   placeCrossTies(C, el, o)             → { w, d, sw, sd }   adds the bars (role 'xtie', shape CT) to the collector
 *   crossTieChecks(el, X, db, aci)       → [check]   'crossties' (ACI 318-19 25.7.2.3, EN 1992-1-1 9.5.3 (6))
 *
 * w, d = middle bars of the width faces and of the depth faces that get a cross-tie (1 = next to the corner at the start of the face).
 * A cross-tie at a bar of a width face crosses the depth to the same bar of the other face, one of a depth face crosses the width.
 */
import { hookTail, crossTie } from './bars.js';
import { ACI, EC2 } from './anchorage.js';

export function cleanCrossTies(x, long) {
  if (x?.mode === 'auto') return { mode: 'auto' };
  if (x?.mode !== 'hand') return null;
  const middle = (list, n) => [...new Set((Array.isArray(list) ? list.slice(0, 40) : []).map(Number).filter((i) => Number.isInteger(i) && i >= 1 && i <= n - 2))].sort((a, b) => a - b);
  return { mode: 'hand', w: middle(x.w, long.nw), d: middle(x.d, long.nd) };
}

/** The fewest middle bars of a face of n bars to hold, evenly, so that no two held bars (the corners count) are more than `gap` bars apart. */
function everyNth(n, gap) {
  const m = Math.ceil((n - 1) / gap - 1e-9);
  return Array.from({ length: Math.max(0, m - 1) }, (_, j) => Math.round((j + 1) * (n - 1) / m));
}

/** ACI 318-19 25.7.2.3: every corner and alternate bar held, and no bar farther than 150 mm clear from a held one (past that, all of them).
 *  EN 1992-1-1 9.5.3 (6): no bar farther than 150 mm from a held bar, taken between centres (the stricter reading). */
export function crossTiesNeeded(n, s, db, code) {
  if (code !== 'ec2') return everyNth(n, s - db > 150 + 1e-6 ? 1 : 2);
  const k = Math.floor(150 / s + 1e-9);
  return everyNth(n, k < 1 ? 1 : 2 * k + 1);
}

/** el = the column; o = { P(x, y, z) in the column's frame, tb, lb (tie and long bar), code, xm, ym (the long bars' outermost centres),
 *  levels (the tie heights), rc (the tie bend radius) }. */
export function placeCrossTies(C, el, o) {
  const { P, tb, lb, code, xm, ym, levels, rc } = o, ct = el.crossTies;
  const sw = 2 * xm / (el.long.nw - 1), sd = 2 * ym / (el.long.nd - 1);
  const w = ct?.mode === 'auto' ? crossTiesNeeded(el.long.nw, sw, lb.db, code) : ct?.w || [];
  const d = ct?.mode === 'auto' ? crossTiesNeeded(el.long.nd, sd, lb.db, code) : ct?.d || [];
  const t135 = hookTail(tb, 135, code, 'tie').value, t90 = hookTail(tb, 90, code, 'tie').value, beside = (lb.db + tb.db) / 2;
  // one bar: its plane's u runs along the leg, v from the leg toward the bar it holds and past it
  const add = (plane, size, end) => C.add('xtie', el.ties.bar, 'CT', crossTie(plane, -beside, size / 2 - el.cover - tb.db / 2, end, t135, t90, rc), rc);
  levels.forEach((z, level) => {   // on the tie of its level (the two directions on one another), the 90° hook alternating end for end
    const end = level % 2 ? -1 : 1;
    for (const i of w) add((u, v) => P(-xm + i * sw + v, u, z + tb.db), el.d, end);
    for (const i of d) add((u, v) => P(u, -ym + i * sd + v, z + 2 * tb.db), el.w, end);
  });
  return { w, d, sw, sd };
}

/** What a face's held bars leave wrong: null, or { found } = the distance from a bar that needs a cross-tie to the held bar (null when,
 *  under ACI, two bars side by side are held by nothing). held = the middle bars with a cross-tie. */
function faceUnheld(n, held, s, db, aci) {
  const at = [0, ...held, n - 1];
  let worst = null;
  for (let i = 1; i < at.length; i++) {
    const gap = at[i] - at[i - 1];
    if (gap < 2) continue;
    if (aci && gap > 2) return { found: null };
    const far = aci ? s - db : Math.floor(gap / 2) * s;
    if (far > 150 + 1e-6 && (!worst || far > worst.found)) worst = { found: far };
  }
  return worst;
}

/** The perimeter tie holds the corner bars; a middle bar is held by a cross-tie or near enough to a held one. X = placeCrossTies' answer,
 *  db = the long bar's diameter. A column that needs none and has none gets no line. */
export function crossTieChecks(el, X, db, aci) {
  const wrong = [faceUnheld(el.long.nw, X.w, X.sw, db, aci), faceUnheld(el.long.nd, X.d, X.sd, db, aci)].filter(Boolean);
  const line = { id: 'crossties', clause: aci ? ACI + ' 25.7.2.3' : EC2 + ' 9.5.3 (6)', severity: 'warning', req: { op: '<=', value: 150, unit: 'mm' }, vars: {} };
  if (!wrong.length) return X.w.length || X.d.length ? [{ ...line, code: 'crossties-ok', status: 'ok' }] : [];
  const alt = wrong.some((q) => q.found === null), found = alt ? null : Math.round(Math.max(...wrong.map((q) => q.found)) * 10) / 10;
  return [{ ...line, code: alt ? 'crossties-alt' : aci ? 'crossties' : 'crossties-held', status: 'fail', found: { value: found, unit: 'mm' } }];
}
