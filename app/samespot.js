/* SPDX-License-Identifier: Apache-2.0 */
/**
 * samespot.js — the same piece put twice in one place: every weight, count and list then holds it twice. No DOM. Millimeters.
 *
 *   spotOf(member, profile) → text      the section and the two ends to 1 mm, in either order (build.js keeps it with the member)
 *   sameSpot(drafts, footings) → Set of the ids that have the same piece before them in the model (the ones placed last)
 *       drafts: build.js's own { m, profile, frame, voff, spot }. Members: one section between the same ends, however it was put there (a beam
 *       drawn from its other end, an I-shape turned by 180° about its center). Turned another way, set another way on its line, or with another
 *       outline, curve or bend, it is another piece.
 *       Footings: one center in plan and depths that share some height, of any size: both count the same concrete.
 *   sameSpotText(built, refs) → text | ''   what the status bar says when `refs` were just placed or pasted (build.js marks such a problem `twice`)
 * A warning and nothing more: a second piece may be put there to be moved next. Pieces that only reach into each other are clash.js's.
 */
import { add, mul, near } from './geom.js';
import { t } from './i18n.js';

const TOL = 1;   // mm
// the steps lie between whole, half and tenth millimeters and 64ths of an inch: 190.5 and 190.49999999999997 (one place, reached two ways) are one
const at = (p) => p.map((v) => Math.round(v / TOL + 0.1359)).join();

export const spotOf = (m, profile) => profile.name + '|' + [at(m.start), at(m.end)].sort().join('|');

/** The section's corners as they lie in the model, measured from the member's line. */
const corners = (d) => d.profile.loops[0].map(([u, v]) => add(mul(d.frame.u, u), mul(d.frame.v, v + d.voff)));
const shape = (m) => (m.outline || m.curve || m.bends ? JSON.stringify([m.outline || 0, m.curve || 0, m.bends || 0]) : '');

/** Two members of one section between the same ends: do they fill the same place? */
function same(a, b) {
  const own = shape(a.m);
  if (own !== shape(b.m)) return false;
  if (own && !near(a.m.start, b.m.start, 2 * TOL)) return false;   // an outline, a curve or a bend is measured from the start
  if (!own && a.profile.kind === 'CHS') return near(mul(a.frame.v, a.voff), mul(b.frame.v, b.voff), TOL);   // round: any turn is the same
  const p = corners(a), q = corners(b);
  return own ? p.every((x, i) => near(x, q[i], TOL)) : p.every((x) => q.some((y) => near(x, y, TOL)));
}

export function sameSpot(drafts, footings) {
  const twins = new Set(), seen = new Map();
  const look = (key, id, it, fits) => {
    const there = seen.get(key);
    if (!there) seen.set(key, [it]);
    else if (there.some((x) => fits(x, it))) twins.add(id);
    else there.push(it);
  };
  for (const [id, d] of drafts) look(d.spot, id, d, same);
  seen.clear();
  for (const f of footings) look(at([f.x, f.y]), f.id, f, (a, b) => Math.min(a.top, b.top) - Math.max(a.top - a.H, b.top - b.H) > TOL);
  return twins;
}

export function sameSpotText(built, refs) {
  const twice = new Set(built.problems.filter((p) => p.twice).map((p) => p.ref));
  const n = (kind) => refs.filter((r) => r.kind === kind && twice.has(r.id)).length, m = n('member'), f = n('footing');
  return [m ? t('app.paste.over', { n: m }) : '', f ? t('app.paste.over-footings', { n: f }) : ''].filter(Boolean).join(' ');
}
