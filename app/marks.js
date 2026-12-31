/* SPDX-License-Identifier: Apache-2.0 */
/**
 * marks.js — part marks, assembly marks and the bill of materials. No DOM.
 *
 * Two parts share a part mark when they are the same piece of steel: same profile, material and
 * cut length, and the same holes and copes, all compared within a tolerance (default 1 mm), in any
 * way the part could be turned over that maps its section onto itself:
 *   end for end about v (x → L − x, u → −u), end for end about u (x → L − x, v → −v), and about its
 *   own axis (u → −u, v → −v). I-shapes, HSS and plates allow all three; channels only the turn about u
 *   (their web stays on the same side); angles and round HSS compare as placed. A rolled part (curve.js) is compared as cut, with its radius,
 *   its axis and the side its arc goes to; a round HSS with no holes and square ends is the same piece whichever way it is rolled.
 * A countersunk hole and a prepared plate edge (prep.js) count too, with the face they are on.
 * The bevels a connection cuts for its groove welds count too.
 * An assembly is a main part (a member) plus the plates welded to it; assemblies share a mark when the
 * main parts share a mark and the attached parts (by mark) sit in the same places, turned the same way (a clip angle with its
 * outstanding leg up or down is not the same assembly). Turns that give the same steel (a square plate by a quarter, a pipe about
 * its axis) count as the same way. The welds between its parts count too: kind, size, groove, both sides, all round (weldForm).
 * Plates with an outline (FX.852) are compared by their shape (plate.js canonicalPlate): the same piece gets the same mark
 * however it was drawn, turned or flipped, and different outlines of the same box get different marks. A built-up main part
 * says its assembly's family (asmAs: a tapered welded beam is B, not P).
 * Part marks: b beam, c column, br brace, st stair stringer, p plate, a a connection's angle. Assembly marks: B, C, BR, ST (a stair), P.
 * Marks kept since a drawing with them was issued (`kept`, kept-marks.js) stay as they were; every other mark is numbered round them.
 * Phases (0.4 D13): with perPhase and parts in more than one phase, each phase is numbered on its own and its marks
 * carry the phase: "2-b1", "2-B1", footings "2-F1". Identical pieces in different phases then have different marks
 * (they are made and shipped at different times). One phase in use, or perPhase off: marks as before, no prefix.
 */
import { slotForm } from './slot.js';
import { toLocal, endX, toWorld } from './geom.js';
import { canonicalPlate, centroid } from './plate.js';
import { formed, turnAt } from './bend.js';   // a plate bent on a press brake
import { edgesOf, isDouble } from './prep.js';
import { claimKept, printOf, footingForm } from './kept-marks.js';
import { t } from './i18n.js';
import { lenText, sizeText, plateText, weightText, headText } from './sheet-units.js';   // detailcraft#46
import { straight, cutLength, alongPart } from './curve.js';

const PART_PREFIX = { beam: 'b', column: 'c', brace: 'br', stringer: 'st', plate: 'p', angle: 'a', hr: 'hr', ld: 'ld' };   // 0.13 FX.745: hr guard rails, ld ladders (a part's `markAs`)
const ASM_PREFIX = { beam: 'B', column: 'C', brace: 'BR', stringer: 'ST', plate: 'P', angle: 'A', hr: 'HR', ld: 'LD' };
const TYPE_ORDER = { column: 0, beam: 1, brace: 2, stringer: 3, plate: 4, hr: 5, ld: 6, angle: 7 };
/** The mark family of a part: its `markAs` when that is one of the families above (guard rails, ladders), else its type. */
const mt = (p) => (p.markAs && Object.hasOwn(PART_PREFIX, p.markAs) ? p.markAs : p.type);

const VARIANTS = {
  all: ['id', 'rv', 'ru', 'rx'],
  C: ['id', 'ru'],
  none: ['id'],
};
function variantsFor(profile) {
  if (profile.kind === 'C') return VARIANTS.C;
  if (profile.kind === 'L' || profile.kind === 'CHS') return VARIANTS.none;
  return VARIANTS.all;
}

