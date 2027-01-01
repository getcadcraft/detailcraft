/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — refusal codes and shape codes only; the app words them (rc.hand.err.*) */
/**
 * handbars.js — bars placed by hand in space, one bar or a set spaced along a path (cc-rc, MW.1513). No DOM, millimetres.
 *
 *   cleanPlaced(rec, bars)        → { ok: true, rec } | { ok: false, code, vars }   (untrusted: a saved model, an IFC pset)
 *   localPts(rec, bar)            → { pts: [[a, b, c] in the bar's own frame], rc }
 *   layout(rec, bar)              → { ok, frames: [{ o, x, y, z, at }], info: { n, spacing, max, min, path, rest, corners } } | refusal
 *   placedGroups(list, bars)      → groups (elements.js shape, one per record) for the schedule, the view and the IFC writer
 *
 * record = { id, mark, bar, shape 'S'|'L'|'U'|'T'|'K', dims { A, B, C } (out to out, as the schedule names them), pts (K: [[a, b]…] in the
 *            frame), frame { o, x, y }, host? (a concrete element's id), set?, lapPlan? (kept for a lap plan, not read here), phase?,
 *            ends? [start, end], cranks? [...] (barends.js, MW.1656), flip? (start and end changed round), turned? (turned over about x) }
 * set = { path: [[x, y, z]… 2 to 64], rule: { kind: 'max', s } | { kind: 'fixed', n } | { kind: 'nAt', n, s } | { kind: 'clear', g },
 *         startOff, endOff, side 1 | -1 }
 * A set's bars have their origin on the path and their own x, y in the plane square to the path there; the first leg takes the record
 * frame's x, and the frame is carried round each turn with the path. At a corner no bar is closer than half a spacing unless the rule's
 * position falls on the corner (then one bar, on the bisector plane). With 'max', bars are added until no two neighbours are farther
 * apart than the spacing.
 */
import { bend, outDims, cutLength, closedTie, segments, legs, radiusAt, attachHooks, hookAdd, centerLength } from './bars.js';
import { cleanEnds, cleanCranks, crankLine, tableTail, hookWays, FIT_SIZES } from './barends.js';   // MW.1656
import { setOut, HAIR } from './setout.js';
import { lapBar, besidePiece, pointAt, acrossAt, planeNormal, setShare, LAP_ARC_DIAMETERS } from './barlaps.js';   // MW.1514: laps of a placed bar
import { lapMarks } from './laps.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;

export const HAND_SHAPES = ['S', 'L', 'U', 'T', 'K'];
/** The legs a shape is typed with (the schedule's columns). */
export const SHAPE_DIMS = { S: ['A'], L: ['A', 'B'], U: ['A', 'B', 'C'], T: ['A', 'B', 'C'], K: [] };
export const MAX_POINTS = 64, MAX_SET_BARS = 500, MAX_PLACED = 20000;
const RULES = ['max', 'fixed', 'nAt', 'clear', 'at'];   // 'at' (MW.1656): each bar's own place along the path, kept by a split

const bad = (code, vars = {}) => ({ ok: false, code, vars });
const point = (p, n) => (Array.isArray(p) && p.length === n && p.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e7) ? p.slice() : null);

export const bendOf = (rec, bar) => bend(bar, rec.shape === 'T' ? 'tie' : 'main').rc;

