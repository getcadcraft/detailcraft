/* SPDX-License-Identifier: Apache-2.0 */
/**
 * field-details.js — the connections made on site, one of each kind, for the erection drawings. No DOM. Millimeters.
 *
 *   fieldTypes(state, built, marks) → [{ type, conn, count, places: [{ a, b, n }], o, main, side, solids, bolts, plates, fieldWelds, shopWelds }]
 *     like connections are one type: the same parts, bolts and plates in the same places seen from the joint
 *     main, side  the two views { R, U, N, near, win } for solidview.js; side is null when one view says it all
 *     shopWelds   the shop welds a moment connection hangs on, shown with it
 *     places      which marks they join and how many times
 *
 * Joints made with bolts put in one by one (loose-joints.js) count as connections of the type 'bolted'.
 * The base plates have their own sheet (the anchor bolt plan) and are not repeated here.
 */
import { add, sub, mul, dot, cross, norm, len, toWorld } from './geom.js';
import { partSolid, boltSolids } from './solidview.js';
import { looseJoints } from './loose-joints.js';
import { membersOf, isBeamEnd, connKind } from './connections.js';
import { worldCorners } from './plate.js';

const Z = [0, 0, 1];
const flat = (v, n) => norm(sub(v, mul(n, dot(v, n))));   // v made square to n

/** Where a connection's bolts are (their middle), else its plates. */
function middle(bolts, plates) {
  const pts = bolts.length ? bolts.map((b) => add(b.head, mul(b.axis, b.grip / 2))) : plates.map((p) => mul(add(p.start, p.end), 0.5));
  return mul(pts.reduce(add, [0, 0, 0]), 1 / pts.length);
}

/** The main view: both members' axes in the sheet's plane, the member that is carried to the right, up is up. */
function mainView(c, parts, plates, o, bolts) {
  const away = (p) => norm(sub(mul(add(p.start, p.end), 0.5), o));
  if (isBeamEnd(c)) { const R = flat(away(parts[0].type === 'column' || parts[0].id === c.column ? parts[1] : parts[0]), Z); return { R, U: Z, N: cross(R, Z) }; }
  if (c.type === 'purlin') { const R = flat(mul(bolts[0].axis, -1), Z); return { R, U: Z, N: cross(R, Z) }; }   // along the purlin, its plate to the right
  // bolts put in one by one: a brace or a splice with its bolts end on, else as a beam's end
  const bolted = c.type === 'bolted' ? mostly(bolts) : null, last = parts[parts.length - 1], R0 = sub(away(last), mul(Z, away(last)[2]));
  if (bolted && len(R0) > 0.3 && (Math.abs(bolted[2]) > 0.9 || !(last.type === 'brace' || parts.length === 2 && Math.abs(dot(parts[0].frame.x, last.frame.x)) > 0.98))) { const R = norm(R0); return { R, U: Z, N: cross(R, Z) }; }
  const a = parts[0].frame.x, b = parts[1].frame.x;
  let N = bolted ? bolted : c.type === 'gusset' ? plates[0].frame.v : c.type === 'splice' ? parts[0].frame.u : norm(cross(a, b));
  if (!(len(N) > 0.5)) N = parts[0].frame.u;
  const tube = c.type === 'gusset' && c.params.tube === 1 && bolts.length;
  if (tube) N = bolts[0].axis;   // a tube's plate is smaller than the gusset: seen from its own side, or the gusset hides it
  let U = Math.abs(N[2]) < 0.9 ? flat(Z, N) : flat(c.type === 'splice' ? parts[0].frame.v : away(parts[1]), N);
  if (Math.abs(N[2]) >= 0.9 && N[2] < 0) N = mul(N, -1);
  let R = cross(U, N);
  if (dot(away(c.type === 'splice' ? parts[1] : parts.find((p) => p.id === c.brace) || parts[1]), R) < -1e-6 && Math.abs(N[2]) < 0.9 && !tube) { N = mul(N, -1); R = cross(U, N); }
  return { R, U, N };
}

const LIKE = 6;   // mm: bolts put in one by one, or read from another program's file, are seldom in the same place to the millimeter
/**
 * The kind of a joint of loose bolts: the same sections, plates and bolts, with the bolts as far from each other, from the members'
 * lines and from the plates, within LIKE (angles within 2°). A joint and its opposite hand are one kind.
 */
