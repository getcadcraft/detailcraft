/* SPDX-License-Identifier: Apache-2.0 */
/**
 * solidview.js — a close view of a few parts with hidden lines removed, for detail drawings. No DOM. Millimeters.
 *
 *   partSolid(part) / boltSolids(bolt) → solids      from the built model (build.js)
 *   viewOf(solids, { o, R, U, N, win, near }) → { lines: [[a, b]], cut: [[a, b]], breaks: [[a, b]] }
 *     o        the point of the model at (0, 0) of the view; R right, U up, N toward the eye (R × U = N)
 *     win      [x0, x1, y0, y1], what the view shows, mm from o
 *     near     cutting plane, mm from o along N: what stands in front is taken away, and what it cuts goes in `cut`
 *     step     how far apart an edge is tried for something in front of it, mm (a whole member at 1:50 needs no 5 mm)
 *     lines    the edges that can be seen, [x, y] in the view; breaks: where the window cuts a member short
 *
 * A solid is an extrusion: a ring (and its holes) at one end, the same ring at the other, joined by plane faces. An edge is
 * sampled along its length and each change from seen to hidden is then found by halving, so it ends where it should within
 * a hundredth of a millimeter on paper. Meant for a connection at a time, not for a whole building.
 */
import { add, sub, mul, dot, cross, norm, toWorld, endX } from './geom.js';
import { worldLoops } from './plate.js';
import { rolledPoint, stations } from './curve.js';   // a member rolled to an arc
import { slotDir, slotRing } from './slot.js';
import { copeDepthAt, copeSloped } from './cope.js';

const face = (loops) => {
  const l = loops[0];
  let n = [0, 0, 0];
  for (let i = 1; i + 1 < l.length; i++) n = add(n, cross(sub(l[i], l[0]), sub(l[i + 1], l[0])));
  n = norm(n);
  return { loops, n, d: dot(n, l[0]) };
};

/** Rings a[k][i] → b[k][i] (k = 0 the outline, then its holes) as a solid: faces and edges. `round`: its sides are one curved face. */
export function extrude(a, b, { round = false, ...info } = {}) {
  const ends = [face(a), face(b)], faces = [...ends], edges = [];
  a.forEach((ring, k) => {
    const to = b[k], n = ring.length;
    const sides = ring.map((p, i) => face([[p, ring[(i + 1) % n], to[(i + 1) % n], to[i]]]));
    faces.push(...sides);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, before = sides[(i + n - 1) % n], after = sides[i];
      edges.push({ a: ring[i], b: ring[j], f: [ends[0], after], sharp: true }, { a: to[i], b: to[j], f: [ends[1], after], sharp: true },
        { a: ring[i], b: to[i], f: [before, after], sharp: !round && Math.abs(dot(before.n, after.n)) < 0.9 });
    }
  });
  return { faces, edges, ends, ...info };
}

function prism(c, axis, h, r, n, info) {
  const z = norm(axis), e1 = norm(cross(z, Math.abs(z[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), e2 = cross(z, e1);
  const ring = (p) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) * 2 * Math.PI / n; return add(p, add(mul(e1, r * Math.cos(t)), mul(e2, r * Math.sin(t)))); });
  return extrude([ring(c)], [ring(add(c, mul(z, h)))], { round: n > 8, ...info });
}

