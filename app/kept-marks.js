/* SPDX-License-Identifier: Apache-2.0 */
/**
 * kept-marks.js — marks that no longer change, because a drawing that shows them was issued. No DOM.
 *
 * The model stores them: state.keptMarks = [{ id, m, p, s, ids }]
 *   id   'part:b1' | 'asm:B1' | 'foot:F1' (what the mark names, and the mark);  m the mark;  p the phase it was kept in
 *   s    a fingerprint of the piece's form (marks.js), so the same piece gets the same mark wherever it stands
 *   ids  the parts (an assembly's main parts, the footings) that had the mark
 *
 *   claimKept(groups, kept, kind, { phased }) → { marks: Map(group → mark), taken: Set(marks) }
 *     groups  [{ print, old, ids, phase, letters }], each a kind of piece that needs one mark; old: the print of its form as it was before
 *             every weld counted (null = the same), which older marks were kept by
 *     1. A group with the form a mark was kept for has that mark.
 *     2. A mark whose form is gone from the model stays with the parts that had it, when they were all changed: that is a
 *        revision of the same drawing. When they became different pieces, the largest group keeps it.
 *     Any other group takes a number nobody has: `taken` has every kept mark, also those of pieces that are gone.
 *   keptFrom(marks, footings, sheets) → the records for what these sheets show (drawings.js sheets; null = the whole model)
 */
import { crc32 } from './zip.js';

const hex = (s) => crc32(new TextEncoder().encode(s)).toString(16).toUpperCase().padStart(8, '0');
/** 16 hex digits for a form: short in the file, and two forms by chance alike are as good as impossible. */
export const printOf = (form) => hex(form) + hex('mark ' + [...form].reverse().join(''));
const lettersOf = (mark) => mark.replace(/^\d+-/, '').replace(/\d+$/, '');

export function claimKept(groups, kept, kind, { phased = false } = {}) {
  const marks = new Map(), list = (kept || []).filter((k) => k.id === kind + ':' + k.m), taken = new Set(list.map((k) => k.m));
  if (!list.length) return { marks, taken };
  const of = new Map();   // part id → its group
  for (const g of groups) for (const id of g.ids) of.set(id, g);
  const shared = (k) => { const n = new Map(); for (const id of k.ids) { const g = of.get(id); if (g && g.letters === lettersOf(k.m)) n.set(g, (n.get(g) || 0) + 1); } return n; };
  const by = new Map();
  for (const g of groups) for (const s of g.old ? [g.print, g.old] : [g.print]) (by.get(s) || by.set(s, []).get(s)).push(g);
  let left = list.map((k) => [k, shared(k)]);
  const drawn = (k, g) => (of.get(k.ids[0]) === g ? 1 : 0);   // the piece its sheet was drawn from
  for (const old of [false, true]) left = left.filter(([k, n]) => {   // by the whole form first, then by the older one: most of its pieces keep the mark
    const g = (by.get(k.s) || []).filter((x) => (x.print !== k.s) === old && !marks.has(x) && x.letters === lettersOf(k.m) && (!phased || x.phase === k.p || n.has(x)))
      .sort((a, b) => (n.get(b) || 0) - (n.get(a) || 0) || a.phase - b.phase || drawn(k, b) - drawn(k, a))[0];
    if (g) marks.set(g, k.m);
    return !g;
  });
  const pairs = left.flatMap(([k, n]) => [...n].map(([g, c]) => ({ k, g, c }))).sort((a, b) => b.c - a.c || a.k.m.localeCompare(b.k.m, 'en', { numeric: true }));
  const done = new Set();
  for (const { k, g } of pairs) if (!done.has(k) && !marks.has(g)) { marks.set(g, k.m); done.add(k); }
  return { marks, taken };
}

export function keptFrom(marks, footings, sheets = null) {
  let parts = null, feet = null;
  if (sheets) {
    const asm = new Set(), byMark = new Map(marks.assemblies.map((a) => [a.mark, a]));
    feet = new Set(); parts = new Set();
    for (const sh of sheets) {
      for (const key of Object.keys(sh.prints || {})) {
        const id = key.slice(key.indexOf(':') + 1);
        if (key.startsWith('footing:')) feet.add(marks.footingMark?.get(id)); else asm.add(marks.asmMark.get(marks.asmOf.get(id)));
      }
      for (const m of sh.partMarks || []) parts.add(m);   // a part drawing keeps its own part's mark (shop.js)
      for (const d of sh.field || []) for (const p of d.places) for (const m of [p.a, p.b]) if (byMark.has(m)) asm.add(m);   // a detail names the other places it stands for
    }
    for (const m of asm) if (byMark.has(m)) for (const q of byMark.get(m).members) parts.add(q);
    parts.asm = asm;
  }
  const rec = (kind, m, p, form, ids) => ({ id: kind + ':' + m, m, p, s: printOf(form), ids: [...ids] });
  const out = [];
  for (const r of marks.parts) if (!parts || parts.has(r.mark)) out.push(rec('part', r.mark, r.phase || 1, marks.forms.get('part:' + r.mark), r.ids));
  for (const r of marks.assemblies) if (!parts || parts.asm.has(r.mark)) out.push(rec('asm', r.mark, r.phase || 1, marks.forms.get('asm:' + r.mark), r.ids));
  const f = new Map();
  for (const x of footings || []) { const m = marks.footingMark?.get(x.id); if (m && (!feet || feet.has(m))) (f.get(m) || f.set(m, []).get(m)).push(x); }
  for (const [m, list] of f) out.push(rec('foot', m, list[0].phase || 1, footingForm(list[0]), list.map((x) => x.id)));
  return out;
}

/** What makes two footings the same. */
export const footingForm = (f) => JSON.stringify([f.L, f.B, f.H, f.concrete, f.mat, f.starters]);

/** A record from a file, or null. */
export function cleanKept(x) {
  if (!x || typeof x !== 'object') return null;
  const m = String(x.m || ''), id = String(x.id || '');
  if (!/^(\d{1,3}-)?[A-Za-z]{1,3}\d{1,6}$/.test(m) || !['part:', 'asm:', 'foot:'].some((k) => id === k + m) || !/^[0-9A-F]{16}$/.test(String(x.s))) return null;
  const p = Number(x.p);
  return { id, m, p: Number.isInteger(p) && p >= 1 && p <= 999 ? p : 1, s: x.s, ids: (Array.isArray(x.ids) ? x.ids : []).slice(0, 20000).map(String).filter((i) => /^[\w.:-]{1,80}$/.test(i)) };
}