function alike(seen, c, o) {
  const id = JSON.stringify([c.parts.map((p) => [p.type, p.profileName]), c.plates.map((p) => [p.profileName, p.material].join()).sort(), c.bolts.map((b) => [b.d, b.length, b.grade].join()).sort()]);
  const sorted = (a) => a.sort((x, y) => x - y), ends = c.bolts.map((b) => add(b.head, mul(b.axis, b.grip / 2)));
  const nums = [...sorted(ends.flatMap((p, i) => ends.slice(i + 1).map((q) => len(sub(p, q))))),
    ...c.parts.flatMap((p) => { const q = sub(o, p.frame.o); return [Math.abs(dot(q, p.frame.u)), Math.abs(dot(q, p.frame.v) - (p.voff || 0)), deg(dot(p.frame.x, mostly(c.bolts))), deg(p.frame.x[2]), ...c.parts.map((r) => deg(dot(p.frame.x, r.frame.x)))]; }),
    ...sorted(c.plates.map((p) => len(sub(mul(add(p.start, p.end), 0.5), o)))), ...sorted(c.plates.map((p) => p.length))];
  const i = seen.findIndex((k) => k.id === id && k.nums.length === nums.length && k.nums.every((v, j) => Math.abs(v - nums[j]) <= LIKE));
  return 'bolted ' + (i >= 0 ? i : seen.push({ id, nums }) - 1);
}
const deg = (c) => Math.acos(Math.min(1, Math.abs(c))) * 180 / Math.PI * LIKE / 2;

/** The way most of the bolts point (either sense of a line counts the same). */
function mostly(bolts) {
  const by = [];
  for (const b of bolts) { const q = by.find((x) => Math.abs(dot(x.a, b.axis)) > 0.99); if (q) q.n++; else by.push({ a: norm(b.axis), n: 1 }); }
  return by.sort((p, q) => q.n - p.n)[0].a;
}

const round = (v, t = 1) => Math.round(v / t) * t + 0;

export function fieldTypes(state, built, marks) {
  const by = new Map(), seen = [];
  for (const c of [...state.connections, ...looseJoints(built, marks)]) {
    if (c.type === 'baseplate') continue;
    let parts = c.parts || membersOf(c).map((id) => built.byId.get(id)), plates = c.plates || built.parts.filter((p) => p.conn === c.id);
    const host = c.type === 'gusset' && c.params.tube === 1 && parts[0]?.type === 'plate' && built.byId.get(parts[0].attachTo);   // on a gusset that is a part of its own: shown with what carries it
    if (host) { plates = [parts[0], ...plates]; parts = [host, parts[1]]; }
    const bolts = c.bolts || built.bolts.filter((b) => b.conn === c.id || b.also === c.id);
    if (parts.some((p) => !p) || (!bolts.length && !plates.length)) continue;
    // a weld between two assemblies is made on site
    const fieldWelds = built.welds.filter((w) => w.conn === c.id && new Set(w.between.map((id) => marks.asmOf.get(id))).size > 1);
    if (!bolts.length && !fieldWelds.length) continue;
    const shopWelds = built.welds.filter((w) => w.moment && w.conn === c.id);
    const o = middle(bolts, plates), main = mainView(c, parts, plates, o, bolts), { R, U, N } = main;
    const loc = (p) => { const q = sub(p, o); return [dot(q, R), dot(q, U), dot(q, N)]; };
    const key = c.type === 'bolted' ? alike(seen, c, o) : JSON.stringify([c.type, parts.map((p) => [p.profileName, ...[p.frame.x, p.frame.u].map((v) => [R, U, N].map((e) => round(Math.abs(dot(v, e)), 0.02))), loc(p.frame.o).map((v, i) => (Math.abs(dot(p.frame.x, [R, U, N][i])) > 0.02 ? 0 : round(v)))]),
      plates.map((p) => [p.profileName, p.material, ...worldCorners(p).map((q) => loc(q).map((v) => round(v, 2)).join()).sort()]),
      bolts.map((b) => [b.d, b.length, b.grade, ...loc(b.head).map((v) => round(v, 2))].join()).sort(), fieldWelds.map((w) => w.size), ...(shopWelds.length ? [shopWelds.map((w) => [w.kind, w.size, w.groove || 0])] : [])]);
    const ab = parts.map((p) => marks.asmMark.get(marks.asmOf.get(p.id)) || marks.partMark.get(p.id) || ''), place = ab.join('|');
    if (!by.has(key)) by.set(key, { type: connKind(c), conn: c, count: 0, at: new Map(), spots: [], o, main, parts, plates, bolts, fieldWelds, shopWelds, loc });
    const g = by.get(key);
    g.count++; g.at.set(place, (g.at.get(place) || 0) + 1); g.spots.push(o);
  }
  const order = ['moment', 'endplate', 'sheartab', 'clipangle', 'purlin', 'splice', 'mitre', 'gusset', 'bolted'];
  return [...by.values()].sort((p, q) => order.indexOf(p.type) - order.indexOf(q.type) || q.count - p.count).map((g) => finish(g, built));
}

