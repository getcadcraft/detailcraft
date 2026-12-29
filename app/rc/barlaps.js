/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes and numbers only; the app words them (rc.hand.lap.*) */
/**
 * barlaps.js — laps of a bar placed by hand, straight or bent (cc-rc, MW.1514). No DOM, millimetres.
 *
 * A bar is cut where its centre line is longer than the stock length. A lap lies wholly on a straight, clear of every bend by
 * `lapClear` bar diameters (rc setting, default 5). The fewest laps that keep every piece within the stock length are found exactly
 * (the places a lap centre may stand are intervals; the places reachable with j laps are intervals too).
 *
 *   cleanBarLap(x)                       → { mode 'none'|'equal'|'at', draw, side 'plane'|'square', half, top, at, bars?, cover?, clear? }
 *   barLine(pts, rc)                     → { total, straights: [{ n, s0, s1, a, b, dir, i }], bends: [{ s0, s1 }] }   stations along the centre line
 *   noLapZones(line, clear)              → [{ from, to }]           each bend and `clear` mm either side
 *   solveLaps({ line, L, stock, clear, pref?, count? })  → { ok, centres } | { ok: false, straight: { n, len, need } }
 *   snapPlace(line, L, clear, c)         → the nearest place a lap centre may stand
 *   dragLap({ line, L, clear, from, want, others })      → { at, stop: null | 'zone' | 'end' | 'lap' }
 *   cutPiece(line, s0, s1)               → { pts, shape }           the piece's own bends and shape letter
 *   lapBar(rec, bar, o)                  → { plan, L, laps: [{ at, len, share }], pieces, issues, req }   o = { settings, index, n, spacing }
 */
import { segments, cutLength, outDims } from './bars.js';
import { lap as lapLen, roundUp } from './anchorage.js';
import { lapShift, lapShareAt, LAP_DRAWS, MAX_AT, TOL } from './laps.js';

export const LAP_CLEAR_DIAMETERS = 5;
/** MW.1645: a bend of this radius (bar diameters) or more can take a lap (rc setting lapArc). */
export const LAP_ARC_DIAMETERS = 20;
export const BAR_LAP_MODES = Object.freeze(['none', 'equal', 'at']);
export const LAP_SIDES = Object.freeze(['plane', 'square']);
/** Cover to the lap when the bar was not placed on a face and none is typed: a beam's 40 mm cover plus a 10 mm stirrup. */
export const DEFAULT_LAP_COVER = 50;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r1 = (v) => Math.round(v * 10) / 10 + 0;
const inRange = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const places = (v) => [...new Set((Array.isArray(v) ? v : []).filter((q) => inRange(q, 0, 1e6)).map(r1))].sort((a, b) => a - b).slice(0, MAX_AT);

export function cleanBarLap(x) {
  const o = { mode: 'none', draw: 'side', side: 'plane', half: false, top: false, at: [] };
  if (!x || typeof x !== 'object') return o;
  if (BAR_LAP_MODES.includes(x.mode)) o.mode = x.mode;
  if (LAP_DRAWS.includes(x.draw)) o.draw = x.draw;
  if (LAP_SIDES.includes(x.side)) o.side = x.side;
  o.half = x.half === true;
  o.top = x.top === true;
  o.at = places(x.at);
  const bars = {};
  for (const [k, v] of Object.entries(x.bars && typeof x.bars === 'object' ? x.bars : {}).slice(0, 500)) {
    const i = Number(k), a = places(v);
    if (Number.isInteger(i) && i >= 0 && i < 500 && a.length) bars[i] = a;
  }
  if (Object.keys(bars).length) o.bars = bars;
  if (inRange(x.cover, 0, 500)) o.cover = x.cover;
  if (inRange(x.clear, 0, 5000)) o.clear = x.clear;
  if (x.odd === true) o.odd = true;   // MW.1656
  if (inRange(x.share, 1, 100)) o.share = x.share;
  return o;
}

/** The centre line with the station of everything on it. `i` = the number of the leg's first vertex; a bend of radius `wide` or more
 *  (MW.1645) can take a lap. */