/** A ring cut by a level line: what is under v = at (keep -1) or over it (keep 1). */
function keepSide(ring, at, keep) {
  const out = [], inn = (p) => (p[1] - at) * keep >= 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (inn(a)) out.push(a);
    if (inn(a) !== inn(b)) out.push([a[0] + (b[0] - a[0]) * (at - a[1]) / (b[1] - a[1]), at]);
  });
  return out;
}
/** A member with copes: its whole section between them, and what each cope leaves of it out to the end. */
function copedSolid(part, copes) {
  const L = part.length, h = part.profile.depth / 2, ring = part.profile.loops[0], at = (x, r) => [r.map(([u, v]) => toWorld(part.frame, x, u, v, part.voff || 0))];
  const faces = [], edges = [], ends = [];
  const stops = (end) => [...new Set(copes.filter((c) => c.end === end).map((c) => Math.min(c.length, L / 2)))].sort((a, b) => a - b);
  // pieces from the start to the end: [x0, x1, ring]; copes of two lengths at one end make two steps
  const left = stops('start'), right = stops('end'), xs = [0, ...left, ...right.map((l) => L - l).reverse(), L];
  const cutV = (c, x) => (c.side === 'top' ? h : -h) - (c.side === 'top' ? 1 : -1) * copeDepthAt(c, c.end === 'start' ? x : L - x);   // a cut at an angle: where it is at x
  const inCope = (c, x) => (c.end === 'start' ? x < c.length : x > L - c.length);
  const rings = xs.slice(1).map((x1, i) => {
    const mid = (xs[i] + x1) / 2;
    return copes.reduce((r, c) => (inCope(c, mid) ? keepSide(r, cutV(c, mid), c.side === 'top' ? -1 : 1) : r), ring);
  });
  // each piece's ring at its two ends: a sloped cut's points slid to where the cut is there
  const slid = (r, i, x) => { const mid = (xs[i] + xs[i + 1]) / 2; let q = r; for (const c of copes) if (copeSloped(c) && inCope(c, mid)) { const v0 = cutV(c, mid), v1 = cutV(c, x); q = q.map((p) => (Math.abs(p[1] - v0) < 1e-6 ? [p[0], v1] : p)); } return q; };
  const onRing = (p, r) => r.some((a, i) => { const b = r[(i + 1) % r.length], d = [b[0] - a[0], b[1] - a[1]], q = Math.hypot(...d) || 1, k = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / q; return k > -0.01 && k < q + 0.01 && Math.abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) / q < 0.01; });
  rings.forEach((r, i) => {
    if (r.length < 3) return;
    const s = extrude(at(xs[i], slid(r, i, xs[i])), at(xs[i + 1], slid(r, i, xs[i + 1]))), n = r.length;
    faces.push(...s.faces);
    ends.push(...s.ends);   // every step: its farthest points are among them
    s.edges.forEach((e, k) => {   // three edges a side: at its start, at its end, along it; where two pieces meet, a side that goes on has no edge
      const j = k % 3, side = Math.floor(k / 3), next = j === 0 ? rings[i - 1] : j === 1 ? rings[i + 1] : null, a = r[side], b = r[(side + 1) % n];
      if (next && onRing([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], next)) return;
      edges.push(e);
    });
  });
  return { faces, edges, ends, part };
}

/** A part as a solid: a plate with its outline and holes, a member with its section and cut ends (copes of a one-ring section are cut out). */
export function partSolid(part) {
  if (part.curve) return rolledSolid(part);
  if (part.profile.kind === 'PL') {
    const t = part.profile.t / 2;
    const holes = part.holes.filter((h) => h.face === 'plate').map((h) => (v) => (h.slot ? slotRing([h.x, h.y], h.d / 2, h.slot.run / 2, slotDir(h)) : Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return [h.x + h.d / 2 * Math.cos(a), h.y + h.d / 2 * Math.sin(a)]; })).map(([x, y]) => toWorld(part.frame, x, y, v, part.voff || 0)));
    return extrude([...worldLoops(part, -t), ...holes.map((h) => h(-t))], [...worldLoops(part, t), ...holes.map((h) => h(t))], { part, plate: true });
  }
  const copes = (part.cuts || []).filter((c) => c.kind === 'cope' && c.length > 0);
  if (copes.length && part.profile.loops.length === 1 && !part.endCuts) return copedSolid(part, copes);
  const end = (e) => part.profile.loops.map((l) => l.map(([u, v]) => toWorld(part.frame, endX(part, e, u, v), u, v, part.voff || 0)));
  return extrude(end('start'), end('end'), { part });
}

/**
 * A rolled member (curve.js): its section carried through stations along it, a piece of plane faces between each two. The pieces' rings
 * are edges only at the part's two ends; along it, the edges where the faces turn sharply.
 */
