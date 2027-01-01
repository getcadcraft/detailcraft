/* SPDX-License-Identifier: Apache-2.0 */
/**
 * joint-check.js — DetailCraft's EN 1993-1-8 connection check (0.13 FX.745, P1 and P3, lane plant-joints). No DOM: the panel is joint-check-ui.js, the
 * engine lib/frame/frame-joint-en.js (copied into ./frame/ by `node tools/frame/sync.mjs`). To be checked by an engineer.
 *
 *   jointDesc(state, conn, built) → { desc } | { skip: 'type' | 'geometry' | 'needsEN', ... }   a connection as the engine's plain numbers
 *   checkOne(state, conn, built, forces) → engine result + { skip? }                              forces = { VEd, NEd, MEd, MzEd? } in kN, kN (tension +), kNm; MzEd = the part of MEd about the column's weak axis
 *   typedForces(conn) → { VEd, NEd, MEd }   the person's typed forces (params forceV, forceN, forceNc, forceM)
 *   checkAll(state, built, frame, sol, na) → [{ conn, status, util, combo, forces, result }]       every connection, forces from the solved frame, worst combination
 *   enValues(state) → params that make a connection an EN one: boltClass '8.8', plateGrade 'S355', grade '8.8'
 *
 * What is read from the model: the beam, column or brace section (profiles.js), the connection's own params, and the member's grade (the member's material
 * when it is an EN grade, else the project's EN design grade, else the check says an EN grade is needed). A connection with US bolt or plate grades is
 * never converted: "EN check needs an EN bolt class and plate grade".
 */
import { getProfile } from './profiles.js';
import { findJoints } from './connections.js';
import { checkConnection, boltClass, boltStressArea } from './frame/frame-joint-en.js';
import { GRADES, cleanDesign } from './frame/frame-design.js';

export const EN_BOLT = '8.8', EN_PLATE = 'S355';
const isEN = (g) => Boolean(g && GRADES.en[g]);
const N = (kN) => kN * 1e3, Nmm = (kNm) => kNm * 1e6;

/** FX.1101: the bolt class a connection is checked with: its own, else the project's 8.8 under an EN design code, else '' (none; the check says so). */
export const effectiveBoltClass = (state, params) => (params?.boltClass ? String(params.boltClass) : (designOf(state).code === 'en' ? EN_BOLT : ''));

export const designOf = (state) => cleanDesign(state?.analysis?.design);
/** Params that turn a connection into an EN one (the "Use EN values" button; the autopilot's EN option). */
export const enValues = (state) => ({ boltClass: EN_BOLT, grade: EN_BOLT, plateGrade: isEN(designOf(state).grade) && designOf(state).code === 'en' ? designOf(state).grade : EN_PLATE });

export function typedForces(c) {
  const p = c.params || {};
  return { VEd: Number(p.forceV) || 0, NEd: (Number(p.forceNc) ? -1 : 1) * (Number(p.forceN) || 0), MEd: Number(p.forceM) || 0 };
}

/** The grade of a member for the EN check: its own material when that is an EN grade, else the project's EN design grade (said in `from`). */
function gradeOf(state, m) {
  if (isEN(m?.material)) return { grade: m.material, from: 'member' };
  const D = designOf(state);
  if (D.code === 'en' && isEN(D.grade)) return { grade: D.grade, from: 'project' };
  return { grade: m?.material || '', from: 'none' };
}
const sec = (state, m) => (m ? getProfile(m.profile, state.profiles || []) : null);
const need = (why, extra = {}) => ({ skip: 'needsEN', why, ...extra });
const geom = (why) => ({ skip: 'geometry', why });

