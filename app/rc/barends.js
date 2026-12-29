/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — refusal codes and numbers only; the app words them (rc.hand.err.*) */
/**
 * barends.js — the two ends of a bar placed by hand (hook or end fitting) and its cranks (cc-rc, MW.1656). No DOM, millimetres.
 *
 * End  { kind 'plain'|'hook'|'threaded'|'coupler'|'headed', angle? 90|135|180, tail? (blank = from the table), length?, dia?, side?, thick?,
 *        allow? (typed cut length allowance, mm) }. Fitting sizes are the ones the person typed; none are built in.
 * Crank { at (from the bar's start, along the centre line of the bar without cranks), offset, length, side ±1 in the bar's plane or ±2
 *        square to it, steep? (the person allows a slope over 1 in 6), lap? (it stands at a lap: only the piece before that lap joggles, the
 *        pieces after it stay on the line, so the two bars of the lap lie side by side as bent; 'after' is the same seen from the other
 *        end, what Flip makes of it) }. Two opposite bends of the bar's bend radius;
 *        what follows runs parallel.
 */
import { segments, centerLength, radiusAt, hookTail } from './bars.js';

export const END_KINDS = ['plain', 'hook', 'threaded', 'coupler', 'headed'];
export const HOOK_ANGLES = [90, 135, 180];
export const CRANK_SIDES = [1, -1, 2, -2];
export const MAX_CRANKS = 8;
/** The slope a crank may have without being allowed on purpose: offset over length. */
export const CRANK_SLOPE = 1 / 6;
/** The typed sizes each fitting has. */
export const FIT_SIZES = { threaded: ['length'], coupler: ['length', 'dia'], headed: ['side', 'thick'] };

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const given = (v) => v !== undefined && v !== null && v !== '';
const within = (v, lo, hi) => Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi;
const bad = (code, vars = {}) => ({ ok: false, code, vars });

/** untrusted → { ok, ends: [start, end] | null } | refusal */
export function cleanEnds(v) {
  if (!Array.isArray(v)) return { ok: true, ends: null };
  const ends = [];
  for (let i = 0; i < 2; i++) {
    const e = v[i] && typeof v[i] === 'object' ? v[i] : {}, kind = END_KINDS.includes(e.kind) ? e.kind : 'plain', out = { kind };
    if (kind === 'hook') {
      const a = Number(e.angle ?? 90);
      if (!HOOK_ANGLES.includes(a)) return bad('hook-angle');
      out.angle = a;
      if (given(e.tail)) { if (!within(e.tail, 0, 5000)) return bad('tail'); out.tail = r3(Number(e.tail)); }
    } else if (kind !== 'plain') {
      for (const k of FIT_SIZES[kind]) if (given(e[k])) { if (!within(e[k], 1, 5000)) return bad('fit-size'); out[k] = r3(Number(e[k])); }
      if (given(e.allow) && Number(e.allow) !== 0) { if (!within(e.allow, -2000, 2000)) return bad('allow'); out.allow = r3(Number(e.allow)); }
    }
    ends.push(out);
  }
  return { ok: true, ends: ends.some((e) => e.kind !== 'plain') ? ends : null };
}

export function cleanCranks(v) {
  if (!Array.isArray(v) || !v.length) return { ok: true, cranks: null };
  if (v.length > MAX_CRANKS) return bad('crank-many', { max: MAX_CRANKS });
  const cranks = [];
  for (const c of v) {
    if (!c || !within(c.at, 0, 1e6) || !within(c.offset, 0.5, 5000) || !within(c.length, 1, 50000)) return bad('crank');
    const side = Number(c.side ?? 1);
    if (!CRANK_SIDES.includes(side)) return bad('crank');
    cranks.push({ at: r3(Number(c.at)), offset: r3(Number(c.offset)), length: r3(Number(c.length)), side, ...(c.steep === true ? { steep: true } : {}), ...(c.lap === true || c.lap === 'after' ? { lap: c.lap } : {}) });
  }
  cranks.sort((a, b) => a.at - b.at);
  return { ok: true, cranks };
}

