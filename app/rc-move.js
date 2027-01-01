/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-move.js — concrete beams, columns, slabs and walls in Move, Copy, Array and Rotate in plan (transform.js). No DOM. Millimeters, degrees.
 *
 *   whoGoes(state, refs, xf) → { go, stay }   concrete stays when xf would tip it, and when xf is a mirror: its bars would be counted from the wrong side. A bar placed on it by hand stays with it
 *   movedRc(el, xf, turn)    → the fields of the element that change, for updateRc; turn: degrees in plan, or null. What is measured along it (openings, bars, laps, a dapped end) goes with it by itself
 *   rcLines(el)  rcPoints(el)   what is drawn while it is dragged, and its own points, which snap onto the grid
 */
import { applyPt, cleanPt, norm360 } from './transform.js';

const R = Math.PI / 180;
const HAIR = 4e-6;   // mm: more than the rounding of a turned wall can take off its length

export function whoGoes(state, refs, xf) {
  if (xf.kind === 'move' || xf.kind === 'rotate' || (xf.kind === 'rotate3' && Math.abs(Math.abs(xf.axis[2]) - 1) <= 1e-9)) return { go: refs, stay: [] };
  const rc = new Set(refs.filter((r) => r.kind === 'rc').map((r) => r.id)), on = new Set((state.rc?.placed || []).filter((b) => rc.has(b.host)).map((b) => b.id));
  const stays = (r) => r.kind === 'rc' || (r.kind === 'rchand' && on.has(r.id));
  return { go: refs.filter((r) => !stays(r)), stay: refs.filter(stays) };
}

export function movedRc(el, xf, turn) {
  const p = (q) => cleanPt(applyPt(xf, q)), rot = turn === null ? {} : { rot: norm360((Number(el.rot) || 0) + turn) };
  if (el.kind === 'beam') return { a: p(el.a), b: p(el.b) };
  if (el.kind === 'slab') { const [x, y, z] = p([el.x, el.y, el.z]); return { x, y, z, ...rot }; }
  if (el.kind === 'column') { const [x, y, z0] = p([el.x, el.y, el.z0]); return { x, y, z0, z1: p([el.x, el.y, el.z1])[2], ...rot }; }
  const [ax, ay, z0] = p([...el.a, el.z0]), [bx, by, z1] = p([...el.b, el.z1]), a = [ax, ay], b = [bx, by];
  // an opening may reach right to the cover: a wall that came out a hair shorter would be refused for it
  const long = Math.hypot(el.b[0] - el.a[0], el.b[1] - el.a[1]), now = Math.hypot(bx - ax, by - ay);
  return { a, b: now < long ? b.map((v, i) => v + (v - a[i]) / now * HAIR) : b, z0, z1 };
}

/** The corners of a column's section or a slab, in plan, at height z. */
function corners(el, l, b, z) {
  const a = (Number(el.rot) || 0) * R, c = Math.cos(a), s = Math.sin(a);
  return [[-l, -b], [l, -b], [l, b], [-l, b]].map(([x, y]) => [el.x + (c * x - s * y) / 2, el.y + (s * x + c * y) / 2, z]);
}
const wallCorners = (el) => [[...el.a, el.z0], [...el.b, el.z0], [...el.b, el.z1], [...el.a, el.z1]];
const round = (q) => q.map((p, i) => [p, q[(i + 1) % q.length]]);

export function rcLines(el) {
  if (el.kind === 'beam') return [[el.a, el.b]];
  if (el.kind === 'slab') return round(corners(el, el.L, el.B, el.z));
  if (el.kind === 'wall') return round(wallCorners(el));
  return [[[el.x, el.y, el.z0], [el.x, el.y, el.z1]], ...[el.z0, el.z1].flatMap((z) => round(corners(el, el.w, el.d, z)))];
}
export function rcPoints(el) {
  if (el.kind === 'beam') return [el.a, el.b];
  if (el.kind === 'column') return [[el.x, el.y, el.z0], [el.x, el.y, el.z1]];
  return el.kind === 'slab' ? corners(el, el.L, el.B, el.z) : wallCorners(el);
}
