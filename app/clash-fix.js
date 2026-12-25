/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-fix.js — what a clash check found, read as a person settles it: assembly against assembly, why, and what would clear it.
 * No DOM. Millimeters.
 *
 *   boltClashes(state, built, { tol, phases, whole }) → [clash]   bolts in steel they have no hole in, and heads or nuts in the steel beside their hole
 *     The clashes of clash.js with kind 'bolt', `bolt` (its index in built.bolts) and `how`: 'hole' (steel with no hole for it), 'small' (its hole is
 *     narrower than the bolt; depth = the steel in its way on each side, told whatever the tolerance) or 'head' (its head or nut).
 *     `whole` = { index, byId, lines }: the model the bolts are in, when `built` is only a part of it.
 *   reviewClashes(state, built, marks, clashes, { tol, gap }) → { groups, ctx }   groups: the gravest first
 *     group = { marks: [a, b], cause, places: [place], count, depth, parts: [[mark, mark]], at }
 *       one kind of meeting: the same two assembly marks, the same part marks and the same cause, at one or more places
 *     place = { asm: [a, b] (main part ids or 'footing:<id>'), clashes, cause, hit (the clash that gives the cause) }
 *     cause  'end'      a member runs on into another and has no connection at that end
 *            'square'   a sloped member's square end with a plate on it: its corner goes past the plate
 *            'cross'    two braces that cross away from their ends
 *            'member'   two members · 'plate' a plate is in it · 'concrete' a footing · 'bolt' a bolt
 *   fixOf(review, place) → fix or null      worked when it is asked for (some take 0.3 s), and kept with the place
 *     fix = { kind: 'connect', conn } · { kind: 'shorten', member, end, by } · { kind: 'shift', member, by, vec }
 *   fixesOf(review, places) → [fix]         one for each member's end and one for each crossing
 *   applyFixes(tx, fixes)                   in one edit
 *
 * A fix is only offered after it was tried on a copy: the two assemblies are clear of each other there, and what was moved meets nothing it did
 * not meet before. Members with a connection, a plate or a hole at the end in question, or welded to another, are left alone: moving those is a design choice.
 * Strength is not looked at.
 */
import { solids, solidIndex, obbOverlap, overlapOf, intended, depthIn, clashCheck } from './clash.js';
import { DEFAULTS_OF, findJoints, freeBraceEnds, isBeamEnd, membersOf } from './connections.js';
import { build } from './build.js';
import { add, sub, mul, dot, cross, norm, len, dist, toLocal, toWorld } from './geom.js';
import { pointInRing } from './geom2d.js';

const END = 600;    // mm: what happens this near a member's end is about its end (at most a quarter of its length)
const MOST = 300;   // mm: an end cut back by more than this is another design, not a clash settled
const FINE = 3;     // mm: how closely a trial looks along the parts (clash.js overlapOf), so a thin web is not stepped over
const up = (v, s) => Math.ceil(v / s - 1e-9) * s;
const r1 = (v) => Math.round(v * 10) / 10;
const endZone = (p) => Math.min(END, p.length / 4);
const loose = (p) => p && p.member && (p.type === 'beam' || p.type === 'brace');

// ---- bolts ----
/** The line of every hole of a part, in the world: { d, c (a point of it), n (its direction), side (1 | -1: only through the top or bottom flange) }. */
function holeLines(p) {
  const f = p.frame, h2 = p.profile.depth / 2;
  return p.holes.map((h) => {
    if (h.face === 'plate') return { d: h.d, side: 0, c: toWorld(f, h.x, h.y, 0, p.voff), n: f.v };
    if (h.face === 'web') return { d: h.d, side: 0, c: toWorld(f, h.x, 0, h.y, p.voff), n: f.u };
    const side = h.face === 'top' ? 1 : -1;
    return { d: h.d, side, c: toWorld(f, h.x, h.y, side * h2, p.voff), n: f.v };
  });
}
/**
 * The diameter of the hole of part p that the bolt is in (the largest there), or 0. `at`: the point asked about, so that the hole of one flange is
 * not taken for the other's. `lines` keeps the hole lines of the parts asked for.
 */