/** The connection as the engine's plain numbers, or why it cannot be checked. */
export function jointDesc(state, conn, built = null) {
  const p = conn.params || {};
  const D = designOf(state);
  const byId = (id) => state.members.find((m) => m.id === id);
  const bc = p.boltClass ? p.boltClass : (D.code === 'en' ? EN_BOLT : '');
  const note = [];
  if (!p.boltClass && bc) note.push('boltClassFromProject');
  if (!['sheartab', 'endplate', 'baseplate', 'gusset'].includes(conn.type)) return { desc: { type: conn.type }, note };
  if (!boltClass(bc) && !(conn.type === 'baseplate' && p.anchorFuk > 0)) return need('boltClass');
  if (!isEN(p.plateGrade)) return need('plateGrade');
  const common = { boltClass: bc, d: conn.type === 'baseplate' ? p.rodD : p.boltD, d0: p.hole };
  if (conn.type === 'sheartab') {
    const B = byId(conn.beam), bp = sec(state, B), g = gradeOf(state, B);
    if (!bp || bp.kind !== 'I') return geom('beamSection');
    if (!isEN(g.grade)) return need('memberGrade');
    if (g.from !== 'member') note.push('memberGradeFromProject');
    if (byId(conn.column)?.type === 'beam') return geom('girder');   // the cope and the longer plate are not in the check
    if (p.slot > p.hole) return geom('slots');   // the check is for round holes
    const n = Math.max(1, Math.round(p.rows)), h = (n - 1) * p.pitch + 2 * p.edge;
    const clearHalf = bp.d / 2 - bp.tf;
    const e1w = clearHalf - (Math.abs(p.ev) + (n - 1) * p.pitch / 2);
    const e2w = p.eh - p.gap;
    if (!(e1w > 0) || !(e2w > 0) || !(p.width - p.eh > 0)) return geom('edges');
    return { note, desc: { type: 'sheartab', ...common, n, p1: p.pitch,
      plate: { t: p.tp, h, e: p.eh, e1: p.edge, e2: p.width - p.eh, grade: p.plateGrade, a: p.weld / Math.SQRT2 },
      web: { t: bp.tw, e1: e1w, e2: e2w, grade: g.grade } } };
  }
  if (conn.type === 'endplate') {
    const B = byId(conn.beam), C = byId(conn.column), bp = sec(state, B), cp = sec(state, C), g = gradeOf(state, B), gc = gradeOf(state, C);
    if (!bp || bp.kind !== 'I' || !cp || cp.kind !== 'I') return geom('beamSection');
    if (!isEN(g.grade) || !isEN(gc.grade)) return need('memberGrade');
    if (g.from !== 'member' || gc.from !== 'member') note.push('memberGradeFromProject');
    if (p.mid > 0) return geom('rows');   // the check is for rows evenly spaced
    const rows = Math.max(1, Math.round(p.rows)), n = 2 * rows;
    const plate = built?.byId?.get?.(conn.id + '.plate');
    const h = plate?.length || bp.d + (p.extTop || 0) + (p.extBottom || 0);
    const e1 = (h - (rows - 1) * p.pitch) / 2, e2 = (p.width - p.gauge) / 2;
    if (!(e1 > 0) || !(e2 > 0)) return geom('edges');
    const joint = findJoints(state).find((j) => j.beam === conn.beam && j.end === conn.end);
    const tSup = joint?.face === 'web' ? cp.tw : cp.tf;
    const hw = bp.d - 2 * bp.tf - 2 * (bp.r || 0);
    return { note, desc: { type: 'endplate', ...common, n, p1: p.pitch, p2: p.gauge,
      plate: { t: p.tp, h, e1, e2, grade: p.plateGrade },
      beamWeb: { t: bp.tw, grade: g.grade, hShear: Math.min(h, bp.d - 2 * bp.tf) },
      support: { t: tSup, grade: gc.grade },
      weld: { a: p.weld / Math.SQRT2, L: hw, n: 2 } } };
  }
  if (conn.type === 'baseplate') {
    const C = byId(conn.column), cp = sec(state, C), g = gradeOf(state, C);
    if (!cp || cp.kind !== 'I') return geom('columnSection');
    if (!isEN(g.grade)) return need('memberGrade');
    if (g.from !== 'member') note.push('memberGradeFromProject');
    const conc = p.concrete || (D.code === 'en' ? 'C25/30' : '');
    if (!conc) return need('concrete');
    if (!p.concrete) note.push('concreteFromProject');
    const ec = p.sx / 2 - cp.d / 2, ea = (p.length - p.sx) / 2, eb = (p.width - p.sy) / 2;
    if (!(ec > 0) || !(ea > 0) || !(eb > 0)) return geom('edges');
    return { note, desc: { type: 'baseplate', ...common, d: p.rodD,
      column: { hc: cp.d, bc: cp.bf, tf: cp.tf, tw: cp.tw, A: cp.area, grade: g.grade },
      plate: { t: p.tp, a: p.length, b: p.width, grade: p.plateGrade },
      concrete: { class: conc, ar: p.concMargin || 0, br: p.concMargin || 0, h: p.concDepth || 0 },
      anchor: { d: p.rodD, n: 4, fuk: p.anchorFuk || 0, As: boltStressArea(p.rodD) || undefined, ec, ea, eb, p: p.sy },
      weldThroat: p.fJoint === 1 || p.fJoint === 2 ? 0 : p.weld / Math.SQRT2 } };   // flanges with a groove weld have no fillet to bring the bend line in
  }
  // gusset: a bolted angle or flat bar, or a tube slotted over the gusset and welded (the knife plate)
  const Br = byId(conn.brace), bp = sec(state, Br), g = gradeOf(state, Br);
  if (!bp) return geom('braceSection');
  const tube = bp.kind === 'RHS' || bp.kind === 'CHS';
  if (!tube && bp.kind !== 'L' && bp.kind !== 'PL') return { desc: { type: 'gusset', ...common, n: 0, brace: {}, gusset: {} }, note };
  if (tube && p.tube === 1) return { desc: { type: 'gusset', ...common, n: 0, brace: {}, gusset: {} }, note };   // bolted through a plate in its end: not checked
  if (!isEN(g.grade)) return need('memberGrade');
  if (g.from !== 'member') note.push('memberGradeFromProject');
  const wSup = built?.welds?.find?.((x) => x.conn === conn.id && x.between?.[0] === conn.support);
  const wKnife = built?.welds?.find?.((x) => x.conn === conn.id && x.between?.[0] === conn.brace);
  const a = p.weld / Math.SQRT2;
  const sup = wSup ? { a, L: wSup.length } : null;
  if (tube) {
    const tw = bp.t || bp.tw || 0;
    if (!(tw > 0)) return geom('braceSection');
    return { note, desc: { type: 'gusset', ...common, n: 0, brace: { A: bp.area, t: tw, grade: g.grade, tube: true },
      gusset: { t: p.tp, grade: p.plateGrade }, knife: { a, L: wKnife ? wKnife.length : 4 * p.lap }, weld: sup } };
  }
  const n = Math.max(1, Math.round(p.bolts));
  // the bolt line's distance to the nearer edge: an angle's gauge is from its heel, a flat's from its middle
  const g0 = p.braceGauge || 0, e2 = bp.kind === 'L' ? (g0 ? Math.min(g0, bp.b - g0) : bp.b / 2) : bp.b / 2 - Math.abs(g0);
  if (!(e2 > 0)) return geom('edges');
  return { note, desc: { type: 'gusset', ...common, n, p1: p.bracePitch, e1: p.braceEdge, e2,
    brace: { A: bp.area, t: bp.t, grade: g.grade }, gusset: { t: p.tp, grade: p.plateGrade, e1: p.braceEdge }, weld: sup } };
}

