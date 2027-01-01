/* SPDX-License-Identifier: Apache-2.0 */
/**
 * profile-edit.js — changing and removing a model's own profile: who uses it and under which fields its name is kept. No DOM.
 * The edits are Tx.updateProfile and Tx.removeProfile (model.js), the form is profile-edit-ui.js.
 *
 *   eachSection(rec, fn)      every section name in a stair, a plant steel record (at any depth) or the settings of a tool: fn(holder, field)
 *   profileUsers(state)       Map(profileKey → { members, stairs, plant }), each a list of ids; a profile nothing uses is not in it
 *   usersText(users)          "12 members, 1 stair"
 *   lostProfiles(state)       the section names used in the model that neither the catalog nor the model knows
 *   oneEach(touched)          what an edit in a live session has touched (live-state.js), with each of the model's own profiles as one thing
 */
import { getProfile } from './profiles.js';
import { t } from './i18n.js';

const SECTION = /^(?:profile|section|stringer|balusterBar|toePlate)$|Section2?$/;
export const profileKey = (name) => String(name ?? '').trim().toUpperCase();

export function eachSection(rec, fn) {
  for (const k of Object.keys(rec)) {
    if (typeof rec[k] === 'string') { if (SECTION.test(k)) fn(rec, k); } else if (rec[k] && typeof rec[k] === 'object') eachSection(rec[k], fn);
  }
}

/** Every use of a section in the model: see(name, 'members' | 'stairs' | 'plant', id). */
function eachUse(state, see) {
  for (const m of state.members || []) see(m.profile, 'members', m.id);
  for (const x of state.stairs || []) eachSection(x, (r, k) => see(r[k], 'stairs', x.id));
  for (const x of state.plant || []) eachSection(x.rec, (r, k) => see(r[k], 'plant', x.id));
}

export function profileUsers(state) {
  const out = new Map(), own = new Set((state.profiles || []).map((p) => profileKey(p.name)));
  if (own.size) eachUse(state, (name, list, id) => {
    const key = profileKey(name);
    if (!own.has(key)) return;
    if (!out.has(key)) out.set(key, { members: [], stairs: [], plant: [] });
    const ids = out.get(key)[list];
    if (ids.at(-1) !== id) ids.push(id);   // a stair can name it for its rail and its posts
  });
  return out;
}

export function usersText({ members, stairs, plant }) {
  const ids = plant.slice(0, 4).join(', ') + (plant.length > 4 ? ' …' : '');   // the ids the Plant steel window lists them by
  return [members.length && t('app.count.members', { n: members.length }), stairs.length && t('app.count.stairs', { n: stairs.length }), plant.length && t('app.count.plant', { n: plant.length, ids })]
    .filter(Boolean).join(t('app.count.sep'));
}

export function lostProfiles(state) {
  const known = new Map(), lost = new Set();
  eachUse(state, (name) => {
    if (!known.has(name)) known.set(name, !!getProfile(name, state.profiles || []));
    if (!known.get(name)) lost.add(name);
  });
  return lost;
}

/**
 * Of two people who change, rename or remove one profile at the same moment in a live session, the second is refused and told. Going by its fields, as
 * the rest of the model does, the two would make a section neither of them chose, and a new name would bring back the sizes the first has corrected.
 * So an edit of a profile also says ('s') that it goes by the profile as this person saw it.
 */
export const oneEach = (touched) => (ops) => {
  const keys = new Set(ops.filter((op) => op.path?.[0] === 'profiles').map((op) => profileKey(op.id ?? op.path[1]?.slice(1))));
  keys.delete('');   // the order of the list
  return [...touched(ops), ...[...keys].map((k) => ({ k: 'meta:profile/' + k, m: 's' }))];
};
