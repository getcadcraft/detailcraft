/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-phases.js — the weight of the bars of the whole structure by phase, for the report of report.js. No DOM.
 *
 *   phaseBars(state, schedule, phaseOf, first) → { kg: Map(phase → kg), concrete: Set(phase), loose }
 *     phaseOf(n) → the report's phase a number belongs to, or null when the project has no such phase (its footings and elements then go in `first`)
 *     kg         the bars of footings and of concrete beams, columns, slabs and walls, each in the phase of its element; those placed by hand, in their own
 *     concrete   the phases that have bars of such an element, or bars placed by hand, not only of footings
 *     loose      kg of the bars read from a file that are in no phase of the project: they are told apart, never put in the first one
 *
 * Every weight is that of the bar's row in the bending schedule (weight of one bar times how many), so the phases and `loose` add up to
 * the schedule's total. Welded mesh sheets are in neither: they have a list of their own.
 */

export function phaseBars(state, schedule, phaseOf, first) {
  const kg = new Map(), concrete = new Set(), byMark = (rows) => new Map((rows || []).map((r) => [r.mark, r.unitWeight]));
  const add = (ph, v) => kg.set(ph, (kg.get(ph) || 0) + v), at = (n) => phaseOf(n || 1) || first;
  // footings and the rest are marked apart: a mark read from a file may be one a footing has too
  const feet = byMark(schedule?.footRows || schedule?.rows), rest = byMark(schedule?.rcRows);
  const sum = (list, unit) => (list || []).reduce((s, { group, mark }) => s + (unit.get(mark) || 0) * group.count, 0);
  for (const f of state.footings) add(at(f.phase), sum(schedule?.byFooting?.get(f.id), feet));
  for (const e of state.rc?.elements || []) { const v = sum(schedule?.byElement?.get(e.id), rest); if (v) { add(at(e.phase), v); concrete.add(at(e.phase)); } }
  for (const { group, mark } of schedule?.byElement?.get('placed') || []) { const ph = at(group.phase); add(ph, (rest.get(mark) || 0) * group.count); concrete.add(ph); }
  let loose = 0;
  const phase = new Map((state.rc?.loose || []).map((b) => [b.id, b.phase]));
  for (const { group, mark } of schedule?.byElement?.get('loose') || []) {
    const one = rest.get(mark) || 0;
    for (const id of group.ids) { const n = phase.get(id), ph = n ? phaseOf(n) : null; if (ph) { add(ph, one); concrete.add(ph); } else loose += one; }
  }
  return { kg, concrete, loose };
}
