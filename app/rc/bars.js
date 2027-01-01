/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; shape codes are data */
/**
 * bars.js — a reinforcing bar as the polyline of its straight legs' centre lines meeting at bend vertices, each bend an arc of one
 * centre-line radius (cc-rc, 0.9 RC.1). No DOM, millimetres.
 *
 *   bend(bar, kind)                   → { D (inside bend diameter), rc (centre-line radius), clause }
 *   hookTail(bar, deg, code, kind)    → straight extension past a hook's bend (mm) + clause
 *   segments(pts, rc)                 → [{ k:'L', a, b } | { k:'A', a, m, b, c, r, angle }]   tangent points and mid-arc points
 *   centerLength(pts, rc)             → exact centre-line length (straight legs shortened at each bend + the arcs)
 *   outDims(shape, pts, bar, rc)      → out-to-out schedule dimensions { A, B, C } (as rebar.js measures footing bars)
 *   cutLength(shape, pts, bar)        → ASTM and Canadian bars: the centre line; BS bars with shapes S / L / U: BS 8666:2020 shape codes 00 / 11 / 21
 *   tessellate(pts, rc, seg)          → world polyline for drawing (arcs in `seg` pieces)
 *
 * Bends. Main bars with a standard hook use the bar's own bendD (rebar.js: ACI 318-19 Table 25.3.1, BS 8666:2020 minimum radius).
 * Stirrups and ties (kind 'tie'): ACI 318-19 Table 25.3.2, inside bend diameter 4·db for No. 10 through No. 16 and 6·db for No. 19
 * through No. 25; BS 4449 bars use BS 8666:2020's minimum scheduling radius (bendD) as for any other bar; EN 1992-1-1 Table 8.1N
 * (φm,min 4φ for φ ≤ 16, 7φ above) is no larger than BS 8666's for 8–16 mm. Canadian bars (CSA G30.18) use the bend diameters of the
 * Canadian standard hooks for both (bendD and tieD, rebar.js).
 * Hook tails: ACI 318-19 Table 25.3.2 (stirrups, ties): 90° → greater of 6·db and 75 mm (No. 10–16), 12·db (No. 19–25); 135° →
 * greater of 6·db and 75 mm; 180° → greater of 4·db and 65 mm. ACI 318-19 Table 25.3.1 (main bars): 90° → 12·db, 180° → greater of
 * 4·db and 65 mm. EN 1992-1-1 Figure 8.5 (links): taken as 10φ ≥ 70 mm for a 90°–135° bend and 5φ ≥ 50 mm for 150° and more — the
 * angle ranges are read from the figure and listed for the owner to confirm (docs/0.9-sessions/rc-09.md).
 *
 * Shapes (DetailCraft's codes): S straight · L one 90° bend · U two 90° bends the same way · T closed tie / stirrup with two 135°
 * hooks (A, B outside width and height, C the hook tail) · T90 the same with two 90° hooks, each tail along the next side · CT a cross-tie: one
 * straight leg with a 135° hook at one end and a 90° hook at the other (A out to out over the hooks, B the 135° tail, C the 90° tail) · K a
 * bar with any other bends (dims are the leg lengths).
 */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Where the bends and hooks of Canadian bars are read (rebar.js). */
export const CSA_HOOKS = 'MTO SS112-1';
/** The bend a bar takes: kind 'main' (hooks of main bars) or 'tie' (stirrups, ties, links). */
export function bend(bar, kind = 'main') {
  if (bar.set === 'csa') { const D = kind === 'tie' ? bar.tieD : bar.bendD; return { D, rc: D / 2 + bar.db / 2, clause: CSA_HOOKS }; }
  if (kind === 'tie' && bar.set !== 'bs') {
    const D = (bar.db <= 16 + 1e-6 ? 4 : 6) * bar.db;
    return { D, rc: D / 2 + bar.db / 2, clause: 'ACI 318-19 Table 25.3.2' };
  }
  return { D: bar.bendD, rc: bar.bendD / 2 + bar.db / 2, clause: bar.set === 'bs' ? 'BS 8666:2020' : 'ACI 318-19 Table 25.3.1' };
}

/** Straight extension past a hook's bend, mm. */
export function hookTail(bar, deg, code = 'aci', kind = 'tie') {
  const d = bar.db;
  if (code === 'ec2') {
    if (deg >= 150) return { value: Math.max(5 * d, 50), clause: 'EN 1992-1-1 Figure 8.5' };
    return { value: Math.max(10 * d, 70), clause: 'EN 1992-1-1 Figure 8.5' };
  }
  if (kind === 'main') {
    if (deg >= 180) return { value: Math.max(4 * d, 65), clause: 'ACI 318-19 Table 25.3.1' };
    return { value: 12 * d, clause: 'ACI 318-19 Table 25.3.1' };
  }
  if (deg >= 180) return { value: Math.max(4 * d, 65), clause: 'ACI 318-19 Table 25.3.2' };
  if (deg >= 135) return { value: Math.max(6 * d, 75), clause: 'ACI 318-19 Table 25.3.2' };
  return { value: d <= 16 + 1e-6 ? Math.max(6 * d, 75) : 12 * d, clause: 'ACI 318-19 Table 25.3.2' };
}

