/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bend.js — a plate bent on a press brake. No DOM. Millimeters, degrees in the model.
 *
 * A rectangular plate member keeps its line from start to end: that is the flat plate, as cut (its length the flat length,
 * measured on the line at mid-thickness). `member.bends = [{ at, angle, r }]`, up to MAX_BENDS, each across the full width:
 *   at     where the bend line is along the flat plate (mm from the start): the middle of the bend
 *   angle  how far the plate past it turns (degrees, 1 to 179, signed): + toward the plate's +v face, − toward its −v face
 *   r      the inside radius (mm, 0 or more); the plate's thickness when left out
 * The flat length of a bend is taken on the plate's mid-thickness (a K factor of 0.5): (r + t/2) × the angle in radians.
 * The first leg stays on the member's line; each bend turns what comes after it about the bend line (parallel to u).
 * Everything is made on the flat plate (holes, NC, weight, cut list); formed() puts a point of the flat plate where it is
 * after bending, for the 3D view, the plans and elevations, and the IFC and USD solids. Clash checks see the flat plate.
 */

export const MAX_BENDS = 8;
const RAD = Math.PI / 180;

/** Untrusted bends, in order along the plate, without those that are not one; the checks that need the plate's size are in check(). */
export function cleanBends(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const b of list.slice(0, MAX_BENDS)) {
    if (!b || typeof b !== 'object') continue;
    const at = Number(b.at), angle = Number(b.angle), own = b.r !== undefined && b.r !== null && b.r !== '', r = Number(b.r);
    if (!Number.isFinite(at) || !Number.isFinite(angle) || Math.abs(angle) < 1 || Math.abs(angle) > 179 || (own && !(r >= 0 && r < Infinity))) continue;
    const k = (v) => Math.round(v * 1000) / 1000;
    out.push({ at: k(at), angle: k(angle), ...(own ? { r: k(r) } : {}) });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Each bend's inside radius: as typed, else the plate's thickness. */
const rOf = (b, t) => (b.r === undefined ? t : b.r);

/** The stretch of flat plate a bend takes: [from, to] along the flat. */
function zoneOf(b, t) {
  const z = (rOf(b, t) + t / 2) * Math.abs(b.angle) * RAD;
  return [b.at - z / 2, b.at + z / 2];
}

/** Do the bends fit a flat plate of length L and thickness t? null, or the reason's key (bend.err.*). */
export function check(bends, L, t) {
  let last = 0;
  for (const b of bends) {
    if (rOf(b, t) > 50 * t) return 'radius';
    const [a, c] = zoneOf(b, t);
    if (a < last + 1e-6 || c > L - 1e-6) return 'room';
    last = c;
  }
  return null;
}

/**
 * The bends of a part, ready to place points: [{ s0, s1, sg, rho, th, P, d, n }] for each bend, P / d / n the neutral point where
 * the bend starts, the direction along and the normal (+v) there, all in the (x, v) plane. off: where the part starts on the
 * member's line (0 for a plate member).
 */
export function layout(bends, t, off = 0) {
  let P = [0, 0], d = [1, 0], n = [0, 1], s = 0;
  const out = [];
  for (const b of bends) {
    const [a, c] = zoneOf(b, t), th = b.angle * RAD, sg = Math.sign(th), rho = rOf(b, t) + t / 2;
    const s0 = a - off, s1 = c - off;
    P = [P[0] + d[0] * (s0 - s), P[1] + d[1] * (s0 - s)];
    const C = [P[0] + n[0] * rho * sg, P[1] + n[1] * rho * sg];
    out.push({ s0, s1, sg, rho, th, P, C, d, n, angle: b.angle, r: rOf(b, t), at: b.at - off });
    const rot = (v) => [Math.cos(th) * v[0] - Math.sin(th) * v[1], Math.sin(th) * v[0] + Math.cos(th) * v[1]];
    P = ((q) => [C[0] + q[0], C[1] + q[1]])(rot([P[0] - C[0], P[1] - C[1]]));
    d = rot(d); n = rot(n); s = s1;
  }
  return { bends: out, end: { P, d, n, s } };
}

/** Turn (x, v) by angle a (rad) the way that takes the direction along toward the normal. */
const turn = (v, a) => [Math.cos(a) * v[0] - Math.sin(a) * v[1], Math.sin(a) * v[0] + Math.cos(a) * v[1]];

/** A point of the flat plate (v across the thickness from its middle, x along the flat) where it is after bending → [v, x]. */
export function formed(L, v, x) {
  const { bends } = L;
  let at = { P: [0, 0], d: [1, 0], n: [0, 1], s: 0 };
  for (const b of bends) {
    if (x <= b.s0) break;
    if (x < b.s1) {   // in the bend: turned about its center by the part of the angle reached
      const a = b.sg * (x - b.s0) / b.rho, q = turn([b.P[0] + b.n[0] * v - b.C[0], b.P[1] + b.n[1] * v - b.C[1]], a);
      return [b.C[1] + q[1], b.C[0] + q[0]];
    }
    const k = layoutAfter(b);
    at = { P: k.P, d: k.d, n: k.n, s: b.s1 };
  }
  const px = at.P[0] + at.d[0] * (x - at.s) + at.n[0] * v, pv = at.P[1] + at.d[1] * (x - at.s) + at.n[1] * v;
  return [pv, px];
}
function layoutAfter(b) {
  const q = turn([b.P[0] - b.C[0], b.P[1] - b.C[1]], b.th);
  return { P: [b.C[0] + q[0], b.C[1] + q[1]], d: turn(b.d, b.th), n: turn(b.n, b.th) };
}

/** How far the plate has turned at flat x (rad, + toward +v). */
export function turnAt(L, x) {
  let a = 0;
  for (const b of L.bends) {
    if (x <= b.s0) break;
    if (x < b.s1) return a + b.sg * (x - b.s0) / b.rho;
    a += b.th;
  }
  return a;
}

/** Stations along the flat plate where the formed solid needs an edge: each bend split in steps of at most 10 degrees. */
function breaks(L) {
  const out = [];
  for (const b of L.bends) {
    const n = Math.max(2, Math.ceil(Math.abs(b.angle) / 10));
    for (let i = 0; i <= n; i++) out.push(b.s0 + (b.s1 - b.s0) * i / n);
  }
  return out;
}

/** The formed plate seen along its bend lines: one closed loop [x, v] (its two faces), the stations from 0 to len. */
export function sideLoop(L, t, len) {
  const xs = [0, ...breaks(L).filter((x) => x > 0 && x < len), len];
  const top = xs.map((x) => formed(L, t / 2, x)), bot = xs.map((x) => formed(L, -t / 2, x)).reverse();
  const loop = [...top, ...bot].map(([v, x]) => [x, v]);
  return loop.filter(([x, v], i) => { const [p, q] = loop[(i || loop.length) - 1]; return Math.hypot(x - p, v - q) > 1e-6; });   // an inside radius of 0: one corner, not ten
}
