/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lock.js — locked members: nothing changes them by mistake. No DOM.
 *
 * A member with `locked: true` is locked, and so is every part welded to it (its assembly: members whose `attach` is it). While locked,
 * an edit may not move, reshape, cut, drill, rename, re-phase or delete it, add a part to its assembly, add, change or remove a
 * connection that touches it (a connection's plates, holes and bolts are on its members), or change the model's own profile it is made
 * of. Model.change runs the edit, then compares what was locked before it with what is there after: any difference and the whole edit
 * is undone, with model.err.locked.
 * Only the lock itself may change (Tx.setLocked). Undo and redo are left alone: the history runs in order, so undoing an edit made
 * before a lock first undoes the lock.
 *
 *   lockedIds(state)      the ids locked: locked members and the parts welded to them
 *   lockGuard(state)      null when nothing is locked; else { broken(stateAfter) } → how many locked things changed (0: none)
 */
import { membersOf } from './connections.js';

export function lockedIds(state) {
  const out = new Set(), locked = new Set();
  for (const m of state.members || []) if (m.locked === true) locked.add(m.id);
  if (!locked.size) return out;
  for (const m of state.members) if (locked.has(m.id) || (m.attach && locked.has(m.attach))) out.add(m.id);
  return out;
}

/** What may not change, keyed: each locked member (its lock aside) and its profile when that is the model's own, the parts welded to it, and the connections that touch it. */
function snap(state, L) {
  const out = new Map(), own = new Map((state.profiles || []).map((p) => [p.name.toUpperCase(), JSON.stringify(p)]));
  for (const m of state.members || []) {
    if (L.has(m.id)) { const { locked, ...rest } = m; out.set('m:' + m.id, JSON.stringify(rest) + (own.get(m.profile.toUpperCase()) || '')); }
    else if (m.attach && L.has(m.attach)) out.set('a:' + m.id, m.attach);   // a part welded on during the edit
  }
  for (const c of state.connections || []) if (membersOf(c).some((id) => L.has(id))) out.set('c:' + c.id, JSON.stringify(c));
  return out;
}

export function lockGuard(state) {
  const L = lockedIds(state);
  if (!L.size) return null;
  const before = snap(state, L);
  return {
    broken(after) {
      const now = snap(after, L);
      let n = 0;
      for (const [k, v] of before) if (now.get(k) !== v) n++;
      for (const k of now.keys()) if (!before.has(k)) n++;
      return n;
    },
  };
}
