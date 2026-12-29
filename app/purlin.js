/* SPDX-License-Identifier: Apache-2.0 */
/**
 * purlin.js — purlin cleats: a purlin that runs over a beam, held by a plate shop-welded to the beam's top and bolted to the
 * purlin's side. No DOM. Millimeters.
 *
 *   purlinCrossings(state, ids) → [{ purlin, support, gap }]   where a tube or channel rests on a beam (ids: only those members)
 *   freeCrossings(state, ids), similarCrossings(state, conn) → those with no cleat yet
 *   buildPurlinCleat(conn, { parts }) → as the other generators of connections.js
 *
 * A connection is { type: 'purlin', purlin, support, params }: the place follows from the two members, so it moves with them.
 * The plate belongs to the beam; the purlin only has holes. It stands on the beam's top flange, square to it on a slope too, flat
 * against the purlin's side: the downhill side, where the purlin leans on it, unless told otherwise (a channel: its back).
 */
import { add, sub, mul, dot, norm, frame, toWorld, voffFor } from './geom.js';
import { getProfile } from './profiles.js';
import { t } from './i18n.js';
import { slotCheck } from './slot.js';
import { enMin, enEdge } from './bolt-limits.js';   // under AISC the finished parts are checked there instead (build.js)

const num = (v) => String(Number(Number(v).toFixed(1)));
const ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;
const REST = 50, FIND = 10;   // held higher than REST over the beam it does not rest on it; offered a cleat only up to FIND (a stair's tread is no purlin)

/** Where P passes over S, both { profile, frame, voff }: { s, k (along each), up, gap, turn } or null. */
function crossing(P, S) {
  const up = S.frame.v[2] >= 0 ? S.frame.v : mul(S.frame.v, -1), den = dot(P.frame.x, S.frame.u);
  if (up[2] < 0.7 || Math.abs(den) < 0.5) return null;                       // a steep beam, or nearly the same way
  const s = dot(sub(S.frame.o, P.frame.o), S.frame.u) / den;
  if (s < -1 || s > P.frame.len + 1) return null;
  const Q = toWorld(P.frame, s, 0, 0, P.voff), rel = sub(Q, S.frame.o), k = dot(rel, S.frame.x);
  if (k < -1 || k > S.frame.len + 1) return null;
  const turn = Math.atan2(-dot(up, P.frame.u), dot(up, P.frame.v)) * 180 / Math.PI, off = turn > 90 ? turn - 180 : turn < -90 ? turn + 180 : turn;   // how far its section is from standing square on the beam
  // measured as if it stood square, so one still to be turned to the slope is found and told so
  const gap = dot(rel, up) - Math.sign(dot(S.frame.v, up)) * S.voff - S.profile.depth / 2 - (Math.abs(off) > 45 ? P.profile.width : P.profile.depth) / 2;
  if (gap < -1.5 || gap > REST) return null;
  return { s, k, Q, up, gap, turn: off };
}

const PURLIN = ['RHS', 'C'], UNDER = ['I', 'RHS', 'C'];

export function purlinCrossings(state, ids = null) {
  const want = ids && new Set(ids), on = [], under = [];
  for (const m of state.members) {
    if (m.type !== 'beam') continue;
    const profile = getProfile(m.profile, state.profiles);
    if (!profile) continue;
    const d = { id: m.id, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth), x0: Math.min(m.start[0], m.end[0]) - 5, x1: Math.max(m.start[0], m.end[0]) + 5, y0: Math.min(m.start[1], m.end[1]) - 5, y1: Math.max(m.start[1], m.end[1]) + 5 };
    if (PURLIN.includes(profile.kind)) on.push(d);
    if (UNDER.includes(profile.kind)) under.push(d);
  }
  const out = [];
  for (const P of on) for (const S of under) {
    if (P === S || P.x0 > S.x1 || P.x1 < S.x0 || P.y0 > S.y1 || P.y1 < S.y0 || (want && !want.has(P.id) && !want.has(S.id))) continue;
    const c = crossing(P, S);
    if (c && c.gap <= FIND) out.push({ purlin: P.id, support: S.id, gap: c.gap });
  }
  return out;
}
const pair = (c) => c.purlin + '|' + c.support;
export function freeCrossings(state, ids = null) {
  const taken = new Set(state.connections.filter((c) => c.type === 'purlin').map(pair));
  return purlinCrossings(state, ids).filter((j) => !taken.has(pair(j)));
}
/** Free crossings of the same two sections as the given cleat's. */
export function similarCrossings(state, conn) {
  const by = new Map(state.members.map((m) => [m.id, m.profile.toUpperCase()])), key = (j) => by.get(j.purlin) + '|' + by.get(j.support), k = key(conn);
  return freeCrossings(state).filter((j) => key(j) === k);
}

