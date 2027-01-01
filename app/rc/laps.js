/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes and numbers only; the words a person reads come from the app's language file (rc.*) */
/**
 * laps.js — where the laps of a bar group go (cc-rc, 0.14 MW.501). No DOM, no words. Millimetres, 64-bit numbers.
 *
 *   cleanLapPlan(x)      → { mode, at: [mm], free: [{ from, to, role }], draw, by? }   (untrusted input; defaults = the old behaviour)
 *   by                   beams only (MW.1410): { top | bottom: { at: [mm], bars: { "<bar index>": [mm] }, gone: [bar index] } }
 *                        `at` = the places of every bar of that layer, `bars[i]` = the places of bar i alone; either one wins over the mode.
 *                        `gone` = bars whose own places were dropped because the layer no longer has them (said once in the checks).
 *   barPlaces(plan, role, i)   → the places bar i of a layer was given, or null (then the mode places them)
 *   lapShareAt(c, centres, L)  → % of the layer's bars with a lap centre within one lap length L of the section c
 *   runPieces(x0, x1, centres, lens) → the pieces of a bar whose laps have their own lengths
 *   lapShare(plan, n)    → % of the n bars of a group that lap at one section (100 at equal steps and at positions)
 *   lapShift(lapL)       → the distance between the laps of neighbouring bars when staggered
 *   planRun(o)           → { pieces: [{ s, e, first, last }], centres: [mm], issues: [{ code, at, ... }] }  one bar's pieces
 *   lapPlace(o)          → { at, stop }   where a dragged lap may go (MW.631)
 *   lapMarks(draw, a, b, side, h) → [{ kind, pts }]                 the drawing marks of one lap (draw 'ticks' | 'mark'; none for 'side')
 *
 * mode  'equal'   every bar laps at the same sections, at equal steps along the run (the pre-0.14 behaviour)
 *       'stagger' every other bar laps further along: the laps of two neighbours are `lapShift` apart (1.3 × the lap, so the next lap
 *                 starts 0.3 l0 after the first ends: EN 1992-1-1 8.7.2 (3), and no two laps share a section under 8.7.2 (2)/Fig 8.8),
 *                 so no more than ceil(n/2) bars lap at one section; the lap length is worked out for that share
 *       'at'      the person's own places (`at`: distances of the lap CENTRES along the run, from its start)
 * free  zones where no lap may be: `from`–`to` along the run; role 'all' | 'top' | 'bot' (beams and slabs: which layer)
 * draw  'side' two bars side by side along the lap | 'ticks' one line with a tick at each end of the lap | 'mark' one line with a lap mark
 *
 * Lengths are compared with a stated tolerance of TOL (0.5 mm) so a lap that touches a zone's edge is not refused for rounding.
 */

import { HAIR } from './setout.js';

export const LAP_MODES = Object.freeze(['equal', 'stagger', 'at']);
export const LAP_DRAWS = Object.freeze(['side', 'ticks', 'mark']);
export const TOL = 0.5;
export const LAP_EXAMPLE = Object.freeze({ mode: 'equal', at: [], free: [], draw: 'side' });
export const MAX_AT = 40, MAX_FREE = 40;
const r1 = (v) => Math.round(v * 10) / 10;
const fin = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const STEP = 25;   // the search for a place outside a zone moves in 25 mm steps (the rounding of a lap length)

export function cleanLapPlan(x) {
  const o = { mode: 'equal', at: [], free: [], draw: 'side' };
  if (!x || typeof x !== 'object') return o;
  if (LAP_MODES.includes(x.mode)) o.mode = x.mode;
  if (LAP_DRAWS.includes(x.draw)) o.draw = x.draw;
  if (Array.isArray(x.at)) { const a = x.at.map((v) => fin(v, 0, 1e6)).filter((v) => v !== null); o.at = [...new Set(a)].sort((p, q) => p - q).slice(0, MAX_AT); }
  if (Array.isArray(x.free)) {
    for (const z of x.free.slice(0, MAX_FREE)) {
      const a = fin(z?.from, -1e6, 1e6), b = fin(z?.to, -1e6, 1e6);
      if (a === null || b === null || b - a < TOL) continue;
      o.free.push({ from: a, to: b, role: z.role === 'top' || z.role === 'bot' ? z.role : 'all' });
    }
  }
  const by = cleanBy(x.by);
  if (by) o.by = by;
  return o;
}

