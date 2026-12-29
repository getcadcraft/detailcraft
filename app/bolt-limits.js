/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-limits.js — which code's spacing and edge distances a connection's bolts are warned by, and the AISC 360 ones on the finished parts. No DOM. Millimeters.
 * Detailing limits, not a strength check: DetailCraft does not design connections and the designer confirms the values.
 *
 *   boltCode(state, grade, boltClass) → 'aisc' | 'en'   the project's design code (Analysis › Design code) when one is chosen; with none, the bolt:
 *     A325 / A490 → AISC; a strength class (8.8, 10.9: a grade or a check's bolt class) and anything else → EN, as this program always did
 *   underCode(code, fn)            runs a connection's generator with that code in use
 *   enMin(k, d0)                   k · d0, EN 1993-1-8 Table 3.3, for a generator's own spacing warning; under AISC none (boltLimits says it)
 *   enEdge(k, d, d0)               the same for an edge distance; a bolt size with no AISC value here keeps the EN warning
 *   boltLimits(state, built) → [{ ref, text }]   for every bolt held to AISC (ANSI/AISC 360-22):
 *     J3.4              centers at least 2⅔·d apart, and at least d clear between holes or slots
 *     J3.5, Table J3.4M center to an edge of a standard hole (M16, M20, M22, M24, M27, M30; other sizes are not checked here)
 *     J3.6              the nearest edge of a plate or angle at most 12·t, not over 150 mm, from its outer bolts; bolts along a line that joins a
 *                       plate or angle to another part at most 24·t of the thinner, not over 300 mm (painted or not exposed to corrosion)
 *   Not looked at: the additions for oversized and slotted holes (Table J3.5M), weathering steel, the edges a cope or an end cut makes on a
 *   member, anchor rods, rolled and bent parts' edges.
 */
import { toWorld, sub, dot, mul, len } from './geom.js';
import { faceThickness } from './profiles.js';
import { outlineOf, tessellate } from './plate.js';
import { slotEnds } from './slot.js';
import { t } from './i18n.js';

/** ANSI/AISC 360-22 Table J3.4M: bolt diameter (mm) → minimum edge distance (mm). */
const EDGE_M = [[16, 22], [20, 26], [22, 28], [24, 30], [27, 34], [30, 38]];
export const minEdgeAISC = (d) => EDGE_M.find(([m]) => Math.abs(d - m) < 0.1)?.[1] ?? null;

export function boltCode(state, grade, boltClass = '') {
  const code = state?.analysis?.design?.code;
  if (code === 'en') return 'en';
  if (code === 'asce-aisc') return 'aisc';
  return !boltClass && /^\s*(?:ASTM\s*)?A\s?(?:325|490)M?(?!\d)/i.test(String(grade ?? '')) ? 'aisc' : 'en';
}

let cur = 'en';
export function underCode(code, fn) {
  const was = cur;
  cur = code;
  try { return fn(); } finally { cur = was; }
}
export const enMin = (k, d0) => (cur === 'aisc' ? -Infinity : k * d0);
export const enEdge = (k, d, d0) => (cur === 'aisc' && minEdgeAISC(d) !== null ? -Infinity : k * d0);

const TOL = 0.05;
const r1 = (v) => String(Math.round(v * 10) / 10 + 0);

/** A hole in the model: its middle, the way it is drilled and the thickness it goes through. */
function spot(part, h) {
  const p = part.profile, f = part.frame;
  if (h.face === 'plate' || p.kind === 'PL') return { at: toWorld(f, h.x, h.y, 0, part.voff), n: f.v, t: p.t };
  const thick = p.kind === 'CHS' || p.kind === 'RHS' ? p.t : faceThickness(p, h.face);
  if (h.face === 'web') return { at: toWorld(f, h.x, p.kind === 'C' ? -p.bf / 2 + p.tw / 2 : p.kind === 'L' ? -p.b / 2 + p.t / 2 : 0, h.y, part.voff), n: f.u, t: thick };
  return { at: toWorld(f, h.x, h.y, (h.face === 'top' ? 1 : -1) * (p.depth / 2 - thick / 2), part.voff), n: f.v, t: thick };
}

/** How far a point of a segment list's plane is from the segment a → b. */
function segDist(q, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, s = l2 > 0 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(a[0] + s * dx - q[0], a[1] + s * dy - q[1]);
}
/** The free edges a hole on that face can be near, as distances from (x, y): each is a function of the point. */
function edgesOf(part, face) {
  if (part.curve || part.bends) return [];
  const p = part.profile;
  if (p.kind === 'PL') {
    const o = outlineOf(part);
    return [o.pts, ...(o.inner || [])].flatMap((l) => { const q = tessellate(l, 3); return q.map((a, i) => (pt) => segDist(pt, a, q[(i + 1) % q.length])); });
  }
  const out = [(q) => q[0], (q) => part.length - q[0]];   // the two ends
  if (face === 'web') { if (p.kind === 'L') out.push((q) => p.depth / 2 - q[1]); }   // an angle's toe
  else if (['I', 'C', 'L', 'T'].includes(p.kind)) { out.push((q) => p.width / 2 - q[1]); if (p.kind === 'I' || p.kind === 'T') out.push((q) => p.width / 2 + q[1]); }
  return out;
}
/** The clear distance between two holes or slots. */
function clearBetween(a, b) {
  const A = slotEnds(a), B = slotEnds(b);
  return Math.min(segDist(A[0], ...B), segDist(A[1], ...B), segDist(B[0], ...A), segDist(B[1], ...A)) - (a.d + b.d) / 2;
}

export function boltLimits(state, built) {
  const conns = new Map((state.connections || []).map((c) => [c.id, c]));
  const owner = (b) => b.conn || b.stair || '';
  const bolts = new Map();
  for (const b of built.bolts) {
    if (b.kind === 'ANCHORBOLT' || boltCode(state, b.grade, conns.get(b.conn)?.params?.boltClass) !== 'aisc') continue;
    const k = owner(b);
    if (!bolts.has(k)) bolts.set(k, []);
    bolts.get(k).push(b);
  }
  if (!bolts.size) return [];
  const all = [...bolts.values()].flat();
  const through = new Map();   // bolt → the parts it goes through: { part id → thickness }
  const faces = [];            // one part's face: [{ part, h, bolt }]
  for (const part of built.parts) {
    if (!part.holes.length) continue;
    const own = new Map();
    for (const h of part.holes) {
      const s = spot(part, h);
      let best = null, off = h.d / 2 + (h.slot?.run || 0) / 2 + 0.5;
      for (const b of (h.conn ? bolts.get(h.conn) : all) || []) {
        if (Math.abs(dot(b.axis, s.n)) < 0.7) continue;
        const d = sub(s.at, b.head), along = dot(d, b.axis);
        if (along < -40 || along > b.length + 40) continue;
        const o = len(sub(d, mul(b.axis, along)));
        if (o <= off) { off = o; best = b; }
      }
      if (!best) continue;
      if (!own.has(h.face)) own.set(h.face, []);
      own.get(h.face).push({ part, h, bolt: best });
      if (!through.has(best)) through.set(best, new Map());
      through.get(best).set(part.id, Math.min(s.t, through.get(best).get(part.id) ?? Infinity));
    }
    faces.push(...own.values());
  }
  const worst = new Map();   // one line for each kind, connection and part: the worst of its places
  const say = (q, kind, x, key, fills) => {
    const ref = q.bolt.conn || q.part.member || q.bolt.stair || q.part.conn || null, name = q.part.role || q.part.name || q.part.id, k = [kind, ref, name].join('|');
    if (!worst.has(k) || x > worst.get(k).x) worst.set(k, { x, ref, text: t(key, { part: name, ...fills }) });
  };
  const thinnest = (b) => Math.min(...through.get(b).values());
  for (const list of faces) {
    const { part, h: { face } } = list[0], edges = edgesOf(part, face), plate = part.profile.kind === 'PL' || part.profile.kind === 'L';
    for (let i = 0; i < list.length; i++) {
      const q = list[i], d = q.bolt.d, pt = [q.h.x, q.h.y];
      for (let j = i + 1; j < list.length; j++) {   // J3.4
        const o = list[j];
        if (o.bolt === q.bolt) continue;
        const s = Math.hypot(q.h.x - o.h.x, q.h.y - o.h.y), most = Math.max(d, o.bolt.d), min = 8 * most / 3;
        if (s < min - TOL) say(q, 'space', 1e4 + min - s, 'conn.warn.aisc-space', { s: r1(s), min: r1(min) });
        else if (s < min + most + (q.h.slot?.run || 0) + (o.h.slot?.run || 0)) { const clear = clearBetween(q.h, o.h); if (clear < most - TOL) say(q, 'space', most - clear, 'conn.warn.aisc-clear', { s: r1(clear), min: r1(most) }); }
      }
      if (!edges.length) continue;
      let near = Infinity, edge = null;
      for (const g of edges) { const e = g(pt); if (e < near) { near = e; edge = g; } }
      const min = minEdgeAISC(d);
      if (min !== null && near < min - TOL) say(q, 'edge', min - near, 'conn.warn.aisc-edge', { e: r1(Math.max(0, near)), min: r1(min) });
      const th = through.get(q.bolt).get(part.id), max = Math.min(12 * th, 150);   // J3.6, of the bolts that have no other between them and that edge
      if (plate && near > max + TOL && !list.some((o) => o !== q && edge([o.h.x, o.h.y]) < near - 1)) say(q, 'edge-max', near - max, 'conn.warn.aisc-edge-max', { e: r1(near), max: r1(max), t: r1(th) });
    }
    if (!plate) continue;
    // J3.6 along a line: the line runs the way it has more bolts
    const joins = list.filter((q) => through.get(q.bolt).size > 1), groups = new Map();
    for (const q of joins) { const k = owner(q.bolt); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
    for (const group of groups.values()) {
      const lines = (across, along) => { const m = new Map(); for (const q of group) { const k = Math.round(q.h[across]); if (!m.has(k)) m.set(k, []); m.get(k).push(q); } return [...m.values()].map((l) => l.sort((a, b) => a.h[along] - b.h[along])); };
      const xs = lines('y', 'x'), ys = lines('x', 'y'), most = (l) => Math.max(...l.map((q) => q.length)), long = most(xs) >= most(ys) ? 'x' : 'y';
      for (const l of long === 'x' ? xs : ys) for (let i = 1; i < l.length; i++) {
        const a = through.get(l[i - 1].bolt), b = through.get(l[i].bolt);
        if (![...a.keys()].some((id) => id !== part.id && b.has(id))) continue;   // the same two parts
        const s = l[i].h[long] - l[i - 1].h[long], th = Math.min(thinnest(l[i].bolt), thinnest(l[i - 1].bolt)), max = Math.min(24 * th, 300);
        if (s > max + TOL) say(l[i], 'space-max', s - max, 'conn.warn.aisc-space-max', { s: r1(s), max: r1(max), t: r1(th) });
      }
    }
  }
  return [...worst.values()].map(({ ref, text }) => ({ ref, text }));
}
