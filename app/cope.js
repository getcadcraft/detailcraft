/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cope.js — the inside corner of a cope. No DOM. Millimeters.
 *
 * A cope may carry `r`, the radius of its inside (re-entrant) corner: shops cut copes with a radius there rather than a
 * sharp notch. 0 or missing = a square corner, as before. The outline builders (shop drawings, assembly drawings, NC) list
 * each cope as three points with the inside corner in the middle; `filletLoop` rounds the corners asked for and gives the
 * loop with bulges, as plate outlines carry them (plate.js: [x, y, b], b = tan(included angle / 4), + counter-clockwise).
 *
 * A cope may also carry `depthIn`, its depth at the inside corner when that differs from `depth` (its depth at the part's end):
 * the cope's long cut then runs at an angle, as on a sloped beam coped level to a girder. Missing = the same depth (a level cut).
 */
export const COPE_R_MAX = 50;

/** The largest radius a cope of this length and depth can take. */
export const copeRMax = (c) => Math.min(COPE_R_MAX, c.length, c.depth, copeIn(c));
/** A cope's depth at its inside corner. */
export const copeIn = (c) => (c.depthIn > 0 ? c.depthIn : c.depth);
/** A cope's depth s mm in from the part's end (0 = at the end, c.length = at the inside corner). */
export const copeDepthAt = (c, s) => c.depth + (copeIn(c) - c.depth) * Math.max(0, Math.min(1, s / c.length));
/** True when the cope's long cut runs at an angle. */
export const copeSloped = (c) => Math.abs(copeIn(c) - c.depth) > 0.05;

/**
 * pts: a closed loop [[x, y]], radii: the same length, radius to round each corner with (0 = keep it sharp).
 * Each rounded corner P becomes two points, on its two edges, joined by an arc tangent to both.
 */
export function filletLoop(pts, radii) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const P = pts[i], r = radii?.[i] || 0;
    if (!(r > 0)) { out.push([P[0], P[1]]); continue; }
    const A = pts[(i + n - 1) % n], B = pts[(i + 1) % n];
    const d1 = unit([P[0] - A[0], P[1] - A[1]]), d2 = unit([B[0] - P[0], B[1] - P[1]]);
    if (!d1 || !d2) { out.push([P[0], P[1]]); continue; }
    const turn = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]);   // signed, + counter-clockwise
    if (Math.abs(turn) < 1e-9) { out.push([P[0], P[1]]); continue; }
    const tdist = Math.min(r * Math.tan(Math.abs(turn) / 2), dist(A, P), dist(P, B));
    out.push([P[0] - d1[0] * tdist, P[1] - d1[1] * tdist, Math.tan(turn / 4)], [P[0] + d2[0] * tdist, P[1] + d2[1] * tdist]);
  }
  return out;
}

/** Three points of a cope's notch with the inside corner in the middle, pushed onto out, and their radii onto rr. */
export function pushNotch(out, rr, c, a, corner, b) {
  out.push(a, corner, b);
  rr.push(0, c.r > 0 ? c.r : 0, 0);
}

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function unit(v) { const l = Math.hypot(v[0], v[1]); return l > 1e-12 ? [v[0] / l, v[1] / l] : null; }
