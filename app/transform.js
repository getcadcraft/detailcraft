/* SPDX-License-Identifier: Apache-2.0 */
/**
 * transform.js — move, rotate and mirror a selection, and change a property on many members (0.4 D1). No DOM.
 *
 * A transform is { A (3×3, rows), t ([x, y, z]), det (±1), kind, deg?, phi? }: a point p goes to A·p + t.
 *   moveXf(dx, dy, dz)          translation
 *   rotateXf([cx, cy], deg)     about the vertical line through (cx, cy), counter-clockwise seen from above
 *   mirrorXf([x1, y1], [x2, y2]) in the vertical plane through two plan points (a grid line, two nodes)
 *   rotateAxisXf(p1, p2, deg)   about the line from p1 to p2 (any direction), by the right-hand rule: seen looking back from p2 to p1,
 *                               counter-clockwise. For steel only: a footing or a stair cannot lean, so transformRefs leaves them and says so.
 *                               The same goes for concrete, which is not mirrored either (rc-move.js).
 * Rotation about z and mirroring in a vertical plane keep levels level and footings upright.
 *
 * transformRefs(tx, state, refs, xf) — inside model.change: every selected member and footing goes through xf.
 * A member keeps its real section orientation: its new rotation (and, for a mirror, which way it faces) is worked
 * out from where the transform sends its (u, v) axes, so a turned column stays turned with the frame and a mirrored
 * channel faces the other way. A mirror makes the mirror image, which every section DetailCraft knows is itself
 * turned over (I, tube, plate: about v; channel: about u; equal angle: about its diagonal), so the image is the same
 * profile placed the other way round — holes and copes follow (flange hole offsets change side, a channel's top and
 * bottom swap). Connections are not stored geometry: they follow their members. A concrete element takes its openings,
 * corbels, dapped ends and the bars placed on it by hand with it, selected or not. Returns
 *   { members, footings, stairs, rc, hand, connections (moved only with some of their members), notes[] }.
 * A pipe rack or platform whose every member is moved or turned goes along whole: its record is moved too, and with it its deck, guard rails and ladders.
 * Members that move without the rest of theirs, or are mirrored, are detached from it, and a note says how many.
 *
 * snapOffset(raw, points, nodes, project, { mask, px, step }) — a drag's offset (D2): the held part's points snap onto a grid
 * node within px screen pixels (only nodes reachable in the drag's plane); otherwise the offset goes in `step` mm.
 *
 * manyPatchable(state, ids) / applyToMany(tx, state, ids, field, value) — one property on several members at once
 * (profile, plate thickness / width, material, position, rotation); members it does not apply to are counted.
 */
import { frame, voffFor, dot, sub } from './geom.js';
import { getProfile, plateName } from './profiles.js';
import { membersOf, plateSizeError } from './connections.js';
import { build } from './build.js';
import { mirrorOutline } from './plate.js';
import { mirrorPreps } from './prep.js';   // FX.1153
import { mirrorEdgeWeld } from './edge-weld.js';   // FX.1358
import { clean as plantClean } from './plantsteel/plantsteel.js';
import { solve as stairSolve } from './steelstair/steelstair.js';
import { BARS } from './rebar.js';
import { layout } from './rc/handbars.js';
import { whoGoes, movedRc, rcLines, rcPoints } from './rc-move.js';

const R = Math.PI / 180;
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export function moveXf(dx, dy, dz) {
  const t = [dx, dy, dz].map(Number);
  if (t.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e6)) throw new Error('bad-offset');
  return { kind: 'move', A: I3, t, det: 1 };
}

export function rotateXf(center, deg) {
  const a = Number(deg) * R, [cx, cy] = center.map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(cx) || !Number.isFinite(cy)) throw new Error('bad-angle');
  const c = Math.cos(a), s = Math.sin(a);
  const A = [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  return { kind: 'rotate', A, t: [cx - (c * cx - s * cy), cy - (s * cx + c * cy), 0], det: 1, deg: Number(deg) };
}