const otherSide = (s) => (s === 'far' ? 'near' : 'far');
/** A countersink as a hole's form tells it; nothing for a plain hole (older marks unchanged). */
const coneForm = (c) => (c ? ['cone', r(c.D, 0.1), r(c.angle, 0.1), c.side === 'far' ? 'far' : 'near'] : []);
/** A prepared edge (prep.js) without its place; `over`: the plate is seen from its other face. */
const prepForm = (g, over) => [g.type, g.angle, g.land, g.gap, isDouble(g.type) ? '' : over ? otherSide(g.side) : g.side].join('/');
/** A rectangular plate's prepared edges after turning by variant v (edges 1 and 3 are its ends, 0 and 2 its long edges). */
function turnPreps(p, v) {
  const [rev, fu, fv] = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v] || [];
  return (p.preps || []).map((g) => [(g.edge % 2 ? rev : fu) ? (g.edge + 2) % 4 : g.edge, prepForm(g, fv)]).sort(cmpArr);
}
/** A hole or cope seen after turning the part over by variant v. */
function turnHole(h, v, L) {
  let { face, x, y } = h;
  const flips = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v];
  if (!flips) return { face, x, y, d: h.d, cone: h.cone, slot: h.slot, wall: h.wall };
  const [rev, fu, fv] = flips;
  const cone = h.cone && (face === 'web' ? fu : fv) ? { ...h.cone, side: otherSide(h.cone.side) } : h.cone;   // turned over, a countersink opens to the other face
  if (rev) x = L - x;
  if (face === 'web') { if (fv) y = -y; }
  else if (face === 'plate') { if (fu) y = -y; }
  else { if (fu) y = -y; if (fv) face = face === 'top' ? 'bottom' : 'top'; }
  const mirrored = rev !== (face === 'web' ? fv : fu);   // turned in its own face a slot keeps its slope; seen from behind the slope is the other way
  return { face, x, y, d: h.d, cone, slot: h.slot && mirrored ? { run: h.slot.run, a: (180 - h.slot.a) % 180 } : h.slot, wall: h.wall && fu ? -h.wall : h.wall };
}
function turnCut(c, v) {
  const flips = { rv: [true, false], ru: [true, true], rx: [false, true] }[v];
  if (!flips) return c;
  return { ...c, end: flips[0] ? (c.end === 'start' ? 'end' : 'start') : c.end, side: flips[1] ? (c.side === 'top' ? 'bottom' : 'top') : c.side };
}
/** A bent plate's bends (bend.js) seen after turning it over by variant v: end for end moves them, face for face turns them the other way. */
function turnBends(p, v, tol) {
  const [rev, , fv] = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v] || [false, false, false];
  return p.bends.bends.map((q) => [r(rev ? p.length - q.at : q.at, tol), r(fv ? -q.angle : q.angle, 0.1), r(q.r, 0.1)]).sort(cmpArr);
}
function turnPoint(p, v, L) {
  const flips = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v];
  if (!flips) return p;
  return { x: flips[0] ? L - p.x : p.x, u: flips[1] ? -p.u : p.u, v: flips[2] ? -p.v : p.v };
}

/** A rolled part's bend seen after turning it over by variant v: its axis, radius and developed length, and the side the arc goes to. */
function turnRoll(p, v, tol) {
  const c = p.curve, over = c.axis === 'weak' ? v === 'rv' || v === 'rx' : v === 'ru' || v === 'rx';
  return [...(isPlainTube(p) ? [] : [c.axis, (c.rise < 0) !== over ? -1 : 1]), r(c.R, tol), r(c.dev, tol)];
}
/** A rolled round tube with nothing else done to it has no top of its own: only its arc says how it lies. */
const isPlainTube = (p) => !!p.curve && p.profile.kind === 'CHS' && !p.holes.length && !p.cuts.length && !p.endCuts;
/** Such a tube's direction across, [u, v], a quarter turn from where its arc goes. */
const tubeAcross = (c) => { const k = c.rise < 0 ? -1 : 1; return c.axis === 'weak' ? [0, -k] : [k, 0]; };
/** The ways a part can be turned that give its own canonical form: maps of a point { x, u, v } of the part as cut. */
function turnsOf(p, own, tol) {
  if (p.outline) return shapeOf(p, tol).maps.map((m) => (c) => { const [x, u] = m.at(c.x, c.u); return { x, u, v: m.flip ? -c.v : c.v }; });   // a shaped main part: its own canonical ways of lying (turned over = the side coordinate changes sign)
  const L = cutLength(p);
  if (isPlainTube(p)) { const [a, b] = tubeAcross(p.curve); return [1, -1].map((s) => (c) => ({ x: s > 0 ? c.x : L - c.x, u: s * (a * c.u + b * c.v), v: a * c.v - b * c.u })); }   // v toward its arc's outside; as it lies and end for end
  return variantsFor(p.profile).filter((v) => partSig(p, v, tol) === own).map((v) => (c) => turnPoint(c, v, L));
}