function rolledSolid(part) {
  const xs = stations(part.curve, 0, part.length), last = xs.length - 2, faces = [], edges = [];
  const ring = (x) => part.profile.loops.map((l) => l.map(([u, v]) => rolledPoint(part, x, u, v)));
  for (let i = 0; i <= last; i++) {
    const s = extrude(ring(xs[i]), ring(xs[i + 1]));   // its faces: the two ends, then the sides; its edges: at the start, at the end and along, for each side
    faces.push(...s.faces.slice(2), ...(i === 0 ? [s.faces[0]] : []), ...(i === last ? [s.faces[1]] : []));
    s.edges.forEach((e, k) => { if (k % 3 === 0 ? i === 0 : k % 3 === 1 ? i === last : e.sharp) edges.push(e); });
  }
  return { faces, edges, part };
}

/** A bolt through its grip: head, shank and nut (a hexagon 1.6 d across its flats), drawn at their usual size, not a standard's. */
export function boltSolids(b) {
  const z = norm(b.axis), r = 0.8 * b.d / Math.cos(Math.PI / 6), info = { bolt: b };
  return [prism(b.head, mul(z, -1), 0.62 * b.d, r, 6, info), prism(b.head, z, b.length, b.d / 2, 16, info), prism(add(b.head, mul(z, b.grip)), z, 0.9 * b.d, r, 6, info)];
}

const inside = (x, y, loops) => {
  let r = false;
  for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) r = !r;
  return r;
};
/** The part of a → b inside the window: [t0, t1] or null. */
function within(a, b, [x0, x1, y0, y1]) {
  let s = 0, e = 1;
  for (const [k, lo, hi] of [[0, x0, x1], [1, y0, y1]]) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (a[k] < lo || a[k] > hi) return null; continue; }
    const p = (lo - a[k]) / d, q = (hi - a[k]) / d;
    s = Math.max(s, Math.min(p, q)); e = Math.min(e, Math.max(p, q));
  }
  return e - s > 1e-9 ? [s, e] : null;
}
const at = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** Lines on paper (the depth is dropped), those that lie on each other made one: a box's back edge behind its front one. */
function merge(lines) {
  const by = new Map();
  for (const [p, q] of lines) {
    let d = [q[0] - p[0], q[1] - p[1]];
    const L = Math.hypot(...d);
    if (L < 1e-6) continue;
    d = d.map((v) => v / L);
    if (d[0] < -1e-6 || (Math.abs(d[0]) <= 1e-6 && d[1] < 0)) d = d.map((v) => -v);
    const off = d[0] * p[1] - d[1] * p[0], k = [d[0], d[1]].map((v) => Math.round(v * 2000) + 0).join() + '|' + Math.round(off * 5), s = [p, q].map((c) => c[0] * d[0] + c[1] * d[1]).sort((a, b) => a - b);
    if (!by.has(k)) by.set(k, { d, off, runs: [] });
    by.get(k).runs.push(s);
  }
  const out = [];
  for (const { d, off, runs } of by.values()) {
    const at = (s) => [d[0] * s - d[1] * off, d[1] * s + d[0] * off];
    let run = null;
    for (const s of runs.sort((a, b) => a[0] - b[0])) { if (run && s[0] <= run[1] + 0.05) run[1] = Math.max(run[1], s[1]); else { if (run) out.push(run.map(at)); run = [...s]; } }
    if (run) out.push(run.map(at));
  }
  return out;
}

