/* SPDX-License-Identifier: Apache-2.0 */
/**
 * slot.js — slotted holes: a round hole drawn out along a line. No DOM. Millimeters, degrees.
 *
 * A hole is { face, x, y, d }; a slotted one also has slot: { run, a }
 *   run  from the center of one round end to the other's, so the slot is run + d long and d wide; x, y is its middle
 *   a    the way it runs on its face: 0 along the part, 90 across it (counter-clockwise from x toward y, 0 to 180)
 *
 * A hole in the side (face 'web') of a rectangular tube goes through both its walls; with wall: -1 or 1 only through the one at -u
 * (the front) or at +u.
 */
import { t } from './i18n.js';
import { enMin } from './bolt-limits.js';   // under AISC the finished parts are checked there instead

const r1 = (v) => String(Math.round(v * 10) / 10 + 0);

/** { run, a } from a file or a form, or null (no slot). */
export function cleanSlot(s) {
  const run = Number(s?.run), a = Number(s?.a ?? 0);
  if (!s || typeof s !== 'object' || !(run > 0 && run <= 500) || !Number.isFinite(a)) return null;
  return { run: Math.round(run * 1000) / 1000, a: Math.round((((a % 180) + 180) % 180) * 1000) / 1000 % 180 };
}
/** The unit vector it runs along, on its face. */
export const slotDir = (h) => { const a = h.slot.a * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
/** The centers of its two round ends (a round hole: its center twice). */
export function slotEnds(h) {
  if (!h.slot) return [[h.x, h.y], [h.x, h.y]];
  const [c, s] = slotDir(h), k = h.slot.run / 2;
  return [[h.x - c * k, h.y - s * k], [h.x + c * k, h.y + s * k]];
}
/** The slot's outline as a plate loop (plate.js): [x, y, bulge of the edge that follows]. */
export function slotLoop(h) {
  const [a, b] = slotEnds(h), [c, s] = slotDir(h), r = h.d / 2, n = [-s * r, c * r];
  return [[a[0] - n[0], a[1] - n[1], 0], [b[0] - n[0], b[1] - n[1], 1], [b[0] + n[0], b[1] + n[1], 0], [a[0] + n[0], a[1] + n[1], 1]];
}
/** Points round a slot (or a circle) about c: half its length between centers along dir (a unit vector), radius r. */
export function slotRing(c, r, half, dir, n = 8) {
  const a0 = Math.atan2(dir[1], dir[0]), out = [];
  for (const sg of [1, -1]) for (let i = 0; i <= n; i++) {
    const a = a0 + (sg > 0 ? -Math.PI / 2 : Math.PI / 2) + i * Math.PI / n;
    out.push([c[0] + sg * half * dir[0] + r * Math.cos(a), c[1] + sg * half * dir[1] + r * Math.sin(a)]);
  }
  return out;
}
/** Its size as drawings write it after Ø: "22", or width and overall length for a slot. */
export const holeSize = (h, round = (v) => String(+Number(v).toFixed(4))) => (h.slot ? t('hole.slotted', { d: round(h.d), l: round(r1(h.slot.run + h.d)) }) : round(h.d));
/** What a slot adds to a list that names a hole's form; nothing for a round hole, so what was written before stays as it was. */
export const slotForm = (h, round = (v) => v) => [...(h.slot ? [round(h.slot.run), Math.round(h.slot.a)] : []), ...(h.wall ? ['wall' + h.wall] : [])];
/** Slots of a connection (conn-slots.js) that run neither along the piece nor across it: at what angle, as its own drawing shows it. */
export function slantNotes(part, size) {
  const by = new Map(); for (const h of part.holes) if (h.sh && h.slot && Math.min(h.slot.a % 90, 90 - h.slot.a % 90) > 0.05) { const k = holeSize(h, size) + '|' + (h.slot.a > 90 ? 180 - h.slot.a : h.slot.a).toFixed(1).replace(/\.0$/, '') + '|' + (h.slot.a > 90 ? 'down' : 'up'); by.set(k, (by.get(k) || 0) + 1); }
  return [...by].map(([k, n]) => { const [d, a, way] = k.split('|'); return t('slot.note.slant.' + way, { n, d, a }); });
}
/** Half of what a slot adds to the hole's reach along x on its face. */
export const slotReach = (h) => (h.slot ? h.slot.run / 2 * Math.abs(slotDir(h)[0]) : 0);
/** Two quarter circles one after the other as the half circle they are: a file's curve gives a half circle that way when its rounded numbers make it a hair more than half. */
function halves(loop) {
  const n = loop.length, sq = Math.SQRT2 - 1, quarter = (p) => Math.abs(Math.abs(p[2] || 0) - sq) < 1e-3, out = [];
  const from = loop.findIndex((p, i) => quarter(p) && !quarter(loop[(i + n - 1) % n]));
  if (from < 0) return loop;
  for (let k = 0; k < n; k++) {
    const p = loop[(from + k) % n], q = loop[(from + k + 1) % n];
    if (k + 1 < n && quarter(p) && quarter(q) && p[2] * q[2] > 0) { out.push([p[0], p[1], Math.sign(p[2])]); k++; } else out.push(p);
  }
  return out;
}
/** A loop [[x, y, bulge]] that is a slot: { c, r, run, dir } in the loop's units, or null. */
export function slotOfLoop(loop) {
  if (loop?.length > 4 && loop.length < 7) loop = halves(loop);
  if (!loop || loop.length !== 4) return null;
  const i = loop.findIndex((p, k) => Math.abs(p[2] || 0) < 1e-6 && Math.abs(Math.abs(loop[(k + 1) % 4][2] || 0) - 1) < 1e-3);
  if (i < 0) return null;
  const [a, b, c, d] = [0, 1, 2, 3].map((k) => loop[(i + k) % 4]), run = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.hypot(c[0] - b[0], c[1] - b[1]);
  if (!(run > 0) || !(w > 0) || Math.abs(c[2] || 0) > 1e-6 || Math.abs((d[2] || 0) - b[2]) > 1e-3 || Math.hypot(a[0] + c[0] - b[0] - d[0], a[1] + c[1] - b[1] - d[1]) > 1e-3 * w) return null;
  return { c: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], r: w / 2, run, dir: [(b[0] - a[0]) / run, (b[1] - a[1]) / run] };
}
/** How much of a web hole's host it goes through, and where its middle is across it: a tube's one wall, or everything. */
export const wallOf = (p, h) => (h.wall && p.kind === 'RHS' ? { u: h.wall * (p.b / 2 - p.t / 2), t: p.t } : null);