/** Where a welded-on part sits: the middle of its line, or a shaped plate's centroid. */
function centerOf(p) {
  if (p.outline) { const c = centroid(p.outline); return toWorld(p.frame, c[0], c[1], 0, p.voff); }
  if (p.bends) return toWorld(poseOf(p), p.length / 2, 0, 0, p.voff);
  return [(p.start[0] + p.end[0]) / 2, (p.start[1] + p.end[1]) / 2, (p.start[2] + p.end[2]) / 2];
}
/**
 * The frame a part's place and turn are read in: its own; a bent plate's (bend.js) as it lies at the middle of its flat length. That is
 * the same steel whichever end the plate was drawn from, so turning it over there is a true turn of the bent piece.
 */
function poseOf(p) {
  if (!p.bends) return p.frame;
  const F = p.frame, a = turnAt(p.bends, p.length / 2), c = Math.cos(a), s = Math.sin(a), [v, x] = formed(p.bends, 0, p.length / 2);
  const along = F.x.map((n, i) => c * n + s * F.v[i]), up = F.v.map((n, i) => c * n - s * F.x[i]), at = toWorld(F, x, 0, v, p.voff);
  return { ...F, x: along, v: up, o: at.map((n, i) => n - along[i] * p.length / 2 - up[i] * p.voff) };
}
const r = (v, tol) => { const n = Math.round(v / tol) * tol; return Number((n === 0 ? 0 : n).toFixed(3)); };

/**
 * Plane-cut ends (mitres, 0.7.1 71.20) seen after turning by variant v: for each end, how far its face sits in from that end
 * at the four corners of the section box, in a fixed corner order. Square ends add nothing (older marks unchanged).
 */
