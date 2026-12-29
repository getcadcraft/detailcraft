/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plate.js — plates defined by their outline (FX.852). No DOM. Millimeters.
 *
 * A shaped plate is a plate member with `outline: { pts: [[x, y] | [x, y, b]], inner?: [loop, …] }`:
 *   x runs along the member from its start (0 … L), y is across it from the center line (the frame's u, as a plate hole's y);
 *   the plate's thickness is along the frame's v. `b` is the bulge of the edge from that point to the next one, as in DXF:
 *   tan(included angle / 4), positive counter-clockwise. The outer loop runs counter-clockwise and so do the stored inner loops.
 * The member's line and profile are the outline's bounding box: |end − start| = L and the profile is PL<t>x<w>, so everything
 * that only needs the box (selection, moving, window picking) works as for a rectangular plate. A rectangle that fills the box
 * is not stored as an outline: it is an ordinary plate.
 */
import { frame, dot, add, mul, sub, cross, norm, toWorld } from './geom.js';
import { slotEnds } from './slot.js';

export const MAX_POINTS = 2000, MAX_INNER = 100;
const EPS = 1e-6;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;

/** The arc of the edge a → b with bulge k: { c: [x, y], r, a0 (start angle), sweep (signed radians) } or null for a line. */
export function arcOf(a, b, k) {
  if (!k) return null;
  const dx = b[0] - a[0], dy = b[1] - a[1], chord = Math.hypot(dx, dy);
  if (chord < EPS) return null;
  const sweep = 4 * Math.atan(k);
  const r = chord / (2 * Math.abs(Math.sin(sweep / 2)));
  // center: from the chord's middle, along its left normal, by (chord/2) · (1 − k²) / (2k)
  const h = (chord / 2) * (1 - k * k) / (2 * k);
  const c = [(a[0] + b[0]) / 2 - dy / chord * h, (a[1] + b[1]) / 2 + dx / chord * h];
  return { c, r, a0: Math.atan2(a[1] - c[1], a[0] - c[0]), sweep };
}

/** The bulge of the minor arc of radius |R| from a to b; R > 0 bulges outward on a counter-clockwise outer loop. 0 when R is 0. */
export function bulgeFromRadius(a, b, R) {
  const chord = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.abs(R);
  if (!(r > 0) || chord < EPS) return 0;
  if (r < chord / 2 - 1e-3) return null;                       // the circle is too small to reach
  const half = Math.asin(Math.min(1, chord / (2 * r)));
  return Math.sign(R) * Math.tan(half / 2);
}
/** The signed radius of an edge (0 = straight). */
export function radiusOf(a, b, k) {
  const g = arcOf(a, b, k);
  return g ? Math.sign(k) * g.r : 0;
}
/** The bulge of the arc that starts at a, passes through m and ends at b. */
export function bulgeThrough(a, m, b) {
  // the inscribed angle at m sees the chord: bulge = tan((π − ∠amb) / 2), signed by the side m is on
  const ax = a[0] - m[0], ay = a[1] - m[1], bx = b[0] - m[0], by = b[1] - m[1];
  const crossZ = (b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0]);
  if (Math.abs(crossZ) < EPS) return 0;
  const ang = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by)))));
  return (crossZ < 0 ? 1 : -1) * Math.tan((Math.PI - ang) / 2);   // m right of the chord = counter-clockwise arc
}

const each = (loop, fn) => { for (let i = 0; i < loop.length; i++) fn(loop[i], loop[(i + 1) % loop.length], loop[i][2] || 0, i); };

/** Signed area (counter-clockwise positive), arcs exact. */
export function loopArea(loop) {
  let s = 0;
  each(loop, (a, b, k) => {
    s += (a[0] * b[1] - b[0] * a[1]) / 2;
    const g = arcOf(a, b, k);
    if (g) s += Math.sign(g.sweep) * g.r * g.r * (Math.abs(g.sweep) - Math.sin(Math.abs(g.sweep))) / 2;
  });
  return s;
}
export function loopLength(loop) {
  let s = 0;
  each(loop, (a, b, k) => { const g = arcOf(a, b, k); s += g ? g.r * Math.abs(g.sweep) : Math.hypot(b[0] - a[0], b[1] - a[1]); });
  return s;
}
/** Area of the plate's face: the outer loop less the cutouts (round holes are not taken off, as everywhere in DetailCraft). */
export const outlineArea = (o) => Math.abs(loopArea(o.pts)) - (o.inner || []).reduce((s, l) => s + Math.abs(loopArea(l)), 0);
/** Cut edge length (outer and cutouts). */
export const outlinePerimeter = (o) => loopLength(o.pts) + (o.inner || []).reduce((s, l) => s + loopLength(l), 0);