export function rotateAxisXf(p1, p2, deg) {
  const a = Number(deg) * R, o = p1.map(Number), d = [0, 1, 2].map((i) => Number(p2[i]) - o[i]), L = Math.hypot(...d);
  if (!Number.isFinite(a)) throw new Error('bad-angle');
  if (o.length !== 3 || o.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e7) || !(L >= 1) || !Number.isFinite(L)) throw new Error('bad-axis');
  const [x, y, z] = d.map((n) => n / L), c = Math.cos(a), s = Math.sin(a), k = 1 - c;   // Rodrigues
  const A = [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
  const Ao = [0, 1, 2].map((i) => A[i][0] * o[0] + A[i][1] * o[1] + A[i][2] * o[2]);
  return { kind: 'rotate3', A, t: [0, 1, 2].map((i) => o[i] - Ao[i]), det: 1, deg: Number(deg), axis: [x, y, z] };
}

export function mirrorXf(p1, p2) {
  const [x1, y1] = p1.map(Number), [x2, y2] = p2.map(Number);
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
  if (!(L > 1e-6) || ![x1, y1].every(Number.isFinite)) throw new Error('bad-mirror');
  const ux = dx / L, uy = dy / L;
  // reflection across the line through p1 with direction (ux, uy): A = 2·d·dᵀ − I in plan, z kept
  const A = [[2 * ux * ux - 1, 2 * ux * uy, 0], [2 * ux * uy, 2 * uy * uy - 1, 0], [0, 0, 1]];
  const t = [x1 - (A[0][0] * x1 + A[0][1] * y1), y1 - (A[1][0] * x1 + A[1][1] * y1), 0];
  return { kind: 'mirror', A, t, det: -1, phi: Math.atan2(uy, ux) / R };
}

export const applyPt = (xf, p) => [0, 1, 2].map((i) => xf.A[i][0] * p[0] + xf.A[i][1] * p[1] + xf.A[i][2] * p[2] + xf.t[i]);
export const applyDir = (xf, d) => [0, 1, 2].map((i) => xf.A[i][0] * d[0] + xf.A[i][1] * d[1] + xf.A[i][2] * d[2]);
const neg = (a) => [-a[0], -a[1], -a[2]];
const clean = (n) => (Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : Math.round(n * 1e6) / 1e6);
export const cleanPt = (p) => p.map(clean);
export const norm360 = (d) => clean(((d % 360) + 360) % 360) % 360;

/** The rotation (deg) whose frame on start → end has its v along `want`. */
function rotationFor(start, end, want) {
  const f0 = frame(start, end, 0);
  return norm360(Math.atan2(-dot(want, f0.u), dot(want, f0.v)) / R);
}

/**
 * One member through xf: { start, end, rotation, position, holes, cuts, curve?, note, turned }.
 * For a mirror the section is re-placed by its own symmetry (see the header); `kind` is the profile kind.
 */
