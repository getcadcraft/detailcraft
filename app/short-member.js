/* SPDX-License-Identifier: Apache-2.0 */
/**
 * short-member.js — is a member as long as the connections at its two ends need it to be? No DOM. Millimeters. Not a strength check.
 *
 * A connection cuts its member back and is then made on what is left, however little that is: a beam 5 mm long behind an 8 mm weld. build.js lists such
 * a member under Problems and changes nothing. What one end needs, along the member:
 *   weld    the leg of the fillet to a plate square across the end (end plate, base plate, miter plate), or the run of a groove weld's bevel, whichever is longer
 *   face    by the face it is on: to the farthest bolt hole and its edge distance (AISC 360 Table J3.4M where bolt-limits.js applies it, else 1.2 · hole,
 *           EN 1993-1-8 Table 3.3), or to the far end of what is welded along the member there: a clip angle's leg, a gusset or a plate in a tube's slot,
 *           a haunch, stiffeners
 *   bolts   between two plates square across its ends, room to put a bolt in from the member's side, as it is drawn: its length and its head
 * The two ends' needs are added face by face: flange plates at one end and a web plate at the other can pass each other.
 *
 * Not looked at: pieces of the two ends that run into each other (clash.js), room for a wrench or a torch (constructability.js), anchor rods, what other
 * members' connections need of this one, a purlin's cleat, a miter without plates.
 */
import { add, dot, endX, frame, mul, sub } from './geom.js';
import { getProfile } from './profiles.js';
import { minEdgeAISC } from './bolt-limits.js';
import { t } from './i18n.js';

const TOL = 0.05;    // mm
const HEAD = 0.65;   // a bolt head's height over its diameter, as constructability.js takes it
const ACROSS = { endplate: ['plate'], baseplate: ['plate'], mitre: ['pa', 'pb'] };   // the plates a member's end is welded square to
// what is welded along the member: the faces it is on, and 1 when a fillet runs across its far end too
const ALONG = [[/\.angle\d$/, ['web'], 1], [/\.s[ab]\d$/, ['web'], 1], [/\.h(?:web|fl)$/, ['bottom'], 0], [/\.st[12]$/, ['top', 'bottom'], 0], [/\.st[34]$/, ['web'], 0], [/\.plate$/, ['web'], 0]];
const num = (v) => String(Math.round(v * 10) / 10 + 0);

/** Where a plate ends along the line f, looking the way sg (1 or -1). */
function farSide(plate, f, sg, custom) {
  const q = getProfile(plate.profileName, custom), g = frame(plate.start, plate.end, plate.rotation), on = (v) => Math.abs(dot(v, f.x));
  return dot(sub(mul(add(plate.start, plate.end), 0.5), f.o), f.x) + sg * (on(g.x) * g.len + on(g.u) * q.width + on(g.v) * q.depth) / 2;
}

/**
 * What connection c, made as r, needs of each member that ends at it: [{ conn, member, end, weld, bolts, across, faces }]. faces: { face: how far, along the
 * member's line from its start }. A function of the connection and its members only, so build.js keeps it with r. code: whose edge distances ('aisc' | 'en').
 */