function holeOf(lines, p, b, z, at = null) {
  if (!lines.has(p.id)) lines.set(p.id, holeLines(p));
  const v = at ? toLocal(p.frame, at, p.voff).v : 0;
  let most = 0;
  for (const h of lines.get(p.id)) {
    if (h.d <= most || h.side * v < 0 || Math.abs(dot(h.n, z)) < 0.99) continue;
    const q = sub(b.head, h.c);
    if (len(sub(q, mul(z, dot(q, z)))) < 3) most = h.d;
  }
  return most;
}
/** Is the bolt in an opening of a shaped plate's outline (a slot, or a hole a file gives as part of the shape)? S: the plate's solid. */
function inOpening(S, b, z) {
  if (S.loops.length < 2 || Math.abs(dot(S.frame.x, z)) < 0.99) return false;
  const d = sub(b.head, S.frame.o), at = sub(d, mul(z, dot(d, S.frame.x) / dot(z, S.frame.x)));   // where its line meets the face of the plate
  return S.loops.slice(1).some((l) => pointInRing(dot(at, S.frame.u), dot(at, S.frame.v), l));
}
/** Eight points round the bolt's axis, x from its head, r out from it. */
function ringOf(b, z) {
  const e1 = norm(cross(z, Math.abs(z[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), e2 = cross(z, e1);
  const dirs = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => add(mul(e1, Math.cos(k * Math.PI / 4)), mul(e2, Math.sin(k * Math.PI / 4))));
  return (x, r) => { const c = add(b.head, mul(z, x)); return dirs.map((d) => add(c, mul(d, r))); };
}
/**
 * Where the steel a loose bolt holds begins and ends along it: { from, to }, from its head; null when it is in no hole. A bolt put in by itself,
 * or read from an IFC file, does not carry its grip, so it is measured in the parts it goes through a hole of: on its line, or round the hole where
 * the line itself is clear of the part (an opening of the outline, a hole at the part's edge). `whole` has every part of the model: one that is
 * not shown is still held. `to` is 0 when less than half a diameter of the bolt stands out past the steel: it is threaded in and has no nut.
 */
function steelOn(whole, b, z, ring) {
  const tip = add(b.head, mul(z, b.length)), lo = b.head.map((v, k) => Math.min(v, tip[k])), hi = b.head.map((v, k) => Math.max(v, tip[k]));
  let from = Infinity, to = 0;
  for (const S of whole.index.within(lo, hi, b.d)) {
    const p = whole.byId.get(S.id);
    if (!p || !(holeOf(whole.lines, p, b, z) || (p.outline && inOpening(S, b, z)))) continue;
    for (const points of [(x) => [add(b.head, mul(z, x))], (x) => ring(x, 0.8 * b.d)]) {
      let first = null, last = 0;
      for (let x = 0.5; x < b.length; x++) if (points(x).some((w) => depthIn(S, w) > 0)) { first ??= x - 0.5; last = x + 0.5; }
      if (first !== null) { from = Math.min(from, first); to = Math.max(to, last); break; }
    }
  }
  return from === Infinity ? null : { from, to: b.length - to < b.d / 2 ? 0 : to };
}

export function boltClashes(state, built, { tol = 1, phases = null, whole = null } = {}) {
  const steel = { ...state, footings: [] }, index = solidIndex(solids(steel, built, phases)), lines = new Map(), out = [];
  const all = whole || { index: phases && built.bolts.some((b) => b.loose) ? solidIndex(solids(steel, built, null)) : index, byId: built.byId, lines };
  const mainOf = (id) => { let p = built.byId.get(id); while (p?.attachTo && built.byId.has(p.attachTo)) p = built.byId.get(p.attachTo); return p?.id; };
  built.bolts.forEach((b, i) => {
    if (b.kind === 'ANCHORBOLT' || (phases && !phases.has(b.phase || 1))) return;
    const z = norm(b.axis), ring = ringOf(b, z);
    const worst = new Map(), own = new Set();   // part id → its deepest clash with this bolt; the parts it has a hole in
    const put = (id, depth, at, how) => { if (depth > (worst.get(id)?.depth || 0)) worst.set(id, { depth, at, how }); };
    // the shank: in steel with no hole for it, or in a hole too small
    for (let x = 1; x < b.length; x += 4) for (const w of [...ring(x, b.d / 2), add(b.head, mul(z, x))]) for (const S of index.near(w)) {
      const hole = holeOf(lines, built.byId.get(S.id), b, z, w);
      if (!hole) { const d = depthIn(S, w); if (d > tol) put(S.id, d, w, 'hole'); continue; }
      own.add(S.id);
      const over = (b.d - hole) / 2;
      if (over > 0.05 && depthIn(S, w) > 0) put(S.id, over, w, 'small');
    }
    // the head and the nut, half their height off the steel the bolt holds: 0.8 d is half a hexagon's width across flats
    const held = b.loose ? steelOn(all, b, z, ring) : { from: 0, to: b.grip };
    const caps = held ? [...ring(held.from - 0.31 * b.d, 0.8 * b.d), ...(held.to > 0 ? ring(held.to + 0.45 * b.d, 0.8 * b.d) : [])] : [];
    for (const w of caps) for (const S of index.near(w)) if (!holeOf(lines, built.byId.get(S.id), b, z)) { const d = depthIn(S, w); if (d > tol) put(S.id, d, w, 'head'); }
    for (const [id, w] of worst) {
      const p = built.byId.get(id), mates = [...own].filter((x) => x !== id);   // what it bolts, of another assembly where there is one
      out.push({ a: b.conn ? { kind: 'conn', id: b.conn } : { kind: 'bolt', id: b.loose }, b: p.member ? { kind: 'member', id: p.member } : p.stair ? { kind: 'stair', id: p.stair } : { kind: 'conn', id: p.conn },
        aPart: mates.find((x) => mainOf(x) !== mainOf(id)) || mates[0] || null, bPart: id, bolt: i, how: w.how, depth: r1(w.depth), at: w.at.map(r1), kind: 'bolt' });
    }
  });
  return out.sort((p, q) => q.depth - p.depth);
}

// ---- review ----
const GRAVE = ['concrete', 'member', 'square', 'end', 'bolt', 'plate', 'cross'];
const graver = (a, b) => GRAVE.indexOf(a.cause) - GRAVE.indexOf(b.cause);

export function reviewClashes(state, built, marks, clashes, { tol = 1, gap = 5 } = {}) {
  const ctx = context(state, built, marks, tol, gap), places = new Map(), groups = new Map();
  const asmOf = (id) => (id.startsWith('footing:') ? id : marks.asmOf.get(id) || id);
  const partName = (id) => (!id ? '' : id.startsWith('footing:') ? marks.footingMark?.get(id.slice(8)) || '' : marks.partMark.get(id) || '');
  const asmName = (id) => marks.asmMark.get(id) || partName(id);
  for (const c of clashes) {
    const asm = [asmOf(c.aPart || c.bPart), asmOf(c.bPart)].sort(), key = JSON.stringify([...asm, c.kind === 'bolt']);
    if (!places.has(key)) places.set(key, { asm, clashes: [] });
    places.get(key).clashes.push(c);
  }
  for (const p of places.values()) {
    p.all = p.clashes.map((c) => ({ c, ...causeOf(ctx, c) })).sort((x, y) => graver(x, y) || y.c.depth - x.c.depth);
    p.hit = p.all[0]; p.cause = p.hit.cause;
    const names = p.asm.map(asmName).sort((x, y) => x.localeCompare(y, 'en', { numeric: true }));
    const pairs = [...new Set(p.clashes.map((c) => JSON.stringify([c.kind === 'bolt' ? '*' : partName(c.aPart), partName(c.bPart)].sort())))].sort();   // '*': a bolt
    const key = JSON.stringify([names, p.cause, pairs]);
    if (!groups.has(key)) groups.set(key, { marks: names, cause: p.cause, places: [], count: 0, depth: 0, parts: pairs.map((x) => JSON.parse(x)), at: p.hit.c.at });
    const g = groups.get(key);
    g.places.push(p); g.count += p.clashes.length; g.depth = Math.max(g.depth, ...p.clashes.map((c) => c.depth));
  }
  return { groups: [...groups.values()].sort((x, y) => graver(x, y) || y.depth - x.depth || y.count - x.count), ctx };
}
export const fixOf = (review, place) => (place.fix !== undefined ? place.fix : (place.fix = fixFor(review.ctx, place)));
export function fixesOf(review, places) {
  const out = new Map();
  for (const p of places) {
    const f = fixOf(review, p);
    if (!f) continue;
    const k = f.kind === 'connect' ? JSON.stringify(f.conn) : f.kind === 'shift' ? 'shift:' + f.member : f.member + ':' + f.end, had = out.get(k);
    if (!had || (f.by || 0) > (had.by || 0)) out.set(k, f);
  }
  return [...out.values()];
}

/** What the causes and the trials ask again and again. `ends`: 'member:end' of the ends a connection is made at; `subs`: main part id → the parts welded to it. */
function context(state, built, marks, tol, gap) {
  const S = solids(state, built, null), index = solidIndex(S, { margin: tol + 1 }), subs = new Map(), ends = new Set(), byId = new Map(state.members.map((m) => [m.id, m]));
  for (const p of built.parts) if (p.attachTo) { if (!subs.has(p.attachTo)) subs.set(p.attachTo, []); subs.get(p.attachTo).push(p); }
  for (const c of state.connections) {
    if (isBeamEnd(c)) ends.add(c.beam + ':' + c.end);
    else if (c.type === 'gusset') ends.add(c.brace + ':' + c.end);
    else if (c.type === 'baseplate') ends.add(c.column + ':start').add(c.column + ':end');
    else if (c.type === 'splice' || c.type === 'mitre') {   // the end of the second member is the one nearest the first's
      const A = byId.get(c.a), B = byId.get(c.b);
      ends.add(c.a + ':' + c.aEnd);
      if (A && B) ends.add(c.b + ':' + (dist(B.start, A[c.aEnd]) < dist(B.end, A[c.aEnd]) ? 'start' : 'end'));
    }
  }
  return { state, built, marks, tol, gap, byId, index, whole: { index, byId: built.byId, lines: new Map() }, skip: intended(state, built), subs, ends, joints: null };
}
const midX = (p, q) => toLocal(p.frame, mul(add(q.start, q.end), 0.5), p.voff).x;   // the middle of part q, along p
/** The end of a member a point is at: 'start', 'end' or null. */
function endAt(p, at) { const x = toLocal(p.frame, at, p.voff).x, z = endZone(p); return x < z ? 'start' : x > p.length - z ? 'end' : null; }
/** Is something made at that end: a connection, a hole, a plate on it (also one that runs along the member as far as there)? A member welded to another is held by it. */
function made(ctx, p, end) {
  const z = endZone(p), near = (x) => (end === 'start' ? x < z : x > p.length - z);
  return !!p.attachTo || ctx.ends.has(p.id + ':' + end) || p.holes.some((h) => near(h.x)) || (ctx.subs.get(p.id) || []).some((q) => [q.start, q.end].some((w) => near(toLocal(p.frame, w, p.voff).x)));
}
/** Has a sloped member a plate across it at that end that is not square to it (it stands on the column, and the end was cut square)? */
function squareEnd(ctx, p, end) {
  const slope = Math.abs(p.frame.x[2]);
  if (slope < 0.02 || slope > 0.9) return false;
  return (ctx.subs.get(p.id) || []).some((q) => { const c = Math.abs(dot(q.frame.v, p.frame.x)); return q.profile.kind === 'PL' && c < 0.9999 && c > 0.7 && Math.abs(midX(p, q) - (end === 'start' ? 0 : p.length)) < 100; });
}

function causeOf(ctx, c) {
  if (c.kind === 'bolt') return { cause: 'bolt' };
  const A = ctx.built.byId.get(c.aPart), B = ctx.built.byId.get(c.bPart);
  if (!A || !B) return { cause: 'concrete' };
  const atA = loose(A) && endAt(A, c.at), atB = loose(B) && endAt(B, c.at);
  if (A.type === 'brace' && B.type === 'brace' && !atA && !atB) return { cause: 'cross', pair: [A, B] };
  const ends = [{ p: A, end: atA, other: B }, { p: B, end: atB, other: A }].filter((x) => x.end).sort((x, y) => (x.p.type === 'brace' ? 0 : 1) - (y.p.type === 'brace' ? 0 : 1));   // a brace gives way before a beam
  const free = ends.filter((x) => !made(ctx, x.p, x.end));
  if (free.length) return { cause: 'end', ends: free };
  if (ends.some((x) => x.other.type === 'column' && squareEnd(ctx, x.p, x.end))) return { cause: 'square' };
  return { cause: A.profile.kind === 'PL' || B.profile.kind === 'PL' ? 'plate' : 'member' };
}

// ---- fixes ----
const solidOf = (p) => solids({ footings: [] }, { parts: [p] }, null)[0];
/** The solids whose box the solid q, in the place of part `id`, is in; what is meant to meet it left out. */
function around(ctx, q, id) {
  const r = [0, 1, 2].map((k) => q.box.h.reduce((s, h, i) => s + h * Math.abs(q.box.ax[i][k]), 0));
  return ctx.index.within(q.box.c.map((v, k) => v - r[k]), q.box.c.map((v, k) => v + r[k]), ctx.tol + 1).filter((o) => o.id !== id && !ctx.skip.has(id + '|' + o.id) && obbOverlap(q.box, o.box, ctx.tol));
}
/** Do two solids run into each other (at a point `at` is true for)? */
const hits = (ctx, q, o, at = () => true) => obbOverlap(q.box, o.box, ctx.tol) && !!overlapOf(q, o, ctx.tol, { step: FINE, at });

function fixFor(ctx, place) {
  const { cause } = place;
  return cause === 'end' ? connect(ctx, place) || shorten(ctx, place) : cause === 'cross' ? shift(ctx, place) : cause === 'member' ? connect(ctx, place) : null;
}

/** The end cut back until it is clear of everything there, if that settles the place. */
function shorten(ctx, place) {
  for (const { p, end } of place.hit.ends) {
    if (!place.all.every((x) => x.cause === 'end' && x.ends.some((e) => e.p === p && e.end === end))) continue;
    // only the end's stretch is looked at: cutting it back cannot bring the rest anywhere new
    const max = endZone(p), reach = max + 100;
    const tail = (by) => solidOf({ ...p, cuts: p.cuts.filter((c) => c.end === end), length: reach - by, frame: { ...p.frame, o: add(p.frame.o, mul(p.frame.x, end === 'start' ? by : p.length - reach)) } });
    const q0 = tail(0), near = around(ctx, q0, p.id), inEnd = (w) => endAt(p, w) === end;
    let far = 0;   // how far from the end a point of the clash is
    for (const o of near) if (far <= MOST) overlapOf(q0, o, ctx.tol, { step: FINE, at: (w) => { if (inEnd(w)) { const { x } = toLocal(p.frame, w, p.voff); far = Math.max(far, end === 'start' ? x : p.length - x); } return far > MOST; } });
    const by = up(far + ctx.gap, 5), q = tail(by);
    if (by <= MOST && by < p.length / 2 && !near.some((o) => hits(ctx, q, o, inEnd))) return { kind: 'shorten', member: p.member, end, by };
  }
  return null;
}

/** How many bolts of the model are in a part, or would be in it there. */
function boltsIn(ctx, p) {
  const { x: ax, o } = p.frame;
  const bolts = ctx.built.bolts.filter((b) => { const d = sub(b.head, o), x = dot(d, ax); return x > -200 && x < p.length + 200 && len(sub(d, mul(ax, x))) < 400; });
  return boltClashes(ctx.state, { parts: [p], byId: new Map([[p.id, p]]), bolts }, { tol: ctx.tol, whole: ctx.whole }).length;
}
/** One of two crossing braces moved across both, just past the other. Neither may have anything made on it. */
function shift(ctx, place) {
  if (place.clashes.length !== 1) return null;
  const [A, B] = place.hit.pair, n0 = cross(A.frame.x, B.frame.x);
  if (len(n0) < 0.05) return null;   // side by side: they do not cross
  const n = norm(n0), round = A.profile.kind === 'CHS' && B.profile.kind === 'CHS';
  const half = (p) => (round ? p.profile.D / 2 : Math.abs(dot(p.frame.u, n)) * p.profile.width / 2 + Math.abs(dot(p.frame.v, n)) * p.profile.depth / 2);
  // what is measured across them is to the middle of their boxes
  const mid = (p) => add(p.frame.o, mul(p.frame.v, p.voff)), apart = dot(sub(mid(B), mid(A)), n);
  for (const [p, other, off] of [[B, A, apart], [A, B, -apart]]) {
    if (!p.member || p.attachTo || p.holes.length || ctx.subs.has(p.id) || ctx.ends.has(p.id + ':start') || ctx.ends.has(p.id + ':end')) continue;
    const was = solidOf(p), bolts = boltsIn(ctx, p), s0 = off >= 0 ? 1 : -1;   // the near side first
    for (const s of [s0, -s0]) {
      const by = up(half(p) + half(other) - s * off + 2, 1), vec = mul(n, s * by), there = { ...p, frame: { ...p.frame, o: add(p.frame.o, vec) } }, q = solidOf(there);
      // clear of the other, and in nothing it was not in before
      if (around(ctx, q, p.id).some((o) => hits(ctx, q, o) && (o.id === other.id || !hits(ctx, was, o)))) continue;
      if (boltsIn(ctx, there) <= bolts) return { kind: 'shift', member: p.member, by, vec: vec.map((v) => Math.round(v * 1000) / 1000) };
    }
  }
  return null;
}

/** A gusset joins angles, flats and tubes; a solid rod drawn as a thick tube needs an end of its own. */
const gussetable = (p) => ['L', 'PL', 'RHS'].includes(p.profile.kind) || (p.profile.kind === 'CHS' && p.profile.D > 60);
/** The connection the joint has none of (a shear tab on a column, a gusset), made on a copy of what is around it. */
function connect(ctx, place) {
  const { state, built, tol, marks } = ctx, ids = new Set(place.clashes.flatMap((c) => [c.aPart, c.bPart]).map((id) => built.byId.get(id)?.member).filter(Boolean));
  for (const a of place.asm) ids.add(a);
  ctx.joints ||= { beam: findJoints(state), brace: freeBraceEnds(state) };
  const free = (id, end) => { const p = built.byId.get(id); return p && !made(ctx, p, end); };
  const tab = ctx.joints.beam.find((j) => ids.has(j.beam) && ids.has(j.column) && free(j.beam, j.end));
  const gu = !tab && ctx.joints.brace.find((j) => ids.has(j.brace) && ids.has(j.support) && free(j.brace, j.end) && gussetable(built.byId.get(j.brace)));
  if (!tab && !gu) return null;
  const mine = tab ? tab.beam : gu.brace;
  if (place.clashes.some((c) => c.aPart !== mine && c.bPart !== mine)) return null;   // a clash of other parts stays
  const conn = tab ? { type: 'sheartab', beam: tab.beam, end: tab.end, column: tab.column } : { type: 'gusset', brace: gu.brace, end: gu.end, support: gu.support };
  // the copy: the members near the joint, whole assemblies, with the connections among them
  const at = ctx.byId.get(mine)[conn.end], near = new Set(membersOf(conn));
  for (const s of ctx.index.within(at.map((v) => v - 1500), at.map((v) => v + 1500))) if (s.member) near.add(s.member);
  for (const m of state.members) if (m.attach && near.has(m.id)) near.add(m.attach);
  const few = { ...state, members: state.members.filter((m) => near.has(m.id)), connections: state.connections.filter((c) => membersOf(c).every((id) => near.has(id))), bolts: [], stairs: [], plant: [], footings: state.footings.filter((f) => Math.hypot(f.x - at[0], f.y - at[1]) < 3000) };
  const model = { ...few, connections: [...few.connections, { ...conn, id: 'try', params: { ...DEFAULTS_OF[conn.type] } }] }, was = build(few), now = build(model);
  if (now.problems.some((x) => x.ref === 'try' && x.hard)) return null;
  // only the beam or brace and the new plates are other than they were: their clashes are the ones to look at. None new, and none left between the two assemblies
  const key = (c) => [c.aPart, c.bPart].sort().join('|'), side = (x) => (x.startsWith('footing:') ? x : marks.asmOf.get(x));
  const left = clashCheck(model, now, { tol, only: new Set([mine, ...now.parts.filter((p) => p.conn === 'try').map((p) => p.id)]) }).clashes;
  if (left.some((c) => place.asm.every((a) => side(c.aPart) === a || side(c.bPart) === a))) return null;
  if (left.length) { const base = new Set(clashCheck(few, was, { tol, only: new Set([mine]) }).clashes.map(key)); if (left.some((c) => !base.has(key(c)))) return null; }
  // nor may its bolts be in the way of anything, or anything in theirs
  return boltClashes(model, now, { tol }).length > boltClashes(few, was, { tol }).length ? null : { kind: 'connect', conn };
}

export function applyFixes(tx, fixes) {
  for (const f of fixes) {
    if (f.kind === 'connect') { tx.addConnection(f.conn); continue; }
    const m = tx.s.members.find((x) => x.id === f.member);
    if (!m) continue;
    if (m.gen) tx.detachMember(m.id);   // a member a plant steel record made: the record would put it back at its next change
    if (f.kind === 'shift') { tx.updateMember(m.id, { start: add(m.start, f.vec), end: add(m.end, f.vec) }); continue; }
    const step = mul(norm(sub(m[f.end === 'start' ? 'end' : 'start'], m[f.end])), f.by);
    // holes are kept from the start of the member: they stay where they are when it moves
    tx.updateMember(m.id, { [f.end]: add(m[f.end], step), ...(f.end === 'start' && m.holes.length ? { holes: m.holes.map((h) => ({ ...h, x: h.x - f.by })) } : {}) });
  }
}