/** The centre line as the shape's legs give it, before cranks and hooks. */
function shapePts(rec, bar) {
  const rc = bendOf(rec, bar), h = bar.db / 2, d = rec.dims || {};
  let pts;
  if (rec.shape === 'S') pts = [[0, 0, 0], [d.A, 0, 0]];
  else if (rec.shape === 'L') pts = [[0, 0, 0], [d.A - h, 0, 0], [d.A - h, d.B - h, 0]];
  else if (rec.shape === 'U') pts = [[0, d.B - h, 0], [0, 0, 0], [d.A - 2 * h, 0, 0], [d.A - 2 * h, d.C - h, 0]];
  else if (rec.shape === 'T') {
    const w = d.A - bar.db, hh = d.B - bar.db;
    pts = closedTie([w / 2, hh / 2, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0], w, hh, d.C + rc * Math.tan(67.5 * Math.PI / 180), bar.db);
  } else pts = (rec.pts || []).map((p) => [p[0], p[1], p[2] || 0]);
  if (rec.shape === 'K' && rec.radii) return { pts, rc: pts.slice(1, -1).map((_, i) => rec.radii[i] ?? rc), def: rc };   // MW.1645
  return { pts, rc, def: rc };
}

const hooked = (e) => e?.kind === 'hook';
/** MW.1656: does this record need a build that knows hooks, fittings, cranks, Flip and set stations? */
export const hasEnds = (rec) => !!(rec && (rec.ends || rec.cranks || rec.flip || rec.turned || rec.set?.rule?.kind === 'at' || rec.lapPlan?.odd || rec.lapPlan?.share !== undefined));
const turnOver = (p) => [p[0], -p[1] + 0, -p[2] + 0];

/**
 * The centre line in the bar's own frame, with its cranks and hooks. code picks the hook tail table.
 * → { pts, rc, def, base (the shape alone), core (cranked, no hooks), hooks: [start, end], adds: [mm, mm] (what each end adds to the
 *    cut length), extra (what the cranks add), ends, refused? }
 */
export function localPts(rec, bar, code = 'aci') {
  const base = shapePts(rec, bar), def = base.def;
  if (rec.shape === 'T' || !(rec.ends || rec.cranks || rec.flip || rec.turned)) return { ...base, base, core: base, hooks: [null, null], adds: [0, 0], extra: 0, ends: null };
  let cranks = rec.cranks;
  if (rec.flip && cranks) {   // cranks are kept from the bar's start as it is now; the line is built from the shape's own start
    const L = centerLength(base.pts, base.rc);
    cranks = cranks.map((c) => ({ ...c, at: L - c.at - c.length, side: Math.abs(c.side) === 1 ? -c.side : c.side })).sort((a, b) => a.at - b.at);
  }
  const made = crankLine(base.pts, base.rc, def, cranks);
  let { pts, rc } = made.ok ? made : base;
  let ways = hookWays(pts);
  if (rec.flip) { pts = pts.slice().reverse(); if (Array.isArray(rc)) rc = rc.slice().reverse(); ways = [ways[1], ways[0]]; }
  if (rec.turned) { pts = pts.map(turnOver); ways = ways.map(turnOver); }
  const hooks = [0, 1].map((i) => { const e = rec.ends?.[i]; return hooked(e) ? { angle: e.angle, tail: e.tail ?? tableTail(bar, e.angle, code) ?? 0, u: ways[i] } : null; });
  const adds = [0, 1].map((i) => hookAdd(def, hooks[i]) + (rec.ends?.[i]?.allow || 0));
  // a crank at a lap, in the bar's order as it is now: where it stands and what it moves what follows by
  const lapCranks = (made.ok ? made.marks : []).filter((m) => m.crank.lap).map((m) => {
    const k = cranks.indexOf(m.crank), c = rec.flip ? rec.cranks.find((q) => Math.abs(q.at - (centerLength(base.pts, base.rc) - cranks[k].at - cranks[k].length)) < 0.01) : m.crank;
    const by = rec.flip ? [-m.shift[0], -m.shift[1], -m.shift[2]] : m.shift;
    return { s0: c.at, s1: c.at + c.length, after: c.lap === 'after', by: rec.turned ? turnOver(by) : by };
  });
  return { ...attachHooks(pts, rc, def, hooks), lapCranks, def, base, core: { pts, rc, def }, hooks, adds, extra: made.ok ? made.extra : 0, ends: rec.ends || null,
    ...(made.ok ? {} : { refused: made }) };
}