function endTrims(p, v, tol) {
  if (!p.endCuts) return null;
  const flips = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v] || [false, false, false];
  const [rev, fu, fv] = flips, L = p.length, w = p.profile.width / 2, h = p.profile.depth / 2;
  return ['start', 'end'].map((end) => {
    const src = rev ? (end === 'start' ? 'end' : 'start') : end;
    // a saddle cut is no plane: compared at points round the tube
    const at = p.endCuts.start?.saddle || p.endCuts.end?.saddle ? Array.from({ length: 16 }, (_, i) => [w * Math.cos(i * Math.PI / 8), h * Math.sin(i * Math.PI / 8)]) : [[-w, -h], [w, -h], [w, h], [-w, h]];
    return at.map(([u, vv]) => {
      const x = endX(p, src, fu ? -u : u, fv ? -vv : vv);
      return r(src === 'start' ? x : L - x, tol);
    });
  });
}
/** What a groove weld of a connection has cut: a member's ends whose flanges are beveled, or a flange plate's beveled end, turned by variant v. Nothing else adds to a form. */
function weldCuts(p, v = 'id') {
  const g = p.conn && p.preps?.[0];   // a flange plate's beveled end; both faces of it are alike but for it, so the side it opens to is not a difference
  const plate = g ? [{ bevel: [g.type, g.angle, g.land, g.gap, p.outline ? '' : v === 'rv' || v === 'ru' ? 'end' : 'start'] }] : [];
  if (!p.endBevels) return plate;
  return [...plate, { ends: (v === 'rv' || v === 'ru' ? ['end', 'start'] : ['start', 'end']).map((e) => { const b = p.endBevels[e]; return b ? [b.kind, b.angle, b.depth, b.double ? 2 : 1] : 0; }) }];
}
/** What a weld says on the drawings: two pieces alike but for it are welded differently. Not its length. */
export const weldForm = (w) => JSON.stringify([w.kind, w.size, w.groove || 0, w.pending ? 1 : 0, w.both ? 1 : 0, w.allRound ? 1 : 0]);
/** The welds that counted before every weld did: those of grooved flanges, of moment connections, and of haunches and stiffened seats (`told`). Marks were kept, and sheets issued, by them alone. */
export const countedBefore = (w) => !!(w.open || (w.both && (w.moment || w.zone === 0 || w.told)));
const oldWeldForm = (w) => (countedBefore(w) ? JSON.stringify([w.kind, w.size, w.groove || 0, w.pending ? 1 : 0]) : '');
/** A shaped plate's form: the same whichever way it was drawn. Kept per part object. */
const SHAPE = new WeakMap();
function shapeOf(p, tol) {
  let c = SHAPE.get(p);
  if (!c || c.tol !== tol) { c = { tol, ...canonicalPlate(p.outline, p.holes, tol) }; edgeForms(p, c, tol); SHAPE.set(p, c); }
  return c;
}
/** Adds a shaped plate's countersinks and prepared edges to its form, and keeps only the ways of lying that match them too. */
function edgeForms(p, c, tol) {
  const cones = p.holes.filter((h) => h.cone), edges = p.preps?.length ? edgesOf(p) : [], preps = (p.preps || []).filter((g) => g.edge < edges.length);
  if (!cones.length && !preps.length) return;
  const at = (m, x, y) => m.at(x, y).map((v) => r(v, tol));
  const texts = c.maps.map((m) => JSON.stringify([
    cones.map((h) => [...at(m, h.x, h.y), ...coneForm(m.flip ? { ...h.cone, side: otherSide(h.cone.side) } : h.cone)].join()).sort(),
    preps.map((g) => { const { a, b } = edges[g.edge]; return [...at(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), r(Math.abs(a[2] || 0), 0.001), prepForm(g, m.flip)].join(); }).sort()]));
  const best = texts.reduce((a, b) => (b < a ? b : a));
  c.sig += '#' + best; c.maps = c.maps.filter((m, i) => texts[i] === best);
}
/** The part's own signature in variant v. */
function partSig(p, v, tol) {
  if (p.outline) return JSON.stringify(['plate', 'outline', r(p.profile.t, 0.1), p.material.toUpperCase(), shapeOf(p, tol).sig, ...weldCuts(p)]);
  const q = straight(p), L = q.length;   // a rolled part as it is cut and drilled: two bars of one length can have their arcs' middles at different places
  const holes = q.holes.map((h) => turnHole(h, v, L)).map((h) => [h.face, r(h.x, tol), r(h.y, tol), r(h.d, 0.1), ...coneForm(h.cone), ...slotForm(h, (v) => r(v, tol))]).sort(cmpArr);
  const cuts = q.cuts.map((c) => turnCut(c, v)).map((c) => [c.kind, c.end, c.side, r(c.length, tol), r(c.depth, tol), ...(c.r > 0 ? [r(c.r, tol)] : []), ...(c.depthIn > 0 ? ['i', r(c.depthIn, tol)] : [])]).sort(cmpArr);
  const ends = endTrims(q, v, tol), preps = turnPreps(p, v);
  return JSON.stringify([p.type === 'plate' ? 'plate' : p.type, p.profileName.toUpperCase(), p.material.toUpperCase(), r(L, tol), holes, cuts, ...(ends ? [ends] : []), ...(preps.length ? [{ preps }] : []), ...weldCuts(p, v), ...(mt(p) !== p.type ? [mt(p)] : []), ...(p.curve ? [{ roll: turnRoll(p, v, tol) }] : []), ...(p.bends ? [{ bends: turnBends(p, v, tol) }] : [])]);
}
/**
 * The turns (named as turnHole, turnCut and turnPoint take them) that lay part p on part q, a piece with the same mark. Both go by way of the
 * form they share: seen as they lie, two such pieces can round to different numbers.
 */
export function turnsOnto(p, q, tol = 1) {
  const all = VARIANTS.all, onto = (s) => { const sigs = variantsFor(s.profile).map((v) => [partSig(s, v, tol), v]), best = sigs.map((a) => a[0]).sort()[0]; return sigs.filter((a) => a[0] === best).map((a) => all.indexOf(a[1])); };
  const back = onto(q);
  return [...new Set(onto(p).flatMap((a) => back.map((b) => all[a ^ b])))];   // two turns one after the other: the numbers in VARIANTS.all, exclusive or
}
/**
 * The ways a part's own form can lie on it: [{ x, u }], the form's x and u directions in the part's own (x, u, v) axes; u null = any
 * turn about x is the same (a pipe). Two parts of one mark lie the same way when these, seen from the main part, are the same set.
 */