/** The windows of the two views and the solids to draw. */
function finish(g, built) {
  const { o, main, parts, plates, bolts, conn } = g;
  const solids = [...parts.map(partSolid), ...plates.map(partSolid), ...bolts.flatMap(boltSolids)];
  const joint = [...plates.flatMap(worldCorners), ...bolts.flatMap((b) => [b.head, add(b.head, mul(b.axis, b.length))])], pts = [...joint];
  const deep = Math.max(...parts.map((p) => Math.max(p.profile.depth, p.profile.width)));
  // each member's section where the joint is, so its whole depth shows
  for (const p of parts) { const x = Math.max(0, Math.min(p.length, dot(sub(o, p.frame.o), p.frame.x))); for (const u of [-1, 1]) for (const v of [-1, 1]) pts.push(toWorld(p.frame, x, u * p.profile.width / 2, v * p.profile.depth / 2, p.voff || 0)); }
  const win = (v) => { const q = pts.map((p) => sub(p, o)), x = q.map((p) => dot(p, v.R)), y = q.map((p) => dot(p, v.U)), m = conn.type === 'splice' ? 60 : Math.max(60, 0.3 * deep); return [Math.min(...x) - m, Math.max(...x) + m, Math.min(...y) - m, Math.max(...y) + m]; };
  let side = null;
  const { R, U, N } = main;
  if (conn.type === 'endplate' || conn.type === 'mitre') {
    // from the member, just outside the plate: the plate with its bolts, the member in section
    const out = Math.max(...bolts.flatMap((b) => [dot(sub(b.head, o), R), dot(sub(add(b.head, mul(b.axis, b.length)), o), R)]));
    if (conn.type === 'endplate') side = { R: mul(N, -1), U, N: R, near: out + 25, cut: true };
  } else if (conn.type === 'sheartab' || conn.type === 'clipangle') side = { R, U: mul(N, -1), N: U, near: bolts.length ? Math.max(...bolts.map((b) => b.d)) : conn.params.boltD, cut: true };   // just over the middle of the bolts (a joint all welded has none)
  else if (conn.type === 'splice') side = { R, U: mul(N, -1), N: U, near: Infinity, cut: false };
  else if (conn.type === 'bolted' || conn.type === 'purlin') {
    const a = mostly(bolts), along = (v) => Math.max(...bolts.flatMap((b) => [dot(sub(b.head, o), v), dot(sub(add(b.head, mul(b.axis, b.length)), o), v)]));
    if (Math.abs(dot(a, R)) > 0.7) side = { R: mul(N, -1), U, N: R, near: along(R) + 25, cut: true };
    else if (Math.abs(dot(a, U)) > 0.7) side = { R, U: mul(N, -1), N: U, near: along(U) + 25, cut: false };
    else side = { R, U: mul(N, -1), N: U, near: Math.max(...bolts.map((b) => b.d)), cut: true };
  }
  else if (conn.type === 'moment') {   // square to the flange plates, so that their dimensions are true at a sloped beam
    const V = parts.find((p) => p.id === conn.beam).frame.v, d = flat(R, V), above = Math.max(...bolts.flatMap((b) => [dot(sub(b.head, o), V), dot(sub(add(b.head, mul(b.axis, b.length)), o), V)]));
    side = { R: d, U: cross(V, d), N: V, near: above + 25, cut: false };
    if (V[2] < 0.9999) {   // seen at a slant the column would trail away under the plate: a slice of it over the joint says enough, with the plate on this side
      const c = parts.find((p) => p.id === conn.column), z = Math.max(...joint.map((p) => p[2])) - Math.min(c.start[2], c.end[2]), from = add(c.frame.o, mul(c.frame.x, c.frame.x[2] > 0 ? z : c.length - z));
      const here = (s) => (s.bolt ? dot(s.bolt.axis, V) < -0.9 : !s.plate || (dot(s.part.frame.v, V) ** 2 > 0.98 && dot(sub(s.part.start, o), V) > 0));
      side.near = Infinity;
      side.solids = solids.filter(here).map((s) => (s.part === c ? partSolid({ ...c, start: from, end: add(from, c.frame.x), length: 1, cuts: [], endCuts: null, frame: { ...c.frame, o: from, len: 1 } }) : s));
    }
  }
  // a beam on a column's web: the column's near flange would hide the joint, so it is cut away
  const col = isBeamEnd(conn) ? built.byId.get(conn.column) : conn.type === 'bolted' && parts.length > 1 && parts[0].type === 'column' ? parts[0] : null;
  const faced = conn.type === 'bolted' && parts.every((p) => p.type !== 'brace') && Math.abs(dot(mostly(bolts), N)) > 0.9;   // whatever stands in front of the bolts
  const front = faced || col && Math.abs(dot(col.frame.u, R)) > 0.7 ? Math.max(...joint.map((p) => dot(sub(p, o), N))) + 10 : Infinity;
  return { ...g, solids, places: [...g.at].map(([k, n]) => { const [a, b] = k.split('|'); return { a, b, n }; }).sort((a, b) => b.n - a.n), main: { ...main, near: front, win: win(main) }, side: side && { ...side, win: win(side) } };
}