export function barLine(pts, rc, wide = 0) {
  const straights = [], bends = [];
  let s = 0, leg = 0;
  const legOf = (a, b) => { const d = norm(sub(b, a)); while (leg < pts.length - 2 && dot(d, norm(sub(pts[leg + 1], pts[leg]))) < 1 - 1e-9) leg++; return leg; };
  const segs = segments(pts, rc);
  for (const g of segs) {
    if (g.k === 'L') {
      const l = len(sub(g.b, g.a));
      if (l > 1e-6) { const i = legOf(g.a, g.b); straights.push({ n: i + 1, i, s0: s, s1: s + l, a: g.a, b: g.b, dir: norm(sub(g.b, g.a)) }); }
      s += l;
    } else {
      const l = g.r * g.angle;
      bends.push({ s0: s, s1: s + l, i: g.i, r: g.r, c: g.c, a: g.a, b: g.b, angle: g.angle, wide: wide > 0 && g.r >= wide - 1e-6 });
      s += l;
      leg++;
    }
  }
  return { total: s, straights, bends, pts, rc };
}

export function noLapZones(line, clear) {
  const zones = line.bends.filter((b) => !b.wide).map((b) => ({ from: Math.max(0, b.s0 - clear), to: Math.min(line.total, b.s1 + clear) }));
  // MW.1656: a hook at an end is a bend there
  if (line.hooked?.[0]) zones.push({ from: 0, to: Math.min(line.total, clear) });
  if (line.hooked?.[1]) zones.push({ from: Math.max(0, line.total - clear), to: line.total });
  return zones;
}

/** The point and direction at station s inside a bend. */
function onArc(b, s) {
  const u = norm(sub(b.a, b.c)), w = sub(b.b, b.c), v = norm(sub(w, mul(u, dot(w, u))));
  const t = Math.max(0, Math.min(b.angle, (s - b.s0) / b.r));
  return { p: add(b.c, add(mul(u, b.r * Math.cos(t)), mul(v, b.r * Math.sin(t)))), dir: norm(add(mul(u, -Math.sin(t)), mul(v, Math.cos(t)))) };
}

// ---------------------------------------------------------------- intervals
function merge(list) {
  const s = list.filter(([a, b]) => b >= a - 1e-6).map(([a, b]) => [a, Math.max(a, b)]).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const v of s) { const last = out[out.length - 1]; if (last && v[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], v[1]); else out.push(v); }
  return out;
}
const meet = (x, y) => merge(x.flatMap(([a, b]) => y.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])));
const nearest = (set, v) => {
  let best = null;
  for (const [a, b] of set) { const c = Math.min(b, Math.max(a, v)); if (best === null || Math.abs(c - v) < Math.abs(best - v)) best = c; }
  return best;
};
/** Where the centre of a lap of length L may stand: on a straight, the whole lap clear of every zone. */
export function lapRoom(line, L, clear) {
  const zones = noLapZones(line, clear);
  let free = [[0, line.total]];
  for (const z of zones) free = free.flatMap(([a, b]) => (z.to <= a || z.from >= b ? [[a, b]] : [[a, z.from], [z.to, b]].filter(([p, q]) => q > p)));
  return merge(free.map(([a, b]) => [a + L / 2, b - L / 2]));
}
export function snapPlace(line, L, clear, c) { const p = nearest(lapRoom(line, L, clear), c); return p === null ? null : p; }

