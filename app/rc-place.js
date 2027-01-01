/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-place.js — concrete walls and slabs from the points clicked in the view. No DOM, no words; millimeters. A refusal is { why, vars? }: rc.draw.err.<why>.
 *
 *   spanOf(levels, base, { to, height }) → { z0, z1 } | { why }   from the level `base` to: '' the next one up, a level's name, or TO_HEIGHT = `height` above it
 *   wallFrom(a, b, t, { z0, z1 })        → { e } | { why }        a and b: the ends of its center line
 *   slabFrom(a, b, t, z)                 → { e } | { why }        a and b: two opposite corners; z: its top
 *   outlineOf(e)                         → [[p, …]]               the edges of a wall or slab as lines: its two faces and what joins them
 */
import { bodyOf } from './rc/elements.js';

export const TO_HEIGHT = '#height';
const MIN = 300;   // what rc/elements.js takes: a wall's length and height, a slab's sides
const tooSmall = (why) => ({ why, vars: { min: MIN } });

export function spanOf(levels, base, { to = '', height = 0 } = {}) {
  const above = levels.filter((l) => l.z > base.z + 0.5).sort((p, q) => p.z - q.z);
  const top = to === TO_HEIGHT ? { z: base.z + height } : to ? above.find((l) => l.name === to) : above[0];
  if (!top) return { why: 'no-level' };
  return top.z - base.z >= MIN ? { z0: base.z, z1: top.z } : tooSmall('height');
}

export function wallFrom(a, b, t, { z0, z1 }) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]) >= MIN ? { e: { kind: 'wall', a: [a[0], a[1]], b: [b[0], b[1]], z0, z1, t } } : tooSmall('short');
}

export function slabFrom(a, b, t, z) {
  const L = Math.abs(b[0] - a[0]), B = Math.abs(b[1] - a[1]);
  return Math.min(L, B) >= MIN ? { e: { kind: 'slab', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, L, B, z, t } } : tooSmall('small');
}

export function outlineOf(e) {
  const { o, ex, ey, ez, size: [l, w, h] } = bodyOf({ open: [], rot: 0, ...e }), at = (i, j, k) => o.map((v, n) => v + ex[n] * i + ey[n] * j + ez[n] * k);
  const face = (k) => [at(0, 0, k), at(l, 0, k), at(l, w, k), at(0, w, k), at(0, 0, k)], low = face(0), high = face(h);
  return [low, high, ...[0, 1, 2, 3].map((i) => [low[i], high[i]])];
}