const places = (v) => [...new Set((Array.isArray(v) ? v : []).map((q) => fin(q, 0, 1e6)).filter((q) => q !== null))].sort((p, q) => p - q).slice(0, MAX_AT);
export const MAX_BARS_BY = 200;
const barKey = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n < MAX_BARS_BY ? n : null; };
/** The per-layer and per-bar places of a plan (MW.1410), cleaned; null when there are none (then the plan reads as before). */
function cleanBy(x) {
  const out = {};
  for (const layer of ['top', 'bottom']) {
    const src = x?.[layer];
    if (!src || typeof src !== 'object') continue;
    const o = {}, at = places(src.at), bars = {};
    if (at.length) o.at = at;
    for (const [k, v] of Object.entries(src.bars && typeof src.bars === 'object' ? src.bars : {})) { const i = barKey(k), a = places(v); if (i !== null && a.length) bars[i] = a; }
    if (Object.keys(bars).length) o.bars = bars;
    const gone = [...new Set((Array.isArray(src.gone) ? src.gone : []).map(barKey).filter((i) => i !== null))].sort((p, q) => p - q);
    if (gone.length) o.gone = gone;
    if (Object.keys(o).length) out[layer] = o;
  }
  return Object.keys(out).length ? out : null;
}
export const layerKey = (role) => (role === 'bot' ? 'bottom' : role === 'top' ? 'top' : null);
export function barPlaces(plan, role, index) { const b = plan.by?.[layerKey(role)]; return b?.bars?.[index] ?? b?.at ?? null; }
/**
 * The share (%) of a layer's bars lapped at the section c (MW.1410): the bars with a lap centre no further than one lap length L from c.
 * EN 1992-1-1 8.7.3 (1) takes ρ1 as the share lapped near the section considered (Figure 8.8 counts centres within 0.65 l0); this counts a
 * whole lap length, so it never gives a smaller share than the figure. ACI 318-19 Table 25.5.2.1.1 asks for the share spliced within the lap
 * length. No factor of our own: the share goes into the same code formula as the staggered pattern's.
 */
export function lapShareAt(c, centres, L) {
  const n = centres.length;
  return n ? 100 * centres.filter((list) => list.some((q) => Math.abs(q - c) <= L + TOL)).length / n : 100;
}
/** The pieces of one bar lapped at `centres` (sorted), lap j being lens[j] long. */
export function runPieces(x0, x1, centres, lens) { return build(x0, x1, centres, (j) => lens[j]); }

/** The share (%) of a group's bars lapping at one section: staggered halves it (the larger half when n is odd). */
export function lapShare(plan, n) { return plan.mode === 'stagger' && n > 1 ? 100 * Math.ceil(n / 2) / n : 100; }
/** The distance between the laps of neighbouring bars when staggered: 1.3 × the lap length, rounded up to 25 mm. */
export function lapShift(lapL) { return Math.ceil(1.3 * lapL / STEP - 1e-9) * STEP; }

const hit = (c, L, zones) => zones.find((z) => c - L / 2 < z.to - TOL && c + L / 2 > z.from + TOL) || null;

/** Pieces of one bar from lap centres (sorted): piece j runs from the previous lap's start to this lap's end. */
function build(x0, x1, cs, L) {
  const out = [], len = typeof L === 'function' ? L : () => L;
  for (let j = 0; j <= cs.length; j++) out.push({ s: j === 0 ? x0 : cs[j - 1] - len(j - 1) / 2, e: j === cs.length ? x1 : cs[j] + len(j) / 2, first: j === 0, last: j === cs.length });
  return out;
}
const pieceLen = (p, h0, h1) => p.e - p.s + (p.first ? h0 : 0) + (p.last ? h1 : 0);

/**
 * One bar's run [x0, x1] (hook legs h0, h1 at its ends) cut into pieces no longer than `stock`, lapped by lapL.
 * o = { x0, x1, stock, lapL, h0, h1, plan, index (the bar's place in its group), n (bars in the group), role, pieces (the old equal-step function) }
 */