export function solveLaps({ line, L, stock, clear, pref = null, count = null }) {
  const total = line.total, lead = line.adds?.[0] || 0, trail = line.adds?.[1] || 0;   // MW.1656: what the hooks add to the end pieces
  const fits = total + lead + trail <= stock + 1e-6;
  if (count === null && fits) return { ok: true, centres: [] };
  if (count === 0) return fits ? { ok: true, centres: [] } : { ok: false, straight: null };
  const room = lapRoom(line, L, clear);
  const step = stock - L;
  const last = [[total + trail + L / 2 - stock, total - L / 2]];
  const reach = [meet(room, [[L / 2, stock - lead - L / 2]])];
  let found = null;
  for (let k = 1; k <= MAX_AT && step >= L - 1e-6; k++) {
    const R = reach[k - 1];
    if (!R.length) break;
    if (count === null ? meet(R, last).length : k === count) { if (meet(R, last).length) found = k; break; }
    reach.push(meet(merge(R.map(([a, b]) => [a + L, b + step])), room));
  }
  if (found === null) {
    // the straight that stands in the way: the first one past what can be reached that cannot hold a lap
    const far = Math.max(0, ...reach.flatMap((R) => R.map(([, b]) => b + L / 2)));
    const holds = (q) => room.some(([a, b]) => Math.min(b, q.s1 - L / 2) - Math.max(a, q.s0 + L / 2) >= -1e-6);
    const short = line.straights.filter((q) => !holds(q));
    const next = short.filter((q) => q.s1 > far).sort((a, b) => a.s0 - b.s0)[0] || short[short.length - 1] || line.straights[line.straights.length - 1];
    const full = next.s1 - next.s0;
    return { ok: false, straight: { n: next.n, len: r1(full), need: r1(L + clear * ((next.i > 0 ? 1 : 0) + (next.i < line.pts.length - 2 ? 1 : 0))) } };
  }
  const k = found;
  const even = (total + k * L) / (k + 1);
  const want = (j) => (pref && pref.length === k ? pref[j] : (j + 1) * (even - L) + L / 2);
  const centres = new Array(k);
  centres[k - 1] = nearest(meet(reach[k - 1], last), want(k - 1));
  for (let j = k - 2; j >= 0; j--) centres[j] = nearest(meet(reach[j], [[centres[j + 1] - step, centres[j + 1] - L]]), want(j));
  return { ok: true, centres };
}

export function dragLap({ line, L, clear, from, want, others = [] }) {
  const w = Math.round(Number(want) / 5) * 5;
  if (!Number.isFinite(w)) return { at: from, stop: null };
  const zones = noLapZones(line, clear);
  let lo = L / 2, hi = line.total - L / 2, loWhy = 'end', hiWhy = 'end';
  for (const z of zones) {
    if (z.to + L / 2 <= from + TOL && z.to + L / 2 > lo) { lo = z.to + L / 2; loWhy = 'zone'; }
    if (z.from - L / 2 >= from - TOL && z.from - L / 2 < hi) { hi = z.from - L / 2; hiWhy = 'zone'; }
  }
  for (const q of others) {
    if (q < from && q + L > lo) { lo = q + L; loWhy = 'lap'; }
    if (q > from && q - L < hi) { hi = q - L; hiWhy = 'lap'; }
  }
  if (w > hi + 1e-9) return { at: r1(Math.max(from, hi)), stop: hiWhy };
  if (w < lo - 1e-9) return { at: r1(Math.min(from, lo)), stop: loWhy };
  return { at: r1(w), stop: null };
}

/** The point, direction and straight (or bend) at station s. */
export function pointAt(line, s) {
  const arc = line.bends.find((b) => b.r > 0.01 && s > b.s0 + 1e-6 && s < b.s1 - 1e-6);
  if (arc) return { ...onArc(arc, s), arc };
  let q = line.straights.find((x) => s >= x.s0 - 1e-6 && s <= x.s1 + 1e-6);
  if (!q) q = line.straights.reduce((a, b) => (Math.min(Math.abs(b.s0 - s), Math.abs(b.s1 - s)) < Math.min(Math.abs(a.s0 - s), Math.abs(a.s1 - s)) ? b : a));
  return { p: add(q.a, mul(q.dir, Math.max(0, Math.min(q.s1 - q.s0, s - q.s0)))), dir: q.dir, q };
}

function shapeOf(pts, custom) {
  if (pts.length === 2) return 'S';
  if (custom) return 'K';
  const d = [];
  for (let i = 1; i < pts.length; i++) d.push(norm(sub(pts[i], pts[i - 1])));
  const square = (i) => Math.abs(dot(d[i], d[i + 1])) < 0.02;
  if (pts.length === 3 && square(0)) return 'L';
  if (pts.length === 4 && square(0) && square(1) && dot(cross(d[0], d[1]), cross(d[1], d[2])) > 0.9) return 'U';
  return 'K';
}
/** The piece of the centre line between two stations: its own vertices and bend radius (one per corner when they differ from `def`,
 *  the size table's bend). A cut inside an arc ends the piece on the arc (MW.1645). */