/** Does the arc g cover the angle t? */
function covers(g, t) {
  const d = ((t - g.a0) * Math.sign(g.sweep)) % (2 * Math.PI);
  return (d < 0 ? d + 2 * Math.PI : d) <= Math.abs(g.sweep) + 1e-12;
}
/** Exact bounding box of a loop, arcs included. */
export function loopBox(loop) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  each(loop, (a, b, k) => {
    take(a[0], a[1]);
    const g = arcOf(a, b, k);
    if (g) for (const t of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) if (covers(g, t)) take(g.c[0] + g.r * Math.cos(t), g.c[1] + g.r * Math.sin(t));
  });
  return { x0, y0, x1, y1 };
}

/** The loop as a polygon [[x, y], …]; arcs in steps of at most maxDeg degrees. */
export function tessellate(loop, maxDeg = 7.5) {
  const out = [];
  each(loop, (a, b, k) => {
    out.push([a[0], a[1]]);
    const g = arcOf(a, b, k);
    if (!g) return;
    const n = Math.max(1, Math.ceil(Math.abs(g.sweep) / (maxDeg * Math.PI / 180) - 1e-9));
    for (let i = 1; i < n; i++) { const t = g.a0 + g.sweep * i / n; out.push([g.c[0] + g.r * Math.cos(t), g.c[1] + g.r * Math.sin(t)]); }
  });
  return out;
}

/** The same loop walked the other way. */
export function reverseLoop(loop) {
  const n = loop.length, out = [];
  for (let j = 0; j < n; j++) {
    const p = loop[(n - j) % n], k = loop[(n - j - 1) % n][2] || 0;   // the edge leaving p backwards is the one that arrived at it
    out.push(k ? [p[0], p[1], -k] : [p[0], p[1]]);
  }
  return out;
}

export function inPolygon(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function segmentsCross(a, b, c, d) {
  const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
  return ((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) && ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS));
}
/** Do any two of the polygon's edges (or of two polygons' edges) cross? Sweep over x, so long outlines stay quick. */
function crossing(polys) {
  const segs = [];
  polys.forEach((p, k) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; segs.push({ a, b, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), k, i, n: p.length }); } });
  segs.sort((s, t) => s.x0 - t.x0);
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    for (let j = i + 1; j < segs.length && segs[j].x0 <= s.x1 + EPS; j++) {
      const t = segs[j];
      if (s.k === t.k && (Math.abs(s.i - t.i) === 1 || Math.abs(s.i - t.i) === s.n - 1)) continue;
      if (segmentsCross(s.a, s.b, t.a, t.b)) return true;
    }
  }
  return false;
}

/**
 * Drops repeated points and, with `straightToo`, points in the middle of a straight edge (when a plate is drawn or read, and
 * for marks; not while its points are edited, so a point just added there stays).
 */
function tidyLoop(loop, straightToo = false) {
  let pts = loop.slice();
  for (let again = true; again && pts.length > 2;) {
    again = false;
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[(i + pts.length - 1) % pts.length], p = pts[i], next = pts[(i + 1) % pts.length];
      const same = Math.hypot(next[0] - p[0], next[1] - p[1]) < 0.002;
      const len = Math.hypot(next[0] - prev[0], next[1] - prev[1]);
      const straight = straightToo && !p[2] && !prev[2] && len > EPS && Math.abs(orient(prev, next, p)) / len < 0.002
        && (p[0] - prev[0]) * (next[0] - p[0]) + (p[1] - prev[1]) * (next[1] - p[1]) > 0;
      if (same || straight) { pts.splice(i, 1); again = true; break; }
    }
  }
  return pts;
}

/** One loop from untrusted input → counter-clockwise points, or { error: code }. */
export function cleanLoop(raw) {
  if (!Array.isArray(raw) || raw.length > MAX_POINTS + 1) return { error: 'points' };
  let pts = [];
  for (const p of raw) {
    if (!Array.isArray(p)) return { error: 'points' };
    const x = Number(p[0]), y = Number(p[1]), k = p[2] === undefined || p[2] === null ? 0 : Number(p[2]);
    if (![x, y, k].every(Number.isFinite) || Math.abs(x) > 1e5 || Math.abs(y) > 1e5 || Math.abs(k) > 1.000001) return { error: Math.abs(k) > 1 ? 'arc' : 'points' };
    pts.push(Math.abs(k) > 1e-7 ? [r3(x), r3(y), r9(k)] : [r3(x), r3(y)]);
  }
  if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.002) pts.pop();   // a repeated closing point
  pts = tidyLoop(pts);
  if (pts.length < 3 && !(pts.length === 2 && pts.some((p) => p[2]))) return { error: 'few' };
  const a = loopArea(pts);
  if (Math.abs(a) < 1) return { error: 'area' };
  if (a < 0) pts = reverseLoop(pts);
  return { loop: pts };
}