/** MW.1656: what an end is in words of numbers: the tail used (null when the table has none and none is typed). */
export function endsUsed(rec, bar, code = 'aci') {
  return rec.ends ? rec.ends.map((e) => (hooked(e) ? { ...e, tail: e.tail ?? tableTail(bar, e.angle, code), typed: e.tail !== undefined } : e)) : null;
}

/** MW.1645: does this record need a build that knows curved and non-planar bars? */
export const isCurved = (rec) => !!(rec && (rec.radii || (rec.shape === 'K' && rec.pts?.some((p) => p.length === 3))));

/** MW.1645: what tells two pieces with the same legs apart: corner radii off the size table's bend and, out of one plane, the bend
 *  angles and the turn from each bend's plane to the next (signed, so a mirrored bar is another bar). → null or { radii?, space?, key } */
export function formOf(pts, rc, def) {
  const radii = Array.isArray(rc) && rc.some((r) => Math.abs(r - def) > 0.5) ? rc.map((r) => Math.round(r)) : null;
  const space = !planeNormal(pts);
  if (!radii && !space) return null;
  let turns = [];
  if (space) {
    const d = [];
    for (let i = 1; i < pts.length; i++) d.push(norm(sub(pts[i], pts[i - 1])));
    const deg = (v) => Math.round(v * 180 / Math.PI) + 0;
    let prev = null;
    for (let i = 1; i < d.length; i++) {
      const n = cross(d[i - 1], d[i]);
      if (len(n) < 1e-6) continue;
      turns.push(deg(Math.atan2(len(n), dot(d[i - 1], d[i]))));
      if (prev) turns.push(deg(Math.atan2(dot(cross(prev, norm(n)), d[i - 1]), dot(prev, norm(n)))));
      prev = norm(n);
    }
  }
  return { ...(radii ? { radii } : {}), ...(space ? { space: true } : {}), key: (radii ? 'R' + radii.join(',') : '') + (space ? ' T' + turns.join(',') : '') };
}

/** A leg too short for the bends at its ends: its number (from 1), else 0. */
function shortLeg(pts, rc) {
  const L = legs(pts), tl = [];
  for (let i = 0; i < pts.length; i++) {
    if (i === 0 || i === pts.length - 1) { tl.push(0); continue; }
    const th = Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(pts[i], pts[i - 1])), norm(sub(pts[i + 1], pts[i]))))));
    if (th > Math.PI - 1e-3) return i + 1;
    tl.push(th < 1e-6 ? 0 : radiusAt(rc, i) * Math.tan(th / 2));
  }
  for (let i = 0; i < L.length; i++) if (L[i] < tl[i] + tl[i + 1] - 0.1 || L[i] < 0.5) return i + 1;
  return 0;
}

/** A frame made square: x of length 1, y square to it. null when they cannot be. */
export function cleanFrame(f) {
  const o = point(f?.o, 3), x0 = point(f?.x, 3), y0 = point(f?.y, 3);
  if (!o || !x0 || !y0 || len(x0) < 1e-6) return null;
  const x = norm(x0), y1 = sub(y0, mul(x, dot(y0, x)));
  if (len(y1) < 1e-6) return null;
  return { o: o.map(r3), x: x.map(r9), y: norm(y1).map(r9) };
}