export function buildPurlinCleat(conn, ctx) {
  const P = ctx.parts.get(conn.purlin), S = ctx.parts.get(conn.support), p = conn.params;
  if (!P || !S) return { problems: [t('conn.err.part-missing')] };
  const pp = P.profile, sp = S.profile;
  if (!PURLIN.includes(pp.kind)) return { problems: [t('conn.err.pu-kind')] };
  if (!UNDER.includes(sp.kind)) return { problems: [t('conn.err.pu-support')] };
  const c = crossing(P, S);
  if (!c) return { problems: [t('conn.err.pu-off')] };
  if (Math.abs(c.turn) > 2) return { problems: [t('conn.err.pu-turn', { deg: num(Math.abs(c.turn)), rot: num(((((P.m.rotation || 0) + c.turn + 180) % 360) + 360) % 360 - 180) })] };
  const problems = [], tube = pp.kind === 'RHS', x = P.frame.x, up = c.up;
  const down = mul(S.frame.x, S.frame.x[2] > 1e-6 ? -1 : 1);                 // along the beam, downhill
  const w = !tube ? mul(P.frame.u, -1) : mul(P.frame.u, (dot(P.frame.u, down) >= 0 ? 1 : -1) * (p.side ? -1 : 1));
  const base = add(c.Q, mul(up, -(c.gap + pp.depth / 2)));                    // on the beam's top, under the purlin's middle
  const at = (along, out, high) => add(base, add(mul(x, along), add(mul(w, out), mul(up, high))));
  const face = pp.width / 2, rows = Math.max(1, Math.round(p.rows)), cols = Math.max(1, Math.round(p.cols));
  const c0 = at(0, face + p.tp / 2, 0), c1 = at(0, face + p.tp / 2, p.height), f0 = frame(c0, c1, 0);
  const plate = { key: conn.id + '.plate', role: t('conn.role.purlin'), profileName: 'PL' + num(p.tp) + 'x' + num(p.width), material: p.plateGrade || 'A36',
    start: c0, end: c1, rotation: Math.atan2(-dot(w, f0.u), dot(w, f0.v)) * 180 / Math.PI, position: 'middle', attachTo: conn.support };
  const wall = tube ? pp.t : pp.tw, through = tube && p.walls !== 0, grip = p.tp + (through ? pp.b : wall), length = ceil5(grip + p.allowance);
  const slotEdge = p.width / 2 - (cols - 1) / 2 * p.gauge, sl = slotCheck(p.slotPu, p.hole, p.boltD, slotEdge, Math.min(p.height - p.edge - (rows - 1) * p.pitch, p.edge), num);
  for (const q of sl.warn) problems.push(t(...q));
  const holes = [], bolts = [], us = Array.from({ length: cols }, (_, i) => ((cols - 1) / 2 - i) * p.gauge);
  for (let i = 0; i < rows; i++) for (const a of us) {
    const high = p.edge + i * p.pitch;
    holes.push({ target: plate.key, world: at(a, face + p.tp / 2, high), face: 'plate', d: p.hole, ...(sl.run ? { slot: { run: sl.run, dir: x } } : {}) });
    holes.push({ target: conn.purlin, world: at(a, through ? 0 : face - wall / 2, high), face: 'web', d: p.hole, ...(tube && !through ? { wall: w } : {}) });
    bolts.push({ conn: conn.id, d: p.boltD, length, grip, grade: p.grade, head: at(a, face + p.tp, high), axis: mul(w, -1), kind: 'BOLT' });
  }
  // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for the other connections)
  const d0 = p.hole, last = p.edge + (rows - 1) * p.pitch, reach = (cols - 1) / 2 * p.gauge, e2 = p.width / 2 - reach, e1 = Math.min(p.height - last, p.edge - c.gap);
  if (e1 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.e1', { e: num(e1), min: num(1.2 * d0) }));
  if (e2 < enEdge(1.2, p.boltD, d0)) problems.push(t('conn.warn.pu-side', { e: num(e2), min: num(1.2 * d0) }));
  if (rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (cols > 1 && p.gauge - sl.run < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.gauge - sl.run), min: num(2.2 * d0) }));
  const flat = tube ? pp.ro || 0 : pp.tf + (pp.r || 0);                       // the flat of the purlin's side
  if (p.edge - c.gap - d0 / 2 < flat || last - c.gap + d0 / 2 > pp.depth - flat) problems.push(t('conn.warn.pu-flat', { lo: num(flat), hi: num(pp.depth - flat) }));
  if (c.gap > 3) problems.push(t('conn.warn.pu-gap', { gap: num(c.gap) }));
  if (p.width * Math.abs(dot(x, S.frame.u)) > sp.width + 1e-6) problems.push(t('conn.warn.pu-wide', { w: num(p.width), b: num(sp.width) }));
  if (Math.min(c.s, P.frame.len - c.s) < reach + 1.2 * d0) problems.push(t('conn.warn.pu-end', { e: num(Math.max(0, Math.min(c.s, P.frame.len - c.s) - reach)) }));
  return { setbacks: [], plates: [plate], holes, bolts, welds: [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.support, plate.key], length: 2 * p.width, where: t('conn.weld.purlin') }],
    problems: [...new Set(problems)], info: { face: 'top', gap: c.gap, slope: Math.asin(Math.min(1, Math.abs(S.frame.x[2]))) * 180 / Math.PI } };
}
