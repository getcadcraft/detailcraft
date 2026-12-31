/* SPDX-License-Identifier: Apache-2.0 */
/**
 * on-steel.js — are a part's holes and copes on its steel? No DOM. Millimeters.
 *
 * Holes and copes are typed by position, and the part can change under them (a smaller section, a moved end, a connection's cut-back). A hole is on
 * the steel when all of it lies inside the face it is on, as the drawings and the NC file draw that face: between the ends as they are cut, inside
 * the section's height or width (a plate: its outline, clear of its cutouts) and clear of what a cope takes away. A cope fits when it leaves steel:
 * shallower than the section and shorter than the part, together with a cope across from it. build.js lists what is not so in the Problems tab.
 * shop.js, nc1.js and cutfile.js make nothing of a part when a person typed it there. What the app's own connections and stairs put there (a tab's
 * bolt holes past the square cut of a sloped beam) is only listed: that part is drawn and written as it is, since its owner cannot move the hole.
 */
import { t } from './i18n.js';
import { endX } from './geom.js';
import { copeIn } from './cope.js';
import { slotEnds } from './slot.js';
import { tessellate } from './plate.js';
import { straight } from './curve.js';
import { missesSteel } from './profiles.js';

const TOL = 0.5;   // mm: a hole may run this far over an edge; a cope must stop this far short of one
const COPED = new Set(['I', 'C', 'RHS']);   // the sections whose copes are cut (member-props-ui.js)
const FAR = 1e7;

/** From point p to segment ab, in the plane. */
function toSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
}
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
/** Between segments ab and cd: 0 when they cross. */
const apart = (a, b, c, d) => (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0 ? 0 : Math.min(toSegment(a, c, d), toSegment(b, c, d), toSegment(c, a, b), toSegment(d, a, b)));
function inside(loop, [x, y]) {
  let odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) if ((loop[i][1] > y) !== (loop[j][1] > y) && x < (loop[j][0] - loop[i][0]) * (y - loop[i][1]) / (loop[j][1] - loop[i][1]) + loop[i][0]) odd = !odd;
  return odd;
}
/** Is the hole (round or slotted: all within r of the segment a–b) farther than r from every edge of the loop? */
const clear = (loop, a, b, r) => loop.every((q, i) => apart(a, b, q, loop[(i + 1) % loop.length]) >= r - 1e-6);

/** A face of the part as { loop: its outline, out: [what is taken out of it] }, in the hole's own x, y. `wall`: the hole's, on a tube drilled in one. */
function faceOf(part, face, wall) {
  const p = part.profile, L = part.length, plate = p.kind === 'PL';
  if (plate && part.outline) return { loop: tessellate(part.outline.pts), out: (part.outline.inner || []).map((l) => tessellate(l)) };
  const web = face === 'web', half = (web ? p.depth : p.width) / 2;
  // the ends as cut: (u, v) of the face at y, where a plane cut's face is (a saddle is no plane: the part's own length). A tube's side is its two
  // walls, or the one the hole is in: a hole through both has to be on the shorter one too
  const webU = p.kind === 'C' ? -p.width / 2 + p.tw / 2 : p.kind === 'L' ? -p.width / 2 + p.t / 2 : 0;
  const us = p.kind === 'RHS' ? (wall ? [wall] : [-1, 1]).map((s) => s * (p.width - p.t) / 2) : [webU];
  const at = (end, y) => {
    if (part.endCuts?.[end]?.saddle) return end === 'start' ? 0 : L;
    if (!web) return endX(part, end, y, plate ? 0 : (face === 'top' ? 1 : -1) * p.depth / 2);
    return (end === 'start' ? Math.max : Math.min)(...us.map((u) => endX(part, end, u, y)));
  };
  const loop = [[at('start', -half), -half], [at('end', -half), -half], [at('end', half), half], [at('start', half), half]];
  const out = [];
  if (COPED.has(p.kind)) {
    const wall = p.kind === 'RHS' ? p.t : p.tf;
    for (const c of part.cuts || []) {
      if (c.kind !== 'cope' || (!web && (c.side !== face || Math.min(c.depth, copeIn(c)) < wall))) continue;   // a flange is gone where the cope is as deep as it (nc1.js)
      const end = c.end === 'start' ? (x) => x : (x) => L - x, up = c.side === 'top' ? 1 : -1;
      const notch = web
        ? [[end(-FAR), up * (half - c.depth)], [end(0), up * (half - c.depth)], [end(c.length), up * (half - copeIn(c))], [end(c.length), up * FAR], [end(-FAR), up * FAR]]
        : [[end(-FAR), -FAR], [end(c.length), -FAR], [end(c.length), FAR], [end(-FAR), FAR]];
      out.push(notch);
    }
  }
  return { loop, out };
}

