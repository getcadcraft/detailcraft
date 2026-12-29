/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve.js — a member rolled to a circular arc. No DOM. Millimeters.
 *
 * A member keeps its straight line from start to end: that is the arc's chord. `member.curve = { rise, axis }`:
 *   rise  the arc's height at mid-chord (mm), signed: + toward the section's +v (strong axis) or +u (weak axis)
 *   axis  'strong' (rolled in the plane of the web: the depth bends)
 *         'weak'   (rolled in the plane of the flanges)
 * The rise is kept under half the chord (less than a half circle).
 *
 * A part cut from a curved member gets `part.curve = { R, rise, axis, x0, dev }`:
 *   R    the radius of the member's center line
 *   x0   where the chord's midpoint is along the part (part x)
 *   dev  the part's length measured along the curved center line (the length the mill rolls and the saw cuts)
 * Everything a connection makes stays on the straight part (part x along the chord). The bend is applied where the part is
 * drawn (3D, plans and elevations) and taken off where it is made: straight(part) is the part as cut, before rolling
 * (its length the developed length, its holes and copes measured along the center line) for the shop drawing, the NC
 * file and the cut list.
 * Known limits, said in the help: clash checks, the frame analysis and the IFC and USD files see the chord, and connections are made on it.
 */

import { frame, toWorld, endX } from './geom.js';

const CURVE_AXES = ['strong', 'weak'];

/** A member's curve from untrusted input, or null (straight). The chord check is in model.js (it needs the member's line). */
export function cleanCurve(c) {
  if (!c || typeof c !== 'object') return null;
  const rise = Math.round(Number(c.rise) * 1000) / 1000;
  if (!Number.isFinite(rise) || Math.abs(rise) < 0.5 || Math.abs(rise) > 1e6) return null;
  return { rise, axis: CURVE_AXES.includes(c.axis) ? c.axis : 'strong' };
}

/** The radius of an arc of this chord and rise (both mm, rise > 0). */
export function radiusOf(chord, rise) {
  const s = Math.abs(rise);
  return (chord * chord / 4 + s * s) / (2 * s);
}

/** Does the rise fit the chord (less than a half circle)? */
export function riseFits(chord, rise) {
  return Math.abs(rise) < chord / 2 - 1e-6;
}

/** The rise of the arc of this radius over a chord (both mm), less than a half circle; null when the radius is under half the chord. */
export function riseOfRadius(chord, R) {
  const h = chord / 2;
  return R > h + 1e-6 ? R - Math.sqrt(R * R - h * h) : null;
}

/**
 * The arc through a member's two ends and a third point p (GH.12): { rise, axis, rotation }. The curve keeps its axis (strong or
 * weak); the section is turned about the chord (`rotation`, degrees) only when p is not already in that axis' plane. p may be
 * anywhere along the arc between the ends. { error: 'line' | 'between' | 'half' } when there is no such arc: p on the straight line,
 * not between the ends, or the arc a half circle or more.
 */
