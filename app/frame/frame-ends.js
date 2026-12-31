/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-ends.js — the ends of drawn members that touch no other member and have no support, and how far each is from the nearest one. DOM-free.
 *
 *   looseEnds(model) → [{ part, node, near, gap }]     model: the analytical one; nearest first; near: the drawn member nearest to that end, gap: mm to its line (null: there is no other)
 */
import { partOf } from './frame-design.js';

const NEAR = 1000;       // mm: the top of a post is told only when a member is this near, for a post may end in the air
const UPRIGHT = 0.9;     // a post: its length goes up at least this much of itself

/** From the point p to the segment a-b, squared. */
function reach2(p, a, b) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = p[0] - a[0], Y = p[1] - a[1], Z = p[2] - a[2];
  const k = Math.min(1, Math.max(0, (X * x + Y * y + Z * z) / (x * x + y * y + z * z)));
  return (X - k * x) ** 2 + (Y - k * y) ** 2 + (Z - k * z) ** 2;
}

export function looseEnds(model) {
  const at = new Map(model.nodes.map((n) => [n.id, [n.x, n.y, n.z]])), held = new Set(model.supports.map((s) => s.node)), ends = new Map();
  const lines = model.members.map((m) => ({ part: partOf(m), a: at.get(m.i), b: at.get(m.j) }));
  model.members.forEach((m, k) => { for (const [n, o] of [[m.i, m.j], [m.j, m.i]]) ends.set(n, ends.has(n) ? null : { part: lines[k].part, node: n, p: at.get(n), o: at.get(o) }); });      // null: two pieces meet there
  const out = [];
  for (const q of ends.values()) {
    if (!q || held.has(q.node)) continue;
    let near = null, least = Infinity;
    for (const l of lines) { const d = reach2(q.p, l.a, l.b); if (d < least && l.part !== q.part) { least = d; near = l.part; } }
    const gap = Math.sqrt(least);
    if (q.p[2] - q.o[2] > UPRIGHT * Math.hypot(...q.p.map((v, i) => v - q.o[i])) && gap > NEAR) continue;
    out.push({ part: q.part, node: q.node, near, gap: near ? gap : null });
  }
  return out.sort((a, b) => (a.gap ?? Infinity) - (b.gap ?? Infinity));
}