export function transformMember(m, xf, kind, unequal = false, cutLength = Math.hypot(...sub(m.end, m.start))) {   // cutLength: the steel's length between its cut ends
  const f = frame(m.start, m.end, m.rotation);
  let start = applyPt(xf, m.start), end = applyPt(xf, m.end);
  const U = applyDir(xf, f.u), V = applyDir(xf, f.v);
  let wantV = V, position = m.position, holes = m.holes.map((h) => ({ ...h })), cuts = m.cuts.map((c) => ({ ...c }));
  let note = null, turned = false;
  if (xf.det < 0) {
    if (kind === 'C') {
      // channel: the image is the channel turned over about u — v' = −V, top and bottom swap
      wantV = neg(V);
      position = m.position === 'top' ? 'bottom' : m.position === 'bottom' ? 'top' : m.position;
      for (const h of holes) {
        if (h.face === 'web') h.y = -h.y;
        else { h.face = h.face === 'top' ? 'bottom' : 'top'; coneOver(h); }
      }
      for (const c of cuts) { if (c.side) c.side = c.side === 'top' ? 'bottom' : 'top'; if (c.web) c.web = -c.web; }
    } else if (kind === 'L' && unequal) {
      // unequal angle: its legs must stay on U and V, and U, V and the mirrored axis are left-handed, so the piece runs the other way
      // (the same piece of steel turned end for end, which is how a shop makes the opposite hand): holes and copes follow it
      [start, end] = [end, start];
      for (const h of holes) h.x = clean(cutLength - h.x);   // from the steel's cut start, which a connection may set back from the line's
      for (const c of cuts) c.end = c.end === 'start' ? 'end' : 'start';
      turned = true;
    } else if (kind === 'L') {
      // equal angle: symmetric about its diagonal — u' = V, v' = U; the line keeps the section where it was
      wantV = U;
      for (const c of cuts) if (c.kind === 'skew') [c.web, c.flange] = [c.flange, c.web];
      for (const h of holes) h.face = h.face === 'web' ? 'bottom' : 'web';   // the legs trade places
      if (m.position !== 'middle') note = 'angle-offset';
    } else {
      // I-shapes, tubes, round tubes, plates, flats: symmetric about v — v' = V, u' = −U: flange and plate holes change side
      for (const h of holes) if (h.face === 'web') coneOver(h); else h.y = -h.y;
      for (const c of cuts) { if (c.flange) c.flange = -c.flange; if (c.kind === 'saddle') { c.turn = (180 - c.turn) % 180; c.offset = -c.offset || 0; } }   // a saddle cut's other tube is mirrored with it
    }
  }
  start = cleanPt(start); end = cleanPt(end);
  const rotation = rotationFor(start, end, wantV);
  for (const h of holes) h.y = clean(h.y);
  return { start, end, rotation, position, holes, cuts, note, turned, ...(m.curve ? { curve: curveThrough(m.curve, f, xf, frame(start, end, rotation)) } : {}) };
}

/** A rolled member's curve (curve.js): the arc goes to the side its image is on, which may be the section's other side, or its other axis (an equal angle's legs trade). */
function curveThrough(c, f, xf, nf) {
  const to = applyDir(xf, c.axis === 'weak' ? f.u : f.v), du = dot(to, nf.u), dv = dot(to, nf.v), weak = Math.abs(du) > Math.abs(dv);
  return { rise: c.rise * ((weak ? du : dv) < 0 ? -1 : 1), axis: weak ? 'weak' : 'strong' };
}

/** A countersink seen from the other side of its wall. */
function coneOver(h) { if (h.cone) h.cone = { ...h.cone, side: h.cone.side === 'far' ? 'near' : 'far' }; }

/** An angle mirrored with a top/bottom position: its line moves so the steel lands where the image is. */
function angleShift(m, prof, out, xf) {
  const f = frame(m.start, m.end, m.rotation);
  const off = voffFor(m.position, prof.depth);
  const want = applyDir(xf, f.v).map((n) => n * off);           // where the section center went
  const nf = frame(out.start, out.end, out.rotation);
  const have = nf.v.map((n) => n * voffFor(m.position, prof.depth));
  const d = sub(want, have);
  out.start = cleanPt(out.start.map((n, i) => n + d[i]));
  out.end = cleanPt(out.end.map((n, i) => n + d[i]));
}