/**
 * A connection's slotted holes: `slot` their overall length as typed (0 = round), d the hole, bolt the bolt's diameter; along: the room from the
 * hole's middle to the edge the slot runs toward, across: to the nearest edge beside it. { run, warn: [[i18n key, fills]…] }: run is how much
 * longer than wide the holes are (0: they stay round); the edges by EN 1993-1-8 Table 3.3 (e3, e4: 1.5 d0 from the slot's axis and round ends).
 */
export function slotCheck(slot, d, bolt, along, across, num) {
  if (!(slot > 0)) return { run: 0, warn: [] };
  if (slot <= d) return { run: 0, warn: [['conn.warn.slot-short', { l: num(slot), d: num(d) }]] };
  const run = slot - d, e = Math.min(along - run / 2, across), warn = [];
  if (e < enMin(1.5, d) - 1e-9) warn.push(['conn.warn.slot-edge', { e: num(e), min: num(1.5 * d) }]);
  if (slot > 2.5 * bolt + 1e-6) warn.push(['conn.warn.slot-long', { l: num(slot), max: num(2.5 * bolt) }]);
  return { run, warn };
}
/** A dash pattern that goes round a circle of radius r a whole number of times, four at least: a small hidden hole is still a ring, not half of one. */
export function ringDash(dash, r) {
  if (!dash) return null;
  const round = 2 * Math.PI * r, one = dash.reduce((a, v) => a + v, 0), k = round / (Math.max(4, Math.round(round / one)) * one);
  return dash.map((v) => Math.round(v * k * 1000) / 1000);
}