export function arcThrough(start, end, rotation, axis, p) {
  const f = frame(start, end, rotation), w = [0, 1, 2].map((i) => p[i] - start[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const px = dot(w, f.x), pu = dot(w, f.u), pv = dot(w, f.v), h = Math.hypot(pu, pv), c = f.len;
  if (!(h >= 0.5)) return { error: 'line' };
  if (!(px > 0 && px < c)) return { error: 'between' };
  const k = ((px - c / 2) ** 2 + h * h - (c / 2) ** 2) / (2 * h);   // the center, from the chord toward p: under 0, on the other side
  if (!(k < -1e-6)) return { error: 'half' };
  const rise = Math.hypot(c / 2, k) + k, weak = axis === 'weak';
  const inPlane = Math.abs(weak ? pv : pu) <= 1;
  const turn = inPlane ? 0 : (weak ? Math.atan2(pv, pu) : Math.atan2(-pu, pv)) * 180 / Math.PI;
  const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
  return { rise: r3((inPlane && (weak ? pu : pv) < 0 ? -1 : 1) * rise), axis: weak ? 'weak' : 'strong', rotation: r3((((rotation || 0) + turn) % 360 + 360) % 360) };
}

/** The length a part is cut to: a rolled one is cut along its center line, longer than the straight line between its ends. */
export const cutLength = (part) => (part.curve ? part.curve.dev : part.length);

/** The angle (rad) of the center line's point over part x (a chord position), from the chord's midpoint. */
function angleAt(c, x) {
  return Math.asin(Math.max(-1, Math.min(1, (x - c.x0) / c.R)));
}

/** The developed length from part x = a to x = b, along the center line. */
export function arcBetween(c, a, b) {
  return c.R * (angleAt(c, b) - angleAt(c, a));
}

/**
 * The part's curve, for build.js: member chord L0, the part's start at chord position a, its chord length len.
 */
export function partCurve(curve, L0, a, len) {
  if (!curve || !riseFits(L0, curve.rise)) return null;
  const R = radiusOf(L0, curve.rise), c = { R, rise: curve.rise, axis: curve.axis, x0: L0 / 2 - a };
  c.dev = arcBetween(c, 0, len);
  return c;
}

/**
 * A point of the straight part (u, v across; x along the chord) moved onto the arc → [u, v, x].
 * The center line's point over x keeps its x and is lifted onto the arc; the section turns with it, so a point off
 * the center line moves along the section's turned plane.
 */
export function bendPoint(c, u, v, x) {
  const k = c.rise >= 0 ? 1 : -1, s = Math.abs(c.rise), th = angleAt(c, x);
  const off = c.axis === 'weak' ? u * k : v * k;   // across, toward the arc's outside
  const along = c.x0 + (c.R + off) * Math.sin(th), up = (c.R + off) * Math.cos(th) - (c.R - s);
  return c.axis === 'weak' ? [up * k, v, along] : [u, up * k, along];
}

/** A point of a rolled part (part x along the chord, u, v across) on its arc, in the world; past an end cut at an angle it is brought back onto the cut. */
export function rolledPoint(part, x, u, v) {
  const [U, V, X] = bendPoint(part.curve, u, v, Math.min(Math.max(x, endX(part, 'start', u, v)), endX(part, 'end', u, v)));
  return toWorld(part.frame, X, U, V, part.voff || 0);
}

/** The angle (rad) the section is turned at part x: about u (strong axis) or about v (weak axis), as three.js turns. */
export function turnAt(c, x) {
  const k = c.rise >= 0 ? 1 : -1, th = angleAt(c, x) * k;
  return c.axis === 'weak' ? -th : th;
}

/** Stations along the part (part x) close enough that the arc drawn through them is within ~0.5 mm of the true arc. */
export function stations(c, a, b) {
  const sweep = Math.abs(angleAt(c, b) - angleAt(c, a));
  const n = Math.max(2, Math.min(96, Math.ceil(sweep / (2 * Math.acos(Math.max(0, 1 - 0.5 / c.R))))));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(c.x0 + c.R * Math.sin(angleAt(c, a) + (angleAt(c, b) - angleAt(c, a)) * i / n));
  return out;
}

/** A place x along a part, measured along its center line; past a rolled part's ends as far past them (the arc has nothing there to measure on). */
export function alongPart(part, x) {
  return !part.curve || x <= 0 ? x : x >= part.length ? x - part.length + part.curve.dev : arcBetween(part.curve, 0, x);
}

/**
 * The part as cut before rolling: length = the developed length; holes, copes and end cuts measured along the center line.
 * A straight part, or one already taken as cut, is returned as it is.
 */
export function straight(part) {
  const c = part && part.curve;
  if (!c || part.rolled) return part;
  const sx = (x) => arcBetween(c, 0, x);
  return {
    ...part, length: c.dev, frame: { ...part.frame, len: c.dev },
    holes: part.holes.map((h) => ({ ...h, x: sx(h.x) })),
    cuts: part.cuts.map((q) => (q.kind === 'cope' ? { ...q, length: q.end === 'start' ? sx(q.length) : c.dev - sx(part.length - q.length) } : q)),
    ...(part.endCuts ? { endCuts: { start: part.endCuts.start, end: part.endCuts.end ? { ...part.endCuts.end, x0: part.endCuts.end.x0 + c.dev - part.length } : null } } : {}),
    rolled: rollData(part),
  };
}

/** What the shop needs to roll it: radius, rise and chord of the part itself, rounded to the mm, and the side the outside of the bend is on (+ toward +v, or +u about the weak axis). */
export function rollData(part) {
  const c = part.curve;
  if (!c) return null;
  const a = angleAt(c, 0), b = angleAt(c, part.length), chord = 2 * c.R * Math.sin((b - a) / 2);
  return { R: Math.round(c.R), chord: Math.round(chord), rise: Math.round(c.R * (1 - Math.cos((b - a) / 2))), dev: Math.round(c.dev), axis: c.axis, side: c.rise < 0 ? -1 : 1 };
}