/** One connection, one set of forces (kN, kN tension +, kNm). */
export function checkOne(state, conn, built, forces, na = null) {
  const j = jointDesc(state, conn, built);
  const D = designOf(state);
  const NA = na || D.na?.steel || {};
  if (j.skip) return { ok: true, checked: false, rows: [], governing: null, notes: [j.skip === 'needsEN' ? 'needsEN' : 'geometry'], needsEN: j.skip === 'needsEN', why: j.why, skip: j.skip };
  const f = { VEd: N(forces.VEd || 0), NEd: N(forces.NEd || 0), MEd: Nmm(forces.MEd || 0), MzEd: Nmm(forces.MzEd || 0) };
  // a base plate: the engine takes compression positive; the person's convention is tension positive
  if (conn.type === 'baseplate') f.NEd = -f.NEd;
  const r = checkConnection(j.desc, f, NA);
  r.notes.push(...(j.note || []).map((k) => 'info.' + k));
  // a bolt, hole or weld that cannot be made (bolt-fit.js), a joint that is not there at all, or one with no room on its member (`joints`: short-member.js), as Problems lists it: the rows above did not check it, so it is no pass; a row over 1 still fails
  const open = new Set((built?.problems || []).filter((q) => q.misfit && (q.ref === conn.id || q.joints?.includes(conn.id))).map((q) => 'notChecked.' + q.misfit));
  r.notes.push(...open);
  if (open.size && r.ok) r.checked = false;
  r.type = conn.type;
  return r;
}