const WAYS = new WeakMap();
function waysOf(p, own, tol) {
  const had = WAYS.get(p);
  if (had && had.tol === tol) return had.ways;
  let ways;
  if (p.outline) {
    ways = shapeOf(p, tol).maps.map((m) => {
      const o = m.at(0, 0), a = m.at(1, 0), b = m.at(0, 1);
      return { x: [a[0] - o[0], b[0] - o[0], 0], u: [a[1] - o[1], b[1] - o[1], 0] };
    });
  } else {
    const k = p.profile.kind, w = p.profile.width, h = p.profile.depth, L = p.length;
    const plain = !p.holes.length && !p.cuts.length && !p.endCuts && !p.curve && !p.bends && !p.preps?.length;
    const bases = [[[1, 0, 0], [0, 1, 0]]];
    if (plain && (k === 'RHS' || k === 'PL') && Math.abs(w - h) < 0.1) bases.push([[1, 0, 0], [0, 0, 1]]);   // a square section, a quarter about its length
    if (plain && k === 'L' && Math.abs(w - h) < 0.1) bases.push([[-1, 0, 0], [0, 0, 1]]);                    // an equal-leg angle end for end, its legs changing places
    if (k === 'PL' && Math.abs(w - L) <= tol && !p.cuts.length && !p.endCuts && !p.bends && !p.preps?.length) {                  // a square plate, a quarter in its plane, if its holes land on its holes
      const at = (f) => p.holes.map((q) => [...f(q.x - L / 2, q.y).map((c) => r(c, tol)), r(q.d, 0.1), ...coneForm(q.cone), ...slotForm(q, (v) => r(v, tol))].join()).sort().join(';');
      if (at((x, y) => [x, y]) === at((x, y) => [y, -x])) bases.push([[0, 1, 0], [-1, 0, 0]]);
    }
    const flips = { id: [1, 1], rv: [-1, -1], ru: [-1, 1], rx: [1, -1] };
    const turns = variantsFor(p.profile).filter((v) => partSig(p, v, tol) === own).map((v) => flips[v]);
    ways = isPlainTube(p) ? [1, -1].map((s) => ({ x: [s, 0, 0], u: [0, ...tubeAcross(p.curve).map((c) => s * c)] }))
      : plain && k === 'CHS' ? [{ x: [1, 0, 0], u: null }, { x: [-1, 0, 0], u: null }]
      : bases.flatMap(([x, u]) => turns.map(([a, b]) => ({ x: x.map((c) => c * a), u: u.map((c) => c * b) })));
  }
  WAYS.set(p, { tol, ways });
  return ways;
}
/** How part s lies on the main part, for each of its turns ({ x, u, v } → { x, u, v }): the same text for the same steel. Kept while both parts stay as they are. */
const LIES = new WeakMap();
function liesOf(s, own, main, turns, tol) {
  const had = LIES.get(s);
  if (had && had.main === main && had.tol === tol) return had.lies;
  const F = poseOf(s), M = poseOf(main), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ways = waysOf(s, own, tol).map((w) => [w.x, w.u].filter(Boolean).map((d) => {
    const at = [0, 1, 2].map((i) => F.x[i] * d[0] + F.u[i] * d[1] + F.v[i] * d[2]);
    return { x: dot(at, M.x), u: dot(at, M.u), v: dot(at, M.v) };
  }));
  const lies = turns.map((turn) => {
    const o = turn({ x: 0, u: 0, v: 0 });
    let best = null;
    for (const way of ways) {
      const text = way.map((d) => { const q = turn(d); return r(q.x - o.x, 0.01) + ',' + r(q.u - o.u, 0.01) + ',' + r(q.v - o.v, 0.01); }).join('/');
      if (best === null || text < best) best = text;
    }
    return best;
  });
  LIES.set(s, { main, tol, lies });
  return lies;
}
function cmpArr(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; }

const PART_SIG = new WeakMap();   // a part object kept by build()'s cache keeps its form
const SIG_CACHE = new Map(), SIG_CACHE_MAX = 200000;   // part fingerprint -> its own canonical form
/**
 * Marks for a built model. Returns {
 *   partMark: Map(part id → mark), asmMark: Map(main part id → mark), asmOf: Map(part id → main part id),
 *   parts: [{ mark, type, profile, material, length, count, unitWeight, ids }],
 *   assemblies: [{ mark, main, count, weight, ids, members: [part marks] }]
 *   forms: Map('part:<mark>' | 'asm:<mark>' → what the pieces with that mark have in common)
 * }
 */
