/* SPDX-License-Identifier: Apache-2.0 */
/**
 * build.js — turns the stored model into the parts a fabricator gets. No DOM. Millimeters.
 *
 *   build(state) → { parts, bolts, welds, footings, problems, byId, infos (connection id → what its generator reports: a shear
 *                  tab's face/skew/slope, a gusset's mode, a mitre's angle and joint frame) }
 *
 * part = { id, member (stored member id or null), conn (connection id or null), type, role, ifc,
 *          name, profile (resolved), profileName, material, frame (o = the cut start; x, u, v; len = cut
 *          length), voff, length, holes: [{ face, x, y, d, conn? }], cuts: [cope …], attachTo (the
 *          main part an end/base plate is welded to), weight (kg) }
 * part.stair: the stair a stringer or tread belongs to (0.4 D23; ids "<stair>.stringerL", "<stair>.tread3" …; type
 * 'stringer' or 'plate'; the treads and the right stringer are attached to the left one, so a stair is one assembly).
 * part.bought: grating, drawn as the plate of its weight (profile) and called what it is (profileName): bought to size, not cut from plate.
 * part.outline: a shaped plate's outline (plate.js; FX.852): its weight is that face × thickness, not the box.
 * part.attachTo also comes from a member's own `attach` (a built-up member, an imported assembly); `weld` makes a fillet.
 * part.phase: the member's phase; a plate's is its main member's (0.4 D13). bolt.phase: its connection's (the main
 * member's). footing.phase likewise.
 * Hole x is measured along the part from its cut start; y is across the face (u on flanges and
 * plates, v on webs: both from the section's center). Connections cut parts back (setbacks) and
 * add plates, holes, bolts and welds; nothing they make is stored.
 * A mitre (0.7.1 71.20) cuts an end on a plane instead (`planes`): the part then runs from the nearest to the farthest
 * point of its section box between its end faces (length = overall length, its smallest x is 0), and `part.endCuts`
 * { start, end } holds each cut face as { x0, ku, kv } (geom.js endX); a square end is null.
 */
import { getProfile, missesSteel, PL_MAX_T, PL_MAX_W } from './profiles.js';
import { offSteel, unfitCopes, typed } from './on-steel.js';
import { saddleFace, saddleX, saddleMisses } from './saddle.js';   // a round tube's end on another round tube
import { cutFace, frame, voffFor, toLocal, add, mul, sub, dot } from './geom.js';
import { buildEndPlate, buildBasePlate, buildShearTab, buildClipAngles, buildMoment, buildSplice, buildGusset, buildMitre, mainOf, membersOf } from './connections.js';
import { boltCode, underCode, boltLimits } from './bolt-limits.js';   // AISC 360 bolt spacing and edges, where AISC applies
import { misfits } from './bolt-fit.js';   // bolts, holes and welds that cannot be made as they are set
import { footingBars, footingProblems } from './rebar.js';
import { stairGeometry } from './stair.js';
import { endNeeds, shortMembers } from './short-member.js';   // members shorter than the connections at their ends need
import { build as plantBuild } from './plantsteel/plantsteel.js';   // 0.13 FX.745: guard rails, ladders and decks of the plant steel records
import { t } from './i18n.js';
import { outlineArea } from './plate.js';   // FX.852: plates with any outline
import { buildPurlinCleat } from './purlin.js';
import { STEEL_DENSITY } from './profiles.js';
import { cleanSlot } from './slot.js';
import { spotOf, sameSpot } from './samespot.js';   // a piece put twice in one place
import { partCurve, cutLength } from './curve.js';   // a member rolled to an arc
import { layout as bendLayout } from './bend.js';   // a plate bent on a press brake

export const IFC_CLASS = { beam: 'IfcBeam', column: 'IfcColumn', brace: 'IfcMember', plate: 'IfcPlate', stringer: 'IfcMember' };
const ROLE = { beam: 'build.role.beam', column: 'build.role.column', brace: 'build.role.brace', plate: 'build.role.plate' };
/** A part as a problem names it: what it is, then its name; once when the name says what it is (a connection's plate, a beam called "Beam 12"). */
const partCalled = ({ role = '', name }) => { const n = name || ''; return (n + ' ').toLowerCase().startsWith(role.toLowerCase() + ' ') ? n : (role + ' ' + n).trim(); };