/**
 * Checks an outline (untrusted: a file, a form, an IFC). → { outline } or { error } with error one of
 * points | few | arc | area | crossing | inner.
 */
export function cleanOutline(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'points' };
  const outer = cleanLoop(raw.pts);
  if (outer.error) return outer;
  const inner = [];
  for (const l of Array.isArray(raw.inner) ? raw.inner.slice(0, MAX_INNER + 1) : []) {
    const c = cleanLoop(l);
    if (c.error) return { error: 'inner' };
    inner.push(c.loop);
  }
  if (inner.length > MAX_INNER || inner.reduce((s, l) => s + l.length, outer.loop.length) > MAX_POINTS) return { error: 'points' };
  const polys = [outer.loop, ...inner].map((l) => tessellate(l));
  if (crossing(polys)) return { error: 'crossing' };
  if (polys.slice(1).some((p) => p.some((q) => !inPolygon(q, polys[0])))) return { error: 'inner' };
  return { outline: inner.length ? { pts: outer.loop, inner } : { pts: outer.loop } };
}

const shiftLoop = (l, dx, dy) => l.map((p) => (p[2] ? [r3(p[0] - dx), r3(p[1] - dy), p[2]] : [r3(p[0] - dx), r3(p[1] - dy)]));
/** The outline moved so its box starts at x = 0 and is centered on y = 0: { outline, dx, dy (what was taken off), L, w }. */
export function fitOutline(o) {
  const b = loopBox(o.pts);
  const dx = r3(b.x0), dy = r3((b.y0 + b.y1) / 2);
  const still = Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002;
  const outline = still ? o : { pts: shiftLoop(o.pts, dx, dy), ...(o.inner ? { inner: o.inner.map((l) => shiftLoop(l, dx, dy)) } : {}) };
  return { outline, dx: still ? 0 : dx, dy: still ? 0 : dy, L: r3(b.x1 - b.x0), w: Math.round((b.y1 - b.y0) * 100) / 100 };
}
export const rectOutline = (L, w) => ({ pts: [[0, r3(-w / 2)], [r3(L), r3(-w / 2)], [r3(L), r3(w / 2)], [0, r3(w / 2)]] });
/** Is a fitted outline just the rectangle of its box? */
export function isRectangle(o, L, w) {
  if (o.inner || o.pts.length !== 4 || o.pts.some((p) => p[2])) return false;
  return o.pts.every((p) => (Math.abs(p[0]) < 0.01 || Math.abs(p[0] - L) < 0.01) && Math.abs(Math.abs(p[1]) - w / 2) < 0.01);
}

/** Convex hull (monotone chain), counter-clockwise. */
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const half = (list) => { const h = []; for (const q of list) { while (h.length >= 2 && orient(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())];
}
/**
 * The direction (radians) of the longer side of the smallest rectangle around the loop; among equally small ones the side with
 * the most straight outline along it. This is how a plate's own length axis is chosen when it is made or imported.
 */
export function lengthAxis(loop) {
  const poly = tessellate(loop, 2), h = hull(poly);
  const turns = [];
  for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6) turns.push(Math.atan2(b[1] - a[1], b[0] - a[0])); }
  turns.push(0);
  let best = null;
  for (const t of turns) {
    const c = Math.cos(t), s = Math.sin(t);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of h) { const x = p[0] * c + p[1] * s, y = -p[0] * s + p[1] * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0, ht = y1 - y0, area = w * ht, axis = w >= ht - 1e-6 ? t : t + Math.PI / 2;
    let along = 0;
    each(loop, (a, b, k) => { if (!k) { const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); if (len > 0 && Math.abs(dx * Math.sin(axis) - dy * Math.cos(axis)) / len < 1e-5) along += len; } });
    if (!best || area < best.area * (1 - 1e-6) || (area < best.area * (1 + 1e-6) && along > best.along + 1e-3)) best = { area, along, axis };
  }
  return best.axis;
}