/** What moving refs does to the racks and platforms: { whole: [[record, its record moved]], loose: ids of members that would leave theirs }. */
function plantMoves(state, refs, xf) {
  const ids = new Set(refs.filter((r) => r.kind === 'member').map((r) => r.id)), whole = [], loose = [];
  for (const p of state.plant || []) {
    const mine = state.members.filter((m) => m.gen && m.gen.startsWith(p.id + ':')), go = mine.filter((m) => ids.has(m.id));
    if (!go.length) continue;
    // a rack or platform stays upright: about a tilted line its members leave it; about a plumb line pointing down the turn is the other way in plan
    const tilted = xf.kind === 'rotate3' && Math.abs(Math.abs(xf.axis[2]) - 1) > 1e-9, deg = (xf.deg || 0) * (xf.kind === 'rotate3' ? Math.sign(xf.axis[2]) : 1);
    const dz = xf.t[2], rec = go.length === mine.length && xf.det > 0 && !tilted && plantClean({ ...p.rec, origin: cleanPt(applyPt(xf, p.rec.origin)), angle: norm360(p.rec.angle + deg),
      baseZ: clean(p.rec.baseZ + dz), ...(p.kind === 'platform' ? { z: clean(p.rec.z + dz) } : {}) });
    if (rec) whole.push([p, rec]); else loose.push(...go.map((m) => m.id));   // no record: a platform has its limits, under 300 it is none any more
  }
  return { whole, loose };
}

/**
 * Moves / rotates / mirrors every member and footing in refs, inside a model.change (tx). Connections in refs are
 * ignored (they follow their members); connections joining a moved and a staying member are counted.
 */
/**
 * A set's path is kept to 0.001 mm, so a turned one may come out a hair longer or shorter than a whole number of spacings, and a bar
 * more or less would be laid: its last point moves by a hair until there are as many as before.
 */
function sameBars(b, out) {
  const bar = BARS.get(b.bar), was = layout(b, bar), path = out.set.path.map((p) => p.map((v) => Math.round(v * 1000) / 1000 + 0)), [q, end] = path.slice(-2), d = sub(end, q), l = Math.hypot(...d);
  for (const hair of was.ok ? [0, -0.002, 0.002, -0.004, 0.004] : []) {
    const set = { ...out.set, path: [...path.slice(0, -1), end.map((v, i) => Math.round((v + d[i] / l * hair) * 1000) / 1000 + 0)] }, now = layout({ ...b, ...out, set }, bar);
    if (now.ok && now.info.n === was.info.n) return { ...out, set };
  }
  return out;
}

/** MW.1513: the frame (and set path) of a placed bar through a transform. */
export function movedHand(b, xf) {
  const p = (q) => cleanPt(applyPt(xf, q)), d = (v) => applyDir(xf, v);
  // MW.1645: a bar's third coordinate is along x × y, which a mirror turns round
  const mirrored = xf.det < 0 && !b.set && b.shape === 'K' && b.pts.some((q) => q.length === 3);
  // MW.1656: a crank square to the bar's plane is along that third direction too
  const cranks = xf.det < 0 && !b.set && b.cranks?.some((c) => Math.abs(c.side) === 2) ? { cranks: b.cranks.map((c) => (Math.abs(c.side) === 2 ? { ...c, side: -c.side } : c)) } : {};
  const out = { ...cranks, ...(mirrored ? { pts: b.pts.map((q) => [q[0], q[1], -q[2] + 0]) } : {}), frame: { o: p(b.frame.o), x: d(b.frame.x), y: d(b.frame.y) }, ...(b.set ? { set: { ...b.set, path: b.set.path.map(p), side: xf.det < 0 ? -b.set.side : b.set.side } } : {}) };
  return b.set ? sameBars(b, out) : out;
}