export function cutPiece(line, s0, s1, def = Array.isArray(line.rc) ? null : line.rc) {
  const inner = [], radii = [];
  for (const b of line.bends) {
    if (b.s1 <= s0 + 1e-6 || b.s0 >= s1 - 1e-6) continue;
    if (b.s0 >= s0 - 1e-6 && b.s1 <= s1 + 1e-6) inner.push(line.pts[b.i]);
    else {
      const sa = Math.max(s0, b.s0), sb = Math.min(s1, b.s1), phi = (sb - sa) / (b.r || 1);
      if (!(b.r > 0.01) || phi < 1e-5) continue;
      const q = onArc(b, sa);
      inner.push(add(q.p, mul(q.dir, b.r * Math.tan(phi / 2))));
    }
    radii.push(b.r);
  }
  const pts = [pointAt(line, s0).p, ...inner, pointAt(line, s1).p];
  const custom = def === null || radii.some((r) => Math.abs(r - def) > 0.01);
  return { pts, shape: shapeOf(pts, custom && def !== null), rc: custom ? radii : def };
}

/** The design-code options of a placed bar's lap, and where each came from. */
function inputs(rec, plan, spacing, db) {
  const cover = plan.cover ?? rec.cover ?? DEFAULT_LAP_COVER;
  const coverFrom = plan.cover !== undefined ? 'typed' : rec.cover !== undefined ? 'face' : 'default';
  const clear = plan.clear ?? (spacing > db ? Math.round((spacing - db) * 10) / 10 : null);
  const clearFrom = plan.clear !== undefined ? 'typed' : clear !== null ? 'set' : 'alone';
  return { cover, coverFrom, clear, clearFrom, top: plan.top };
}

/**
 * The laps and pieces of bar `index` of `n` (a set) whose centre line in its own frame is `loc` = { pts, rc }.
 * o = { settings, index, n, spacing }
 */
export function lapBar(rec, bar, loc, o) {
  const S = o.settings, plan = cleanBarLap(rec.lapPlan), full = loc;
  const hooks = loc.hooks || [null, null], adds = loc.adds || [0, 0];
  if (loc.core) loc = loc.core;
  const line = barLine(loc.pts, loc.rc, (S.lapArc ?? LAP_ARC_DIAMETERS) * bar.db);
  line.hooked = [!!hooks[0], !!hooks[1]];
  line.adds = adds;
  const def = full.def ?? loc.rc;
  const clear = (S.lapClear ?? LAP_CLEAR_DIAMETERS) * bar.db;
  const inp = inputs(rec, plan, o.spacing || 0, bar.db);
  const opts = { code: S.code, fc: S.fc, fy: S.fy, lambda: S.lambda, coating: S.coating, gammaC: S.gammaC, gammaS: S.gammaS, alphaCt: S.alphaCt, lapClass: S.lapClass,
    top: inp.top, cover: inp.cover, clear: inp.clear === null ? Infinity : inp.clear, confined: true };
  const reqAt = (share) => lapLen(bar, { ...opts, lapPct: share });
  const lengthAt = (share) => roundUp(reqAt(share).value);
  const issues = [];
  const index = o.index || 0, n = o.n || 1;
  const staggered = plan.half && (n > 1 || plan.share !== undefined);
  const odd = (index + (plan.odd ? 1 : 0)) % 2;   // MW.1656: a split set keeps which bars were the shifted ones
  const share = o.share ?? plan.share ?? (staggered ? 100 * Math.ceil(n / 2) / n : 100);   // o.share: counted over a set's places typed by hand
  const req = reqAt(share), L = roundUp(req.value);
  const out = { plan, line, L, req, inputs: inp, share, clear, laps: [], pieces: [], issues };
  const sh = full.base || loc;
  out.def = def;
  const whole = () => { out.pieces = [{ hooks, pts: loc.pts, rc: loc.rc, shape: rec.shape, s0: 0, s1: line.total, length: cutLength(rec.shape, sh.pts, bar, sh.rc) + (full.extra || 0) + adds[0] + adds[1] }]; return out; };
  if (plan.mode === 'none') return whole();
  let centres = [];
  if (plan.mode === 'at') {
    if (req.noLap) issues.push({ code: 'no-lap' });
    const own = plan.bars?.[index];
    const list = own || (staggered && odd ? plan.at.map((c) => c + lapShift(L)) : plan.at);
    for (const c of list) {
      const p = snapPlace(line, L, clear, c);
      if (p === null || (centres.length && p - centres[centres.length - 1] < L - TOL)) { issues.push({ code: 'lap-out', at: r1(c) }); continue; }
      centres.push(p);
    }
  } else {
    if (line.total + adds[0] + adds[1] <= S.stock + 1e-6) return whole();
    if (req.noLap) { issues.push({ code: 'no-lap' }); return whole(); }
    let base = null;
    const shift = staggered ? lapShift(L) : 0;
    if (shift) base = solveLaps({ line, L, stock: S.stock - shift / 2, clear });   // room for the neighbours to lap either side
    if (!base?.ok) base = solveLaps({ line, L, stock: S.stock, clear });
    if (!base.ok) { issues.push({ code: base.straight ? 'lap-straight' : 'lap-long', ...(base.straight || { len: r1(line.total), stock: S.stock }) }); return whole(); }
    centres = base.centres;
    if (shift && centres.length) {
      const sg = odd ? 1 : -1;
      const mine = solveLaps({ line, L, stock: S.stock, clear, pref: centres.map((c) => c + sg * shift / 2), count: centres.length });
      if (mine.ok) centres = mine.centres;
    }
  }
  if (!centres.length) { whole(); if (line.total + adds[0] + adds[1] > S.stock + 1e-6) issues.push({ code: 'lap-long', len: r1(line.total), stock: S.stock }); return out; }
  out.laps = centres.map((c) => ({ at: r1(c), len: L, share }));
  for (let j = 0; j <= centres.length; j++) {
    const s0 = j === 0 ? 0 : centres[j - 1] - L / 2, s1 = j === centres.length ? line.total : centres[j] + L / 2;
    const c = cutPiece(line, s0, s1, def);
    const length = cutLength(c.shape, c.pts, bar, c.rc) + (j === 0 ? adds[0] : 0) + (j === centres.length ? adds[1] : 0);
    out.pieces.push({ ...c, s0, s1, length, hooks: [j === 0 ? hooks[0] : null, j === centres.length ? hooks[1] : null] });
    if (s1 - s0 > S.stock + 0.5) issues.push({ code: 'lap-long', len: r1(s1 - s0), stock: S.stock });
  }
  cranksAtLaps(out.pieces, full.lapCranks);
  return out;
}