function fits(f, h) {
  const [a, b] = slotEnds(h), r = Math.max(0, h.d / 2 - TOL);
  return inside(f.loop, a) && inside(f.loop, b) && clear(f.loop, a, b, r) && f.out.every((l) => !inside(l, a) && !inside(l, b) && clear(l, a, b, r));
}

/** The part's holes that are not wholly on its steel. A hole on a face the section does not have is told apart (profiles.js missesSteel). */
export function offSteel(part) {
  if (!part.holes?.length) return [];
  const s = straight(part), faces = new Map();
  return part.holes.filter((h, i) => {
    if (missesSteel(part.profile, h)) return false;
    const key = h.face + (h.wall || '');
    if (!faces.has(key)) faces.set(key, faceOf(s, h.face, h.wall));
    return !fits(faces.get(key), s.holes[i]);
  });
}

/**
 * How a cope of the part fails to leave steel, as { why: 'deep' | 'long', max }, or null. `max` is what it had to stay under: the section's
 * height, or the part's length, less what another cope takes. A cope that does not fit even alone takes nothing from the others: only it is named.
 */
export function copeFault(part, c) {
  if (!COPED.has(part.profile.kind)) return null;
  const h = part.profile.depth, L = part.length, deep = (o) => Math.max(o.depth, copeIn(o));
  const copes = (part.cuts || []).filter((o) => o.kind === 'cope' && o !== c && deep(o) <= h - TOL && o.length <= L - TOL);
  // across the section: a cope on the other side over some of the same length; along it: one on the same side from the other end
  const across = copes.filter((o) => o.side !== c.side && (o.end === c.end || o.length + c.length > L + TOL));
  const along = copes.filter((o) => o.side === c.side && o.end !== c.end);
  const maxDeep = h - Math.max(0, ...across.map(deep)), maxLong = L - Math.max(0, ...along.map((o) => o.length));
  if (deep(c) > maxDeep - TOL) return { why: 'deep', max: Math.max(0, maxDeep) };
  if (c.length > maxLong - TOL) return { why: 'long', max: Math.max(0, maxLong) };
  return null;
}
/** Is this hole or cope the member's own: typed by a person, or read from a file? The rest are the app's: its connections' and its stairs'. */
export const typed = (part, x) => !!part.member && !x.conn;

/** The part's copes that do not fit it. */
export const unfitCopes = (part) => (part.cuts || []).filter((c) => c.kind === 'cope' && copeFault(part, c));

const otherFace = (part) => (part.holes || []).filter((h) => missesSteel(part.profile, h));
/** What a person typed on the part that is not on its steel: { holes, copes }. */
const typedOff = (part) => ({ holes: [...offSteel(part), ...otherFace(part)].filter((h) => typed(part, h)), copes: unfitCopes(part).filter((c) => typed(part, c)) });

/** Why no shop drawing, NC file or cutting file is made of this part, in words, or null. */
export function steelRefusal(part) {
  const off = typedOff(part);
  return off.copes.length ? t('nc.refusal.cope-fit', { profile: part.profileName }) : off.holes.length ? t('nc.refusal.off-steel', { profile: part.profileName }) : null;
}

/** The part without what was typed off its steel, for a drawing that shows it among others; the part itself when there is none. */
export function onSteelOnly(part) {
  const off = typedOff(part), bad = new Set([...off.holes, ...off.copes]);
  return bad.size ? { ...part, holes: part.holes.filter((h) => !bad.has(h)), cuts: part.cuts.filter((c) => !bad.has(c)) } : part;
}