export function transformRefs(tx, state, refs, xf) {
  const memberIds = new Set(refs.filter((r) => r.kind === 'member').map((r) => r.id));
  const footingIds = new Set(refs.filter((r) => r.kind === 'footing').map((r) => r.id));
  const stairIds = new Set(refs.filter((r) => r.kind === 'stair').map((r) => r.id));
  const notes = [], turned = new Set();
  let n = 0, nf = 0;
  const { go, stay } = whoGoes(state, refs, xf), ofKind = (kind) => new Set(go.filter((r) => r.kind === kind).map((r) => r.id)), rcIds = ofKind('rc');
  const held = stay.filter((r) => r.kind === 'rc').length;
  if (held) notes.push({ key: 'xf.note.concrete', n: held });
  // about a line that is not plumb, only steel turns: a footing or a stair would lean, so they stay and the note says how many
  if (xf.kind === 'rotate3' && Math.abs(Math.abs(xf.axis[2]) - 1) > 1e-9) {
    if (footingIds.size + stairIds.size) notes.push({ key: 'xf.note.upright', n: footingIds.size + stairIds.size });
    footingIds.clear(); stairIds.clear();
  }
  const turn = xf.kind === 'rotate' || xf.kind === 'rotate3' ? xf.deg * (xf.kind === 'rotate3' ? Math.sign(xf.axis[2]) : 1) : null;   // in plan, for what stays upright
  const isUnequal = (prof) => prof?.kind === 'L' && prof.h !== undefined && prof.h !== prof.b;
  // the steel as cut, before anything moves: only when a hole has to be measured from a piece's other end
  let made = null;
  if (xf.det < 0 && state.members.some((m) => memberIds.has(m.id) && m.holes.length && isUnequal(getProfile(m.profile, state.profiles)))) { try { made = build(state).byId; } catch { /* a model that does not build: the lines' own lengths */ } }
  const { whole, loose } = plantMoves(state, refs, xf);
  for (const m of state.members) {
    if (!memberIds.has(m.id)) continue;
    const prof = getProfile(m.profile, state.profiles);
    const out = transformMember(m, xf, prof?.kind, isUnequal(prof), made?.get(m.id)?.length);
    if (out.note === 'angle-offset' && prof) angleShift(m, prof, out, xf);
    // FX.1358: a mirrored plate's edge welds are renumbered from its shape before the mirror
    if (xf.det < 0 && prof?.kind === 'PL') for (const w of (state.edgeWelds || []).filter((q) => q.on === m.id)) tx.updateEdgeWeld(w.id, mirrorEdgeWeld(w, { outline: m.outline, length: Math.hypot(m.end[0] - m.start[0], m.end[1] - m.start[1], m.end[2] - m.start[2]), profile: prof }));
    tx.updateMember(m.id, { rigid: true, start: out.start, end: out.end, rotation: out.rotation, position: out.position, holes: out.holes, cuts: out.cuts, ...(out.curve ? { curve: out.curve } : {}),
      ...(xf.det < 0 && m.outline ? { outline: mirrorOutline(m.outline), rigid: true } : {}),
      ...(xf.det < 0 && m.preps?.length && !['C', 'L'].includes(prof?.kind) ? { preps: mirrorPreps(m.preps, m.outline?.pts?.length || 4, !!m.outline) } : {}) });   // FX.1153: the edges follow the mirrored outline   // FX.852: the outline turns over with its holes
    if (out.turned) for (const c of state.connections) if (c.type === 'gusset' && c.brace === m.id) tx.swapConnectionEnd(c.id);   // its gusset stays on the same physical end
    if (out.turned) turned.add(m.id);
    n++;
  }
  // FX.1358: what is tied to a plate goes through the same transform as the plate
  tx.moveTied?.(memberIds, (p) => cleanPt(applyPt(xf, p)), (d) => applyDir(xf, d));
  for (const [p, rec] of whole) {
    for (const h of tx.s.plant) if (h.kind === 'ladder' && h.rec.host.plant === p.id) h.rec = { ...h.rec, bottomZ: clean(h.rec.bottomZ + xf.t[2]) };
    p.rec = rec;
  }
  for (const id of loose) tx.detachMember(id);
  if (loose.length) notes.push({ key: 'xf.note.detached', n: loose.length });
  // a mirror puts a bolted tube's gusset on the mirrored side: the side is counted from the brace and the support's direction, so a support turned end for end has changed it already
  if (xf.det < 0) for (const c of state.connections) if (c.type === 'gusset' && c.params.tube === 1 && memberIds.has(c.brace) && !turned.has(c.support)) tx.updateConnection(c.id, { tubeSide: c.params.tubeSide ? 0 : 1 });
  for (const f of state.footings) {
    if (!footingIds.has(f.id)) continue;
    const p = cleanPt(applyPt(xf, [f.x, f.y, f.top]));
    let rotation = Number(f.rotation) || 0;
    if (turn !== null) rotation = norm360(rotation + turn);
    else if (xf.kind === 'mirror') rotation = norm360(2 * xf.phi - rotation);
    tx.updateFooting(f.id, { x: p[0], y: p[1], top: p[2], rotation });
    nf++;
  }
  // a stair (0.4 D23): its foot moves; it turns with a rotation; a mirror sends its climb the mirrored way (a straight
  // stair is its own mirror image about its center line, but for a handrail on one side)
  let ns = 0;
  for (const x of state.stairs || []) {
    if (!stairIds.has(x.id)) continue;
    const p = cleanPt(applyPt(xf, [x.x, x.y, x.z]));
    let dir = Number(x.dir) || 0;
    if (turn !== null) dir = norm360(dir + turn);
    else if (xf.kind === 'mirror') dir = norm360(2 * xf.phi - dir);
    const rails = xf.det < 0 ? { left: 'right', right: 'left' }[x.rails] : null;
    tx.updateStair(x.id, { x: p[0], y: p[1], z: p[2], dir, ...(rails ? { rails } : {}) });
    ns++;
  }
  // MW.1513: a placed bar or set: its frame and its path go through the same transform
  const handIds = ofKind('rchand');
  let nb = 0;
  for (const b of state.rc?.placed || []) {
    if (!handIds.has(b.id) && !rcIds.has(b.host)) continue;
    tx.updatePlaced(b.id, movedHand(b, xf));
    nb++;
  }
  let nr = 0;
  for (const e of rcIds.size ? state.rc?.elements || [] : []) if (rcIds.has(e.id)) { tx.updateRc(e.id, movedRc(e, xf, turn)); nr++; }
  if (nr && xf.t[2]) for (const c of state.corbels || []) if (rcIds.has(c.host?.el)) tx.placeDetail('corbel', c.id, { ...c.host, z: clean(c.host.z + xf.t[2]) });   // its height is the model's, not its column's
  let split = 0;
  for (const c of state.connections) {
    const parts = membersOf(c);
    const moved = parts.filter((id) => memberIds.has(id)).length;
    if (moved && moved < parts.length) split++;
  }
  if (split) notes.push({ key: 'xf.note.split', n: split });
  return { members: n, footings: nf, stairs: ns, rc: nr, hand: nb, connections: split, notes };
}