/** The rotation (deg) that turns the frame of start → end so its v lies along `want`. */
export function rotationFor(start, end, want) {
  const f0 = frame(start, end, 0);
  const d = Math.atan2(-dot(want, f0.u), dot(want, f0.v)) * 180 / Math.PI;
  return Math.round((((d % 360) + 360) % 360) * 1e6) / 1e6 % 360;
}

/** A direction made to point the "positive" way (up, else +x, else +y), so the same plate always gets the same frame. */
const positive = (d) => { for (const i of [2, 0, 1]) { if (d[i] > 1e-6) return d; if (d[i] < -1e-6) return mul(d, -1); } return d; };

const tidyOutline = (o) => ({ pts: tidyLoop(o.pts, true), ...(o.inner ? { inner: o.inner.map((l) => tidyLoop(l, true)) } : {}) });
/** How much straight outline runs along x at height y. */
const straightAlong = (loop, y) => { let s = 0; each(loop, (a, b, k) => { if (!k && Math.abs(a[1] - y) < 0.05 && Math.abs(b[1] - y) < 0.05) s += Math.abs(b[0] - a[0]); }); return s; };
/** The same outline with its point list starting at the lowest of the leftmost points. */
function fromLowerLeft(o) {
  let at = 0;
  o.pts.forEach((p, i) => { const q = o.pts[at]; if (p[0] < q[0] - 0.01 || (p[0] < q[0] + 0.01 && p[1] < q[1])) at = i; });
  return { ...o, pts: [...o.pts.slice(at), ...o.pts.slice(0, at)] };
}

/**
 * A plate from points in space. loops3 = [outer, …inner], each [[X, Y, Z, bulge?]] on one plane (the plate's middle plane);
 * a bulge is read as counter-clockwise seen from the side `normal` points to. holes = [{ at: [X, Y, Z], d }].
 * → { start, end, rotation, t, L, w, outline | null (a plain rectangle), holes: [{ face: 'plate', x, y, d }] } or { error }.
 */
export function plateFromWorld({ loops3, normal, thickness, holes = [] }) {
  const n0 = norm(normal);
  const n = positive(n0), flip = dot(n, n0) < 0;                     // seen from the other side, arcs turn the other way
  const O = loops3[0][0];
  const e1 = norm(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], n)), e2 = cross(n, e1);
  const flat = (p) => [dot(sub(p, O), e1), dot(sub(p, O), e2)];
  const loops2 = loops3.map((l) => l.map((p) => { const q = flat(p); return p[3] ? [q[0], q[1], flip ? -p[3] : p[3]] : q; }));
  const first = cleanOutline({ pts: loops2[0], inner: loops2.slice(1) });
  if (first.error) return first;
  first.outline = tidyOutline(first.outline);
  let axis = lengthAxis(first.outline.pts);
  let x = add(mul(e1, Math.cos(axis)), mul(e2, Math.sin(axis)));
  if (dot(positive(x), x) < 0) { axis += Math.PI; x = mul(x, -1); }
  let u = cross(n, x);                                                // x × u = n
  const c = Math.cos(axis), s = Math.sin(axis);
  const turn = (p) => (p[2] ? [p[0] * c + p[1] * s, -p[0] * s + p[1] * c, p[2]] : [p[0] * c + p[1] * s, -p[0] * s + p[1] * c]);
  const o = cleanOutline({ pts: first.outline.pts.map(turn), inner: (first.outline.inner || []).map((l) => l.map(turn)) });
  if (o.error) return o;
  let fit = fitOutline(o.outline), face = n;
  // the plate lies with its longest straight edge along x at the bottom, as it is drawn and cut: turn it over when that edge is on top
  if (straightAlong(fit.outline.pts, fit.w / 2) > straightAlong(fit.outline.pts, -fit.w / 2) + 1) {
    const dy = fit.dy;
    fit = { ...fit, outline: mirrorOutline(fit.outline), dy: -dy };
    u = mul(u, -1);
    face = mul(n, -1);
  }
  fit = { ...fit, outline: fromLowerLeft(fit.outline) };
  const start = add(add(O, mul(x, fit.dx)), mul(u, fit.dy)).map(r3);
  const end = add(add(O, mul(x, fit.dx + fit.L)), mul(u, fit.dy)).map(r3);
  const out = {
    start, end, rotation: rotationFor(start, end, face), t: Math.round(thickness * 100) / 100, L: fit.L, w: fit.w,
    outline: isRectangle(fit.outline, fit.L, fit.w) ? null : fit.outline,
    holes: holes.map((h) => { const d = sub(h.at, start); return { face: 'plate', x: r3(dot(d, x)), y: r3(dot(d, u)), d: h.d }; }),
  };
  return out;
}

