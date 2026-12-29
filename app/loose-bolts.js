/* SPDX-License-Identifier: Apache-2.0 */
/**
 * loose-bolts.js — the bolts and rods sent with an assembly, for its sheet. No DOM. Marks do not look at bolts, so pieces with one mark can need
 * different ones (another grade, or a longer bolt where one goes through a thicker flange). The sheet then says which piece has which.
 *
 *   boltsFor(built, marks) → (main part id) → its bolts: those of every connection that has a part in the assembly
 *   looseLines(bolts) → a line for each kind
 *   looseKinds(of, ids) → [{ ids, lines }], the pieces by what they need, in the order of ids; one = all alike
 *   placeOf(state, part) → where a piece stands: its name if it has one, the grids of its two ends (or their coordinates), its elevation
 */
import { t } from './i18n.js';
import { lenText, sizeText } from './sheet-units.js';

export function boltsFor(built, marks) {
  const by = new Map(), conns = new Map(), put = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
  for (const b of built.bolts) for (const c of new Set([b.conn, b.also].filter(Boolean))) put(by, c, b);
  for (const p of built.parts) { const a = marks.asmOf.get(p.id); if (p.conn && a !== p.id && by.has(p.conn)) (conns.get(a) || conns.set(a, new Set()).get(a)).add(p.conn); }
  return (id) => [...new Set([...(conns.get(id) || [])].flatMap((c) => by.get(c)))];
}

export function looseLines(bolts) {
  const n = new Map();
  for (const b of bolts) { const k = [b.kind, b.d, b.length, b.grade, b.shop ? 1 : 0].join('|'); n.set(k, (n.get(k) || 0) + 1); }
  return [...n].map(([k, count]) => {
    const [kind, d, length, grade, shop] = k.split('|');
    return t(kind === 'ANCHORBOLT' ? 'sheet.loose.rod' : 'sheet.loose.bolt', { n: count, d: sizeText(d), length: sizeText(length), grade }) + (shop === '1' ? '  ' + t('sheet.loose.shop') : '');
  });
}

export function looseKinds(of, ids) {
  const kinds = new Map();
  for (const id of ids) {
    const lines = looseLines(of(id)), k = [...lines].sort().join('\n');
    if (!kinds.has(k)) kinds.set(k, { ids: [], lines });
    kinds.get(k).ids.push(id);
  }
  return [...kinds.values()];
}

export function placeOf(state, part) {
  const m = state?.members.find((x) => x.id === part.id) || part, on = (list, v) => list.find((g) => Math.abs(g.at - v) < 0.5)?.label, mm = lenText;
  const at = (p) => { const x = state && on(state.grids.x, p[0]), y = state && on(state.grids.y, p[1]); return x && y ? y + '/' + x : '(' + mm(p[0]) + ', ' + mm(p[1]) + ')'; };
  const join = (a, b) => (a === b ? String(a) : a + '–' + b);
  return (m === part ? '' : m.name ? m.name + ' ' : '') + t('sheet.loose.at', { at: join(at(m.start), at(m.end)), z: join(mm(m.start[2]), mm(m.end[2])) });
}