/** MW.1645: rc is one centre-line radius, or one radius per inner corner. */
export const radiusAt = (rc, i) => (Array.isArray(rc) ? rc[i - 1] || 0 : rc);

/** MW.1656: the length a hook adds to the centre line: its bend and its straight tail. */
export const hookAdd = (def, h) => (h ? def * h.angle * Math.PI / 180 + h.tail : 0);
/** MW.1656: the line with a hook at either end, the bend starting where the bar ended. hooks = [start, end], each null or
 *  { angle 90 | 135 | 180, tail, u (the way it turns) }; def = the bend radius of the size. → { pts, rc } */
export function attachHooks(pts, rc, def, hooks) {
  if (!hooks?.[0] && !hooks?.[1]) return { pts, rc };
  const verts = (e, p, h) => {
    const d = norm(sub(e, p)), t = h.angle * Math.PI / 180;
    if (h.angle === 180) { const a = add(e, mul(d, def)), b = add(a, mul(h.u, 2 * def)); return [a, b, sub(b, mul(d, def + h.tail))]; }
    const tl = def * Math.tan(t / 2), v = add(e, mul(d, tl));
    return [v, add(v, mul(add(mul(d, Math.cos(t)), mul(h.u, Math.sin(t))), tl + h.tail))];
  };
  const n = pts.length;
  let out = pts.slice(), radii = pts.slice(1, -1).map((_, i) => radiusAt(rc, i + 1));
  if (hooks[1]) { const v = verts(pts[n - 1], pts[n - 2], hooks[1]); out.splice(n - 1, 1, ...v); radii.push(...v.slice(0, -1).map(() => def)); }
  if (hooks[0]) { const v = verts(pts[0], pts[1], hooks[0]).reverse(); out.splice(0, 1, ...v); radii.unshift(...v.slice(1).map(() => def)); }
  return { pts: out, rc: Array.isArray(rc) ? radii : def };
}

/** Straight lines and arcs of a polyline bar (vertices = where the legs' centre lines meet). */
export function segments(pts, rc) {
  const n = pts.length;
  if (n < 2) return [];
  const out = [];
  let cur = pts[0];
  for (let i = 1; i < n - 1; i++) {
    const a = norm(sub(pts[i], pts[i - 1])), b = norm(sub(pts[i + 1], pts[i]));
    const cos = Math.max(-1, Math.min(1, dot(a, b)));
    const th = Math.acos(cos);                    // the bend angle (direction change)
    if (th < 1e-6) continue;
    const r = radiusAt(rc, i);
    const tl = r * Math.tan(th / 2);
    const t1 = sub(pts[i], mul(a, tl)), t2 = add(pts[i], mul(b, tl));
    const bis = norm(sub(b, a));                  // toward the arc's centre
    const c = add(pts[i], mul(bis, r / Math.cos(th / 2)));
    const m = add(c, mul(norm(sub(pts[i], c)), r));
    out.push({ k: 'L', a: cur, b: t1 });
    out.push({ k: 'A', a: t1, m, b: t2, c, r, angle: th, i });
    cur = t2;
  }
  out.push({ k: 'L', a: cur, b: pts[n - 1] });
  return out;
}

/** Exact centre-line length. */
export function centerLength(pts, rc) {
  let s = 0;
  for (const g of segments(pts, rc)) s += g.k === 'L' ? len(sub(g.b, g.a)) : g.r * g.angle;
  return s;
}

/** Leg lengths between vertices (centre line, vertex to vertex). */
export function legs(pts) { const o = []; for (let i = 1; i < pts.length; i++) o.push(len(sub(pts[i], pts[i - 1]))); return o; }

/** How far the bar turns at vertex i (radians). */
function turnAt(pts, i) { return Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(pts[i], pts[i - 1])), norm(sub(pts[i + 1], pts[i])))))); }

/** Out-to-out schedule dimensions. */
export function outDims(shape, pts, bar, rc = 0) {
  const L = legs(pts), h = bar.db / 2;
  if (shape === 'S') return { A: L[0] };
  if (shape === 'L') return { A: L[0] + h, B: L[1] + h };
  if (shape === 'U') return { A: L[1] + 2 * h, B: L[0] + h, C: L[2] + h };
  if (shape === 'CT') {   // tail, leg, tail: how far each end vertex stands past the outside of its bend, and the tails past their bends
    const t1 = rc * Math.tan(turnAt(pts, 1) / 2), t2 = rc * Math.tan(turnAt(pts, 2) / 2);
    return { A: L[1] - (t1 - rc) - (t2 - rc) + 2 * h, B: L[0] - t1, C: L[2] - t2 };
  }
  if (shape === 'T' || shape === 'T90') {   // tail, side, side, side, side, tail: outside width and height (of the sides without a hook), the tail
    return { A: L[2] + 2 * h, B: L[3] + 2 * h, C: L[0] - rc * Math.tan(turnAt(pts, 1) / 2) };
  }
  const o = {}; L.forEach((v, i) => { o['ABCDEFGH'[i] || 'X' + i] = v; }); return o;
}