export function viewOf(solids, { o, R, U, N, win, near = Infinity, step = 5 }) {
  const P = (p) => { const q = sub(p, o); return [dot(q, R), dot(q, U), dot(q, N)]; };
  const lines = [], cut = [], breaks = [];
  const list = solids.map((s) => {
    const faces = new Map(s.faces.map((f) => {
      const loops = f.loops.map((l) => l.map(P)), n = [dot(f.n, R), dot(f.n, U), dot(f.n, N)], c = (k) => loops[0].map((p) => p[k]);
      return [f, { loops, n, d: f.d - dot(f.n, o), x0: Math.min(...c(0)), x1: Math.max(...c(0)), y0: Math.min(...c(1)), y1: Math.max(...c(1)), z0: Math.min(...c(2)), z1: Math.max(...c(2)) }];
    }));
    return { s, faces };
  });
  const covers = list.flatMap((q) => [...q.faces.values()]).filter((f) => Math.abs(f.n[2]) > 0.02 && f.x1 > win[0] && f.x0 < win[1] && f.y1 > win[2] && f.y0 < win[3]);
  const covered = (x, y, z) => covers.some((f) => {
    if (f.z1 < z || x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) return false;
    const d = (f.d - f.n[0] * x - f.n[1] * y) / f.n[2];
    return d > z + 0.5 && d < near - 1e-6 && inside(x, y, f.loops);
  });
  const trace = (a, b, out) => {
    const t = within(a, b, win);
    if (!t) return;
    let [s0, s1] = t;
    if (a[2] > near - 1e-6 && b[2] > near - 1e-6) return;
    if (a[2] > near || b[2] > near) { const k = (near - a[2]) / (b[2] - a[2]); if (a[2] > near) s0 = Math.max(s0, k); else s1 = Math.min(s1, k); }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), long = L * (s1 - s0);
    if (long < 0.5) return;
    const nx = -(b[1] - a[1]) / L * 0.25, ny = (b[0] - a[0]) / L * 0.25;   // seen when either side of the line is
    const seen = (k) => { const q = at(a, b, k); return !covered(q[0] + nx, q[1] + ny, q[2]) || !covered(q[0] - nx, q[1] - ny, q[2]); };
    const n = Math.max(2, Math.ceil(long / step));
    let from = null, was = null, k0 = s0;
    for (let i = 0; i < n; i++) {
      const k = s0 + (s1 - s0) * (i + 0.5) / n, now = seen(k);
      if (was === null) { if (now) from = s0; }
      else if (now !== was) {
        let p = k0, q = k;
        for (let j = 0; j < 8; j++) { const m = (p + q) / 2; if (seen(m) === was) p = m; else q = m; }
        if (now) from = q; else { out.push([at(a, b, from), at(a, b, p)]); from = null; }
      }
      was = now; k0 = k;
    }
    if (from !== null) out.push([at(a, b, from), at(a, b, s1)]);
  };
  for (const { s, faces } of list) {
    const own = [], ownCut = [];
    for (const e of s.edges) {
      const [f, g] = e.f.map((q) => faces.get(q).n[2]);
      if (!e.sharp && (f > 1e-6) === (g > 1e-6)) continue;   // a smooth edge shows only as an outline
      trace(P(e.a), P(e.b), own);
    }
    const fs = [...faces.values()];
    if (fs.some((f) => f.z1 > near) && fs.some((f) => f.z0 < near)) for (const f of fs) {
      if (Math.abs(f.n[2]) > 0.9999) continue;
      const X = [];
      for (const l of f.loops) l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if ((a[2] > near) !== (b[2] > near)) X.push(at(a, b, (near - a[2]) / (b[2] - a[2]))); });
      X.sort((p, q) => (q[0] - p[0]) * f.n[1] + (p[1] - q[1]) * f.n[0]);
      for (let i = 0; i + 1 < X.length; i += 2) { const t = within(X[i], X[i + 1], win); if (t) ownCut.push([at(X[i], X[i + 1], t[0]), at(X[i], X[i + 1], t[1])]); }
    }
    lines.push(...own); cut.push(...ownCut);
    if (!s.part || s.plate) continue;
    const ext = [Math.min(...fs.map((f) => f.x0)), Math.max(...fs.map((f) => f.x1)), Math.min(...fs.map((f) => f.y0)), Math.max(...fs.map((f) => f.y1))];
    [0, 1, 2, 3].forEach((i) => {
      if (i % 2 ? ext[i] < win[i] + 1 : ext[i] > win[i] - 1) return;
      const k = i < 2 ? 0 : 1, on = [...own, ...ownCut].flat().filter((p) => Math.abs(p[k] - win[i]) < 0.5).map((p) => p[1 - k]);
      if (on.length < 2) return;
      const lo = Math.min(...on), hi = Math.max(...on);
      if (hi - lo > 8) breaks.push(k ? [[lo, win[i]], [hi, win[i]]] : [[win[i], lo], [win[i], hi]]);
    });
  }
  return { lines: merge(lines), cut: merge(cut), breaks };
}