/** 0.11 PERF.78 (perf-finish-11 r2): the generator for each connection type (was a ?: chain in build()); the gusset also reads the other connections. */
const CONN_BUILDERS = {
  purlin: (c, parts) => buildPurlinCleat(c, { parts }),
  endplate: (c, parts) => buildEndPlate(c, { parts }),
  sheartab: (c, parts) => buildShearTab(c, { parts }),
  clipangle: (c, parts) => buildClipAngles(c, { parts }),
  moment: (c, parts) => buildMoment(c, { parts }),
  baseplate: (c, parts) => buildBasePlate(c, { parts }),
  splice: (c, parts) => buildSplice(c, { parts }),
  gusset: (c, parts, conns) => buildGusset(c, { parts, conns }),
  mitre: (c, parts) => buildMitre(c, { parts }),
};

/** A connection with a plate of a size that is no plate (an older file, or settings that add up past the limit) is not built, and says so. */
function buildable(r, custom) {
  const bad = r.plates?.find((p) => !getProfile(p.profileName, custom));
  return bad ? { problems: [t('build.err.plate-size', { name: bad.profileName, maxT: PL_MAX_T, maxW: PL_MAX_W })] } : r;
}

const SAME = 0.1;   // mm: two connections' holes or bolts in one place
/**
 * Two connections back to back on one web (a beam each side of a column or a girder) share their bolts: one bolt goes through both plates. The first
 * is kept, its grip and length taken over both (`also`: the other connection); the other goes. Bolts of another size or grade are left as they are.
 */
function shareBolts(bolts, problems = []) {
  const told = new Set();
  const at = new Map(), gone = new Set(), cell = (p) => p.map((v) => Math.floor(v / 300));   // 300: more than two plates and the thickest web
  bolts.forEach((b, i) => { if (b.conn && b.kind === 'BOLT') { const k = cell(b.head).join(); if (at.has(k)) at.get(k).push(i); else at.set(k, [i]); } });
  for (let i = 0; at.size && i < bolts.length; i++) {
    const b = bolts[i];
    if (!b.conn || b.kind !== 'BOLT' || gone.has(i)) continue;
    const [x, y, z] = cell(b.head), near = [-1, 0, 1].flatMap((p) => [-1, 0, 1].flatMap((q) => [-1, 0, 1].flatMap((s) => at.get([x + p, y + q, z + s].join()) || [])));
    for (const j of near) {
      const q = bolts[j];
      if (j <= i || gone.has(j) || q.conn === b.conn || q.d !== b.d || q.grade !== b.grade || dot(b.axis, q.axis) > -0.999) continue;
      const d = sub(q.head, b.head), s = dot(d, b.axis);   // from one head to the other: both plates and the web between them
      const off = Math.hypot(...sub(d, mul(b.axis, s)));   // bolts of two joints that miss each other by little cannot both go in
      if (off > 0.5 && off < 2.4 * b.d && s >= 0 && s <= b.length + q.length && !told.has(b.conn + q.conn)) { told.add(b.conn + q.conn); problems.push({ ref: b.conn, text: t('build.warn.bolts-across', { e: Math.round(off * 10) / 10 }) }); }
      if (s <= Math.max(b.grip, q.grip) || s >= b.grip + q.grip || Math.hypot(...sub(d, mul(b.axis, s))) > SAME) continue;
      bolts[i] = { ...b, grip: s, length: Math.ceil((s + b.length - b.grip) / 5 - 1e-9) * 5, also: q.conn };
      gone.add(j);
      break;
    }
  }
  return gone.size ? bolts.filter((b, i) => !gone.has(i)) : bolts;
}

/**
 * build(state, { cache }) (0.11 PERF.36): `cache` is any object the caller keeps between calls. A connection's generator result is a pure function
 * of the connection and the members it names (the gusset also reads the other members near its node, so it is never kept), so it is kept under
 * the text of those and found again by id after an edit elsewhere; only the connections an edit touched run their generator. The answer is the same
 * as with no cache (tools/detailcraft-test/test-perf-11.mjs compares whole JSON). Entries that were not used by this call are let go.
 */
