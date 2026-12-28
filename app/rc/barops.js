/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — refusal codes and numbers only; the app words them (rc.hand.err.*) */
/**
 * barops.js — Flip and Split of a bar or set placed by hand (cc-rc, MW.1656). No DOM. Neither moves a bar or a lap.
 *
 *   flipRec(rec, bar, settings)      → { ok, rec }         the start and the end change round
 *   splitRec(rec, bar, k, settings)  → { ok, recs: [a, b] }  bars 0 … k-1 and k … n-1 of a set become two sets
 *   barAtPlace(rec, bar, s)          → the number (from 0) of the first bar at or past s mm along the path
 */
import { centerLength } from './bars.js';
import { layout, localPts, cleanPlaced } from './handbars.js';
import { cleanBarLap, lapBar, barLine } from './barlaps.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r1 = (v) => Math.round(v * 10) / 10 + 0;
const r6 = (v) => Math.round(v * 1e6) / 1e6 + 0;
const bad = (code, vars = {}) => ({ ok: false, code, vars });

/** The lap places of every bar of a record, from each bar's start; null = the record has no laps. */
export function lapPlaces(rec, bar, settings) {
  const plan = cleanBarLap(rec.lapPlan);
  if (plan.mode === 'none' || !settings) return null;
  const L = layout(rec, bar);
  if (!L.ok) return null;
  const loc = localPts(rec, bar, settings.code), spacing = L.info.n > 1 ? L.info.min : 0;
  return L.frames.map((_, i) => lapBar(rec, bar, loc, { settings, index: i, n: L.frames.length, spacing }).laps.map((l) => l.at));
}
const samePlaces = (a, b) => !!a && a.length === b.length && a.every((x, i) => x.length === b[i].length && x.every((v, j) => Math.abs(v - b[i][j]) <= 0.6));
/** The record with its lap places kept: as planned when that already gives them, else written out bar by bar. */
function keepLaps(rec, bar, want, settings) {
  if (!want || samePlaces(lapPlaces(rec, bar, settings), want)) return rec;
  const plan = cleanBarLap(rec.lapPlan), bars = {};
  want.forEach((list, i) => { bars[i] = list.map(r1); });
  return { ...rec, lapPlan: { ...plan, mode: 'at', half: false, odd: undefined, at: bars[0] || [], bars } };
}

export function flipRec(rec, bar, settings = null) {
  if (rec.shape === 'T') return bad('end-tie');
  const before = localPts(rec, bar, settings?.code), L = centerLength(before.base.pts, before.base.rc);
  const want = lapPlaces(rec, bar, settings);
  const total = barLine(before.core.pts, before.core.rc).total;
  const cranks = rec.cranks?.map((c) => ({ ...c, at: r6(L - c.at - c.length), side: Math.abs(c.side) === 1 ? -c.side : c.side, ...(c.lap ? { lap: c.lap === 'after' ? true : 'after' } : {}) }));
  let next = { ...rec, flip: !rec.flip, ...(cranks ? { cranks } : {}) };
  const c = cleanPlaced(next, new Map([[bar.name, bar]]));
  if (!c.ok) return c;
  next = { ...rec, ...c.rec, flip: c.rec.flip === true };
  if (want) {
    const places = want.map((list) => list.map((at) => total - at).sort((a, b) => a - b));
    const plan = cleanBarLap(rec.lapPlan), at = plan.at.map((v) => r1(total - v)).sort((a, b) => a - b);
    const own = plan.bars ? Object.fromEntries(Object.entries(plan.bars).map(([i, list]) => [i, list.map((v) => r1(total - v)).sort((a, b) => a - b)])) : undefined;
    next = keepLaps({ ...next, lapPlan: { ...plan, at, ...(own ? { bars: own } : {}) } }, bar, places, settings);
  }
  return { ok: true, rec: next };
}

export function barAtPlace(rec, bar, s) {
  const L = layout(rec, bar);
  if (!L.ok) return -1;
  return L.frames.findIndex((f) => f.at >= s - 1e-6);
}

const samePlace = (frames, L) => L.ok && L.frames.length === frames.length && L.frames.every((f, i) => len(sub(f.o, frames[i].o)) <= 0.5 && len(sub(f.x, frames[i].x)) <= 2e-3);