/** The outline of a plate member or built part: its own, or the rectangle of its length and width. */
export const outlineOf = (part) => part.outline || rectOutline(part.length, part.profile.b);

/** World points of a built plate's loops at height v from its middle plane: [outer, …inner]. */
export function worldLoops(part, v = 0, maxDeg = 7.5) {
  const o = outlineOf(part);
  return [o.pts, ...(o.inner || [])].map((l) => tessellate(l, maxDeg).map(([x, y]) => toWorld(part.frame, x, y, v, part.voff || 0)));
}
/** Every corner of the plate's solid, both faces (for views and extents). */
export const worldCorners = (part) => [-part.profile.t / 2, part.profile.t / 2].flatMap((v) => worldLoops(part, v)[0]);

/** Centroid of the face in plate coordinates [x, y] (cutouts taken off). */
export function centroid(o) {
  let A = 0, X = 0, Y = 0;
  [o.pts, ...(o.inner || [])].forEach((loop, k) => {
    const p = tessellate(loop, 2);
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], cr = p[i][0] * q[1] - q[0] * p[i][1]; a += cr / 2; cx += (p[i][0] + q[0]) * cr / 6; cy += (p[i][1] + q[1]) * cr / 6; }
    const sg = (k ? -1 : 1) * Math.sign(a || 1);
    A += sg * a; X += sg * cx; Y += sg * cy;
  });
  return A ? [X / A, Y / A] : [0, 0];
}

/** The same outline turned over across its center line (y → −y), as a mirrored member needs. */
export function mirrorOutline(o) {
  const m = (l) => reverseLoop(l.map((p) => (p[2] ? [p[0], r3(-p[1]), -p[2]] : [p[0], r3(-p[1])])));
  return { pts: m(o.pts), ...(o.inner ? { inner: o.inner.map(m) } : {}) };
}

/**
 * A form of a flat plate that does not depend on where it is, how it is turned, which side is up or which corner its
 * points start at: the same piece of steel gives the same text within `tol`. → { sig, maps }; each map takes plate
 * coordinates to the canonical ones: { at(x, y) → [x, y], flip (the plate was turned over) } (several when symmetric).
 */
export function canonicalPlate(outline, holes = [], tol = 1) {
  outline = tidyOutline(outline);
  const q = (v, g = tol) => Math.round(v / g) + 0;
  let longest = 0;
  each(outline.pts, (a, b) => { longest = Math.max(longest, Math.hypot(b[0] - a[0], b[1] - a[1])); });
  let sig = null, maps = [];
  for (const flip of [false, true]) {
    const mir = (p) => (flip ? [p[0], -p[1], ...(p[2] ? [-p[2]] : [])] : p);
    const loop = (l) => { const m = l.map(mir); return flip ? reverseLoop(m) : m; };
    const outer = loop(outline.pts), inner = (outline.inner || []).map(loop);
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < longest - tol) continue;                             // only the longest edges can be the base: the same set however it is drawn
      const c = (b[0] - a[0]) / len, s = (b[1] - a[1]) / len;
      const at = (x, y) => [(x - a[0]) * c + (y - a[1]) * s, -(x - a[0]) * s + (y - a[1]) * c];
      const pt = (p) => { const r = at(p[0], p[1]); return [q(r[0]), q(r[1]), q(p[2] || 0, 0.001)].join(); };
      const turned = [...outer.slice(i), ...outer.slice(0, i)].map(pt).join(';');
      const ins = inner.map((l) => { const rows = l.map(pt); let m = null; for (let k = 0; k < rows.length; k++) { const t = [...rows.slice(k), ...rows.slice(0, k)].join(';'); if (m === null || t < m) m = t; } return m; }).sort().join('|');
      const hs = holes.map((h) => { const m = mir([h.x, h.y]); const r = at(m[0], m[1]); const e = slotEnds(h).map((c) => { const k = mir(c); return at(k[0], k[1]).map((v) => q(v)).join(','); }).sort(); return [q(r[0]), q(r[1]), q(h.d, 0.1), ...(h.slot ? e : [])].join(); }).sort().join(';');
      const text = turned + '#' + ins + '#' + hs;
      const map = { flip, at: (x, y) => { const m = mir([x, y]); return at(m[0], m[1]); } };
      if (sig === null || text < sig) { sig = text; maps = [map]; } else if (text === sig) maps.push(map);
    }
  }
  return { sig, maps };
}