export function markParts(built, { tol = 1, perPhase = false, kept = [] } = {}) {
  const { parts } = built;
  const phased = perPhase && new Set(parts.map((p) => p.phase || 1)).size > 1;
  const ph = (p) => (phased ? p.phase || 1 : 0);
  const pre0 = (p) => (phased ? (p.phase || 1) + '-' : '');
  const sigOf = new Map(), ownSig = new Map();          // ownSig: the part's own canonical form, without the phase
  for (const p of parts) {
    // 0.11 PERF.36: a part's own form depends on these fields only; found again by their text after an edit elsewhere
    const had = PART_SIG.get(p);
    if (had && had.tol === tol) { ownSig.set(p.id, had.best); sigOf.set(p.id, phased ? (p.phase || 1) + '|' + had.best : had.best); continue; }
    const fp = JSON.stringify([p.type, p.profileName, p.profile.kind, p.profile.width, p.profile.depth, p.material, p.length, p.holes.map((h) => [h.face, h.x, h.y, h.d, ...(h.cone ? [h.cone] : []), ...slotForm(h)]), p.cuts, p.endCuts || 0, tol, mt(p), ...(p.outline ? [p.outline] : []), ...(p.curve ? [p.curve] : []), ...(p.bends ? [{ bends: p.bends.bends.map((q) => [q.at, q.angle, q.r]) }] : []), ...(p.preps?.length ? [{ preps: p.preps }] : []), ...weldCuts(p)]);
    let best = SIG_CACHE.get(fp);
    if (best === undefined) {
      best = null;
      for (const v of variantsFor(p.profile)) { const s = partSig(p, v, tol); if (best === null || s < best) best = s; }
      if (SIG_CACHE.size > SIG_CACHE_MAX) SIG_CACHE.clear();
      SIG_CACHE.set(fp, best);
    }
    PART_SIG.set(p, { tol, best });
    ownSig.set(p.id, best);
    sigOf.set(p.id, phased ? (p.phase || 1) + '|' + best : best);
  }
  // number groups in a stable, readable order
  const groups = new Map();
  for (const p of parts) {
    const s = sigOf.get(p.id);
    if (!groups.has(s)) groups.set(s, { sig: s, type: p.type, mtype: mt(p), profile: p.profileName, material: p.material, length: cutLength(p), ids: [], weight: p.weight, first: p, phase: p.phase || 1 });
    groups.get(s).ids.push(p.id);
  }
  const ordered = [...groups.values()].sort((a, b) => ph(a.first) - ph(b.first) || TYPE_ORDER[a.mtype] - TYPE_ORDER[b.mtype] || a.profile.localeCompare(b.profile, 'en', { numeric: true }) || b.length - a.length || (a.sig < b.sig ? -1 : 1));
  const counters = {}, forms = new Map();
  const next = (count, pre, taken) => { do count[pre] = (count[pre] || 0) + 1; while (taken.has(pre + count[pre])); return pre + count[pre]; };
  const claim = (list, kind, form, letters) => {
    if (!kept.length) return { marks: new Map(), taken: new Set() };
    const as = new Map(list.map((g) => [{ print: printOf(form(g)), old: g.old ? printOf(g.old) : null, ids: g.ids, phase: (g.first || g.main).phase || 1, letters: letters(g) }, g])), c = claimKept([...as.keys()], kept, kind, { phased });
    return { marks: new Map([...c.marks].map(([q, m]) => [as.get(q), m])), taken: c.taken };
  };
  const partKept = claim(ordered, 'part', (g) => ownSig.get(g.ids[0]), (g) => PART_PREFIX[g.mtype]);
  const partMark = new Map();
  const partRows = [];
  for (const g of ordered) {
    const pre = pre0(g.first) + PART_PREFIX[g.mtype];
    g.mark = partKept.marks.get(g) || next(counters, pre, partKept.taken);
    forms.set('part:' + g.mark, ownSig.get(g.ids[0]));
    for (const id of g.ids) partMark.set(id, g.mark);
    partRows.push({ mark: g.mark, type: g.type, profile: g.profile, material: g.material, length: g.length, count: g.ids.length, unitWeight: g.weight, ids: g.ids, phase: g.phase });
  }

  // assemblies: every part that is not attached to another is a main part; one welded to a welded-on part (a base plate on a stub) belongs to the main part under both
  const asmOf = new Map();
  const mainOf = (p) => {
    let q = p;
    for (const seen = new Set(); q.attachTo && built.byId.has(q.attachTo) && !seen.has(q.id);) { seen.add(q.id); q = built.byId.get(q.attachTo); }
    return q.id;
  };
  const attached = new Map();
  for (const p of parts) {
    const main = mainOf(p);
    asmOf.set(p.id, main);
    if (main !== p.id) { if (!attached.has(main)) attached.set(main, []); attached.get(main).push(p); }
  }
  const joined = new Map(), before = new Map();   // part id → what its welds in the assembly say (weldForm; as it was before every weld counted)
  const say = (m, id, f) => m.set(id, [...(m.get(id) || []), f].sort());
  for (const w of built.welds || []) {
    const on = w.between.filter((x) => asmOf.get(x) !== x), f = oldWeldForm(w);
    if (new Set(w.between.map((x) => asmOf.get(x))).size === 1) for (const id of on) say(joined, id, weldForm(w));   // a site weld is not on the piece
    if (f && on.length) say(before, on[0], f);
  }
  const asmForm = (p, said) => {
    const subs = attached.get(p.id) || [];
    let best = null;
    const turns = turnsOf(p, ownSig.get(p.id), tol);
    const lies = subs.map((s) => liesOf(s, ownSig.get(s.id), p, turns, tol));
    for (const [k, turn] of turns.entries()) {
      const at = subs.map((s, i) => {
        const c = toLocal(poseOf(p), centerOf(s), p.voff), tp = turn({ ...c, x: alongPart(p, c.x) });
        return [partMark.get(s.id), r(tp.x, tol), r(tp.u, tol), r(tp.v, tol), lies[i][k], (said.get(s.id) || []).join()];
      }).sort(cmpArr);
      // the places first, how the parts lie after them: assemblies told apart by their places keep the order of their numbers
      const s = JSON.stringify([partMark.get(p.id), at.map((a) => a.slice(0, 4)), at.map((a) => a[4]), ...(at.some((a) => a[5]) ? [at.map((a) => a[5])] : [])]);
      if (best === null || s < best) best = s;
    }
    return best;
  };
  const asmSig = new Map();
  for (const p of parts) if (asmOf.get(p.id) === p.id) asmSig.set(p.id, asmForm(p, joined));
  const agroups = new Map();
  for (const [id, s] of asmSig) {
    if (!agroups.has(s)) agroups.set(s, { sig: s, ids: [], main: built.byId.get(id) });
    agroups.get(s).ids.push(id);
  }
  if (kept.length) for (const g of agroups.values()) { const old = asmForm(g.main, before); if (old !== g.sig) g.old = old; }
  const fam = (p) => (p.asmAs && attached.has(p.id) && Object.hasOwn(ASM_PREFIX, p.asmAs) ? p.asmAs : mt(p));
  const aordered = [...agroups.values()].sort((a, b) => ph(a.main) - ph(b.main) || TYPE_ORDER[fam(a.main)] - TYPE_ORDER[fam(b.main)] || partMark.get(a.main.id).localeCompare(partMark.get(b.main.id), 'en', { numeric: true }) || (a.sig < b.sig ? -1 : 1));
  const acount = {}, asmKept = claim(aordered, 'asm', (g) => g.sig, (g) => ASM_PREFIX[fam(g.main)]);
  const asmMark = new Map();
  const asmRows = [];
  for (const g of aordered) {
    const pre = pre0(g.main) + ASM_PREFIX[fam(g.main)];
    g.mark = asmKept.marks.get(g) || next(acount, pre, asmKept.taken);
    forms.set('asm:' + g.mark, g.sig);
    for (const id of g.ids) asmMark.set(id, g.mark);
    const subs = attached.get(g.main.id) || [];
    asmRows.push({ mark: g.mark, main: partMark.get(g.main.id), count: g.ids.length, weight: g.main.weight + subs.reduce((s, x) => s + x.weight, 0), ids: g.ids, members: [partMark.get(g.main.id), ...subs.map((s) => partMark.get(s.id))], phase: g.main.phase || 1 });
  }
  if (kept.length) {   // kept marks break the order of the numbers: list by mark within each phase and family
    const byMark = (kind) => (a, b) => (phased ? a.phase - b.phase : 0) || kind(a) - kind(b) || a.mark.localeCompare(b.mark, 'en', { numeric: true });
    partRows.sort(byMark((q) => TYPE_ORDER[mt(built.byId.get(q.ids[0]))])); asmRows.sort(byMark((q) => TYPE_ORDER[fam(built.byId.get(q.ids[0]))]));
  }
  return { partMark, asmMark, asmOf, parts: partRows, assemblies: asmRows, phased, forms };
}

