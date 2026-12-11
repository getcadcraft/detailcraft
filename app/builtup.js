/* SPDX-License-Identifier: Apache-2.0 */
/**
 * builtup.js — the tapered welded I-beam (FX.852): a web whose depth goes from d0 to d1 and two flange plates, made as three
 * plate members in one assembly. No DOM. Millimeters.
 *
 *   The beam's line is the underside of its bottom flange. The bottom flange lies straight along it; the web stands on it, d0
 *   deep (clear, between the flanges) at the start and d1 at the end; the top flange follows the web's sloping edge, its ends
 *   cut square to itself, so its length is √(L² + (d1 − d0)²).
 *   The web is the main part: it carries asmAs 'beam' (assembly mark B…) and builtup { d0, d1, bf, tf, tw }; the flanges are
 *   attached to it with a fillet of `weld` mm. Everything about them is ordinary plates: marks, drawings, NC, DXF and IFC.
 *
 *   addBuiltup(tx, o) / updateBuiltup(tx, state, webId, o) inside model.change; builtupOf(state, webId) reads the sizes back.
 */
import { add, mul, sub, dot, norm, cross, dist } from './geom.js';
import { rotationFor } from './plate.js';
import { getProfile, plateName } from './profiles.js';
import { t } from './i18n.js';

export const BUILTUP_DEFAULTS = Object.freeze({ d0: 100, d1: 200, L: 1000, bf: 120, tf: 12, tw: 12, weld: 6 });
const RANGE = { d0: [10, 5000], d1: [10, 5000], bf: [10, 5000], tf: [1, 500], tw: [1, 500] };
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;

/** The stored sizes (untrusted) → { ok, spec } or { ok: false, field }. */
export function cleanBuiltup(o) {
  const spec = {};
  for (const [k, [lo, hi]] of Object.entries(RANGE)) {
    const v = Number(o?.[k]);
    if (!Number.isFinite(v) || v < lo || v > hi) return { ok: false, field: k };
    spec[k] = v;
  }
  return { ok: true, spec };
}
function checked(o) {
  const c = cleanBuiltup(o);
  if (!c.ok) throw new Error(t('builtup.err.field', { name: t('builtup.f.' + c.field) }));
  const L = Number(o.L), weld = Number(o.weld ?? 0);
  if (!(L >= 10 && L <= 100000)) throw new Error(t('builtup.err.field', { name: t('builtup.f.L') }));
  if (!(weld >= 0 && weld <= 100)) throw new Error(t('builtup.err.field', { name: t('builtup.f.weld') }));
  return { ...c.spec, L, weld };
}

/** The three plates for a beam whose bottom flange's underside starts at P and runs along x (unit), with `up` square to it. */
export function builtupPlates(P, x, up, s) {
  const D = Math.max(s.d0, s.d1), side = norm(cross(x, up));
  const at = (along, h) => add(add(P, mul(x, along)), mul(up, h));
  const plate = (a, b, normal, thickness, width) => {
    const start = a.map(r3), end = b.map(r3);
    return { type: 'plate', profile: plateName(thickness, width), start, end, rotation: rotationFor(start, end, normal), position: 'middle' };
  };
  const web = plate(at(0, s.tf + D / 2), at(s.L, s.tf + D / 2), side, s.tw, D);
  if (Math.abs(s.d0 - s.d1) > 0.001) web.outline = { pts: [[0, -D / 2], [s.L, -D / 2], [s.L, r3(-D / 2 + s.d1)], [0, r3(-D / 2 + s.d0)]] };
  const bottom = plate(at(0, s.tf / 2), at(s.L, s.tf / 2), up, s.tf, s.bf);
  const nTop = norm(add(mul(x, -(s.d1 - s.d0)), mul(up, s.L)));
  const top = plate(add(at(0, s.tf + s.d0), mul(nTop, s.tf / 2)), add(at(s.L, s.tf + s.d1), mul(nTop, s.tf / 2)), nTop, s.tf, s.bf);
  return { web, bottom, top };
}

/** o: { P (start of the underside), x, up (default: straight up for the direction), material, phase, name, d0, d1, L, bf, tf, tw, weld } → { web, bottom, top } ids. */
export function addBuiltup(tx, o) {
  const s = checked(o);
  const x = norm(o.x);
  const up = norm(o.up || sub([0, 0, 1], mul(x, x[2])));
  const g = builtupPlates(o.P, x, up, s);
  const common = { material: o.material, phase: o.phase };
  const { outline, ...webBase } = g.web;
  const web = tx.addMember({ ...webBase, ...(outline ? { outline } : {}), ...common, name: o.name || t('builtup.web'), role: 'web', asmAs: 'beam', builtup: { d0: s.d0, d1: s.d1, bf: s.bf, tf: s.tf, tw: s.tw } });
  const bottom = tx.addMember({ ...g.bottom, ...common, name: t('builtup.bottom'), role: 'bottom', attach: web, weld: s.weld });
  const top = tx.addMember({ ...g.top, ...common, name: t('builtup.top'), role: 'top', attach: web, weld: s.weld });
  return { web, bottom, top };
}

/** The tapered beam a member belongs to: { web, top, bottom (members), spec (d0 … weld, L), P, x, up } or null. */
export function builtupOf(state, memberId) {
  const m = state.members.find((q) => q.id === memberId);
  if (!m) return null;
  const web = m.builtup ? m : state.members.find((q) => q.id === m.attach && q.builtup);
  if (!web) return null;
  const bottom = state.members.find((q) => q.attach === web.id && q.role === 'bottom'), top = state.members.find((q) => q.attach === web.id && q.role === 'top');
  if (!bottom || !top) return null;
  const x = norm(sub(bottom.end, bottom.start));
  const mid = (q) => mul(add(q.start, q.end), 0.5);
  const toWeb = sub(mid(web), mid(bottom));
  const up = norm(sub(toWeb, mul(x, dot(toWeb, x))));
  const tf = getProfile(bottom.profile)?.t ?? web.builtup.tf;
  return { web, top, bottom, x, up, P: sub(bottom.start, mul(up, tf / 2)), spec: { ...web.builtup, L: r3(dist(bottom.start, bottom.end)), weld: bottom.weld || 0 } };
}

/** Makes the three plates again from new sizes, on the same line, keeping their ids, names, holes and phase. */
export function updateBuiltup(tx, state, memberId, o) {
  const b = builtupOf(state, memberId);
  if (!b) throw new Error(t('builtup.err.gone'));
  const s = checked({ ...b.spec, ...o });
  const g = builtupPlates(b.P, b.x, b.up, s);
  const material = o.material || b.web.material;
  const ids = { web: b.web.id, bottom: b.bottom.id, top: b.top.id };
  for (const [role, id] of Object.entries(ids)) {
    const q = g[role];
    tx.updateMember(id, { start: q.start, end: q.end, rotation: q.rotation, profile: q.profile, position: 'middle', material, rigid: true,
      outline: q.outline || null, ...(role === 'web' ? { builtup: { d0: s.d0, d1: s.d1, bf: s.bf, tf: s.tf, tw: s.tw } } : { weld: s.weld || null }) });
  }
  return ids;
}