/** One half of a split set: the stretch of the path from a to b holding the bars from … to − 1. */
function half(rec, bar, L, from, to, a, b) {
  const { path, side, rule } = rec.set, cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + len(sub(path[i], path[i - 1])));
  const at = (s) => { let i = 0; while (i < path.length - 2 && s > cum[i + 1] + 1e-9) i++; return add(path[i], mul(norm(sub(path[i + 1], path[i])), s - cum[i])); };
  // the path's points are kept to 0.001 mm (as the record keeps them), so the offsets are worked from the rounded ones
  const pts = [at(a), ...path.filter((_, i) => cum[i] > a + 0.6 && cum[i] < b - 0.6), at(b)].map((q) => q.map((v) => Math.round(v * 1000) / 1000 + 0));
  const frames = L.frames.slice(from, to), first = frames[0], last = frames[frames.length - 1];
  // the frame's x on the new path's first leg, so that with the set's side it gives the bars the same turn
  const lead = first.corner ? norm(sub(pts[1], pts[0])) : null;
  const turnBack = () => {
    if (!lead) return first.x;
    const k = cross(first.z, lead), s = len(k);
    if (s < 1e-9) return first.x;
    const u = mul(k, 1 / s), th = Math.atan2(s, first.z[0] * lead[0] + first.z[1] * lead[1] + first.z[2] * lead[2]), c = Math.cos(th);
    const d = u[0] * first.x[0] + u[1] * first.x[1] + u[2] * first.x[2];
    return add(add(mul(first.x, c), mul(cross(u, first.x), Math.sin(th))), mul(u, d * (1 - c)));
  };
  const x = mul(turnBack(), side), dir = norm(sub(pts[1], pts[0]));
  const frame = { o: first.o, x, y: norm(cross(dir, x)) };
  const stations = frames.map((f) => r6(Math.max(0, f.at - a)));
  const total = pts.slice(1).reduce((t, q, i) => t + len(sub(q, pts[i])), 0);
  const span = last.at - first.at;
  const startOff = Math.max(0, Math.min(r6(stations[0]), total - span - 1e-6)), endOff = Math.max(0, total - startOff - span - 1e-7);
  const tries = [];
  if (rule.kind !== 'at') tries.push({ ...rule, ...(rule.n !== undefined ? { n: frames.length } : {}) });
  tries.push({ kind: 'fixed', n: frames.length });
  for (const r of tries) {
    const set = { path: pts, rule: r, startOff, endOff, side };
    if (samePlace(frames, layout({ ...rec, frame, set }, bar))) return { ...rec, frame, set };
  }
  return { ...rec, frame, set: { path: pts, rule: { kind: 'at', stations }, startOff, endOff, side } };
}

export function splitRec(rec, bar, k, settings = null) {
  if (!rec.set) return bad('split-single');
  const L = layout(rec, bar);
  if (!L.ok) return L;
  const n = L.frames.length;
  if (!Number.isInteger(k) || k < 1 || k >= n) return bad('split-at', { n });
  const cut = (L.frames[k - 1].at + L.frames[k].at) / 2;
  const want = lapPlaces(rec, bar, settings);
  const plan = cleanBarLap(rec.lapPlan);
  // what a set works out from all its bars is fixed for the halves, so no lap length changes
  let keep = null;
  if (want) {
    const loc = localPts(rec, bar, settings.code);
    const one = lapBar(rec, bar, loc, { settings, index: 0, n, spacing: L.info.n > 1 ? L.info.min : 0 });
    keep = { ...plan, ...(plan.half ? { share: one.share } : {}), ...(one.inputs.clear !== null ? { clear: one.inputs.clear } : {}) };
  }
  const recs = [[0, k, 0, cut], [k, n, cut, L.info.path]].map(([from, to, a, b]) => {
    let next = half(rec, bar, L, from, to, a, b);
    delete next.id;
    if (keep) {
      const own = Object.fromEntries(Object.entries(keep.bars || {}).map(([i, v]) => [Number(i) - from, v]).filter(([i]) => i >= 0 && i < to - from));
      const odd = plan.half && (from + (plan.odd ? 1 : 0)) % 2 === 1;
      next = keepLaps({ ...next, lapPlan: { ...keep, odd, bars: own } }, bar, want.slice(from, to), settings);
    }
    return next;
  });
  for (const r of recs) { const c = cleanPlaced(r, new Map([[bar.name, bar]])); if (!c.ok) return c; }
  return { ok: true, recs };
}
