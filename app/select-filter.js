/* SPDX-License-Identifier: Apache-2.0 */
/**
 * select-filter.js — Edit › More › Select by properties: members picked by several properties at once. DOM-free; the model is only read.
 *
 *   filterMembers(state, crit, { built, marks, hidden, off, within }) → [member] | null
 *       crit   { match: 'all' | 'any', types: ['beam' …], profile, material, mark: text, phases: [n], min, max: mm, locked, connected: true | false }
 *              only what is given counts; null when nothing is. A text can list several with commas, and * stands for anything ("W12*, HSS4x4*");
 *              upper and lower case are the same, but for marks (B1 and b1 can be two marks) when the model has the mark as it is written.
 *              mark: a part's own mark or its assembly's. Length: as cut (a rolled member's along its curve), or the drawn line of a member
 *              that could not be built. locked: itself or its assembly (lock.js). connected: some connection joins it
 *       hidden Set of phase numbers not shown: left out, unless the phase is one asked for
 *       off    (key) → is a piece hidden by itself (view-hidden.js): always left out; null = none is
 *       within Set of member ids to look in (the selection); null = the whole model
 *   combine(current, found, mode) → refs   mode 'replace' | 'add' | 'remove' | 'keep' (of the selection, only what was found); anything that is
 *       not a member stays with 'add' and 'remove' and goes with the others
 */
import { membersOf } from './connections.js';
import { lockedIds } from './lock.js';

export const MODES = ['replace', 'add', 'remove', 'keep'];
const list = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
/** Does text v fit the words of w between its *s, in order? Counted by hand, not with a regular expression: many *s in one would hold the page up. */
function fits(w, v) {
  const bits = w.split('*'), last = bits.pop();
  if (!bits.length) return v === last;
  if (!v.startsWith(bits[0])) return false;
  let at = bits[0].length;
  for (const b of bits.slice(1)) { const i = v.indexOf(b, at); if (i < 0) return false; at = i + b.length; }
  return v.length - last.length >= at && v.endsWith(last);
}
const some = (words, exact = false) => { const f = exact ? (x) => x : (x) => x.toLowerCase(), W = words.map(f); return (v) => W.some((w) => fits(w, f(v))); };

export function filterMembers(state, crit = {}, { built = null, marks = null, hidden = new Set(), off = null, within = null } = {}) {
  const tests = [], has = (v) => v !== undefined && v !== null && v !== '';
  if (crit.types?.length) tests.push((m) => crit.types.includes(m.type));
  for (const k of ['profile', 'material']) { const w = list(crit[k]); if (w.length) { const is = some(w); tests.push((m) => is(String(m[k] || '').trim())); } }
  const w = list(crit.mark);
  if (w.length) {
    const of = (m) => [marks?.partMark.get(m.id), marks?.asmMark.get(marks.asmOf.get(m.id))].filter(Boolean);
    const every = state.members.flatMap(of), is = w.map((x) => { const exact = some([x], true); return every.some(exact) ? exact : some([x]); });
    tests.push((m) => of(m).some((k) => is.some((f) => f(k))));
  }
  if (crit.phases?.length) tests.push((m) => crit.phases.includes(m.phase || 1));
  if (has(crit.min) || has(crit.max)) {
    const lo = has(crit.min) ? Number(crit.min) : 0, hi = has(crit.max) ? Number(crit.max) : Infinity;
    const cut = (m) => { const p = built?.byId.get(m.id); return p ? (p.curve ? p.curve.dev : p.length) : Math.hypot(...[0, 1, 2].map((i) => m.end[i] - m.start[i])); };
    tests.push((m) => { const L = cut(m); return L >= lo - 0.05 && L <= hi + 0.05; });
  }
  if (typeof crit.locked === 'boolean') { const L = lockedIds(state); tests.push((m) => L.has(m.id) === crit.locked); }
  if (typeof crit.connected === 'boolean') { const C = new Set(state.connections.flatMap(membersOf)); tests.push((m) => C.has(m.id) === crit.connected); }
  if (!tests.length) return null;
  const shown = (m) => !off?.('member:' + m.id) && (!hidden.has(m.phase || 1) || !!crit.phases?.includes(m.phase || 1)), hit = crit.match === 'any' ? (m) => tests.some((f) => f(m)) : (m) => tests.every((f) => f(m));
  return state.members.filter((m) => shown(m) && (!within || within.has(m.id)) && hit(m));
}

export function combine(current, found, mode = 'replace') {
  const key = (r) => r.kind + ':' + r.id, F = found.map((m) => ({ kind: 'member', id: m.id })), keys = new Set(F.map(key)), have = new Set(current.map(key));
  if (mode === 'add') return [...current, ...F.filter((r) => !have.has(key(r)))];
  if (mode === 'remove') return current.filter((r) => !keys.has(key(r)));
  if (mode === 'keep') return current.filter((r) => keys.has(key(r)));
  return F;
}