/** Lines of the selection (members as their axes, footings as their outline at the top) relative to a base point. */
export function ghostLines(state, refs, base) {
  const ids = new Set(refs.map((r) => r.kind + ':' + r.id));
  const rel = (p) => [p[0] - base[0], p[1] - base[1], p[2] - base[2]];
  const out = [];
  for (const m of state.members) if (ids.has('member:' + m.id)) out.push([rel(m.start), rel(m.end)]);
  for (const f of state.footings) {
    if (!ids.has('footing:' + f.id)) continue;
    const a = (Number(f.rotation) || 0) * R, c = Math.cos(a), s = Math.sin(a);
    const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [f.x + c * i * f.L / 2 - s * j * f.B / 2, f.y + s * i * f.L / 2 + c * j * f.B / 2, f.top]);
    for (let i = 0; i < 4; i++) out.push([rel(k[i]), rel(k[(i + 1) % 4])]);
  }
  for (const x of state.stairs || []) if (ids.has('stair:' + x.id)) out.push(...stairOutline(x).map(([a, b]) => [rel(a), rel(b)]));
  for (const g of state.rc?.placed || []) if (ids.has('rchand:' + g.id)) { const q = handPoints(g); for (let i = 1; i < q.length; i++) out.push([rel(q[i - 1]), rel(q[i])]); }   // MW.1513
  for (const e of state.rc?.elements || []) if (ids.has('rc:' + e.id)) out.push(...rcLines(e).map(([a, b]) => [rel(a), rel(b)]));
  return out;
}
/** MW.1513: the line a placed bar or set is drawn and moved by: a set's path, a single bar's first leg. */
export const handPoints = (b) => (b.set ? b.set.path : [b.frame.o, b.frame.o.map((v, i) => v + b.frame.x[i] * (b.dims.A || 500))]);

