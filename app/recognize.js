/* SPDX-License-Identifier: Apache-2.0 */
/**
 * recognize.js — joints that came in as loose plates, holes and bolts (an IFC file has no connections), made into connections
 * that can be edited: end plates at level beams, shear tabs, moment connections with flange plates, and tubes bolted to a gusset
 * by a plate in their end. No DOM. Millimeters. (detailcraft#38)
 *
 *   recognizeJoints(state, built, marks) → { found: [step], left: [{ why, count }] }
 *     step = { conn (for addConnection), bolts: [loose bolt ids], plates: [the plate members it replaces], ends: [{ member, end, point }],
 *              holes: [{ member, id }] }
 *     why    'plates' more than one plate, none, or one with something else on it, 'members' not two members, 'brace', 'kind' no connection of that kind,
 *            'fit' one was tried and does not come out like the joint
 *   applyJoints(tx, { found })   in one edit: the connections take the place of the loose plates, holes and bolts
 *
 * Nothing is guessed: a connection is made with the sizes read off the joint, then its plate, its bolts, and where the member stops are
 * compared with what the model has. Only when all of it is within FIT does it take the joint's place, so the steel stays what it was.
 * What may differ: a bolt drawn a little off the steel sits against it and its head can be at its other end, and a hole a bolt went through without one is drilled.
 * A beam that stopped short of its column or girder gets its end moved onto that member's line; the connection cuts it back as it was.
 */
import { add, sub, mul, dot, cross, norm, dist, frame, toLocal, toWorld, endX } from './geom.js';
import { looseJoints } from './loose-joints.js';
import { worldLoops } from './plate.js';
import { getProfile } from './profiles.js';
import { DEFAULTS_OF, buildEndPlate, buildGusset, buildMoment, buildShearTab } from './connections.js';

export const FIT = 1;   // mm
const MAKE = { endplate: buildEndPlate, sheartab: buildShearTab, moment: buildMoment, gusset: buildGusset };
/** Only the settings a kind keeps in the file: any other would be gone after the model is opened again. */
const only = (type, params) => Object.fromEntries(Object.entries(params).filter(([k]) => k in DEFAULTS_OF[type]));
/** A size as it was meant: a sixteenth of an inch or half a millimeter when it is one to 0.06 mm, so like joints get like numbers. */
const r2 = (v) => { const [q, off] = [25.4 / 16, 0.5].map((u) => Math.round(v / u) * u).map((x) => [x, Math.abs(x - v)]).sort((x, y) => x[1] - y[1])[0]; return Math.round((off <= 0.06 ? q : v) * 1e4) / 1e4 + 0; };

/** Values that are the same within 0.5 mm, once each, in order. */
function steps(list) { const out = []; for (const v of [...list].sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1] > 0.5) out.push(v); return out; }
const even = (v) => { const p = (v[v.length - 1] - v[0]) / (v.length - 1 || 1); return v.every((x, i) => Math.abs(x - v[0] - i * p) < 0.6) ? p : null; };

/** The made connection against the joint: its plates corner by corner with their holes, and its bolts. */
function same(made, plates, bolts, profiles) {
  if (!made.plates || made.plates.length !== plates.length) return false;
  const left = new Set(made.plates);
  for (const p of plates) { const q = [...left].find((x) => samePlate(made, x, p, profiles)); if (!q) return false; left.delete(q); }
  return made.bolts.length === bolts.length && bolts.every((a) => made.bolts.some((b) => {
    if (Math.abs(a.d - b.d) > 0.05 || Math.abs(a.length - b.length) > 0.6 || a.grade !== b.grade || Math.abs(dot(a.axis, b.axis)) < 0.9999) return false;
    const d = sub(a.head, b.head), s = dot(d, b.axis);
    if (Math.hypot(...sub(d, mul(b.axis, s))) > FIT) return false;
    const far = s + Math.sign(dot(a.axis, b.axis)) * a.length;   // from either side, as long as it goes through what it clamps (a head can be drawn sunk into the steel)
    return Math.min(s, far) <= 5 && Math.max(s, far) >= b.grip - 5;
  }));
}
function samePlate(made, q, plate, profiles) {
  plate = upright(plate);
  const profile = getProfile(q.profileName, profiles), f = frame(q.start, q.end, q.rotation);
  if (Math.abs(profile.t - plate.profile.t) > 0.02 || Math.abs(f.len - plate.length) > FIT || Math.abs(profile.b - plate.profile.b) > 0.006) return false;
  const part = { frame: f, length: f.len, profile, voff: 0, outline: q.outline }, has = worldLoops(plate, 0), gets = worldLoops(part, 0);
  if (has.length !== 1 || gets[0].length !== has[0].length || Math.abs(Math.abs(dot(f.v, plate.frame.v)) - 1) > 1e-4) return false;
  if (!has[0].every((a) => gets[0].some((b) => dist(a, b) <= FIT))) return false;
  const at = made.holes.filter((h) => h.target === q.key).map((h) => ({ c: h.world, d: h.d }));
  return plate.holes.length === at.length && plate.holes.every((h) => { const c = toWorld(plate.frame, h.x, h.y, 0, plate.voff || 0); return !h.slot && !h.cone && at.some((g) => dist(g.c, c) <= FIT + 0.5 && Math.abs(g.d - h.d) <= 0.2); });
}