export function endNeeds(c, r, drafts, code, custom) {
  const ends = [...r.setbacks, ...(r.planes || [])];
  if (c.type === 'gusset' && !ends.length) ends.push({ member: c.brace, end: c.end });   // a tube's plate on a plate of the model: nothing is cut back
  return ends.map(({ member, end }) => {
    const { frame: f, profile } = drafts.get(member), sg = end === 'start' ? 1 : -1, faces = {}, need = { conn: c.id, member, end, weld: 0, bolts: 0, across: false, faces };
    const reach = (face, s) => { faces[face] = face in faces ? (sg > 0 ? Math.max : Math.min)(faces[face], s) : s; };
    for (const h of r.holes) {
      if (h.target !== member) continue;
      const d = Math.max(0, ...r.bolts.filter((b) => b.d <= h.d).map((b) => b.d));
      reach(h.face, dot(sub(h.world, f.o), f.x) + sg * ((code === 'aisc' && minEdgeAISC(d)) || 1.2 * h.d));
    }
    for (const w of r.welds) {
      if (w.between[0] !== member) continue;
      const key = w.between[1];
      if (ACROSS[c.type]?.some((k) => key === c.id + '.' + k)) { need.across = true; if (w.kind === 'fillet') need.weld = Math.max(need.weld, w.size); continue; }
      if (r.info?.mode === 'knife') { reach('web', (sg > 0 ? 0 : f.len) + sg * (r.info.setback + c.params.lap)); continue; }
      const on = ALONG.find(([re]) => re.test(key)), plate = on && r.plates.find((q) => q.key === key);
      if (plate) for (const face of on[1]) reach(face, farSide(plate, f, sg, custom) + sg * on[2] * w.size);
    }
    for (const { member: m, groove: g } of r.bevels || []) if (m === member) need.weld = Math.max(need.weld, Math.tan(g.angle * Math.PI / 180) * (g.kind === 'cjp' ? profile.tf / (g.double ? 2 : 1) : g.depth));
    if (need.across) for (const b of r.bolts) if (b.kind === 'BOLT' && dot(b.axis, f.x) * sg < -0.4) need.bolts = Math.max(need.bolts, b.length + HEAD * b.d);
    return need;
  });
}

/**
 * The members of `needs` (endNeeds' of every connection) that are shorter than that, each once, as problems: [{ ref, text, misfit, joints }]. joints: the
 * connections that have no room there, each with what the member's other end needs beside it. joint-check.js passes none of them.
 */
export function shortMembers(needs, drafts, byId) {
  const ends = new Map(), out = [];
  for (const q of needs) { if (!ends.has(q.member)) ends.set(q.member, { start: [], end: [] }); ends.get(q.member)[q.end].push(q); }
  for (const [id, both] of ends) {
    const part = byId.get(id);
    if (!part) continue;   // cut to nothing: build.js says so
    const f = drafts.get(id).frame, L = part.length, from = { start: dot(sub(part.start, f.o), f.x) };
    from.end = from.start + L;
    const all = [...both.start, ...both.end], tests = [];
    // one test: the length there is, the message, what one connection needs there, and whether the two ends' needs are added
    const test = (has, key, own, added = true) => {
      const a = Math.max(0, ...both.start.map(own)), b = Math.max(0, ...both.end.map(own));
      tests.push({ has, key, own, min: added ? a + b : Math.max(a, b), beside: added ? { start: b, end: a } : { start: 0, end: 0 } });
    };
    // the welds go all round, so of an end cut at an angle the shortest side counts
    const side = part.endCuts ? Math.max(0, Math.min(...part.profile.loops[0].map(([u, v]) => endX(part, 'end', u, v) - endX(part, 'start', u, v)))) : L;
    test(side, side < L - TOL ? 'build.err.member-short-side' : 'build.err.member-short', (q) => q.weld);
    for (const face of new Set(all.flatMap((q) => Object.keys(q.faces)))) test(L, 'build.err.member-short', (q) => Math.max(q.weld, face in q.faces ? (q.end === 'start' ? 1 : -1) * (q.faces[face] - from[q.end]) : 0));   // under 0: a hole past the end, which build.js lists
    if (both.start.some((q) => q.across) && both.end.some((q) => q.across)) test(L, 'build.err.member-short', (q) => q.bolts, false);
    const worst = tests.reduce((a, b) => (b.min - b.has > a.min - a.has ? b : a));
    if (!(worst.min - worst.has > TOL)) continue;
    const joints = tests.flatMap(({ has, own, beside }) => all.filter((q) => own(q) > 0 && own(q) + beside[q.end] - has > TOL).map((q) => q.conn));
    out.push({ ref: id, text: t(worst.key, { min: num(worst.min), l: num(worst.has) }), misfit: 'memberShort', joints: [...new Set(joints)] });
  }
  return out;
}