export function build(state, opts = {}) {
  const cache = opts.cache || null;
  let seen = null, fast = null;
  if (cache) {
    const gk = JSON.stringify(state.profiles || []) + '|' + t('build.role.beam');   // a model's own sections change what every generator sees; the words of a kept part (its role) follow the language
    if (cache.gk !== gk || !cache.conns) { cache.gk = gk; cache.rsn = new WeakMap(); cache.conns = new Map(); cache.parts = new Map(); cache.foot = new Map(); cache.pl = new Map(); cache.mver = new Map(); cache.mtext = new Map(); cache.cver = new Map(); cache.ctext = new Map(); cache.base = new Map(); cache.n = 0; cache.state = null; }
    seen = new Map();
    // opts.dirty: the chunk keys the model says changed since the last call (Model.dirtySince). When only elements changed, not the order of the members or connections,
    // the members and connections it does not name are not even read: their versions stand. Otherwise every one is compared by its text.
    if (opts.dirty && cache.state === state) {
      const mem = new Set(), con = new Set();
      for (const k of opts.dirty) {
        if (k.startsWith('e:members:')) mem.add(k.slice(10));
        else if (k.startsWith('e:connections:')) con.add(k.slice(14));
        else if (k === 'o:members' || k === 'o:connections' || k === 'k:members' || k === 'k:connections' || k === '#keys') { mem.clear(); con.clear(); fast = null; break; }
        fast = { members: mem, conns: con };
      }
      if (!opts.dirty.size) fast = { members: mem, conns: con };
    }
    if (!cache.rsn) cache.rsn = new WeakMap();
    cache.state = state;
  }
  const problems = [];
  const drafts = new Map();
  for (const m of state.members) {
    let ver;
    if (cache) {
      if (fast && !fast.members.has(m.id) && cache.mver.has(m.id)) ver = cache.mver.get(m.id);
      else { const tx = JSON.stringify(m); if (cache.mtext.get(m.id) !== tx) { cache.mtext.set(m.id, tx); cache.mver.set(m.id, ++cache.n); } ver = cache.mver.get(m.id); }
    }
    let base = cache && cache.base.get(m.id);
    if (!base || base.ver !== ver) {
      const profile = getProfile(m.profile, state.profiles);
      base = profile ? { ver, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth), spot: spotOf(m, profile) } : { ver, profile: null };
      if (cache) cache.base.set(m.id, base);
    }
    if (!base.profile) { problems.push({ ref: m.id, text: t('build.err.profile', { name: m.profile }) }); continue; }
    drafts.set(m.id, { m, profile: base.profile, frame: base.frame, voff: base.voff, spot: base.spot, setback: { start: 0, end: 0 }, plane: { start: null, end: null }, bevels: { start: null, end: null }, cuts: [], extraHoles: [] });
  }
  if (cache && !fast && (cache.mver.size > state.members.length || cache.cver.size > state.connections.length)) {   // a member or connection went: let its entries go
    const ids = new Set(state.members.map((m) => m.id));
    for (const id of [...cache.mver.keys()]) if (!ids.has(id)) { cache.mver.delete(id); cache.mtext.delete(id); cache.base.delete(id); }
    const cids = new Set(state.connections.map((c) => c.id));
    for (const id of [...cache.cver.keys()]) if (!cids.has(id)) { cache.cver.delete(id); cache.ctext.delete(id); }
  }
  const plates = [], worldHoles = [], holeConn = [], connBolts = [], welds = [], needs = [], infos = new Map();
  // 0.11 PERF.36: what drilled each part, as one short token per generator result (a kept result keeps its serial, so its holes are the same holes):
  // a part's key compares these instead of the JSON of every hole in every part on every edit. A result that is never kept (a gusset) gives its holes' text.
  const holeSrc = cache ? new Map() : null;
  for (const c of state.connections) {
    let r, ck = null;
    const code = boltCode(state, c.params?.fpGrade || c.params?.grade, c.params?.boltClass);
    if (cache && c.type !== 'gusset') {
      let cv;
      if (fast && !fast.conns.has(c.id) && cache.cver.has(c.id)) cv = cache.cver.get(c.id);
      else { const tx = JSON.stringify(c); if (cache.ctext.get(c.id) !== tx) { cache.ctext.set(c.id, tx); cache.cver.set(c.id, ++cache.n); } cv = cache.cver.get(c.id); }
      ck = c.id + '#' + code + cv + '#' + membersOf(c).map((id) => cache.mver.get(id) ?? '-').join(',');
      r = cache.conns.get(ck);
    }
    if (!r) r = Object.hasOwn(CONN_BUILDERS, c.type) ? buildable(underCode(code, () => CONN_BUILDERS[c.type](c, drafts, state.connections)), state.profiles) : { problems: [t('build.err.connection')] };   // 0.11 PERF.78: the table above build()
    if (ck) { seen.set(ck, r); if (!cache.rsn.has(r)) cache.rsn.set(r, ++cache.n); }
    for (const text of r.problems || []) problems.push({ ref: c.id, text, hard: !r.plates, ...(r.plates ? {} : { misfit: 'notBuilt' }) });
    if (r.welds?.some((w) => w.pending)) problems.push({ ref: c.id, text: t('conn.warn.weld-pending'), hard: false, misfit: 'weldSize' });
    for (const q of (r.misfits ||= misfits(c, r))) problems.push({ ref: c.id, text: t(q.key, q.fills), hard: false, misfit: q.why });   // kept with the result; misfit: what joint-check.js leaves open
    if (r.info) infos.set(c.id, r.info);
    if (!r.plates) continue;
    for (const s of r.setbacks) { const d = drafts.get(s.member); if (d) d.setback[s.end] = Math.max(d.setback[s.end], s.by); }
    for (const c of r.cuts || []) { const d = drafts.get(c.member); if (d && !d.m.cuts.some((x) => x.kind === c.kind && x.end === c.end && x.side === c.side)) d.cuts.push({ kind: c.kind, end: c.end, side: c.side, length: c.length, depth: c.depth, conn: true }); }   // a cope typed at that corner stays as typed
    for (const pl of r.planes || []) { const d = drafts.get(pl.member); if (d) d.plane[pl.end] = pl; }
    for (const g of r.bevels || []) { const d = drafts.get(g.member); if (d) d.bevels[g.end] = g.groove; }   // an end whose flanges are beveled for a groove weld to a plate
    r.plates.forEach((p, i) => plates.push({ ...p, conn: c.id, r, i }));   // r, i: where a kept plate part is found again (0.11 PERF.36)
    for (const h of r.holes) { worldHoles.push(h); holeConn.push(c.id); }   // 0.11 PERF.36: no copy of every hole per build; read below for the parts made fresh
    if (holeSrc && r.holes.length) {
      const sn = ck ? '#' + cache.rsn.get(r) : null, by = new Map();
      for (const h of r.holes) { const l = by.get(h.target); if (l) l.push(h); else by.set(h.target, [h]); }
      for (const [tg, hs] of by) {
        const tok = sn || JSON.stringify(hs.map((h) => ({ ...h, conn: c.id })));
        const l = holeSrc.get(tg); if (l) l.push(tok); else holeSrc.set(tg, [tok]);
      }
    }
    const main = drafts.get(mainOf(c));
    connBolts.push(...r.bolts.map((b) => ({ ...b, phase: main?.m.phase || 1 })));
    welds.push(...r.welds);
    needs.push(...(r.needs ||= endNeeds(c, r, drafts, code, state.profiles)));   // kept with the result
  }


  const bolts = shareBolts(connBolts, problems);
  const parts = [];
  const byId = new Map();
  const fresh = new Set();   // parts made by this call (a part kept from the last call is finished already: holes sorted, weight set)
  const finish = (part) => { parts.push(part); byId.set(part.id, part); fresh.add(part); };
  const keep = (part) => { parts.push(part); byId.set(part.id, part); };
  let seenParts = null;
  if (cache) {
    seenParts = new Map();
    if (!cache.parts) cache.parts = new Map();
  }
  for (const [id, d] of drafts) {
    // a member's part is a function of the member, its section, the cuts connections made on it and the holes they drilled (0.11 PERF.36)
    let pk = null;
    if (cache) {
      pk = cache.mver.get(id) + '|' + (d.m.attach && drafts.has(d.m.attach) ? 'a' : '') + '|' + d.setback.start + '|' + d.setback.end + '|' + (d.plane.start ? JSON.stringify(d.plane.start) : '') + '|' + (d.plane.end ? JSON.stringify(d.plane.end) : '') + '|' + (d.cuts.length ? JSON.stringify(d.cuts) : '') + '|' + (holeSrc.has(id) ? holeSrc.get(id).join('|') : '') + (d.bevels.start || d.bevels.end ? '|' + JSON.stringify(d.bevels) : '');
      const had = cache.parts.get(id);
      if (had && had.pk === pk) { keep(had.part); seenParts.set(id, had); continue; }
    }
    const L0 = d.frame.len;
    // each end: square at its setback, or on a cut plane (the face's x along the full line at section point u, v = c + ku·u + kv·v)
    const faces = {};
    let a = d.setback.start, b = L0 - d.setback.end;
    const w2 = d.profile.width / 2, h2 = d.profile.depth / 2, box = [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]];
    for (const end of ['start', 'end']) {
      const pl = d.plane[end], cutHere = !pl && !d.m.curve && d.m.cuts.find((c) => c.kind !== 'cope' && c.end === end), sad = cutHere && cutHere.kind === 'saddle' ? cutHere : null, own = sad ? null : cutHere;   // plumb or at an angle (geom.js cutFace), or a saddle
      if (sad && d.profile.kind !== 'CHS') problems.push({ ref: id, text: t('build.err.saddle-round') });
      else if (sad) {   // a saddle cut (saddle.js): the part ends at the cut's longest point, on either wall; the face keeps the other tube's cylinder
        const S = saddleFace(sad, end === 'start' ? a : b), xs = d.profile.loops.flatMap((l) => l.map(([u, v]) => saddleX(S, u, v)));
        if (sad.d + 2 * sad.gap < d.profile.depth - 1e-6) problems.push({ ref: id, text: t('build.warn.saddle-wider', { d: String(Math.round(d.profile.depth)), on: String(Math.round(sad.d)) }) });
        if (d.profile.loops[0].some(([u, v]) => saddleMisses(S, u, v))) problems.push({ ref: id, text: t('build.warn.saddle-miss') });
        if (end === 'start') a = Math.min(...xs); else b = Math.max(...xs);
        faces[end] = { c: end === 'start' ? a : b, ku: 0, kv: 0, saddle: { ...S, cut: { ...sad } } };
      }
      if (own && end === 'start') a += own.back || 0; else if (own) b -= own.back || 0;
      if (own) faces[end] = cutFace({ ...own, back: 0 }, d.frame, d.profile.width, d.profile.depth, end === 'start' ? a : b);   // its longest point is where the part ends
      if (!pl) continue;
      const nx = dot(pl.n, d.frame.x);
      if (end === 'start' ? nx > -0.1 : nx < 0.1) { problems.push({ ref: id, text: t('build.err.cut-plane'), hard: true }); continue; }
      const F = { c: (dot(pl.n, sub(pl.p, d.frame.o)) - d.voff * dot(pl.n, d.frame.v)) / nx, ku: -dot(pl.n, d.frame.u) / nx, kv: -dot(pl.n, d.frame.v) / nx };
      const xs = box.map(([u, v]) => F.c + F.ku * u + F.kv * v);
      if (end === 'start') a = Math.min(...xs); else b = Math.max(...xs);
      faces[end] = F;
    }
    if (b - a < 1) { problems.push({ ref: id, text: t('build.err.cut-to-nothing'), hard: true, misfit: 'memberShort', joints: state.connections.filter((c) => membersOf(c).includes(id)).map((c) => c.id) }); continue; }   // joints: what joint-check.js does not pass
    const o = add(d.frame.o, mul(d.frame.x, a));
    const f = { ...d.frame, o, len: b - a };
    const face = (F) => (F ? { x0: F.c - a, ku: F.ku, kv: F.kv, ...(F.saddle ? { saddle: { ...F.saddle, P: [F.saddle.P[0] - a, F.saddle.P[1], F.saddle.P[2]] } } : {}) } : null);
    const endCuts = faces.start || faces.end ? { start: face(faces.start), end: face(faces.end) } : null;
    const made = {
      id, member: id, conn: null, type: d.m.type, role: ROLE[d.m.type] && t(ROLE[d.m.type]), ifc: IFC_CLASS[d.m.type], name: d.m.name,
      profile: d.profile, profileName: d.profile.name, material: d.m.material, frame: f, voff: d.voff, length: f.len,
      start: o, end: add(o, mul(f.x, f.len)), position: d.m.position, rotation: d.m.rotation, phase: d.m.phase || 1,
      holes: d.m.holes.map((h) => ({ face: h.face, x: h.x, y: h.y, d: h.d, id: h.id, ...(h.cone ? { cone: h.cone } : {}), ...(h.slot ? { slot: h.slot } : {}), ...(h.wall ? { wall: h.wall } : {}) })), cuts: [...d.m.cuts.filter((c) => c.kind === 'cope').map((c) => ({ ...c })), ...d.cuts],
      setback: { ...d.setback }, endCuts, attachTo: d.m.attach && drafts.has(d.m.attach) ? d.m.attach : null,
      ...(d.m.outline ? { outline: d.m.outline } : {}), ...(d.m.preps ? { preps: d.m.preps } : {}), ...(d.m.asmAs ? { asmAs: d.m.asmAs } : {}), ...(d.m.noLift ? { noLift: true } : {}), ...(d.m.role ? { builtRole: d.m.role } : {}),
      ...(d.bevels.start || d.bevels.end ? { endBevels: { ...d.bevels } } : {}),
    };
    const cv = d.m.curve && partCurve(d.m.curve, L0, a, f.len);   // curve.js: drawn on the arc, made from its developed length
    if (cv) made.curve = cv;
    if (d.m.bends && d.profile.kind === 'PL') made.bends = { list: d.m.bends.map((q) => ({ ...q })), ...bendLayout(d.m.bends, d.profile.t, a) };   // bend.js: made flat, drawn bent
    finish(made);
    if (cache) seenParts.set(id, { pk, part: made });
  }
  for (const [id, d] of drafts) {   // FX.852: the fillets of parts welded on by hand or by a built-up member
    if (!(d.m.weld > 0) || !d.m.attach || !byId.has(id) || !byId.has(d.m.attach)) continue;
    welds.push({ member: d.m.attach, kind: 'fillet', size: d.m.weld, between: [d.m.attach, id], length: byId.get(id).length, where: t('build.weld.both-sides'), both: true });
  }
  const plSeen = cache ? new Map() : null;
  for (const p of plates) {
    let plk = null;
    if (cache && p.r && !p.r.nokeep) {   // a plate part of a kept generator result: found again when its main member's phase and the holes drilled in it are the same
      plk = (drafts.get(p.attachTo)?.m.phase || 1) + '|' + (holeSrc.has(p.key) ? holeSrc.get(p.key).join('|') : '');
      const row = cache.pl && cache.pl.get(p.r), had = row && row[p.i];
      if (had && had.plk === plk) { keep(had.part); if (!plSeen.has(p.r)) plSeen.set(p.r, []); plSeen.get(p.r)[p.i] = had; continue; }
    }
    const profile = getProfile(p.profileName, state.profiles);
    const f = frame(p.start, p.end, p.rotation);
    const madeP = {
      id: p.key, member: null, conn: p.conn, type: p.type || 'plate', role: p.role, ifc: p.ifc || 'IfcPlate', name: p.role,
      profile, profileName: profile.name, material: p.material, frame: f, voff: 0, length: f.len, start: p.start, end: p.end,
      position: 'middle', rotation: p.rotation, holes: [], cuts: [], setback: { start: 0, end: 0 }, attachTo: p.attachTo, loose: !!p.loose, ...(p.outline ? { outline: p.outline } : {}), ...(p.preps ? { preps: p.preps } : {}),   // 0.14 MW.502: a clipped stiffener
      phase: drafts.get(p.attachTo)?.m.phase || 1,
    };
    finish(madeP);
    if (plk !== null) { if (!plSeen.has(p.r)) plSeen.set(p.r, []); plSeen.get(p.r)[p.i] = { plk, part: madeP }; }
  }
  for (const b of state.bolts || []) bolts.push({ conn: null, loose: b.id, d: b.d, length: b.length, grip: 0, grade: b.grade, head: b.head, axis: b.axis, kind: b.kind, phase: b.phase || 1 });
  for (const st of state.stairs || []) {
    const g = stairGeometry(st, (name) => getProfile(name, state.profiles));
    for (const pr of g.problems) problems.push({ ref: st.id, text: t(pr.text, pr.fills), hard: pr.code === 'stringer' });
    if (g.problems.some((pr) => pr.code === 'stringer')) continue;
    for (const q of g.parts) {
      const profile = getProfile(q.profileName, state.profiles);
      if (!profile) { problems.push({ ref: st.id, text: t('stair.gen.prob.section', { name: q.profileName }), hard: true }); continue; }   // a generator stair names more sections (posts, rails, balusters)
      let f = frame(q.start, q.end, q.rotation), a0 = 0, endCuts = null, start = q.start, end = q.end;
      if (q.planes) {   // 0.11 SU.1814c: a stringer's ends cut on planes (level on the floor, plumb at the floor's edge): as a mitre, the part runs between the faces' extreme points
        const w2 = profile.width / 2, h2 = profile.depth / 2, box = [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]], faces = {};
        let a = 0, b = f.len, bad = false;
        for (const e of ['start', 'end']) {
          const pl = q.planes[e];
          if (!pl) continue;
          const nx = dot(pl.n, f.x);
          if (e === 'start' ? nx > -0.1 : nx < 0.1) { problems.push({ ref: st.id, text: t('build.err.cut-plane'), hard: true }); bad = true; continue; }
          const F = { c: dot(pl.n, sub(pl.p, f.o)) / nx, ku: -dot(pl.n, f.u) / nx, kv: -dot(pl.n, f.v) / nx };
          const xs = box.map(([u, v]) => F.c + F.ku * u + F.kv * v);
          if (e === 'start') a = Math.min(...xs); else b = Math.max(...xs);
          faces[e] = F;
        }
        if (!bad && b - a >= 1) {
          a0 = a;
          start = add(f.o, mul(f.x, a)); end = add(start, mul(f.x, b - a));
          endCuts = { start: faces.start ? { x0: faces.start.c - a, ku: faces.start.ku, kv: faces.start.kv } : null, end: faces.end ? { x0: faces.end.c - a, ku: faces.end.ku, kv: faces.end.kv } : null };
          f = { ...f, o: start, len: b - a };
        }
      }
      finish({
        endCuts,
        id: st.id + '.' + q.key, member: null, conn: null, stair: st.id, type: q.type, role: q.role, ifc: q.type === 'stringer' ? 'IfcMember' : q.type === 'column' ? 'IfcColumn' : 'IfcPlate', name: q.role,
        profile, profileName: q.label || profile.name, ...(q.bought ? { bought: true } : {}), material: q.material, frame: f, voff: 0, length: f.len, start, end,
        position: 'middle', rotation: q.rotation, holes: (q.holes || []).map((h) => ({ face: profile.kind === 'PL' ? 'plate' : h.face, x: h.x - a0, y: h.y, d: h.d, conn: null })), cuts: [], setback: { start: 0, end: 0 }, attachTo: q.attachTo ? st.id + '.' + q.attachTo : null,
        phase: st.phase || 1,
      });
    }
    for (const w of g.welds) welds.push({ stair: st.id, kind: 'fillet', size: w.size, between: w.between.map((k) => st.id + '.' + k), length: w.length, where: w.where, ...(w.both ? { both: true } : {}) });
  }
  // 0.13 FX.745: plant steel. A rack's and a platform's members are real members (above); a platform's deck panels, every guard rail and every ladder are parts made here from the record.
  if (state.plant && state.plant.length) {
    const byPid = new Map(state.plant.map((x) => [x.id, x]));
    const lookup = (id) => byPid.get(id) || null;
    lookup.all = () => state.plant.map((x) => ({ id: x.id, kind: x.kind, rec: x.rec }));
    const profileOf = (name) => getProfile(name, state.profiles);
    for (const pl of state.plant) {
      if (pl.kind === 'rack') continue;
      const g = plantBuild(pl.rec, { profileOf, lookup });
      for (const pr of g.problems) problems.push({ ref: pl.id, text: t('plant.prob.' + pr.code, pr.fills), hard: false });
      for (const q of g.parts) {
        const profile = getProfile(q.profileName, state.profiles);
        if (!profile) continue;   // reported by the generator as a section problem
        const f = frame(q.start, q.end, q.rotation);
        finish({
          id: pl.id + '.' + q.key, member: null, conn: null, plant: pl.id, type: q.type, role: q.role, ifc: IFC_CLASS[q.type] || 'IfcMember', name: q.role, markAs: q.markAs || null,
          profile, profileName: q.label || profile.name, ...(q.bought ? { bought: true } : {}), material: q.material, frame: f, voff: 0, length: f.len, start: q.start, end: q.end, position: q.position || 'middle', rotation: q.rotation,
          holes: [], cuts: [], setback: { start: 0, end: 0 }, endCuts: null, attachTo: q.attachTo ? pl.id + '.' + q.attachTo : null, phase: pl.phase || 1,
        });
      }
    }
  }
  for (let k = 0; k < worldHoles.length; k++) {
    const h = worldHoles[k], part = byId.get(h.target);
    if (!part || !fresh.has(part)) continue;
    const l = toLocal(part.frame, h.world, part.voff);
    const y = h.face === 'web' ? l.v : l.u;
    // the connection on the other side of the web drilled it already: one hole
    if (part.holes.some((q) => q.conn && q.conn !== holeConn[k] && q.face === h.face && q.d === h.d && !q.wall && !h.wall && Math.abs(q.x - l.x) < SAME && Math.abs(q.y - y) < SAME)) continue;
    const slot = h.slot ? cleanSlot({ run: h.slot.run, a: Math.atan2(dot(h.slot.dir, h.face === 'web' ? part.frame.v : part.frame.u), dot(h.slot.dir, part.frame.x)) * 180 / Math.PI }) : null;   // a connection says the way it runs in the model
    part.holes.push({ face: h.face, x: l.x, y, d: h.d, conn: holeConn[k], ...(slot ? { slot } : {}), ...(h.wall ? { wall: dot(h.wall, part.frame.u) < 0 ? -1 : 1 } : {}) });   // wall: a tube drilled on one side only
  }
  for (const p of parts) {
    if (fresh.has(p)) {
      p.holes.sort((a, b) => a.x - b.x || a.y - b.y);
      p.weight = p.outline ? outlineArea(p.outline) * p.profile.t * (p.profile.density || STEEL_DENSITY) * 1e-9   // FX.852: the true face
        : p.profile.mass * cutLength(p) / 1000;        // gross: holes and copes are not deducted; a rolled part by its developed length
    }
    for (const h of p.holes) if (h.x < -0.5 || h.x > p.length + 0.5) problems.push({ ref: p.member || p.conn || p.stair, text: t('build.err.hole-off', { part: partCalled(p) }) });
    if (p.member && p.holes.some((h) => !h.conn && missesSteel(p.profile, h))) problems.push({ ref: p.member, text: t('build.err.hole-face', { part: p.role + ' ' + (p.name || ''), profile: p.profileName }) });
    // typed there: no drawing or file is made of the part; put there by a connection or a stair: made, and listed (on-steel.js)
    const off = offSteel(p).filter((h) => h.x >= -0.5 && h.x <= p.length + 0.5), unfit = unfitCopes(p);   // a hole whose middle is past an end is named above
    for (const [list, key] of [[off, 'build.err.hole-steel'], [unfit, 'build.err.cope-fit']]) {
      for (const own of [false, true]) if (list.some((x) => typed(p, x) !== own)) problems.push({ ref: p.member || p.conn || p.stair, text: t(key + (own ? '-own' : ''), { part: p.role + ' ' + (p.name || '') }) });
    }
  }
  const footSeen = cache ? new Map() : null;
  const footings = state.footings.map((f) => {
    if (!cache) return { f, bars: footingBars(f), problems: footingProblems(f) };
    const fk = JSON.stringify(f), had = cache.foot && cache.foot.get(fk);
    const r = had || { bars: footingBars(f), problems: footingProblems(f) };
    footSeen.set(fk, r);
    return { f, bars: r.bars, problems: r.problems };   // the bars of a footing are a function of the footing (kept under its text)
  });
  const twins = sameSpot(drafts, state.footings);
  for (const id of twins) if (drafts.has(id)) problems.push({ ref: id, text: t('build.err.same-spot'), twice: true });   // twice: what the status bar reads (samespot.js)
  for (const ft of footings) if (twins.has(ft.f.id)) ft.problems = [...ft.problems, { text: t('build.err.same-spot-footing'), twice: true }];
  for (const ft of footings) for (const pr of ft.problems) problems.push({ ref: ft.f.id, text: pr.text, ...(pr.twice ? { twice: true } : {}) });
  if (cache) { cache.conns = seen; cache.parts = seenParts; cache.foot = footSeen; cache.pl = plSeen; }
  for (const p of boltLimits(state, { parts, bolts })) problems.push(p);
  for (const p of shortMembers(needs, drafts, byId)) problems.push(p);
  return { parts, byId, bolts, welds, footings, problems, infos };
}
