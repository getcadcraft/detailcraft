/* SPDX-License-Identifier: Apache-2.0 */
/**
 * saddle.js — a round tube's end cut to sit on another round tube (a saddle cut, a "fish mouth"). No DOM. Millimeters, degrees.
 *
 * The cut is kept on the member with numbers of its own, so it does not depend on the other tube staying in the model:
 *   { kind: 'saddle', end, d, angle, turn, offset, shift, gap }
 *     d       the outside diameter of the tube it sits on
 *     angle   between this member's axis, looking into it from the end, and the other tube's as `turn` points it: 20 to 160
 *             (90: square to it)
 *     turn    which way the other tube runs, about this member's axis: 0 along the section's u (level, for a level member with no
 *             rotation), 90 along its v
 *     offset  how far the other tube's axis passes from this member's axis (0: they cross)
 *     shift   where the axes cross, along the member from its end point, over 0 into the member (0: at the end point, the usual
 *             case of a member drawn to the other tube's center line)
 *     gap     left between the cut and the other tube's wall, for the weld
 * In a member's own coordinates (x along it, u and v across, from the section's middle) the other tube is a cylinder of radius
 * R = d/2 + gap about a line through P along A; the cut end is where each line of the tube's wall meets that cylinder:
 *   saddleFace(cut, xE)      → { R, A, P, s }   xE: the end point's x; s: 1 at the start, −1 at the end (into the member)
 *   saddleX(S, u, v)         → x of the cut at the section point (u, v): the outer wall, the inner wall, any point between
 *   saddleFit(a, b)          → the cut that fits member a's end on member b: a { E, x, u, v, s } (its end point at the section's
 *                              middle, its axes, s as above), b { o, x, d } (a point on its axis, its direction, its diameter);
 *                              null when the two are nearly parallel
 *   unroll(part, end, n)     → the template: n + 1 rows { deg, arc, back } round the outside of the tube, from the top (+v) by the
 *                              near side of the elevation (−u): arc along the circumference, back from the part's end to the cut
 *   cleanSaddle(c)           → the cut with every number checked, or null
 */
export const SADDLE_MIN_ANGLE = 20;
const R2D = 180 / Math.PI, D2R = Math.PI / 180;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;

export function cleanSaddle(c) {
  if (!c || c.kind !== 'saddle' || !['start', 'end'].includes(c.end)) return null;
  const d = num(c.d), angle = num(c.angle, 90), turn = ((num(c.turn) % 180) + 180) % 180, offset = num(c.offset), shift = num(c.shift), gap = num(c.gap);
  if (!(d >= 10 && d <= 5000) || !(angle >= SADDLE_MIN_ANGLE && angle <= 180 - SADDLE_MIN_ANGLE) || Math.abs(offset) > 2500 || Math.abs(shift) > 5000 || !(gap >= 0 && gap <= 50)) return null;
  return { kind: 'saddle', end: c.end, d: r3(d), angle: r3(angle), turn: r3(turn), offset: r3(offset), shift: r3(shift), gap: r3(gap) };
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

export function saddleFace(cut, xE) {
  const s = cut.end === 'start' ? 1 : -1, th = cut.angle * D2R, tu = cut.turn * D2R;
  const A = [s * Math.cos(th), Math.sin(th) * Math.cos(tu), Math.sin(th) * Math.sin(tu)], n = unit(cross(A, [s, 0, 0]));
  return { R: cut.d / 2 + (cut.gap || 0), A, P: [xE + s * cut.shift + cut.offset * n[0], cut.offset * n[1], cut.offset * n[2]], s };
}

export function saddleX(S, u, v) {
  const { A, P, R, s } = S, w = [-P[0], u - P[1], v - P[2]], wa = dot(w, A);
  const a = 1 - A[0] * A[0], b = w[0] - wa * A[0], c = dot(w, w) - wa * wa - R * R, disc = b * b - a * c;
  // the wall's line misses the other tube (this tube is the wider one there): it stops where it passes nearest
  return (-b + (disc > 0 ? s * Math.sqrt(disc) : 0)) / a;
}

/** True where the wall's line at (u, v) passes beside the other tube instead of meeting it. */
export function saddleMisses(S, u, v) {
  const { A, P, R } = S, w = [-P[0], u - P[1], v - P[2]], wa = dot(w, A), a = 1 - A[0] * A[0], b = w[0] - wa * A[0];
  return b * b - a * (dot(w, w) - wa * wa - R * R) < -a * 2 * R * 0.02;   // by 0.02 mm: the sizes of a cut are kept to 0.001
}

export function saddleFit(a, b) {
  const loc = (w) => [dot(w, a.x), dot(w, a.u), dot(w, a.v)], xin = [a.s, 0, 0];
  let A = loc(b.x);
  // the other tube's direction has no sense: take the one whose part across this member points to turn 0 up to 180
  if (A[2] < -1e-5 || (Math.abs(A[2]) <= 1e-5 && A[1] < 0)) A = A.map((v) => -v);   // 1e-5: under the 0.001° a turn is kept to, 179.9999 is 0 and the angle is the other one
  const cos = Math.max(-1, Math.min(1, dot(A, xin))), angle = Math.acos(cos) * R2D;
  if (angle < SADDLE_MIN_ANGLE - 1e-6 || angle > 180 - SADDLE_MIN_ANGLE + 1e-6) return null;
  const n = unit(cross(A, xin)), q = loc([0, 1, 2].map((i) => b.o[i] - a.E[i]));
  const offset = dot(q, n), q1 = q.map((v, i) => v - offset * n[i]), m = xin.map((v, i) => v - cos * A[i]);
  const turn = Math.atan2(A[2], A[1]) * R2D;
  return cleanSaddle({ kind: 'saddle', end: a.s > 0 ? 'start' : 'end', d: b.d, angle, turn: turn >= 180 ? 0 : Math.max(0, turn), offset, shift: dot(q1, m) / (1 - cos * cos), gap: 0 });
}

export function unroll(part, end, n = 24) {
  const r = part.profile.depth / 2, L = part.length, c = part.endCuts?.[end], S = c && c.saddle;
  if (!S) return [];
  const rows = [];
  for (let i = 0; i <= n; i++) {
    const f = 2 * Math.PI * i / n, x = saddleX(S, -r * Math.sin(f), r * Math.cos(f));
    rows.push({ deg: 360 * i / n, arc: r * f, back: Math.max(0, end === 'start' ? x : L - x) });
  }
  return rows;
}