/**
 * What an assembly is like, with its pieces' own forms in place of their marks, so it reads the same after the marks are
 * numbered again: a drawing's notes go by it (sheet-notes.js). id: a main part; marks: markParts' own. → 16 hex digits.
 */
export function asmLike(built, marks, id, tol = 1) {
  let held = HELD.get(marks);   // each assembly's welded-on parts and their welds, sorted out once for a set of marks
  if (!held) {
    HELD.set(marks, (held = { subs: new Map(), joined: new Map() }));
    const add = (m, k, v) => { if (m.has(k)) m.get(k).push(v); else m.set(k, [v]); };
    for (const q of built.parts) if (marks.asmOf.get(q.id) !== q.id) add(held.subs, marks.asmOf.get(q.id), q);
    for (const w of built.welds || []) { const f = weldForm(w), s = f && w.between.find((x) => marks.asmOf.get(x) !== x); if (s) add(held.joined, s, f); }
  }
  const p = built.byId.get(id), form = (x) => marks.forms.get('part:' + marks.partMark.get(x)), subs = held.subs.get(id) || [];
  const turns = turnsOf(p, form(id), tol), lies = subs.map((s) => liesOf(s, form(s.id), p, turns, tol));
  const seen = turns.map((turn, k) => JSON.stringify(subs.map((s, i) => {
    const c = toLocal(poseOf(p), centerOf(s), p.voff), tp = turn({ ...c, x: alongPart(p, c.x) });
    return [form(s.id), r(tp.x, tol), r(tp.u, tol), r(tp.v, tol), lies[i][k], (held.joined.get(s.id) || []).sort().join()];
  }).sort(cmpArr)));
  return printOf(form(id) + seen.sort()[0]);
}
const HELD = new WeakMap();

