/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edge-weld.js — FX.1358: a fillet weld along one edge of a plate, from a distance, over a length. No DOM. Millimeters.
 *
 *   state.edgeWelds = [{ id 'e<n>', on: <plate member id>, edge, from, length (0 = to the end of the edge), size, side 'near'|'far' }]
 *
 * `edge` counts the outer loop of the plate's outline as prep.js does (pts[edge] to pts[edge + 1]); a rectangular plate has the
 * four edges of rectOutline. Because the record names the plate and its edge, the weld goes where the plate goes.
 * Optional in the file: an older build drops the key.
 */
import { arcOf, outlineOf } from './plate.js';
import { toWorld } from './geom.js';

export const MAX_EDGE_WELDS = 5000;
const r1 = (v) => Math.round(v * 10) / 10 + 0;

/** One stored weld from an untrusted value (without its id); null when it is not one. */
export function cleanEdgeWeld(w) {
  if (!w || typeof w !== 'object' || !/^m\d+$/.test(String(w.on))) return null;
  const edge = Number(w.edge), from = Number(w.from || 0), length = Number(w.length || 0), size = Number(w.size);
  if (!Number.isInteger(edge) || edge < 0 || edge > 2000 || !(from >= 0 && from <= 1e5) || !(length >= 0 && length <= 1e5) || !(size >= 1 && size <= 50)) return null;
  return { on: String(w.on), edge, from: r1(from), length: r1(length), size: r1(size), side: w.side === 'far' ? 'far' : 'near' };
}

/** The points [x, y] along one edge of a built plate (arcs in small steps), or null when the plate has no such edge. */
function edgeLine(part, edge) {
  const loop = outlineOf(part).pts;
  if (edge >= loop.length) return null;
  const a = loop[edge], b = loop[(edge + 1) % loop.length], g = arcOf(a, b, a[2] || 0);
  const out = [[a[0], a[1]]];
  if (g) {
    const n = Math.max(2, Math.ceil(Math.abs(g.sweep) / (Math.PI / 36)));
    for (let i = 1; i < n; i++) { const t = g.a0 + g.sweep * i / n; out.push([g.c[0] + g.r * Math.cos(t), g.c[1] + g.r * Math.sin(t)]); }
  }
  out.push([b[0], b[1]]);
  return out;
}
const lengthOf = (line) => line.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);
export const edgeLength = (part, edge) => { const l = edgeLine(part, edge); return l ? lengthOf(l) : 0; };

/**
 * Where a weld lies on its built plate: { pts (world, on the chosen face), length (mm, as it fits), mid } or null when the edge
 * is gone or the weld starts past its end.
 */
export function edgeWeldPath(part, w) {
  const line = part && part.type === 'plate' ? edgeLine(part, w.edge) : null;
  if (!line) return null;
  const total = lengthOf(line);
  const from = w.from, to = w.length > 0 ? Math.min(total, from + w.length) : total;
  if (!(to - from > 0.5)) return null;
  const at = (s) => {
    for (let i = 1; i < line.length; i++) {
      const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (s <= d || i === line.length - 1) { const k = d ? Math.min(1, s / d) : 0; return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k]; }
      s -= d;
    }
    return line[0];
  };
  const flat = [at(from)];
  let s = 0;
  for (let i = 1; i < line.length - 1; i++) { s += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); if (s > from && s < to) flat.push(line[i]); }
  flat.push(at(to));
  const v = (w.side === 'far' ? -1 : 1) * part.profile.t / 2;
  const world = (p) => toWorld(part.frame, p[0], p[1], v, part.voff || 0);
  return { pts: flat.map(world), length: r1(to - from), mid: world(at((from + to) / 2)) };
}

/**
 * The welds of a mirrored plate member: its outline is walked the other way round, so the edge number changes and the distance
 * is counted from the other end. `part` is the plate before the mirror ({ outline?, length, profile }).
 */
export function mirrorEdgeWeld(w, part) {
  const n = outlineOf(part).pts.length, k = part.outline ? 1 : 2;
  const total = edgeLength(part, w.edge);
  const len = w.length > 0 ? Math.min(w.length, total - w.from) : total - w.from;
  return { edge: (((n - k - w.edge) % n) + n) % n, from: r1(Math.max(0, total - w.from - len)), length: w.length > 0 ? r1(len) : (w.from > 0 ? r1(len) : 0) };
}
