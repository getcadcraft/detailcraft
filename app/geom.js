/* SPDX-License-Identifier: Apache-2.0 */
import { saddleX } from './saddle.js';
/**
 * geom.js — 3D vectors and member frames. No DOM. Millimeters, z up.
 *
 * A member runs from `start` to `end` along its local x. Its section lies in the (u, v) plane:
 *   non-vertical members: v = global Z made square to x (the profile's "up"), u = v × x;
 *   vertical members (columns): v = global X, u = v × x = −Y.
 * `rotation` (degrees) then turns (u, v) about +x (right hand). x × u = v, so (u, v, x) is a
 * right-handed frame: the profile's (X, Y) and the extrusion's Z in IFC terms.
 * `position` places the section on the line: 'middle' (center on the line), 'top' (top of steel on
 * the line: beams), 'bottom'. voff is the v shift of the section's center.
 */

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a); return l > 0 ? mul(a, 1 / l) : [0, 0, 0]; };
export const dist = (a, b) => len(sub(a, b));
export const lerp = (a, b, t) => add(a, mul(sub(b, a), t));
export const near = (a, b, tol = 0.5) => dist(a, b) <= tol;

/** Frame of a line from s to e with rotation (deg): { o, x, u, v, len }. */
export function frame(s, e, rotation = 0) {
  const d = sub(e, s), L = len(d);
  const x = L > 0 ? mul(d, 1 / L) : [1, 0, 0];
  let v;
  if (Math.abs(x[2]) > 0.999999) v = [1, 0, 0];
  else v = norm(sub([0, 0, 1], mul(x, x[2])));
  let u = cross(v, x);
  if (rotation) {
    const a = rotation * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
    // rotate about +x: u' = c·u + s·v, v' = −s·u + c·v
    const u2 = add(mul(u, c), mul(v, sn)), v2 = add(mul(u, -sn), mul(v, c));
    u = u2; v = v2;
  }
  return { o: s, x, u, v, len: L };
}

/** v offset of the section center for a reference position. */
export function voffFor(position, depth) {
  return position === 'top' ? -depth / 2 : position === 'bottom' ? depth / 2 : 0;
}

/** World point of local (x along, u, v) in a frame with a v offset (section coordinates centered). */
export function toWorld(f, x, u, v, voff = 0) {
  return add(add(add(f.o, mul(f.x, x)), mul(f.u, u)), mul(f.v, v + voff));
}
/** Local {x, u, v} (section-centered) of a world point. */
export function toLocal(f, p, voff = 0) {
  const d = sub(p, f.o);
  return { x: dot(d, f.x), u: dot(d, f.u), v: dot(d, f.v) - voff };
}

/**
 * Where a part's end face is, along the part (x from its cut start), at section point (u, v) (v from the section's center):
 * a saddle cut (saddle.js) is { saddle, x0, … } and is no plane; a square end is at 0 / length; a plane cut (a mitre, 0.7.1 71.20) is `part.endCuts[end]` = { x0, ku, kv }, x = x0 + ku·u + kv·v.
 */
export function endX(part, end, u = 0, v = 0) {
  const c = part.endCuts && part.endCuts[end];
  if (!c) return end === 'start' ? 0 : part.length;
  if (c.saddle) return saddleX(c.saddle, u, v);   // a round tube cut to sit on another (saddle.js): not a plane
  return c.x0 + c.ku * u + c.kv * v;
}

/**
 * The face of an end that is cut at an angle, as { c, ku, kv } (x = c + ku·u + kv·v along the line of `f`, u and v from the section's middle):
 *   { kind: 'plumb', end, back }              vertical, and square to the member in plan. Null for a level or nearly vertical member
 *   { kind: 'skew', end, web, flange, back }  degrees from square, both ways at once: web in the plane of the web (over 0: the top is the
 *                                             shorter side), flange across the flanges (over 0: the +u side is)
 * x is where the square end was. A cut only takes steel off: its longest point stays there, or `back` mm short of it.
 */
export function cutFace(cut, f, w, h, x) {
  const s = cut.end === 'start' ? 1 : -1;
  let ku, kv;
  if (cut.kind === 'plumb') {
    const flat = Math.hypot(f.x[0], f.x[1]);
    if (Math.abs(f.x[2]) < 1e-4 || flat < 0.17) return null;
    const n = [f.x[0] / flat, f.x[1] / flat, 0], nx = dot(n, f.x);
    ku = -dot(n, f.u) / nx; kv = -dot(n, f.v) / nx;
  } else { ku = s * Math.tan(cut.flange * Math.PI / 180); kv = s * Math.tan(cut.web * Math.PI / 180); }
  return { c: x + s * (Math.abs(ku) * w / 2 + Math.abs(kv) * h / 2 + (cut.back || 0)), ku, kv };
}
/** The other way round: the cut a face is, or null when its longest point is not on the square end or short of it. */
export function faceCut(F, end, f, w, h, x) {
  const s = end === 'start' ? 1 : -1, back = s * (F.c - x) - Math.abs(F.ku) * w / 2 - Math.abs(F.kv) * h / 2, deg = (k) => Math.round(Math.atan(s * k) * 180 / Math.PI * 1e4) / 1e4 + 0, b = Math.max(0, Math.round(back * 100) / 100);
  if (back < -0.5) return null;
  const P = cutFace({ kind: 'plumb', end }, f, w, h, x);
  if (P && Math.abs(P.ku - F.ku) < 1e-3 && Math.abs(P.kv - F.kv) < 1e-3) return { kind: 'plumb', end, back: b };
  const c = { kind: 'skew', end, web: deg(F.kv), flange: deg(F.ku), back: b };
  return Math.abs(c.web) < 0.01 && Math.abs(c.flange) < 0.01 ? (b > 0.5 ? null : undefined) : Math.abs(c.web) > 75 || Math.abs(c.flange) > 75 ? null : c;   // undefined: square, nothing to cut
}

/** Rounds to a tolerance grid (for signatures). */
export const q = (v, tol = 1) => Math.round(v / tol) * tol + 0;

/** The four outline corners of a section bbox in world space at station x (for plan/elevation sketches). */
export function sectionBoxAt(f, x, w, h, voff) {
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => toWorld(f, x, u, v, voff));
}

/** Clips a section loop to v ≤ vmax (or v ≥ vmin with below = false). Sutherland–Hodgman on one line. */
export function clipLoopV(loop, limit, keepBelow = true) {
  const inside = (p) => keepBelow ? p[1] <= limit + 1e-9 : p[1] >= limit - 1e-9;
  const out = [];
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (limit - a[1]) / (b[1] - a[1]);
      out.push([a[0] + (b[0] - a[0]) * t, limit]);
    }
  }
  return out.length >= 3 ? out : [];
}
