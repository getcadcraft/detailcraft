/* SPDX-License-Identifier: Apache-2.0 */
/**
 * loose-joints.js — the joints made with bolts put in one by one (or that came in with an IFC file), which no connection owns.
 * No DOM. Millimeters.
 *
 *   looseJoints(built, marks) → [{ type: 'bolted', id, parts, plates, bolts }]
 *     bolts    loose bolts that go through the same two assemblies or more and stand together (REACH from one to the next),
 *              with the grip they have in the model
 *     parts    the main part of each assembly, the one that carries first; plates: the attached parts the bolts go through
 *
 * Anchor rods are on the anchor bolt plan, and bolts that stay within one assembly are put in at the shop: neither is here.
 */
import { add, sub, mul, dot, norm, toWorld } from './geom.js';
import { partSolid } from './solidview.js';
import { rolledPoint } from './curve.js';

const REACH = 350;   // farther apart than this, two bolts are two joints

/** The runs of a bolt from p along z, `max` long, inside a solid: [[in, out] …], mm from p. A head drawn a little inside the steel still counts. */
function runs(solid, p, z, max) {
  const t = [];
  for (const f of solid.faces) {
    const c = dot(f.n, z);
    if (Math.abs(c) < 1e-6) continue;
    const s = (f.d - dot(f.n, p)) / c;
    const q = add(p, mul(z, s)), k = [0, 1, 2].sort((a, b) => Math.abs(f.n[a]) - Math.abs(f.n[b])), [i, j] = k;   // seen along the face's steepest axis
    let on = false;
    for (const l of f.loops) for (let a = 0, b = l.length - 1; a < l.length; b = a++) if ((l[a][j] > q[j]) !== (l[b][j] > q[j]) && q[i] < (l[b][i] - l[a][i]) * (q[j] - l[a][j]) / (l[b][j] - l[a][j]) + l[a][i]) on = !on;
    if (on) t.push(s);
  }
  t.sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < t.length; i += 2) if (t[i + 1] - t[i] > 0.5 && t[i + 1] > 0.5 && t[i] < max - 0.5) out.push([t[i], t[i + 1]]);
  return out;
}

/** Does a part have a hole on the bolt's line? */
function holeAt(p, head, z) {
  return p.holes.some((h) => {
    if (p.curve) {   // where the bend puts it
      const s = rolledPoint(p, h.x, h.face === 'web' ? 0 : h.y, h.face === 'web' ? h.y : h.face === 'top' ? p.profile.depth / 2 : h.face === 'bottom' ? -p.profile.depth / 2 : 0), q = sub(s, head);
      return Math.hypot(...sub(q, mul(z, dot(q, z)))) < h.d / 2;
    }
    const c = toWorld(p.frame, h.x, h.face === 'web' ? 0 : h.y, h.face === 'web' ? h.y : h.face === 'top' ? p.profile.depth / 2 : h.face === 'bottom' ? -p.profile.depth / 2 : 0, p.voff || 0), n = h.face === 'web' ? p.frame.u : p.frame.v;
    if (Math.abs(dot(n, z)) < 0.98) return false;
    const q = sub(c, head); return Math.hypot(...sub(q, mul(z, dot(q, z)))) < h.d / 2 + (h.slot?.run || 0);
  });
}

