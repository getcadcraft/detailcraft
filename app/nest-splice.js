/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nest-splice.js — shop splices in the cut list: pieces cut in two or three and joined in the shop, to buy fewer bars. No DOM. Millimeters.
 *
 *   spliceZones(built, ids, clear) → [[a, b]]   where along these parts (all of one mark) a splice may stand: at least `clear` away
 *                                               from every hole, cope and welded part, of any of them; a rolled part as it is
 *                                               cut, along its center line (curve.js)
 *   spliceBars(items, { max, room, min, per }) → { bars: [{ cuts }], tooLong: [mark] }
 *     items  [{ mark, length, zones, whole }], longest first (nest.js makes them); whole = never spliced
 *     max    the longest piece one bar gives; room(cuts) → what is left on a bar for one more cut
 *     min    the shortest piece of a spliced member (default 1000)
 *     per    splices accepted for every bar saved (default 2)
 *     long   a piece longer than this may take two splices, a shorter one takes one (default 6000)
 *   A cut of a spliced member is { mark, length, of, seg, segs, at }: piece `seg` of `segs` of member number `of`, from `at`.
 *
 * A piece no longer than a bar is spliced only when that saves a bar; a longer one always. Two splices is the most. Bars are
 * filled whole pieces first, then each bar, the emptiest first, is given up when its cuts fit in what the others leave over.
 * It is a good answer, not proved to be the best one.
 */
import { slotReach } from './slot.js';
import { toLocal, toWorld } from './geom.js';
import { straight, alongPart } from './curve.js';

const EPS = 1e-6;

export function spliceZones(built, ids, clear = 150) {
  const L = Math.min(...ids.map((id) => straight(built.byId.get(id)).length)), shut = [];
  const set = new Set(ids);
  for (const id of ids) {
    const p = straight(built.byId.get(id));
    for (const h of p.holes || []) shut.push([h.x - h.d / 2 - slotReach(h), h.x + h.d / 2 + slotReach(h)]);
    for (const c of p.cuts || []) if (c.length > 0) shut.push(c.end === 'start' ? [0, c.length] : [p.length - c.length, p.length]);
  }
  for (const q of built.parts) {
    if (!set.has(q.attachTo)) continue;
    const p = built.byId.get(q.attachTo), w = q.profile.width / 2, h = q.profile.depth / 2, xs = [];
    for (const x of [0, q.length]) for (const u of [-w, w]) for (const v of [-h, h]) xs.push(toLocal(p.frame, toWorld(q.frame, x, u, v + (q.voff || 0)), p.voff).x);
    shut.push([alongPart(p, Math.min(...xs)), alongPart(p, Math.max(...xs))]);
  }
  const out = [];
  let from = 0;
  for (const [a, b] of shut.map(([a, b]) => [a - clear, b + clear]).sort((p, q) => p[0] - q[0])) { if (a > from) out.push([from, Math.min(a, L)]); from = Math.max(from, b); }
  if (from < L) out.push([from, L]);
  return out.filter(([a, b]) => b > a);
}

/** The places of a splice on a piece, from either end: the first part between lo and hi long. → the longest { a, flip } or null */
function spot(it, lo, hi) {
  let best = null;
  for (const [p, q] of it.zones || [[0, it.length]]) {
    for (const [a, b, flip] of [[p, q, false], [it.length - q, it.length - p, true]]) {
      const x = Math.floor(Math.min(b, hi) + EPS);
      if (x >= a - EPS && x >= lo - EPS && (!best || x > best.a)) best = { a: x, flip };
    }
  }
  return best;
}

/** The furthest place of a splice between lo and hi from the piece's start, or null. */
function furthest(it, lo, hi) {
  let best = null;
  for (const [p, q] of it.zones || [[0, it.length]]) { const x = Math.floor(Math.min(q, hi) + EPS); if (x >= p - EPS && x >= lo - EPS && (best === null || x > best)) best = x; }
  return best;
}