// ------------------------------------------------------------------------------------------------------------- P3: forces from the solved frame

/** Where a connection's forces are: the frame member piece and its end ('i' | 'j'), or null (flange plates, splices, mitres, members not in the analysis). */
export function endOf(state, frame, conn) {
  const piece = (id, which) => { const list = frame.parts.get(id); if (!list?.length) return null; const q = which === 'start' ? list[0] : list[list.length - 1]; return { k: q.k, end: which === 'start' ? 'i' : 'j' }; };
  if (conn.type === 'sheartab' || conn.type === 'endplate') return piece(conn.beam, conn.end);
  if (conn.type === 'gusset') return piece(conn.brace, conn.end);
  if (conn.type === 'baseplate') {
    const m = state.members.find((x) => x.id === conn.column);
    return m ? piece(conn.column, m.start[2] <= m.end[2] ? 'start' : 'end') : null;
  }
  return null;
}

/** The forces of one strength combination at a member end (kN, kN tension +, kNm): the shear and the moment are the resultants; MzEd is the moment about the weak axis alone. */
export function endForces(sol, comboId, at) {
  const R = sol.results['combo:' + comboId];
  if (!R) return null;
  const e = R.ends.subarray(12 * at.k + (at.end === 'j' ? 6 : 0), 12 * at.k + (at.end === 'j' ? 12 : 6));
  const Nt = at.end === 'i' ? -e[0] : e[0];                       // frame-solve.js: member N tension > 0, i end carries −N, j end +N
  return { VEd: Math.hypot(e[1], e[2]) / 1000, NEd: Nt / 1000, MEd: Math.hypot(e[4], e[5]) / 1e6, MzEd: Math.abs(e[5]) / 1e6 };
}

/**
 * Every connection against a solved frame: forces from each strength combination, the worst kept. `status` ok | fail | not-checked | needs-en.
 * A moment end plate, a splice and a mitre are "not checked" (the engine says so); a shear tab's own moment is V·e, not the frame's.
 * The axial force goes along: a shear tab or an end plate that carries one is not checked for it, and must not pass.
 */
export function checkAll(state, built, frame, sol, na = null) {
  if (!sol?.ok) return [];
  const strength = frame.model.combos.filter((c) => c.limit === 'strength' && sol.results['combo:' + c.id]);
  const out = [];
  for (const conn of state.connections || []) {
    const row = { conn: conn.id, type: conn.type, status: 'not-checked', util: null, combo: '', comboName: '', forces: null, result: null, notes: [] };
    const at = endOf(state, frame, conn);
    if (!at || !strength.length) {
      const r = checkOne(state, conn, built, { VEd: 0 }, na);
      row.result = r; row.notes = r.notes; row.status = r.needsEN ? 'needs-en' : 'not-checked';
      if (!at) row.notes = [...row.notes, 'notInAnalysis'];
      out.push(row);
      continue;
    }
    let worst = null, open = null;       // open = the first combination that could not be checked whole: no pass, but a fail in another one is still told
    for (const cb of strength) {
      const F = endForces(sol, cb.id, at);
      if (!F) continue;
      const f = conn.type === 'sheartab' ? { VEd: F.VEd, NEd: F.NEd, MEd: 0 } : conn.type === 'endplate' ? { VEd: F.VEd, NEd: F.NEd, MEd: F.MEd * 1e6 > 1e5 ? F.MEd : 0 } : conn.type === 'baseplate' ? F : { VEd: 0, NEd: F.NEd, MEd: 0 };
      const r = checkOne(state, conn, built, f, na);
      if (!r.checked) { open ||= { r, F: f, cb }; continue; }
      const u = r.governing.ratio;
      if (!worst || u > worst.u) worst = { r, F: f, cb, u };
    }
    if (open && !(worst?.u > 1 + 1e-9)) worst = open;
    if (!worst) { out.push(row); continue; }
    const r = worst.r;
    row.result = r; row.notes = r.notes; row.forces = worst.F; row.combo = worst.cb.id; row.comboName = worst.cb.name;
    if (r.checked) { row.util = worst.u; row.status = worst.u > 1 ? 'fail' : 'ok'; } else row.status = r.needsEN ? 'needs-en' : 'not-checked';
    out.push(row);
  }
  return out;
}
