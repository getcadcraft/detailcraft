/* SPDX-License-Identifier: Apache-2.0 */
/**
 * view-hidden.js — pieces put out of sight one by one: isolate, hide, show all, invert. DOM-free; nothing of the model is changed.
 *   keyOf(ref) → 'kind:id'        pieceKey(part), boltKey(bolt) → the key a built part or bolt is hidden by
 *   boltOff(off, bolt)            is it hidden: a bolt two joints share stays while one of them is seen
 *   allKeys(state) → Set          everything that can be hidden
 *   family(state, refs) → Set     what was picked and what goes with it
 *   new Hidden()                  the hidden set of one page: .off, .size, .count, isolate, hide, invert, clear, prune
 * It is a way of looking, like the phases shown: not saved, no undo step, not sent to colleagues. Lists, drawings and files hold hidden pieces too.
 * What is hidden is what is kept, not what is shown: a piece made later is always seen.
 */
import { mainOf } from './connections.js';

export const keyOf = (r) => r.kind + ':' + r.id;
/** A part of a deck, guard rail or ladder is nobody's member and no connection's: it goes by its plant record. */
export const pieceKey = (p) => (p.member ? 'member:' + p.member : p.stair ? 'stair:' + p.stair : p.plant ? 'plant:' + p.plant : 'conn:' + p.conn);
export const boltKey = (b) => (b.conn ? 'conn:' + b.conn : 'bolt:' + b.loose);
export const boltOff = (off, b) => !!off && off(boltKey(b)) && !(b.also && !off('conn:' + b.also));

const LISTS = [['member', (s) => s.members], ['conn', (s) => s.connections], ['footing', (s) => s.footings], ['stair', (s) => s.stairs], ['plant', (s) => s.plant], ['bolt', (s) => s.bolts],
  ['rc', (s) => s.rc?.elements], ['rcbar', (s) => s.rc?.loose], ['rchand', (s) => s.rc?.placed]];
export function allKeys(state) {
  const out = new Set();
  for (const [kind, of] of LISTS) for (const x of of(state) || []) out.add(kind + ':' + x.id);
  return out;
}

/**
 * A member takes what is welded to it, the connections it is the main member of (as phases do) and the loose bolts on it; a concrete element
 * the bars placed in it; a platform's own pieces go when all of its steel does.
 */
export function family(state, refs) {
  const all = allKeys(state), out = new Set(refs.map(keyOf).filter((k) => all.has(k))), has = (kind, id) => out.has(kind + ':' + id);
  for (let more = true; more;) {
    more = false;
    for (const m of state.members) if (m.attach && has('member', m.attach) && !has('member', m.id)) { out.add('member:' + m.id); more = true; }
  }
  for (const c of state.connections) if (has('member', mainOf(c))) out.add('conn:' + c.id);
  for (const b of state.bolts || []) if (b.on && has('member', b.on)) out.add('bolt:' + b.id);
  for (const b of state.rc?.placed || []) if (b.host && has('rc', b.host)) out.add('rchand:' + b.id);
  if (state.plant?.length) {
    const steel = new Map();   // plant record → its members, and how many of them go
    for (const m of state.members) if (m.gen) {
      const id = m.gen.split(':')[0], q = steel.get(id) || steel.set(id, { n: 0, go: 0 }).get(id);
      q.n++;
      if (has('member', m.id)) q.go++;
    }
    for (const p of state.plant) { const q = steel.get(p.rec?.host?.plant || p.id); if (q?.n && q.go === q.n) out.add('plant:' + p.id); }
  }
  return out;
}

export class Hidden {
  keys = new Set();
  has = (key) => this.keys.has(key);
  /** What every reader asks: (key) → is it hidden; null while nothing is, and then all of them work as without it. */
  get off() { return this.keys.size ? this.has : null; }
  get size() { return this.keys.size; }
  /** How many to tell: connections go with their members, so they are counted only when nothing else is hidden. */
  get count() { let n = 0; for (const k of this.keys) if (!k.startsWith('conn:')) n++; return n || this.keys.size; }
  #set(keys) { this.keys = new Set(keys); return this.count; }
  /** Only these stay. → how many are hidden, or null when nothing of them can be shown alone */
  isolate(state, refs) { const keep = family(state, refs); return keep.size ? this.#set([...allKeys(state)].filter((k) => !keep.has(k))) : null; }
  hide(state, refs) { const f = family(state, refs); return f.size ? this.#set([...this.keys, ...f]) : null; }
  invert(state) { return this.#set([...allKeys(state)].filter((k) => !this.keys.has(k))); }
  clear() { this.keys = new Set(); }
  /** What is no longer in the model is forgotten: brought back by an undo, it is seen. */
  prune(state) { if (this.keys.size) { const all = allKeys(state); this.#set([...this.keys].filter((k) => all.has(k))); } }
}
