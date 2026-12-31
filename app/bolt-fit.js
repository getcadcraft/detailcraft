/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-fit.js — what no shop can make of a connection's bolts, holes and welds, whatever the design code: a bolt or rod with no size or bigger than its
 * hole, a fillet weld with no size, two bolts or rods in one place. No DOM. Millimeters. Not a strength check, and no spacing rule: bolt-limits.js has those.
 *
 *   misfits(conn, made) → [{ why, key, fills }]   made: what the connection's generator gave (connections.js: bolts, welds). Nothing is changed or refused:
 *     build.js lists each under Problems (t(key, fills)), so a file saved with such a value opens as it was. why: 'boltSize' | 'hole' | 'weldSize' | 'onePlace',
 *     by which the strength check says what it did not check (joint-check.js).
 *
 * Not looked at: a hole much larger than its bolt, the spacing of anchor rods beyond their holes, bolts and holes typed on a part, welds not decided yet
 * (PENDING, build.js says so), groove welds.
 */
import { DEFAULTS_OF, PARAM_LABELS } from './connections.js';
import { len, sub } from './geom.js';
import { t } from './i18n.js';

const LEAST = 1;    // mm: a bolt, rod or fillet under this is no size (0, or inches typed as millimeters)
const TOL = 0.01;   // mm: a hole may be as big as its bolt (a fitted bolt)
const PAIRS = { baseplate: [['rodD', 'hole']], moment: [['boltD', 'hole'], ['fpD', 'fpHole']] };   // the bolt's setting and its hole's
const num = (v) => String(Math.round(v * 10) / 10 + 0);

/** The smallest distance between two of the bolts, by their heads (Infinity with fewer than two). */
function nearest(bolts) {
  let near = Infinity;
  for (let i = 0; i < bolts.length; i++) for (let j = i + 1; j < bolts.length && near > 0; j++) near = Math.min(near, len(sub(bolts[i].head, bolts[j].head)));
  return near;
}

export function misfits(conn, made) {
  if (!made.plates) return [];   // not built: its own message says why
  const out = [], p = { ...DEFAULTS_OF[conn.type], ...conn.params }, bolts = made.bolts || [];
  for (const [bolt, hole] of PAIRS[conn.type] || [['boltD', 'hole']]) {
    const d = p[bolt], d0 = p[hole];
    if (!bolts.some((b) => b.d === d)) continue;   // all welded: the settings make no bolt
    if (d < LEAST) out.push({ why: 'boltSize', key: 'conn.warn.fit-size', fills: { name: PARAM_LABELS[bolt], d: num(d) } });
    else if (d0 < d - TOL) out.push({ why: 'hole', key: 'conn.warn.fit-hole', fills: { hole: PARAM_LABELS[hole], d0: num(d0), bolt: PARAM_LABELS[bolt], d: num(d) } });
  }
  const near = nearest(bolts);
  if (conn.type === 'baseplate') {   // the rods have no spacing rule, so the least they need is said here: their holes must not meet
    const min = Math.max(p.rodD, p.hole);
    if (near < min - TOL) out.push({ why: 'onePlace', key: 'conn.warn.fit-rods', fills: { s: num(near), min: num(min) } });
  } else if (near < LEAST) out.push({ why: 'onePlace', key: 'conn.warn.fit-place', fills: {} });
  const none = (made.welds || []).filter((w) => w.kind === 'fillet' && !w.pending && !(w.size >= LEAST));
  for (const size of new Set(none.map((w) => num(w.size)))) out.push({ why: 'weldSize', key: 'conn.warn.fit-weld', fills: { size, where: [...new Set(none.filter((w) => num(w.size) === size).map((w) => w.where.toLowerCase()))].join('; ') } });
  return out;
}