/** MW.1656: a crank at a lap joggles only the piece that holds it: the pieces on the far side of the lap go back onto the line (those
 *  past it, or for an 'after' crank those short of it). A piece at such a lap is marked, so the drawing's side-by-side offset is not
 *  added on top of the real one. */
function cranksAtLaps(pieces, cranks) {
  if (!cranks?.length || pieces.length < 2) return;
  const far = (c, pc) => (c.after ? pc.s1 <= c.s0 + 1 : pc.s0 >= c.s1 - 1);
  pieces.forEach((pc, j) => {
    for (const c of cranks) if (far(c, pc)) { const k = c.after ? -1 : 1; pc.pts = pc.pts.map((p) => [p[0] - k * c.by[0], p[1] - k * c.by[1], (p[2] || 0) - k * c.by[2]]); }
    const before = pieces[j - 1];
    if (before && cranks.some((c) => far(c, pc) !== far(c, before))) { pc.cranked = true; before.cranked = true; }
  });
}

/** When laps of a set are placed by hand: the largest share of bars lapped at one section. */
export function setShare(lists, L) { return Math.max(0, ...lists.flatMap((l) => l.map((c) => lapShareAt(c, lists, L)))); }

/** The normal of the plane a centre line lies in (within 1 mm), [0, 0, 1] for a bar flat in its own frame; null = not in one plane. */
export function planeNormal(pts) {
  if (pts.every((p) => Math.abs(p[2] || 0) <= 1e-6)) return [0, 0, 1];
  const o = pts[0], at = (p) => [p[0] - o[0], p[1] - o[1], (p[2] || 0) - (o[2] || 0)];
  let x = null, n = null, best = 1;
  for (const p of pts) { const v = at(p); if (len(v) > best) { best = len(v); x = v; } }
  if (!x) return [0, 0, 1];
  x = norm(x);
  best = 1;
  for (const p of pts) { const q = cross(x, at(p)); if (len(q) > best) { best = len(q); n = norm(q); } }
  if (!n) n = norm(cross(x, Math.abs(x[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]));
  if (n[2] < -1e-9) n = mul(n, -1);
  return pts.every((p) => Math.abs(dot(at(p), n)) <= 1) ? n : null;
}

/** The plane of the legs at station s: its normal and the bend nearest to s (MW.1645). */
function planeAt(line, s) {
  let best = null, d = Infinity;
  for (const b of line.bends) { const e = Math.max(b.s0 - s, s - b.s1, 0); if (e < d && b.r > 0.01) { d = e; best = b; } }
  const t = pointAt(line, s).dir;
  let n = best ? cross(sub(best.a, best.c), sub(best.b, best.c)) : [0, 0, 1];
  if (len(n) < 1e-9 || len(cross(n, t)) < 1e-9) n = cross(t, Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]);
  return { n: norm(n), t, bend: best };
}