function cleanSet(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.path)) return bad('path');
  if (s.path.length > MAX_POINTS) return bad('points', { max: MAX_POINTS });
  const path = [];
  for (const p of s.path) {
    const q = point(p, 3);
    if (!q) return bad('path');
    if (!path.length || len(sub(q, path[path.length - 1])) > 0.5) path.push(q.map(r3));
  }
  if (path.length < 2) return bad('path');
  for (let i = 2; i < path.length; i++) if (dot(norm(sub(path[i - 1], path[i - 2])), norm(sub(path[i], path[i - 1]))) < -0.999) return bad('path-back', { n: i });
  const r = s.rule || {}, kind = RULES.includes(r.kind) ? r.kind : null;
  if (!kind) return bad('rule');
  const rule = { kind };
  if (kind === 'max' || kind === 'nAt') { const v = Number(r.s); if (!(v >= 5 && v <= 10000)) return bad('spacing'); rule.s = v; }
  if (kind === 'fixed' || kind === 'nAt') { const n = Math.round(Number(r.n)); if (!(n >= 1 && n <= MAX_SET_BARS)) return bad('count', { max: MAX_SET_BARS }); rule.n = n; }
  if (kind === 'clear') { const g = Number(r.g); if (!(g >= 0 && g <= 500)) return bad('gap'); rule.g = g; }
  if (kind === 'at') {
    const st = Array.isArray(r.stations) ? r.stations.map(Number) : [];
    if (!st.length || st.length > MAX_SET_BARS || st.some((v, i) => !(v >= 0 && v <= 1e7) || (i && v < st[i - 1]))) return bad('rule');
    rule.stations = st;
  }
  const off = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 1e6 ? Number(v) : 0);
  return { ok: true, set: { path, rule, startOff: off(s.startOff), endOff: off(s.endOff), side: Number(s.side) === -1 ? -1 : 1 } };
}

export function cleanPlaced(r, bars) {
  if (!r || typeof r !== 'object') return bad('record');
  const bar = bars.get(String(r.bar));
  if (!bar) return bad('size', { bar: String(r.bar ?? '').slice(0, 10) });
  if (!HAND_SHAPES.includes(r.shape)) return bad('shape');
  const out = { mark: String(r.mark ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '').trim().slice(0, 20), bar: bar.name, shape: r.shape, dims: {} };
  for (const k of SHAPE_DIMS[r.shape]) {
    const v = Number(r.dims?.[k]);
    if (!Number.isFinite(v) || v <= 0 || v > 60000) return bad('dim', { dim: k });
    out.dims[k] = r3(v);
  }
  if (r.shape === 'K') {
    if (!Array.isArray(r.pts) || r.pts.length < 2) return bad('few');
    if (r.pts.length > MAX_POINTS) return bad('points', { max: MAX_POINTS });
    const pts = [], radii = [];
    for (let i = 0; i < r.pts.length; i++) {
      const q0 = point(r.pts[i], 2) || point(r.pts[i], 3);
      if (!q0) return bad('record');
      const q = [q0[0], q0[1], q0[2] || 0], last = pts[pts.length - 1];
      // MW.1645: radii[j] belongs to the inner point j + 1
      const v = i > 0 && i < r.pts.length - 1 ? r.radii?.[i - 1] : null;
      let rad = null;
      if (v !== null && v !== undefined && v !== '' && v !== 0) {
        rad = Number(v);
        if (!(rad >= bar.db / 2 && rad <= 1e6)) return bad('radius', { n: i + 1, min: Math.ceil(bar.db / 2) });
      }
      if (!last || Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2]) > 0.5) { pts.push(q.map(r3)); radii.push(rad === null ? null : r3(rad)); }
      else if (rad !== null) radii[radii.length - 1] = r3(rad);
    }
    if (pts.length < 2) return bad('few');
    out.pts = pts.some((p) => Math.abs(p[2]) > 1e-6) ? pts : pts.map((p) => [p[0], p[1]]);
    const inner = radii.slice(1, -1);
    if (inner.some((v) => v !== null)) out.radii = inner;
    for (let i = 1; i < pts.length - 1; i++) {
      const th = Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(pts[i], pts[i - 1])), norm(sub(pts[i + 1], pts[i]))))));
      if (th > Math.PI - 0.01) return bad('half', { n: i + 1 });
    }
  }
  // MW.1656: ends, cranks and the two flags
  const ce = cleanEnds(r.ends);
  if (!ce.ok) return ce;
  if (ce.ends) { if (out.shape === 'T') return bad('end-tie'); out.ends = ce.ends; }
  const cc = cleanCranks(r.cranks);
  if (!cc.ok) return cc;
  if (cc.cranks) { if (out.shape === 'T') return bad('end-tie'); out.cranks = cc.cranks; }
  if (r.flip === true && out.shape !== 'T') out.flip = true;
  if (r.turned === true && out.shape !== 'T') out.turned = true;
  const rcb = bendOf(out, bar), h = bar.db / 2;
  // the least out-to-out leg that still holds the bend (said with the refusal)
  const least = out.shape === 'L' || out.shape === 'U' ? Math.ceil(rcb + h) : 0;
  if (out.shape === 'L' && (out.dims.A < least || out.dims.B < least)) return bad('leg', { dim: out.dims.A < least ? 'A' : 'B', min: least });
  if (out.shape === 'U') {
    const mid = Math.ceil(2 * rcb + 2 * h);
    if (out.dims.A < mid) return bad('leg', { dim: 'A', min: mid });
    for (const k of ['B', 'C']) if (out.dims[k] < least) return bad('leg', { dim: k, min: least });
  }
  if (out.shape === 'T') { const m = Math.ceil(2 * rcb + 2 * h); for (const k of ['A', 'B']) if (out.dims[k] < m) return bad('leg', { dim: k, min: m }); }
  else { const loc = shapePts(out, bar), s = shortLeg(loc.pts, loc.rc); if (s) return bad('bend', { n: s }); }
  if (out.cranks) { const loc = localPts(out, bar); if (loc.refused) return loc.refused; }
  const frame = cleanFrame(r.frame);
  if (!frame) return bad('frame');
  out.frame = frame;
  if (typeof r.host === 'string' && /^[a-z]\d+$/.test(r.host)) out.host = r.host;
  if (typeof r.cover === 'number' && r.cover >= 0 && r.cover <= 500) out.cover = r.cover;   // MW.1514: the cover typed when it was placed on a face
  if (r.set !== undefined && r.set !== null) { const s = cleanSet(r.set); if (!s.ok) return s; out.set = s.set; }
  if (r.lapPlan && typeof r.lapPlan === 'object') { const j = JSON.stringify(r.lapPlan); if (j.length <= 40000) out.lapPlan = JSON.parse(j); }
  if (out.set) { const L = layout(out, bar); if (!L.ok) return L; }
  return { ok: true, rec: out };
}