/** Cut length (mm). BS bars of shapes L / U by BS 8666:2020 (11: A + B − 0.5r − d; 21: A + B + C − r − 2d), else the centre line. */
export function cutLength(shape, pts, bar, rc) {
  if (bar.set === 'bs' && (shape === 'S' || shape === 'L' || shape === 'U')) {
    const d = outDims(shape, pts, bar, rc);
    if (shape === 'S') return d.A;
    if (shape === 'L') return d.A + d.B - 0.5 * bar.r - bar.db;
    return d.A + d.B + d.C - bar.r - 2 * bar.db;
  }
  return centerLength(pts, rc);
}

/** World polyline with arcs tessellated. */
export function tessellate(pts, rc, seg = 6) {
  const segs = segments(pts, rc);
  if (!segs.length) return pts.slice();
  const out = [segs[0].a], put = (p) => { if (len(sub(p, out[out.length - 1])) > 1e-6) out.push(p); };
  for (const g of segs) {
    if (g.k === 'L') { put(g.b); continue; }
    const u = norm(sub(g.a, g.c)), w0 = sub(g.b, g.c);
    const v = norm(sub(w0, mul(u, dot(w0, u))));
    const n = Array.isArray(rc) ? Math.max(seg, Math.ceil(g.angle / (Math.PI / 36))) : seg;   // MW.1645: a wide arc in 5° steps
    for (let i = 1; i <= n; i++) { const t = g.angle * i / n; put(add(g.c, add(mul(u, g.r * Math.cos(t)), mul(v, g.r * Math.sin(t))))); }
  }
  return out;
}

/** The closed tie of a rectangle (centre-line corners in a plane) with two hooks of 135° (or 90°: hook) at the first corner, as a polyline.
 *  o = origin (the section's middle), ey, ez = the section's axes, w, h = centre-line width and height, tail = hook tail from its vertex,
 *  rc = the bend radius of a 135° hook. The overlap at the hook corner is set off by one bar diameter along `ex` (so the two passes do not
 *  coincide), the way the bar is bent.
 *  A vertex is where two centre lines meet. The side and the tail of a 135° hook are both tangent to the arc round the corner bar, so
 *  they meet √2 · rc beyond the corner: with the vertex on the corner itself the hook starts too soon and the tie is 2√2 · rc short. */
export function closedTie(o, ex, ey, ez, w, h, tail, db, hook = 135, rc = 0) {
  const P = (y, z, x = 0) => add(add(add(o, mul(ey, y)), mul(ez, z)), mul(ex, x));
  const y0 = -w / 2, y1 = w / 2, z0 = -h / 2, z1 = h / 2;
  const past = Math.SQRT2 * rc, s = tail * Math.SQRT1_2;
  const off = db;
  const sides = [P(y0, z1, 0), P(y0, z0, off / 4), P(y1, z0, off / 2), P(y1, z1, off * 3 / 4), P(y0, z1, off)];
  if (hook === 90) return [P(y0 + tail, z1, 0), ...sides, P(y0, z1 - tail, off)];   // each end goes on round the corner bar, along the next side
  return [
    P(y0 + s, z1 + past - s, 0),     // first tail (into the core, on one side of the corner bar)
    P(y0, z1 + past, 0), P(y0, z0, off / 4), P(y1, z0, off / 2), P(y1, z1, off * 3 / 4), P(y0 - past, z1, off),
    P(y0 - past + s, z1 - s, off),   // second tail (on its other side)
  ];
}

/** A cross-tie as a polyline: a straight leg with a 135° hook at its first end and a 90° hook at the other, both turned the same way (ACI
 *  318-19 25.3.5). P(u, v) = a point of its plane, u along the leg from the middle, v toward the side the hooks turn; the leg is at v = v0.
 *  half = from the middle to the outside of each bend (centre line); end 1 | -1 = which way the 135° end points; tail135, tail90 = the
 *  straight tails; rc = the bend radius. Vertices are where two centre lines meet (as closedTie). */
export function crossTie(P, v0, half, end, tail135, tail90, rc) {
  const e135 = tail135 + rc * Math.tan(67.5 * Math.PI / 180), e90 = tail90 + rc, x135 = end * (half + Math.SQRT2 * rc), s = Math.SQRT1_2;
  return [P(x135 - end * e135 * s, v0 + e135 * s), P(x135, v0), P(-end * half, v0), P(-end * half, v0 + e90)];
}