export function planRun(o) {
  const { x0, x1, stock, lapL, h0 = 0, h1 = 0, plan, index = 0, n = 1, role = 'all', pieces } = o;
  const zones = plan.free.filter((z) => z.role === 'all' || z.role === role);
  const total = x1 - x0 + h0 + h1, issues = [];
  if (total <= stock + HAIR || lapL >= stock - 1) return { pieces: [{ s: x0, e: x1, first: true, last: true }], centres: [], issues };
  let cs = [];
  const own = barPlaces(plan, role, index);   // MW.1410: places given to this bar or its layer; no stagger shift for those
  if (own || plan.mode === 'at') {
    const lo = x0 + lapL / 2, hi = x1 - lapL / 2;
    for (const c of own || plan.at) { if (c < lo - TOL || c > hi + TOL) issues.push({ code: 'lap-out', at: r1(c) }); else cs.push(Math.min(hi, Math.max(lo, c))); }
    cs.sort((a, b) => a - b);
    const keep = [];
    for (const c of cs) if (!keep.length || c - keep[keep.length - 1] >= lapL - TOL) keep.push(c); else issues.push({ code: 'lap-out', at: r1(c) });
    cs = keep;
  } else {
    const shift = plan.mode === 'stagger' && n > 1 ? lapShift(lapL) : 0;
    const half = stock - shift / 2 > lapL + 1 ? shift / 2 : 0;
    const base = pieces(x0, x1, stock - half, lapL, h0, h1);
    const sign = shift && half ? (index % 2 ? 1 : -1) : 0;
    cs = base.filter((p) => !p.last).map((p) => p.e - lapL / 2 + sign * half);
  }
  // keep every lap out of the zones: the nearest place that leaves every piece within the stock length
  const ok = (j, c) => {
    if (hit(c, lapL, zones)) return false;
    if (c - lapL / 2 < x0 - TOL || c + lapL / 2 > x1 + TOL) return false;
    if (j > 0 && c - cs[j - 1] < lapL - TOL) return false;
    if (j + 1 < cs.length && cs[j + 1] - c < lapL - TOL) return false;
    const prevStart = j === 0 ? x0 : cs[j - 1] - lapL / 2, nextEnd = j + 1 < cs.length ? cs[j + 1] + lapL / 2 : x1;
    const a = c + lapL / 2 - prevStart + (j === 0 ? h0 : 0), b = nextEnd - (c - lapL / 2) + (j + 1 === cs.length ? h1 : 0);
    // the piece after this lap runs from c − L/2 to the next lap's end; the piece before runs up to c + L/2
    return a <= stock + HAIR && b <= stock + HAIR;
  };
  if (zones.length) {
    for (let j = 0; j < cs.length; j++) {
      const z = hit(cs[j], lapL, zones);
      if (!z) continue;
      let found = null;
      for (let d = STEP; d <= total && found === null; d += STEP) for (const sg of [-1, 1]) { const c = cs[j] + sg * d; if (ok(j, c)) { found = c; break; } }
      if (found === null) issues.push({ code: 'lap-zone', at: r1(cs[j]), from: r1(z.from), to: r1(z.to) });
      else cs[j] = found;
    }
  }
  const ps = build(x0, x1, cs, lapL);
  ps.forEach((p) => { if (pieceLen(p, h0, h1) > stock + HAIR) issues.push({ code: 'lap-long', at: r1(p.e), len: r1(pieceLen(p, h0, h1)), stock }); });
  return { pieces: ps, centres: cs, issues };
}

/** The drawing marks of one lap from a to b (3-D points on the bar's axis); `side` a unit vector across the bar; h the mark's size. */
export function lapMarks(draw, a, b, side, h) {
  const add = (p, k) => [p[0] + side[0] * k, p[1] + side[1] * k, p[2] + side[2] * k];
  if (draw === 'ticks') return [{ kind: 'tick', pts: [add(a, -h), add(a, h)] }, { kind: 'tick', pts: [add(b, -h), add(b, h)] }];
  if (draw === 'mark') return [{ kind: 'mark', pts: [add(a, h), add(b, h)] }, { kind: 'mark', pts: [add(a, h * 0.5), add(a, h * 1.5)] }, { kind: 'mark', pts: [add(b, h * 0.5), add(b, h * 1.5)] }];
  return [];
}

/**
 * MW.631: where a lap dragged along its bar may go. The lap (length lapL, centre `from`) is asked to go to `want`; it moves in 5 mm steps and
 * stops at the last place that keeps it out of a free zone (for its role), inside the bar's run [x0, x1], and a lap length from the other laps.
 *   o = { x0, x1, lapL, role, from, want, others: [centres of the other laps of the role], free: plan.free }
 *   → { at, stop: null | 'zone' | 'end' | 'lap' }   (stop = what held it; null = it went all the way)
 */
export function lapPlace(o) {
  const { x0, x1, lapL, role = 'all', from, others = [], free = [] } = o;
  const zones = free.filter((z) => z.role === 'all' || z.role === role);
  const lo = x0 + lapL / 2, hi = x1 - lapL / 2, STEP5 = 5;
  const why = (c) => {
    if (c < lo - TOL || c > hi + TOL) return 'end';
    if (hit(c, lapL, zones)) return 'zone';
    if (others.some((q) => Math.abs(q - c) < lapL - TOL)) return 'lap';
    return null;
  };
  const want = Math.round(Number(o.want) / STEP5) * STEP5;
  if (!Number.isFinite(want)) return { at: from, stop: null };
  const dir = want >= from ? 1 : -1;
  let at = from, stop = null;
  while (Math.abs(want - at) > 1e-9) {
    const next = dir > 0 ? Math.min(want, at + STEP5) : Math.max(want, at - STEP5);
    const w = why(next);
    if (w) { stop = w; break; }
    at = next;
  }
  return { at: Math.round(at * 10) / 10, stop };
}