/** The direction across the bar at station s: in the bar's plane (or the plane of the legs there). */
export function acrossAt(line, s) {
  const n = planeNormal(line.pts) || planeAt(line, s).n;
  return norm(cross(n, pointAt(line, s).dir));
}

/**
 * A piece's points and radii moved sideways by d so the second bar of a lap lies beside the first: in the bar's plane, to the inside of
 * the shape (mitred at the bends; an arc's radius less or more by d), or square to the plane. A bar out of plane is moved in the plane
 * of the legs at the lap (station `at`). → { pts, rc }
 */
export function besidePiece(pc, line, d, side, at = pc.s0 || 0, wide = 0) {
  const all = line.pts, n = planeNormal(all), rc = pc.rc ?? line.rc;
  if (!n) {
    const q = planeAt(line, at);
    let v = side === 'square' ? q.n : norm(cross(q.n, q.t));
    if (side !== 'square' && q.bend && dot(sub(q.bend.c, pointAt(line, at).p), v) < 0) v = mul(v, -1);
    return { pts: pc.pts.map((p) => add(p, mul(v, d))), rc };
  }
  if (side === 'square') return { pts: pc.pts.map((p) => [p[0] - d * n[0], p[1] - d * n[1], (p[2] || 0) - d * n[2]]), rc };
  const { pts, k } = shifted(pc.pts, all, d, n);
  let radii = rc;
  const out = [];
  let changed = false;
  for (let i = 1; i < pc.pts.length - 1; i++) {
    let r = Array.isArray(rc) ? rc[i - 1] : rc;
    if (wide > 0 && r >= wide - 1e-6) {
      const left = dot(cross(norm(sub(pc.pts[i], pc.pts[i - 1])), norm(sub(pc.pts[i + 1], pc.pts[i]))), n) > 0;
      r += left ? -k : k;
      changed = true;
    }
    out.push(r);
  }
  if (changed) radii = out;
  return { pts, rc: radii };
}
function shifted(pts, all, d, n) {
  const mid = mul(all.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / all.length);
  const dirs = [];
  for (let i = 1; i < pts.length; i++) dirs.push(norm(sub(pts[i], pts[i - 1])));
  const perp = dirs.map((t) => { const q = cross(n, t); return len(q) < 1e-6 ? [0, 1, 0] : norm(q); });
  let score = 0;
  for (let i = 0; i < dirs.length; i++) score += dot(sub(mid, mul(add(pts[i], pts[i + 1]), 0.5)), perp[i]);
  const k = score < -1e-6 ? -d : d;
  return { k, pts: pts.map((p, i) => {
    const a = perp[Math.max(0, i - 1)], b = perp[Math.min(perp.length - 1, i)];
    const c = 1 + dot(a, b);
    return add(p, mul(c < 0.2 ? b : mul(add(a, b), 1 / c), k));
  }) };
}

/** Points of a bar read from a file as a flat shape: → { ok, frame, pts: [[a, b]] } | { ok: false } when they are not in one plane. */
export function flatten(points) {
  if (!Array.isArray(points) || points.length < 2) return { ok: false };
  const o = points[0], x = norm(sub(points[1], o));
  let y = null, best = 1e-6;
  for (const p of points) { const v = sub(p, o), q = sub(v, mul(x, dot(v, x))); if (len(q) > best) { best = len(q); y = norm(q); } }
  if (!y) y = norm(cross(Math.abs(x[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], x));
  const z = cross(x, y);
  if (points.some((p) => Math.abs(dot(sub(p, o), z)) > 2)) return { ok: false };
  const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
  return { ok: true, frame: { o: o.slice(), x, y }, pts: points.map((p) => [r3(dot(sub(p, o), x)), r3(dot(sub(p, o), y))]) };
}
export { outDims };