/** A stair as lines: its plan rectangle at the foot (width × run) and the climb up its middle. */
export function stairOutline(x) {
  const a = (Number(x.dir) || 0) * R, c = Math.cos(a), s = Math.sin(a);
  const run = x.gen ? Math.max(0, stairSolve(x).run) || 0 : (Math.max(2, Math.ceil(x.rise / x.maxRiser - 1e-9)) - 1) * x.going;
  const P = (al, ac, up) => [x.x + c * al - s * ac, x.y + s * al + c * ac, x.z + up];
  const q = [P(0, -x.width / 2, 0), P(run, -x.width / 2, 0), P(run, x.width / 2, 0), P(0, x.width / 2, 0)];
  return [...q.map((p, i) => [p, q[(i + 1) % 4]]), [P(0, 0, 0), P(run, 0, x.rise)]];
}

/** The plan center of the selection (for "rotate about the selection's middle"). */
export function selectionCenter(state, refs) {
  const ids = new Set(refs.map((r) => r.kind + ':' + r.id));
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); z0 = Math.min(z0, p[2]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
  for (const m of state.members) if (ids.has('member:' + m.id)) { take(m.start); take(m.end); }
  for (const f of state.footings) if (ids.has('footing:' + f.id)) take([f.x, f.y, f.top]);
  for (const x of state.stairs || []) if (ids.has('stair:' + x.id)) for (const [a, b] of stairOutline(x)) { take(a); take(b); }
  for (const g of state.rc?.placed || []) if (ids.has('rchand:' + g.id)) handPoints(g).forEach(take);   // MW.1513
  for (const e of state.rc?.elements || []) if (ids.has('rc:' + e.id)) rcPoints(e).forEach(take);
  if (!Number.isFinite(x0)) return null;
  return [clean((x0 + x1) / 2), clean((y0 + y1) / 2), clean(z0)];
}

// ---- dragging (D2) ----

/**
 * raw: the pointer's offset in mm (already in the drag's plane); points: the held part's own points (member ends,
 * footing center); nodes: grid nodes [x, y, z]; project(p) → { x, y, behind } screen px; mask: which axes the drag moves
 * ([1, 1, 0] across a plan, [1, 0, 1] in an elevation, [0, 0, 1] up and down). Returns { offset, node, point }.
 */
export function snapOffset(raw, points, nodes, project, { mask = [1, 1, 1], px = 18, step = 10 } = {}) {
  let best = null;
  // PERF.81: a node's screen place does not depend on which dragged point is asked about, so it is worked out once (it was once per point per node)
  const seen = new Map();
  const place = (n) => { let s = seen.get(n); if (!s) { s = project(n); seen.set(n, s); } return s; };
  for (const p of points) {
    const q = [p[0] + raw[0], p[1] + raw[1], p[2] + raw[2]];
    const sq = project(q);
    if (sq.behind) continue;
    for (const n of nodes) {
      const d = [n[0] - p[0], n[1] - p[1], n[2] - p[2]];
      if (d.some((v, i) => !mask[i] && Math.abs(v) > 0.5)) continue;          // not reachable in this drag's plane
      const sn = place(n);
      if (sn.behind) continue;
      const k = Math.hypot(sn.x - sq.x, sn.y - sq.y);
      if (k <= px && (!best || k < best.k)) best = { k, d, n, p };
    }
  }
  if (best) return { offset: best.d.map((v, i) => (mask[i] ? clean(v) : 0)), node: best.n, point: best.p };
  return { offset: raw.map((v, i) => (mask[i] ? clean(Math.round(v / step) * step) : 0)), node: null, point: null };
}