/** A piece longer than a bar, cut in two or three from its start: → [positions] or null */
function cutLong(it, max, min) {
  const L = it.length, at = (lo, hi) => furthest(it, lo, hi);
  const one = at(Math.max(min, L - max), Math.min(max, L - min));
  if (one !== null) return [one];
  for (let hi = Math.min(max, L - 2 * min); hi >= min;) {
    const a = at(min, hi);
    if (a === null) return null;
    const b = at(Math.max(a + min, L - max), Math.min(a + max, L - min));
    if (b !== null) return [a, b];
    hi = a - 100;
  }
  return null;
}

export function spliceBars(items, { max, room, min = 1000, per = 2, long = 6000 }) {
  const bars = [], tooLong = [];
  let member = 0;
  const pieces = [];
  for (const it of items) {
    if (it.length <= max + EPS) { pieces.push(it); continue; }
    const at = it.whole ? null : cutLong(it, max, min);
    if (!at) { tooLong.push(it.mark); continue; }
    const ends = [0, ...at, it.length], of = ++member;
    for (let i = 1; i < ends.length; i++) pieces.push({ mark: it.mark, length: ends[i] - ends[i - 1], of, seg: i, segs: ends.length - 1, at: ends[i - 1] });
  }
  const fits = (bar, length) => room(bar.cuts) >= length - EPS;
  for (const it of pieces.sort((a, b) => b.length - a.length)) {
    let bar = bars.find((b) => fits(b, it.length));
    if (!bar) { bar = { cuts: [] }; bars.push(bar); }
    bar.cuts.push(it);
  }
  // give bars up, the emptiest first
  const load = (b) => b.cuts.reduce((s, c) => s + c.length, 0);
  for (const gone of [...bars].sort((a, b) => load(a) - load(b))) {
    const rest = bars.filter((b) => b !== gone).map((b) => ({ bar: b, cuts: [...b.cuts] }));
    let splices = 0, next = member;
    const ok = [...gone.cuts].sort((a, b) => b.length - a.length).every((it) => {
      const open = rest.map((r) => ({ r, left: room(r.cuts) })).filter((x) => x.left > 0).sort((a, b) => a.left - b.left);
      const whole = open.find((x) => x.left >= it.length - EPS);
      if (whole) { whole.r.cuts.push(it); return true; }
      if (it.of || it.whole || it.length < 2 * min || splices >= per) return false;   // a piece cut already is not cut again
      const roomy = open.filter((x) => x.left >= min).slice(-60);
      for (let i = 0; i < roomy.length; i++) for (let j = 0; j < roomy.length; j++) {   // the smallest leftovers that take it
        if (i === j || roomy[i].left + roomy[j].left < it.length) continue;
        const s = spot(it, Math.max(min, it.length - roomy[j].left), Math.min(it.length - min, roomy[i].left));
        if (!s) continue;
        const of = ++next, b = it.length - s.a, first = { mark: it.mark, length: s.a, of, seg: s.flip ? 2 : 1, segs: 2, at: s.flip ? b : 0 };
        roomy[i].r.cuts.push(first);
        roomy[j].r.cuts.push({ mark: it.mark, length: b, of, seg: s.flip ? 1 : 2, segs: 2, at: s.flip ? 0 : s.a });
        splices++;
        return true;
      }
      if (it.length <= long || it.length < 3 * min || splices + 2 > per) return false;
      const big = roomy.slice(-16), L = it.length;   // in three, over the largest leftovers
      for (const a of big) for (const b of big) for (const c of big) {
        if (a === b || b === c || a === c || a.left + b.left + c.left < L) continue;
        const p = furthest(it, Math.max(min, L - b.left - c.left), Math.min(a.left, L - 2 * min));
        const q = p === null ? null : furthest(it, Math.max(p + min, L - c.left), Math.min(p + b.left, L - min));
        if (q === null) continue;
        const of = ++next, ends = [0, p, q, L];
        [a, b, c].forEach((x, i) => x.r.cuts.push({ mark: it.mark, length: ends[i + 1] - ends[i], of, seg: i + 1, segs: 3, at: ends[i] }));
        splices += 2;
        return true;
      }
      return false;
    });
    if (!ok) continue;
    for (const r of rest) r.bar.cuts = r.cuts;
    bars.splice(bars.indexOf(gone), 1);
    member = next;
  }
  return { bars, tooLong };
}