/** Bolts grouped by kind, diameter, length and grade. */
export function boltList(bolts) {
  const m = new Map();
  for (const b of bolts) {
    const k = [b.kind, b.d, b.length, b.grade].join('|');
    if (!m.has(k)) m.set(k, { kind: b.kind, d: b.d, length: b.length, grade: b.grade, count: 0 });
    m.get(k).count++;
  }
  return [...m.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.d - b.d || a.length - b.length);
}

/** The bill of materials as table rows (header first), parts then assemblies then bolts. */
export function bomTables(marks, bolts) {
  const kg = (v) => weightText(v);
  const col = (k) => headText(t('marks.col.' + k));
  const parts = [['part-mark', 'type', 'profile', 'material', 'length', 'count', 'unit-weight', 'total-weight'].map(col),
    ...marks.parts.map((p) => [p.mark, p.type, plateText(p.profile), p.material, lenText(p.length), String(p.count), kg(p.unitWeight), kg(p.unitWeight * p.count)])];
  const tw = marks.parts.reduce((s, p) => s + p.unitWeight * p.count, 0);
  parts.push([t('marks.total'), '', '', '', '', String(marks.parts.reduce((s, p) => s + p.count, 0)), '', kg(tw)]);
  const asm = [['assembly-mark', 'main-part', 'parts', 'count', 'unit-weight', 'total-weight'].map(col),
    ...marks.assemblies.map((a) => [a.mark, a.main, a.members.join(' + '), String(a.count), kg(a.weight), kg(a.weight * a.count)])];
  const bl = [['fastener', 'diameter', 'length', 'grade', 'count'].map(col),
    ...boltList(bolts).map((b) => [b.kind === 'ANCHORBOLT' ? t('marks.anchor-rod') : t('marks.bolt'), sizeText(b.d), sizeText(b.length), b.grade, String(b.count)])];
  return { parts, assemblies: asm, bolts: bl, totalWeight: tw };
}

/** Footing marks: footings with the same size, concrete, mat and starters share "F<n>" ("2-F1" per phase). Map(id → mark). */
export function markFootings(footings, { perPhase = false, kept = [] } = {}) {
  const phased = perPhase && new Set(footings.map((f) => f.phase || 1)).size > 1;
  const out = new Map(), seen = new Map(), count = new Map();
  const list = phased ? [...footings].sort((a, b) => (a.phase || 1) - (b.phase || 1)) : footings;
  for (const f of list) {
    const pre = phased ? (f.phase || 1) + '-' : '', k = pre + footingForm(f);
    if (!seen.has(k)) seen.set(k, { pre, print: kept.length ? printOf(footingForm(f)) : '', ids: [], phase: f.phase || 1, letters: 'F' });
    seen.get(k).ids.push(f.id);
  }
  const { marks, taken } = claimKept([...seen.values()], kept, 'foot', { phased });
  for (const g of seen.values()) {
    let m = marks.get(g);
    while (!m || (!marks.has(g) && taken.has(m))) { count.set(g.pre, (count.get(g.pre) || 0) + 1); m = g.pre + 'F' + count.get(g.pre); }
    for (const id of g.ids) out.set(id, m);
  }
  return new Map(list.map((f) => [f.id, out.get(f.id)]));
}