// ---- one property on many members ----

export const MANY_FIELDS = ['profile', 'plateT', 'plateW', 'material', 'position', 'rotation'];

/**
 * For each field: { value (shared) | varies: true, applies (members it can change), skipped (members it can't) }.
 * Profile and position are for beams, columns and braces; plate thickness and width for plates.
 */
export function manyPatchable(state, ids) {
  const set = new Set(ids);
  const mem = state.members.filter((m) => set.has(m.id));
  const out = {};
  const gather = (field, ok, get) => {
    const use = mem.filter(ok);
    const vals = [...new Set(use.map(get).map((v) => (typeof v === 'number' ? clean(v) : v)))];
    out[field] = { applies: use.length, skipped: mem.length - use.length, varies: vals.length > 1, value: vals.length === 1 ? vals[0] : null };
  };
  const plateDim = (m, k) => getProfile(m.profile, state.profiles)?.[k];
  gather('profile', (m) => m.type !== 'plate', (m) => m.profile);
  gather('plateT', (m) => m.type === 'plate', (m) => plateDim(m, 't'));
  gather('plateW', (m) => m.type === 'plate' && !m.outline, (m) => plateDim(m, 'b'));   // a shaped plate's width is its outline's
  gather('material', () => true, (m) => m.material);
  gather('position', (m) => m.type !== 'plate', (m) => m.position);
  gather('rotation', () => true, (m) => m.rotation);
  return out;
}

/** Sets one field on every member in ids it applies to (inside model.change). Returns { changed, skipped }. */
export function applyToMany(tx, state, ids, field, value) {
  if (!MANY_FIELDS.includes(field)) throw new Error('unknown-field');
  const set = new Set(ids);
  let changed = 0, skipped = 0;
  for (const m of state.members) {
    if (!set.has(m.id)) continue;
    let patch = null;
    if (field === 'profile' && m.type !== 'plate') patch = { profile: value };
    else if ((field === 'plateT' || field === 'plateW') && m.type === 'plate' && !(field === 'plateW' && m.outline)) {
      const p = getProfile(m.profile, state.profiles);
      const t = field === 'plateT' ? Number(value) : p?.t ?? 20, w = field === 'plateW' ? Number(value) : p?.b ?? 200;
      if (!(t > 0 && w > 0)) throw new Error(plateSizeError(field === 'plateT' ? 'tp' : 'width', Number(value)));
      patch = { profile: plateName(t, w) };
    } else if (field === 'material') patch = { material: value };
    else if (field === 'position' && m.type !== 'plate') patch = { position: value };
    else if (field === 'rotation') patch = { rotation: Number(value) };
    if (!patch) { skipped++; continue; }
    if (m.gen) tx.detachMember(m.id);   // as when it is changed by itself: made again from its rack or platform, the change would be lost
    tx.updateMember(m.id, patch);
    changed++;
  }
  return { changed, skipped };
}

/** Section outline of a member in world space at station x (for tests: a mirror must give the mirror image). */
export function worldSection(m, prof, x = 0) {
  const f = frame(m.start, m.end, m.rotation);
  const voff = voffFor(m.position, prof.depth);
  return prof.loops[0].map(([u, v]) => [0, 1, 2].map((i) => f.o[i] + f.x[i] * x + f.u[i] * u + f.v[i] * (v + voff)));
}