/** v turned by the smallest turn that takes direction a onto direction b (share = how much of that turn). */
function turn(v, a, b, share = 1) {
  const k = cross(a, b), s = len(k);
  if (s < 1e-9) return v;
  const u = mul(k, 1 / s), th = Math.atan2(s, dot(a, b)) * share, c = Math.cos(th), sn = Math.sin(th);
  return add(add(mul(v, c), mul(cross(u, v), sn)), mul(u, dot(u, v) * (1 - c)));
}

/** Where each bar stands: one frame for a single bar, a frame for every position of a set. */
export function layout(rec, bar) {
  const f = rec.frame;
  if (!rec.set) { const z = norm(cross(f.x, f.y)); return { ok: true, frames: [{ o: f.o, x: f.x, y: f.y, z, at: 0 }], info: { n: 1, spacing: 0, max: 0, min: 0, path: 0, rest: [0, 0], corners: [] } }; }
  const { path, rule, startOff, endOff, side } = rec.set;
  const dirs = [], cum = [0];
  for (let i = 1; i < path.length; i++) { const d = sub(path[i], path[i - 1]); dirs.push(norm(d)); cum.push(cum[i - 1] + len(d)); }
  const total = cum[cum.length - 1], length = Math.max(0, total - startOff - endOff);
  if (total - startOff - endOff < -HAIR) return bad('offsets', { length: Math.round(total) });
  // the frame's x and y carried along the legs
  const square = (v, t) => sub(v, mul(t, dot(v, t)));
  let x0 = square(f.x, dirs[0]);
  if (len(x0) < 1e-3) x0 = square(f.y, dirs[0]);
  if (len(x0) < 1e-3) x0 = square(Math.abs(dirs[0][2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], dirs[0]);
  const xs = [mul(norm(x0), side)];
  for (let i = 1; i < dirs.length; i++) xs.push(turn(xs[i - 1], dirs[i - 1], dirs[i]));
  const corners = [];
  for (let i = 1; i < dirs.length; i++) if (dot(dirs[i - 1], dirs[i]) < Math.cos(Math.PI / 180)) corners.push({ i, at: cum[i] });
  const at = (s) => { let i = 0; while (i < dirs.length - 1 && s > cum[i + 1] + 1e-9) i++; return { i, p: add(path[i], mul(dirs[i], s - cum[i])) }; };
  const stations = (out) => {
    const half = out.spacing / 2;
    return out.pos.map((p) => {
      let s = startOff + p, corner = null;
      for (const c of corners) {
        const d = s - c.at;
        if (Math.abs(d) < 0.5) { s = c.at; corner = c; break; }
        if (Math.abs(d) < half - 1e-6) {
          // moved out to half a spacing on its own leg (no farther than the middle of a short leg)
          const leg = d < 0 ? cum[c.i] - cum[c.i - 1] : cum[c.i + 1] - cum[c.i];
          s = c.at + Math.sign(d) * Math.max(Math.abs(d), Math.min(half, leg / 2));
          break;
        }
      }
      return { s, corner };
    });
  };
  const gaps = (st) => st.slice(1).map((q, i) => len(sub(at(q.s).p, at(st[i].s).p)));
  let out, st;
  if (rule.kind === 'at') {
    st = rule.stations.map((v) => { const s = Math.min(total, v), corner = corners.find((c) => Math.abs(s - c.at) < 0.5) || null; return { s: corner ? corner.at : s, corner }; });
    out = { spacing: st.length > 1 ? Math.min(...gaps(st)) : 0 };
  } else if (rule.kind === 'max') {
    let n = Math.max(2, Math.ceil((length - HAIR) / rule.s) + 1);
    for (let k = 0; ; k++) {
      if (n > MAX_SET_BARS) return bad('count', { max: MAX_SET_BARS });
      out = setOut({ k: 'fixed', n }, { length });
      st = stations(out);
      if (k >= 50 || Math.max(...gaps(st)) <= rule.s + HAIR) break;
      n++;
    }
  } else {
    out = setOut(rule.kind === 'clear' ? { k: 'clear', g: rule.g } : { k: rule.kind, n: rule.n }, { length, s: rule.s, db: bar.db });
    if (!out.ok) return bad(out.code, out.vars);
    if (out.n > MAX_SET_BARS) return bad('count', { max: MAX_SET_BARS });
    st = stations(out);
  }
  const frames = st.map(({ s, corner }) => {
    const { i, p } = at(s);
    let t = dirs[i], x = xs[i];
    if (corner) { const a = dirs[corner.i - 1], b = dirs[corner.i]; t = norm(add(a, b)); x = turn(xs[corner.i - 1], a, b, 0.5); }
    return { o: p, x, y: norm(cross(t, x)), z: t, at: s, corner: !!corner };
  });
  const g = gaps(st);
  return { ok: true, frames, info: { n: frames.length, spacing: out.spacing, max: g.length ? Math.max(...g) : 0, min: g.length ? Math.min(...g) : 0, path: total,
    rest: [st[0].s, total - st[st.length - 1].s], corners: corners.map((c) => ({ at: c.at, bar: st.findIndex((q) => q.corner === c) })) } };
}

export const toWorld = (f, p) => add(add(add(f.o, mul(f.x, p[0])), mul(f.y, p[1])), mul(f.z || norm(cross(f.x, f.y)), p[2] || 0));

/** Placed bars as groups, one per record: a set's bars together. With settings, a lapped record gives one group per distinct piece. */
export function placedGroups(list, bars, settings = null) {
  const out = [];
  for (const rec of list || []) {
    const bar = bars.get(rec.bar);
    if (!bar) continue;
    const L = layout(rec, bar);
    if (!L.ok) continue;
    const code = settings?.code || 'aci', loc = localPts(rec, bar, code);
    const base = { role: 'placed', bar: rec.bar, rc: loc.rc, mark: rec.mark || '', recId: rec.id, phase: rec.phase || 1, set: !!rec.set, info: L.info };
    const extras = endsOf(rec, bar, code);
    const mode = settings && rec.lapPlan?.mode;
    if (mode === 'equal' || mode === 'at') {
      const groups = lappedGroups(rec, bar, loc, L, base, settings);
      if (groups) { out.push(...groups); continue; }
    }
    const sh = loc.base, form = rec.shape === 'K' ? formOf(sh.pts, sh.rc, sh.def) : null;
    out.push({ ...base, ...(form ? { radii: form.radii, space: form.space, form: form.key } : {}), shape: rec.shape, dims: outDims(rec.shape, sh.pts, bar, loc.def), length: cutLength(rec.shape, sh.pts, bar, sh.rc) + loc.extra + loc.adds[0] + loc.adds[1],
      ...(extras ? withExtras(form, extras, loc, [0, 1], rec.cranks) : {}),
      polys: L.frames.map((f) => loc.pts.map((p) => toWorld(f, p))), ids: L.frames.map(() => rec.id), count: L.frames.length,
      ...(mode && mode !== 'none' ? { lapInfo: oneLap(rec, bar, loc, L, settings) } : {}) });
  }
  return out;
}

/** MW.1656: the ends of a record as the schedule, the view and the IFC writer use them; null = nothing to add. */
function endsOf(rec, bar, code) { const e = endsUsed(rec, bar, code); return e || rec.cranks ? e || [{ kind: 'plain' }, { kind: 'plain' }] : null; }
/** The group's extra fields: its ends and cranks (they keep unlike bars in rows of their own), the line to sketch, and its fittings
 *  with the place and direction each takes in the bar's frame. sides = which of the bar's ends this piece carries. */
function withExtras(form, ends, line, sides, cranks) {
  const mine = [0, 1].map((i) => (sides.includes(i) ? ends[i] : { kind: 'plain' }));
  const word = (e) => (e.kind === 'plain' ? '' : [e.kind, e.angle, e.tail, ...(FIT_SIZES[e.kind] || []).map((k) => e[k] ?? '-'), e.allow].join(' '));
  const cr = cranks?.length ? cranks : null;
  if (!cr && mine.every((e) => e.kind === 'plain')) return {};
  const key = (form?.key || '') + ' E' + mine.map(word).join(';') + (cr ? ' C' + cr.map((c) => [Math.round(c.offset), Math.round(c.length), Math.round(c.at), c.side].join('/')).join(',') : '');
  const n = line.core.pts.length, P = line.core.pts, unit = (a, b) => { const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(...d) || 1; return d.map((v) => v / l); };
  const fits = mine.map((e, i) => (FIT_SIZES[e.kind] ? { ...e, end: i, p: i ? P[n - 1] : P[0], d: i ? unit(P[n - 1], P[n - 2]) : unit(P[0], P[1]) } : null)).filter(Boolean);
  return { form: key, ends: mine, ...(cr ? { cranks: cr } : {}), draw: { pts: line.pts, rc: line.rc }, ...(fits.length ? { fits } : {}) };
}
const spacingOf = (L) => (L.info.n > 1 ? L.info.min : 0);
function oneLap(rec, bar, loc, L, settings) {
  const run = (share) => L.frames.map((f, i) => lapBar(rec, bar, loc, { settings, index: i, n: L.frames.length, spacing: spacingOf(L), share }));
  let res = run();
  if (res[0].plan.mode === 'at' && res.length > 1) {
    // places typed by hand: the lap length follows the share actually lapped at one section (EN 1992-1-1 8.7.3)
    const share = setShare(res.map((r) => r.laps.map((l) => l.at)), res[0].L);
    if (Math.abs(share - res[0].share) > 0.5) res = run(share);
  }
  return { bars: res, L: res[0].L, issues: unique(res.flatMap((r) => r.issues)) };
}
const unique = (issues) => [...new Map(issues.map((q) => [JSON.stringify(q), q])).values()];

/** The pieces of a lapped record: identical ones together, lettered in the order of their place along the bar. null = nothing is cut. */
function lappedGroups(rec, bar, loc, L, base, settings) {
  const info = oneLap(rec, bar, loc, L, settings);
  if (!info.bars.some((r) => r.pieces.length > 1)) return null;
  const ends = endsOf(rec, bar, settings?.code || 'aci');
  const byKey = new Map();
  info.bars.forEach((r, bi) => {
    const f = L.frames[bi], draw = r.plan.draw, side = r.plan.side;
    r.pieces.forEach((pc, j) => {
      const dims = outDims(pc.shape, pc.pts, bar, loc.def), form = formOf(pc.pts, pc.rc, loc.def);
      const moved = draw === 'side' && j % 2 && !pc.cranked ? besidePiece(pc, r.line, bar.db, side, r.laps[j - 1]?.at, (settings.lapArc ?? LAP_ARC_DIAMETERS) * bar.db) : pc;
      const sides = [...(j === 0 ? [0] : []), ...(j === r.pieces.length - 1 ? [1] : [])];
      const beside = attachHooks(moved.pts, moved.rc ?? pc.rc, loc.def, [0, 1].map((i) => (sides.includes(i) ? loc.hooks[i] : null)));
      // a crank belongs to the piece whose stretch holds its middle
      const cranks = (rec.cranks || []).filter((c) => { const m = c.at + c.length / 2; return m >= pc.s0 - 1e-6 && m < pc.s1 + 1e-6; });
      const extra = ends ? withExtras(form, ends, { core: moved, ...beside }, sides, cranks) : {};
      const key = [j, pc.shape, ...Object.values(dims).map((v) => Math.round(v)), Math.round(pc.length), extra.form || form?.key || ''].join('|');
      let g = byKey.get(key);
      if (!g) { g = { ...base, ...(form ? { radii: form.radii, space: form.space, form: form.key } : {}), ...extra, rc: beside.rc, shape: pc.shape, dims, length: pc.length, centre: pc, polys: [], ids: [], count: 0, lapInfo: info, pieceAt: j, marks: [] }; byKey.set(key, g); }
      g.polys.push(beside.pts.map((p) => toWorld(f, p)));
      g.ids.push(rec.id);
      g.count++;
    });
    if (draw !== 'side') {
      const first = byKey.values().next().value;
      for (const lap of r.laps) {
        const s0 = lap.at - lap.len / 2, s1 = lap.at + lap.len / 2;
        const a = pointAt(r.line, s0), b = pointAt(r.line, s1);
        const marks = lapMarks(draw, toWorld(f, a.p), toWorld(f, b.p), sub(toWorld(f, add(a.p, acrossAt(r.line, s0))), toWorld(f, a.p)), 1.5 * bar.db);
        first.marks.push(...marks);
      }
    }
  });
  const groups = [...byKey.values()].sort((a, b) => a.pieceAt - b.pieceAt);
  const sig = [rec.bar, ...groups.map((g) => [g.shape, Math.round(g.length), g.count].join(':'))].join(',');
  groups.forEach((g, i) => { g.part = letter(i); g.partSig = sig; });
  return groups;
}
const letter = (i) => (i < 26 ? String.fromCharCode(97 + i) : letter(Math.floor(i / 26) - 1) + letter(i % 26));

export { segments };