/** The straight stretches of a centre line with their stations; i = the leg's number. */
function straights(pts, rc) {
  const out = [];
  let s = 0, leg = 0;
  for (const g of segments(pts, rc)) {
    if (g.k === 'L') {
      const l = len(sub(g.b, g.a));
      if (l > 1e-6) {
        const dir = norm(sub(g.b, g.a));
        while (leg < pts.length - 2 && dot(dir, norm(sub(pts[leg + 1], pts[leg]))) < 1 - 1e-9) leg++;
        out.push({ i: leg, s0: s, s1: s + l, a: g.a, dir });
      }
      s += l;
    } else { s += g.r * g.angle; leg++; }
  }
  return out;
}

/** Across a straight that runs along d: in the bar's own plane (side ±1) or square to it (±2). */
export function crankWay(d, side) {
  let u = cross([0, 0, 1], d);
  if (len(u) < 1e-6) u = [0, 1, 0];
  u = norm(u);
  if (Math.abs(side) === 2) u = norm(cross(d, u));
  return mul(u, Math.sign(side));
}

/** The centre line with its cranks. rc = one radius or one per inner corner, def = the size's bend radius.
 *  → { ok, pts, rc, extra (length added), marks: [{ a, b }] } | refusal (vars.n = the crank's number) */
export function crankLine(pts, rc, def, cranks) {
  if (!cranks?.length) return { ok: true, pts, rc, extra: 0, marks: [] };
  const lines = straights(pts, rc), made = [];
  let lastEnd = -Infinity;
  for (const [n, c] of cranks.entries()) {
    const vars = { n: n + 1 };
    if (!c.steep && c.offset / c.length > CRANK_SLOPE + 1e-9) return bad('crank-steep', { ...vars, least: Math.ceil(c.offset / CRANK_SLOPE) });
    const tl = def * Math.tan(Math.atan2(c.offset, c.length) / 2);
    if (Math.hypot(c.offset, c.length) < 2 * tl + 0.5) return bad('crank-short', vars);
    const q = lines.find((x) => c.at - tl >= x.s0 + 0.4 && c.at + c.length + tl <= x.s1 - 0.4);
    if (!q) return bad('crank-room', { ...vars, tl: Math.ceil(tl) });
    if (c.at - tl < lastEnd) return bad('crank-over', vars);
    lastEnd = c.at + c.length + tl;
    const u = crankWay(q.dir, c.side), a = add(q.a, mul(q.dir, c.at - q.s0));
    made.push({ leg: q.i, a, b: add(add(a, mul(q.dir, c.length)), mul(u, c.offset)), shift: mul(u, c.offset), crank: c });
  }
  const out = [], radii = [], marks = [];
  let by = [0, 0, 0];
  pts.forEach((p, i) => {
    out.push(add(p, by));
    radii.push(i === 0 || i === pts.length - 1 ? null : radiusAt(rc, i));
    for (const m of made.filter((q) => q.leg === i)) {
      const a = add(m.a, by), b = add(m.b, by);
      out.push(a, b);
      radii.push(def, def);
      marks.push({ a, b, shift: m.shift, crank: m.crank });
      by = add(by, m.shift);
    }
  });
  const next = Array.isArray(rc) ? radii.slice(1, -1) : rc;
  return { ok: true, pts: out, rc: next, extra: centerLength(out, next) - centerLength(pts, rc), marks };
}

/** The straight tail the size table has for a main bar's hook, or null (then the person types it). */
export function tableTail(bar, angle, code = 'aci') {
  if (code !== 'aci' || (angle !== 90 && angle !== 180)) return null;
  return hookTail(bar, angle, 'aci', 'main').value;
}

/** The way each end of a line turns for a hook: toward the next leg, or for a straight line to the same side at both ends.
 *  → [u at the start, u at the end] */
export function hookWays(pts) {
  const n = pts.length;
  const way = (end) => {
    const e = end ? pts[n - 1] : pts[0], p = end ? pts[n - 2] : pts[1], d = norm(sub(e, p));
    const rest = end ? pts.slice(0, n - 2).reverse() : pts.slice(2);
    for (const q of rest) {
      const v = sub(q, p), w = sub(v, mul(d, dot(v, d)));
      // a crank's small step is not a leg to turn toward
      if (len(w) > 1 && Math.abs(dot(norm(v), d)) < 0.9) return norm(w);
    }
    return crankWay(end ? d : mul(d, -1), 1);   // the line's forward direction at that end
  };
  return [way(false), way(true)];
}
