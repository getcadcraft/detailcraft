/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-fit.js — what no shop can make of a connection's bolts, holes and welds, whatever the design code: a bolt or rod with no size or bigger than its
 * hole, a fillet weld with no size, two bolts or rods whose holes meet. No DOM. Millimeters. Not a strength check, and no spacing rule: bolt-limits.js has those.
 *
 *   misfits(conn, made) → [{ why, key, fills }]   made: what the connection's generator gave (connections.js: bolts, welds). Nothing is changed or refused:
 *     build.js lists each under Problems (t(key, fills)), so a file saved with such a value opens as it was. why: 'boltSize' | 'hole' | 'weldSize' | 'onePlace',
 *     by which the strength check says what it did not check (joint-check.js).
 *
 * Not looked at: a hole much larger than its bolt, any spacing of rods beyond their holes, two bolts that cross, bolts and holes typed on a part, welds not decided yet
 * (PENDING, build.js says so), groove welds.
 */
import { DEFAULTS_OF, PARAM_LABELS } from './connections.js';
import { dot, len, sub } from './geom.js';
import { t } from './i18n.js';

const LEAST = 1;    // mm: a bolt, rod or fillet under this is no size (0, or inches typed as millimeters)
const TOL = 0.01;   // mm: a hole may be as big as its bolt (a fitted bolt)
const PAIRS = { baseplate: [['rodD', 'hole']], moment: [['boltD', 'hole'], ['fpD', 'fpHole']] };   // the bolt's setting and its hole's
const num = (v) => String(Math.round(v * 10) / 10 + 0);

/** The nearest two bolts that lie the same way and are closer, by their heads, than a bolt or its hole: { s, min }, or null. size(d): the larger of a bolt and its hole. */
function meeting(bolts, size) {
  let near = null;
  for (let i = 0; i < bolts.length; i++) for (let j = i + 1; j < bolts.length; j++) {
    const a = bolts[i], b = bolts[j], s = len(sub(a.head, b.head)), min = Math.max(size(a.d), size(b.d));
    if (s < min - TOL && s < (near ? near.s : Infinity) && Math.abs(dot(a.axis, b.axis)) > 0.99) near = { s, min };
  }
  return near;
}

export function misfits(conn, made) {
  if (!made.plates) return [];   // not built: its own message says why
  const out = [], p = { ...DEFAULTS_OF[conn.type], ...conn.params }, bolts = made.bolts || [], sizes = new Map();
  for (const [bolt, hole] of PAIRS[conn.type] || [['boltD', 'hole']]) {
    const d = p[bolt], d0 = p[hole];
    if (!bolts.some((b) => b.d === d)) continue;   // all welded: the settings make no bolt
    sizes.set(d, Math.max(sizes.get(d) || 0, d, d0));
    if (d < LEAST) out.push({ why: 'boltSize', key: 'conn.warn.fit-size', fills: { name: PARAM_LABELS[bolt], d: num(d) } });
    else if (d0 < d - TOL) out.push({ why: 'hole', key: 'conn.warn.fit-hole', fills: { hole: PARAM_LABELS[hole], d0: num(d0), bolt: PARAM_LABELS[bolt], d: num(d) } });
  }
  const near = meeting(bolts, (d) => sizes.get(d) ?? d);
  if (near) out.push({ why: 'onePlace', key: conn.type === 'baseplate' ? 'conn.warn.fit-rods' : 'conn.warn.fit-place', fills: { s: num(near.s), min: num(near.min) } });
  const none = (made.welds || []).filter((w) => w.kind === 'fillet' && !w.pending && !(w.size >= LEAST));
  for (const size of new Set(none.map((w) => num(w.size)))) out.push({ why: 'weldSize', key: 'conn.warn.fit-weld', fills: { size, where: [...new Set(none.filter((w) => num(w.size) === size).map((w) => w.where.toLowerCase()))].join('; ') } });
  return out;
}