/** A rectangular plate that came in with its long side level (an importer takes the longer side as the length) read with its length up the joint. */
function upright(p) {
  const F = p.frame, b = p.profile.b;
  if (p.outline || Math.abs(F.x[2]) > 0.1 || Math.abs(F.u[2]) < 0.99) return p;
  const x = F.u[2] > 0 ? F.u : mul(F.u, -1), o = sub(add(F.o, mul(F.x, p.length / 2)), mul(x, b / 2)), G = { o, x, u: cross(F.v, x), v: F.v, len: b };
  const holes = p.holes.map((h) => { const l = toLocal(G, toWorld(F, h.x, h.y, 0, p.voff || 0), p.voff || 0); return { ...h, x: l.x, y: l.u }; });
  return { ...p, frame: G, length: b, start: o, end: add(o, mul(x, b)), profile: { ...p.profile, b: p.length }, holes };
}

/** A member as the generators read it. */
const draft = (m, profiles, line = {}) => { const q = { ...m, ...line }, profile = getProfile(q.profile, profiles), voff = q.position === 'top' ? -profile.depth / 2 : q.position === 'bottom' ? profile.depth / 2 : 0; return { m: q, profile, frame: frame(q.start, q.end, q.rotation), voff }; };

export function recognizeJoints(state, built, marks) {
  const by = new Map(state.members.map((m) => [m.id, m])), why = new Map(), found = [], usedEnds = new Set(), used = new Set(), say = (k) => { why.set(k, (why.get(k) || 0) + 1); };
  for (const c of state.connections) { if (c.beam || c.brace) usedEnds.add((c.beam || c.brace) + ':' + c.end); }
  const carries = new Set(state.members.map((m) => m.attach).filter(Boolean)), bolted = new Map();
  const joints = looseJoints(built, marks);
  for (const j of joints) for (const p of j.plates) bolted.set(p.id, (bolted.get(p.id) || 0) + 1);
  for (const j of joints) {
    if (j.parts.length !== 2) { say('members'); continue; }
    // a bolt of another joint can run through a flange plate that has no hole for it: samePlate counts the holes
    const ready = (p, shared) => { const m = p && by.get(p.member); return m && m.type === 'plate' && !carries.has(m.id) && !m.preps?.length && (shared || bolted.get(p.id) === 1) && !used.has(p.id); };
    if (j.plates.length === 3 && j.plates.every((p) => ready(p, true))) {
      const step = tryMoment(j);
      if (step) { found.push(step); usedEnds.add(step.key); for (const p of j.plates) used.add(p.id); } else say(step === null ? 'fit' : 'plates');
      continue;
    }
    if (j.parts.some((p) => p.type === 'brace')) {
      const step = tryBrace(j, ready);
      if (step) { found.push(step); usedEnds.add(step.key); } else say(step === null ? 'fit' : 'brace');
      continue;
    }
    const plate = j.plates[0];
    if (j.plates.length !== 1 || !ready(plate)) { say('plates'); continue; }
    const own = built.byId.get(plate.attachTo), other = j.parts.find((p) => p !== own);
    if (!j.parts.includes(own) || !by.get(other.member) || !by.get(own.member)) { say('plates'); continue; }
    let step, tried = false;   // a kind that is not for this joint gives undefined, one that was made and does not fit null
    for (const f of [tryTab, tryEnd]) { step = f(j, plate, own, other); if (step) break; if (step === null) tried = true; }
    if (step) { found.push(step); if (step.key) usedEnds.add(step.key); used.add(plate.id); } else say(tried ? 'fit' : 'kind');
  }
  return { found, left: [...why].map(([k, count]) => ({ why: k, count })).sort((a, b) => b.count - a.count) };

  /** The step that puts conn in the joint's place: which typed holes go, since the connection drills them. */
  function replace(j, plate, conn, made, ends, key) {
    const holes = [];
    for (const h of made.holes) {
      const part = built.byId.get(h.target), m = by.get(h.target);
      if (!part || !m) continue;
      const l = toLocal(part.frame, h.world, part.voff), y = h.face === 'web' ? l.v : l.u;
      const hit = m.holes.find((q) => q.face === h.face && !q.slot && !q.cone && Math.abs(q.x - l.x) <= FIT + 0.5 && Math.abs(q.y - y) <= FIT + 0.5 && Math.abs(q.d - h.d) <= 1);
      if (hit && !holes.some((q) => q.id === hit.id)) holes.push({ member: m.id, id: hit.id });
    }
    return { conn, bolts: j.bolts.map((b) => b.loose), plates: (j.plates.length ? j.plates : [plate]).map((p) => p.member), ends, holes, key };
  }
  function common(j, plate) {
    const b = j.bolts[0], hole = plate.holes[0]?.d;
    if (!hole || j.bolts.some((q) => Math.abs(q.d - b.d) > 0.01 || Math.abs(q.length - b.length) > 0.5 || q.grade !== b.grade) || plate.holes.some((h) => Math.abs(h.d - hole) > 0.05)) return null;
    return { tp: plate.profile.t, boltD: Math.round(b.d * 1000) / 1000, hole: Math.round(hole * 100) / 100, grade: b.grade, boltL: r2(b.length), plateGrade: plate.material, weld: by.get(plate.member).weld > 0 ? by.get(plate.member).weld : 0 };   // no weld in the file: 0, pending
  }

  /** Which end of the beam is at the joint, and where its line would reach the support's: { end, N, t (how far), dir } or null. */
  function reach(beam, support, j) {
    const m = by.get(beam.member), x = dot(sub(j.bolts[0].head, beam.frame.o), beam.frame.x), end = x < beam.length / 2 ? 'start' : 'end';
    if (usedEnds.has(m.id + ':' + end) || beam.setback.start || beam.setback.end || (beam.endCuts && !m.cuts.some((c) => c.kind === 'plumb'))) return null;
    const E = m[end], dir = norm(sub(end === 'start' ? m.end : m.start, E)), So = support.frame.o;
    let t;
    if (support.type === 'column') { const h = [dir[0], dir[1], 0], L = dot(h, h); if (L < 0.25) return null; t = dot(sub(E, So), h) / L; }
    else { const u = support.frame.u, c = dot(dir, u); if (Math.abs(c) < 0.5) return null; t = dot(sub(E, So), u) / c; }
    if (t < (beam.endCuts?.[end] ? -beam.profile.depth : -1) || t > 600) return null;   // cut plumb, the line can start behind the face
    return { end, N: sub(E, mul(dir, t)).map((v) => Math.round(v * 1000) / 1000), t, dir };
  }
  function moved(beam, r) { return draft(by.get(beam.member), state.profiles, { [r.end]: r.N }); }

  /** part: only fit it, as the web plate of a joint with flange plates (it then has the settings a moment connection's web plate has). */
  function tryTab(j, plate, own, other, part = false) {
    plate = upright(plate);
    const type = part ? 'moment' : 'sheartab';
    if (other.type !== 'beam' || !['beam', 'column'].includes(own.type) || own.profile.kind !== 'I' || !['I', 'C'].includes(other.profile.kind) || Math.abs(dot(j.bolts[0].axis, other.frame.u)) < 0.999) return undefined;
    const base = common(j, plate), r = base && reach(other, own, j);
    if (!r) return undefined;
    const L = (p) => toLocal(other.frame, p, other.voff), from = (p) => (r.end === 'start' ? L(p).x : other.length - L(p).x);   // how far into the beam
    const square = plate.frame.x[2] ? Math.abs(plate.frame.x[2]) > 0.9999 : false, plumb = square && Math.abs(r.dir[2]) > 2e-3 && Math.abs(other.frame.u[2]) < 1e-3;   // a plumb plate at a sloped beam
    const E = add(r.N, mul(r.dir, r.t)), flatDir = norm([r.dir[0], r.dir[1], 0]), rise = r.dir[2] / Math.hypot(r.dir[0], r.dir[1]), fv = other.frame.v;
    const out_ = (p) => (plumb ? dot(sub(p, E), flatDir) : from(p)), high = (p) => (plumb ? p[2] - (E[2] + other.voff * fv[2] + (dot(sub(p, E), flatDir) - other.voff * dot(fv, flatDir)) * rise) : L(p).v);   // plumb: out level, and up from the beam's center line there
    const vs = steps(j.bolts.map((b) => high(b.head))), pitch = even(vs), ss = steps(j.bolts.map((b) => out_(b.head)));
    if (pitch === null || ss.length !== 1 || vs.length !== j.bolts.length) return null;
    const pts = worldLoops(plate, 0)[0], far = Math.max(...pts.map(out_)), mid = (vs[0] + vs[vs.length - 1]) / 2, rows = vs.length, span = (rows - 1) * (pitch || 0);
    const flip = L(mul(add(plate.start, plate.end), 0.5)).u < 0 && other.profile.kind === 'I' ? 1 : 0;
    const parts = new Map([[own.id, draft(by.get(own.member), state.profiles)], [other.id, moved(other, r)]]);
    const onWeb = own.type === 'column' && Math.abs(dot(r.dir, own.frame.u)) > 0.7;
    const tries = plate.outline ? [{ full: 1 }] : [{ full: 0 }];
    for (const o of tries) for (const girder of own.type === 'beam' ? [0, 1] : [0]) for (const out of onWeb && part ? (Math.abs(r.dir[2]) > 2e-3 ? [2, 1, 0] : [1, 0]) : [0]) {
      let params = { ...DEFAULTS_OF[type], ...base, rows, pitch: r2(pitch || DEFAULTS_OF.sheartab.pitch), flip, girder, full: own.type === 'beam' ? o.full : 0, out, plumb: plumb ? 1 : 0, ev: 0, gap: 13, eh: 60, width: 110 };
      const cut = o.full ? neck(plate, own, span, plumb ? rise * Math.sign(plate.frame.x[2]) : 0) : { edge: r2((plate.length - span) / 2) };
      if (!cut || !(cut.edge > 0)) continue;
      // the plate's bolted part can sit higher than the middle of its bolts
      const tall = cut.at ? cut.at.map(([x, y]) => high(toWorld(plate.frame, x, y, 0, 0))) : [high(plate.start), high(plate.end)];
      const inside = cut.side, tallest = cut.web; delete cut.at; delete cut.side; delete cut.web;
      if (own.type === 'column') { delete cut.clipA; delete cut.clipB; if (!onWeb || tallest < span + 2 * cut.edge + 0.5) delete cut.neckR; else if (o.full) Object.assign(params, { baseH: r2(tallest), baseW: r2(inside) }); }   // at a column's web: taller between its flanges
      Object.assign(params, cut, { lift: r2((tall[0] + tall[1]) / 2 - mid) });
      params = only(type, params);
      // the numbers measured from the support are read off what the first tries come out as
      const conn = { type, beam: other.member, end: r.end, column: own.member, params };
      let made = null;
      for (let k = 0; k < 3; k++) {
        made = buildShearTab({ ...conn, id: 'try' }, { parts });
        if (!made.plates) break;
        const by0 = made.setbacks[0].by, q = made.plates[0], into = (p) => (plumb ? out_(p) : dot(sub(p, r.N), r.dir) - r.t), f = frame(q.start, q.end, q.rotation), w = getProfile(q.profileName, state.profiles).b / 2;
        const edge = Math.max(...[-1, 1].map((sg) => into(add(q.start, mul(f.u, sg * w))))), bs = made.bolts.map((b) => (plumb ? high(b.head) : dot(sub(b.head, r.N), parts.get(other.id).frame.v) - parts.get(other.id).voff));
        params.gap = r2(params.gap + (r.t - by0) * Math.abs(dot(r.dir, own.type === 'beam' || onWeb ? own.frame.u : r.dir)));
        params.eh = r2(params.eh + ss[0] - into(made.bolts[0].head)); params.width = r2(params.width + far - edge); params.ev = r2(params.ev + mid - (Math.min(...bs) + Math.max(...bs)) / 2);
      }
      for (let k = 0; k < 6 && made?.plates; k++) {   // the plate's width to the hundredth: its name says it
        const wide = plate.profile.b - getProfile(made.plates[0].profileName, state.profiles).b;
        if (Math.abs(wide) < 0.004 || Math.abs(wide) > 0.2) break;
        params.width = Math.round((params.width + wide / 2) * 1e4) / 1e4; made = buildShearTab({ ...conn, id: 'try' }, { parts });
      }
      if (!made?.plates || params.gap < 0 || params.width <= 0 || Math.abs(made.setbacks[0].by - r.t) > 0.05) continue;
      if (!(made.cuts || []).every((c) => by.get(other.member).cuts.some((q) => q.end === c.end && q.side === c.side))) continue;   // a cope it does not have would be new steelwork
      if (same(made, [plate], j.bolts, state.profiles)) return part ? { conn, r, parts } : replace(j, plate, conn, made, [{ member: other.member, end: r.end, point: r.N }], other.member + ':' + r.end);
    }
    return null;
  }
  /** A full-depth plate's clips, neck and inside corners, read off its outline: x along it (up the web), y out from the web. */
  function neck(plate, own, span, rise = 0) {   // rise: how much its plumb lines slide along x on the way out, at a sloped beam
    const o = plate.outline.pts, b = plate.profile.b, S = own.frame, out = dot(sub(mul(add(plate.start, plate.end), 0.5), S.o), S.u), sg = Math.sign(dot(plate.frame.u, S.u) * out) || 1;
    const bent = o.map(([x, y]) => x - rise * (sg * y + b / 2)), low = rise ? Math.min(...bent.filter((_, i) => sg * o[i][1] + b / 2 < 0.5)) : 0, p = o.map(([, y], i) => [bent[i] - low, sg * y + b / 2]), web = p.filter((q) => q[1] < 0.5).map((q) => q[0]), edge = p.filter((q) => q[1] > b - 0.5).map((q) => q[0]), side = p.filter((q) => q[0] < 0.5).map((q) => q[1]);
    if (web.length !== 2 || edge.length !== 2 || !side.length) return null;
    const i = o.findIndex((q) => Math.abs(q[2] || 0) > 0.01), bulge = p[i], n = bulge && p[(i + 1) % p.length];
    return { clipA: r2(Math.min(...web)), clipB: r2(Math.min(...side)), neckR: bulge ? r2(Math.abs(n[0] - bulge[0])) : 0, edge: r2((Math.abs(edge[1] - edge[0]) - span) / 2), at: o.filter((_, k) => p[k][1] > b - 0.5), web: Math.abs(web[1] - web[0]), side: Math.max(...side) };
  }

  /** A plate on each flange and one on the web, all on the column. */
  function tryMoment(j) {
    const beam = j.parts.find((p) => p.type === 'beam'), col = j.parts.find((p) => p.type === 'column');
    if (!beam || !col || j.plates.length !== 3 || beam.profile.kind !== 'I' || col.profile.kind !== 'I' || j.plates.some((p) => p.attachTo !== col.id)) return undefined;
    const V = beam.frame.v, flat = j.plates.filter((p) => Math.abs(dot(p.frame.v, V)) > 0.999), web = j.plates.find((p) => Math.abs(dot(p.frame.v, beam.frame.u)) > 0.999);
    if (flat.length !== 2 || !web) return undefined;
    const fb = j.bolts.filter((b) => Math.abs(dot(b.axis, V)) > 0.999), wb = j.bolts.filter((b) => !fb.includes(b)), one = { ...j, bolts: wb, plates: [web] };
    const tab = wb.length ? tryTab(one, web, col, beam, true) : null, base = fb.length ? common({ bolts: fb }, flat[0]) : null;
    if (!tab || !base) return null;
    const { r, parts } = tab, from = (p) => { const x = toLocal(beam.frame, p, beam.voff).x; return r.end === 'start' ? x : beam.length - x; };
    // the flange where the bolts come first: at a sloped beam the other plate starts farther along
    const high = (p) => toLocal(beam.frame, p, beam.voff).v, rowsAt = (sg) => steps(fb.filter((b) => high(b.head) * sg > 0).map((b) => from(b.head))), both = [1, -1].map((sg) => ({ sg, ss: rowsAt(sg) })).sort((a, b) => a.ss[0] - b.ss[0]);
    const { sg, ss } = both[0], main = flat.find((p) => high(mul(add(p.start, p.end), 0.5)) * sg > 0);
    if (!main || both[1].ss.length !== ss.length) return null;
    const C = beam.endCuts?.[r.end], inset = C ? (r.end === 'start' ? endX(beam, 'start', 0, sg * beam.profile.depth / 2) : beam.length - endX(beam, 'end', 0, sg * beam.profile.depth / 2)) : 0;   // cut plumb, the flange starts farther in
    const us = steps(fb.map((b) => toLocal(beam.frame, b.head, beam.voff).u)), pitch = even(ss), pts = worldLoops(main, 0)[0], far = Math.max(...pts.map(from)), tip = pts.filter((p) => from(p) > far - 0.5).map((p) => toLocal(beam.frame, p, beam.voff).u);
    if (pitch === null || us.length !== 2 || ss.length * 4 !== fb.length) return null;
    const web_ = tab.conn.params;
    const o = flat[0].outline?.pts, b2 = flat[0].profile.b / 2, corner = o ? Math.min(...o.filter((q) => Math.abs(Math.abs(q[1]) - b2) < 0.5).map((q) => Math.min(q[0], flat[0].length - q[0]))) : 0;
    const conn = { type: 'moment', beam: beam.member, end: r.end, column: col.member, params: { ...web_, plumb: Math.abs(r.dir[2]) > 2e-3 ? web_.plumb : DEFAULTS_OF.moment.plumb,
      fpT: base.tp, fpD: base.boltD, fpHole: base.hole, fpGrade: base.grade, fpL: base.boltL, fpWeld: base.weld, fpW: r2(Math.max(...tip) - Math.min(...tip)), fpRows: ss.length, fpPitch: r2(pitch || DEFAULTS_OF.moment.fpPitch), fpGauge: r2(us[1] - us[0]), fpFirst: r2(ss[0] - inset), fpEdge: r2(far - ss[ss.length - 1]), fpClip: r2(corner) } };
    const made = MAKE.moment({ ...conn, id: 'try' }, { parts });
    if (!same(made, j.plates, j.bolts, state.profiles)) return null;
    return replace(j, web, conn, made, [{ member: beam.member, end: r.end, point: r.N }], beam.member + ':' + r.end);
  }

  /** A tube with a plate slotted into it, bolted to a gusset. The gusset, which two braces can share, stays the plate it is. */
  function tryBrace(j, ready) {
    const brace = j.parts.find((p) => p.type === 'brace'), knife = j.plates.find((p) => p.attachTo === brace.id), gusset = j.plates.find((p) => p !== knife);
    if (j.plates.length !== 2 || !knife || !gusset || !ready(knife) || knife.outline || !['RHS', 'CHS'].includes(brace.profile.kind) || !by.get(brace.member) || by.get(gusset.member)?.type !== 'plate' || Math.abs(dot(knife.frame.x, brace.frame.x)) < 0.9999) return undefined;
    const base = common(j, knife), X = (p) => toLocal(brace.frame, p, brace.voff).x, end = X(j.bolts[0].head) < brace.length / 2 ? 'start' : 'end';
    if (!base || usedEnds.has(brace.member + ':' + end)) return null;
    const out = (p) => (end === 'start' ? -X(p) : X(p) - brace.length), q = norm(cross(knife.frame.v, brace.frame.x)), across = (p) => dot(sub(p, brace.frame.o), q);   // out of the tube's end, and across it
    const rows = steps(j.bolts.map((b) => out(b.head))), cols = steps(j.bolts.map((b) => across(b.head))), pitch = even(rows), gauge = even(cols), ends = [out(knife.start), out(knife.end)];
    if (pitch === null || gauge === null || rows.length * cols.length !== j.bolts.length) return null;
    const D = DEFAULTS_OF.gusset, { tp, weld, boltL, ...bolt } = base;
    const conn = { type: 'gusset', brace: brace.member, end, support: gusset.member, params: { ...D, ...bolt, tp: gusset.profile.t, tube: 1, tubeT: tp, tubeW: r2(knife.profile.b), tubeWeld: weld, bolts: rows.length, bracePitch: r2(pitch || D.bracePitch), tubeCols: cols.length, tubeGauge: r2(gauge || D.tubeGauge),
      braceEdge: r2(Math.max(...ends) - rows[rows.length - 1]), tubeEnd: r2(rows[0]), lap: r2(-Math.min(...ends)) } };
    const made = MAKE.gusset({ ...conn, id: 'try' }, { parts: new Map([brace, gusset].map((p) => [p.id, draft(by.get(p.member), state.profiles)])), conns: [] });
    if (!(conn.params.lap > 0) || !same(made, [knife], j.bolts, state.profiles)) return null;
    return replace({ ...j, plates: [knife] }, knife, conn, made, [], brace.member + ':' + end);
  }

  function tryEnd(j, plate, own, other) {
    if (own.type !== 'beam' || other.type !== 'column' || own.profile.kind !== 'I' || other.profile.kind !== 'I' || plate.outline || Math.abs(dot(j.bolts[0].axis, norm([own.frame.x[0], own.frame.x[1], 0]))) < 0.98) return undefined;
    const base = common(j, plate), r = base && reach(own, other, j);
    if (!r) return undefined;
    if (Math.abs(r.dir[2]) > 2e-3) return undefined;   // an end plate here is for a level beam
    const L = (p) => toLocal(own.frame, p, own.voff), vs = steps(j.bolts.map((b) => L(b.head).v)), us = steps(j.bolts.map((b) => L(b.head).u)), rows = vs.length;
    if (us.length !== 2 || rows * 2 !== j.bolts.length) return null;
    let pitch = even(vs), mid = 0;
    if (pitch === null) {   // two like halves
      const h = rows / 2, a = vs.slice(0, h), c = vs.slice(h), p = h >= 1 && Number.isInteger(h) ? even(a) : null;
      if (p === null || even(c) === null || Math.abs(even(c) - p) > 0.6) return null;
      pitch = p; mid = r2(c[0] - a[h - 1]);
    }
    const ends = [L(plate.start).v, L(plate.end).v], d2 = own.profile.depth / 2;
    const params = only('endplate', { ...DEFAULTS_OF.endplate, ...base, width: r2(plate.profile.b), extTop: r2(Math.max(...ends) - d2), extBottom: r2(-Math.min(...ends) - d2), rows, pitch: r2(pitch || DEFAULTS_OF.endplate.pitch), mid, gauge: r2(us[1] - us[0]) });
    if (params.extTop < 0 || params.extBottom < 0) return null;
    const conn = { type: 'endplate', beam: own.member, end: r.end, column: other.member, params }, parts = new Map([[own.id, moved(own, r)], [other.id, draft(by.get(other.member), state.profiles)]]), made = MAKE.endplate({ ...conn, id: 'try' }, { parts });
    if (!made.plates || !made.setbacks?.length || Math.abs(made.setbacks[0].by - r.t) > 0.1 || !same(made, [plate], j.bolts, state.profiles)) return null;
    return replace(j, plate, conn, made, [{ member: own.member, end: r.end, point: r.N }], own.member + ':' + r.end);
  }
}

export function applyJoints(tx, { found }) {
  tx.removeBolts(found.flatMap((s) => s.bolts));
  for (const s of found) for (const h of s.holes) tx.removeHole(h.member, h.id);
  tx.removeMembers(found.flatMap((s) => s.plates));
  for (const s of found) for (const e of s.ends) tx.updateMember(e.member, { [e.end]: e.point });
  return found.map((s) => tx.addConnection(s.conn));
}