export function looseJoints(built, marks) {
  const loose = built.bolts.filter((b) => b.loose && b.kind !== 'ANCHORBOLT');
  if (!loose.length) return [];
  // the parts near each bolt: boxes in a coarse grid, so a big model does not try every part for every bolt
  const CELL = 1000, cells = new Map(), cell = (v) => Math.floor(v / CELL);
  const whole = (p) => ({ ...p, holes: [] });   // the bolt's own hole would let it pass without touching
  const solids = new Map(), solidOf = (p) => solids.get(p.id) || solids.set(p.id, partSolid(whole(p))).get(p.id);
  for (const p of built.parts) {
    const c = solidOf(p).faces.flatMap((f) => f.loops[0]), lo = [0, 1, 2].map((k) => Math.min(...c.map((q) => q[k])) - 2), hi = [0, 1, 2].map((k) => Math.max(...c.map((q) => q[k])) + 2), e = { p, lo, hi };
    for (let x = cell(lo[0]); x <= cell(hi[0]); x++) for (let y = cell(lo[1]); y <= cell(hi[1]); y++) for (let z = cell(lo[2]); z <= cell(hi[2]); z++) { const k = x + ',' + y + ',' + z; (cells.get(k) || cells.set(k, []).get(k)).push(e); }
  }
  const near = (a, b) => {
    const lo = [0, 1, 2].map((k) => Math.min(a[k], b[k])), hi = [0, 1, 2].map((k) => Math.max(a[k], b[k])), out = new Set();
    for (let x = cell(lo[0]); x <= cell(hi[0]); x++) for (let y = cell(lo[1]); y <= cell(hi[1]); y++) for (let z = cell(lo[2]); z <= cell(hi[2]); z++) for (const e of cells.get(x + ',' + y + ',' + z) || []) if ([0, 1, 2].every((k) => e.lo[k] <= hi[k] && e.hi[k] >= lo[k])) out.add(e.p);
    return out;
  };
  const by = new Map();   // the assemblies joined → their bolts
  for (const b of loose) {
    const z = norm(b.axis), through = [];
    for (const p of near(b.head, add(b.head, mul(z, b.length)))) { const r = runs(solidOf(p), b.head, z, b.length); if (r.length) through.push({ p, r }); }
    // what has a hole for it is what it joins; steel it only runs into (a clash) is not part of the joint. Without holes to tell, all of it is
    const drilled = through.filter((q) => holeAt(q.p, b.head, z));
    if (drilled.length < through.length && new Set(drilled.map((q) => marks.asmOf.get(q.p.id) || q.p.id)).size > 1) through.splice(0, through.length, ...drilled);
    const asm = [...new Set(through.map((q) => marks.asmOf.get(q.p.id) || q.p.id))].sort();
    if (asm.length < 2) continue;
    const far = through.flatMap((q) => q.r.map((r) => r[1])), key = asm.join('|');
    (by.get(key) || by.set(key, []).get(key)).push({ bolt: { ...b, grip: b.grip || Math.min(b.length, Math.max(...far)) }, parts: through.map((q) => q.p) });
  }
  const out = [];
  for (const [key, list] of by) {
    const left = new Set(list);
    while (left.size) {
      const first = left.values().next().value, group = [first];
      left.delete(first);
      for (let i = 0; i < group.length; i++) for (const q of [...left]) if (Math.hypot(...sub(q.bolt.head, group[i].bolt.head)) <= REACH) { left.delete(q); group.push(q); }
      const o = mul(group.reduce((t, q) => add(t, q.bolt.head), [0, 0, 0]), 1 / group.length);
      const ends = (p) => { const x = dot(sub(o, p.frame.o), p.frame.x); return p.type !== 'column' && Math.min(x, p.length - x) < REACH ? 1 : 0; };   // it stops at the joint: the other one carries it
      const mains = key.split('|').map((id) => built.byId.get(id)), asMain = new Set(key.split('|')), plates = new Map();
      for (const q of group) for (const p of q.parts) if (!asMain.has(p.id)) plates.set(p.id, p);
      out.push({ type: 'bolted', id: 'loose:' + first.bolt.loose, parts: mains.sort((a, b) => ends(a) - ends(b) || rank(a) - rank(b) || b.profile.depth - a.profile.depth || (a.id < b.id ? -1 : 1)), plates: [...plates.values()], bolts: group.map((q) => q.bolt) });
    }
  }
  return out;
}
const rank = (p) => ({ column: 0, beam: 1, brace: 2 }[p.type] ?? 3);
