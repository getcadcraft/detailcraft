/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clipboard.js — copy and paste for DetailCraft. No DOM.
 *
 *   copyClip(state, refs, { connections }) → { clip, counts } | null
 *       refs = [{ kind: 'member'|'conn'|'footing'|'stair'|'rc'|'rchand', id }]. Members are copied whole (profile, material, ends,
 *       rotation, position, name, holes, copes), with any custom profile they use; footings whole (mat and
 *       starter bars), concrete members with the dapped ends, corbels and bars placed on them by hand, selected or not. The bolts, spot welds and edge welds tied to a copied plate (their `on`) come along; a loose bolt
 *       on no copied plate stays, and a spot weld on a plate that a connection or a stair makes is counted in `counts.spotsLeft`.
 *       A connection comes along (when `connections` is on) only if every member it joins is copied — `counts.leftOut` says how many did not. `clip.base` = the lowest corner of everything copied
 *       (min x, min y, min z): Paste puts that point on the grid intersection that is clicked.
 *   readClip(obj) → clip — the clipboard as read back from localStorage is untrusted (another tab, an old
 *       version, someone's hand): format and version checked, then the members, connections, footings and
 *       profiles go through model.js `readModel` field by field (the same checks as opening a file).
 *       Throws a plain message.
 *   pasteInto(tx, clip, offset) → { refs, profilesKept } — inside model.change(): new ids for everything
 *       (members, holes, copes, connections, footings), connections re-pointed at the new members, every point
 *       moved by `offset`, tied bolts and welds on the copy's own plate (more welds than a model holds: an error).
 *       Part and assembly marks are not stored: marks.js numbers them again from the model,
 *       so a copy identical to its original shares its mark (same piece) and a changed one gets the next number.
 *   cutTied(tx, ids) — Cut: the bolts and spot welds tied to the members that are cut go too (they are in the clip).
 *   spotsLeftText(counts) — the sentence about spot welds that were left out, or ''.
 *   clipSegments(clip) → [[a, b]] relative to the base (the ghost that follows the pointer while pasting).
 * Stored as JSON in localStorage "detailcraft.clipboard" by the page, so another tab can paste it.
 */
import { readModel } from './model.js';
import { t } from './i18n.js';
import { membersOf } from './connections.js';
import { stairOutline } from './transform.js';
import { add3 as add } from './geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)
import { MAX_SPOTS } from './weld-list.js';
import { MAX_EDGE_WELDS } from './edge-weld.js';

export const CLIP_FORMAT = 'detailcraft-clip';
export const CLIP_VERSION = 1;
export const CLIP_KEY = 'detailcraft.clipboard';
const MAX = { hand: 20000, members: 20000, connections: 20000, footings: 5000, stairs: 2000, profiles: 500, bolts: 200000, spotWelds: MAX_SPOTS, edgeWelds: MAX_EDGE_WELDS };
const MAX_PLACED_ON = 50;   // dapped ends, and corbels, that a model keeps (dapped.js, corbel.js)
const TIED = ['bolts', 'spotWelds', 'edgeWelds'];   // FX.1358: lists of their own whose records name the plate they are on
/** The records of those lists that are on one of these members; a list with none is left out. */
const tiedTo = (from, ids) => Object.fromEntries(TIED.map((k) => [k, (from[k] || []).filter((x) => ids.has(x.on))]).filter(([, list]) => list.length));

const copy = (o) => JSON.parse(JSON.stringify(o));

export function copyClip(state, refs, { connections = true } = {}) {
  const want = (kind) => new Set(refs.filter((r) => r && r.kind === kind).map((r) => r.id));
  const mIds = want('member'), fIds = want('footing'), cIds = want('conn'), sIds = want('stair');
  const members = state.members.filter((m) => mIds.has(m.id));
  const footings = state.footings.filter((f) => fIds.has(f.id));
  const stairs = (state.stairs || []).filter((x) => sIds.has(x.id));
  const rIds = want('rc'), rc = (state.rc?.elements || []).filter((x) => rIds.has(x.id));   // MW.1506: concrete members, with the details placed on them
  const bIds = want('rchand'), hand = (state.rc?.placed || []).filter((x) => bIds.has(x.id) || rIds.has(x.host));   // MW.1513
  if (!members.length && !footings.length && !stairs.length && !rc.length && !hand.length) return null;
  const onThem = (list) => (list || []).filter((r) => r.host && rIds.has(r.host.el));
  const dappedEnds = onThem(state.dappedEnds), corbels = onThem(state.corbels);
  const inSet = (c) => membersOf(c).every((id) => mIds.has(id));
  const touches = (c) => membersOf(c).some((id) => mIds.has(id)) || cIds.has(c.id);
  const conns = connections ? state.connections.filter(inSet) : [];
  const leftOut = state.connections.filter((c) => touches(c) && !conns.includes(c)).length;
  const tied = tiedTo(state, mIds), nOf = (k) => tied[k]?.length || 0, makers = new Set([...conns.map((c) => c.id), ...sIds]);
  const spotsLeft = (state.spotWelds || []).filter((w) => w.on?.includes('.') && makers.has(w.on.slice(0, w.on.indexOf('.')))).length;
  const used = new Set([...members.map((m) => m.profile.toUpperCase()), ...stairs.flatMap((x) => ['stringer', 'railSection', 'postSection2', 'balusterBar', 'postSection', 'crossSection'].map((k) => String(x[k] || '').toUpperCase()))]);
  const profiles = state.profiles.filter((p) => used.has(p.name.toUpperCase()));
  const pts = [...members.flatMap((m) => [m.start, m.end]), ...footings.map((f) => [f.x, f.y, f.top]), ...stairs.map((x) => [x.x, x.y, x.z]), ...rc.flatMap(rcPoints), ...hand.flatMap((b) => (b.set ? b.set.path : [b.frame.o]))];
  const base = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])));
  const clip = {
    format: CLIP_FORMAT, version: CLIP_VERSION,
    source: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    from: state.name, base,
    members: copy(members), connections: copy(conns), footings: copy(footings), stairs: copy(stairs), profiles: copy(profiles),
    ...copy(tied),
    ...(rc.length ? { rc: copy(rc), dappedEnds: copy(dappedEnds), corbels: copy(corbels) } : {}),
    ...(hand.length ? { hand: copy(hand) } : {}),
  };
  return { clip, counts: { members: members.length, bolts: nOf('bolts'), welds: nOf('spotWelds') + nOf('edgeWelds'), spotsLeft, connections: conns.length, footings: footings.length, stairs: stairs.length, rc: rc.length, hand: hand.length, leftOut } };
}

/** The corner points of a concrete member (for the clip's base and ghost). */
function rcPoints(e) {
  if (e.kind === 'beam') return [e.a, e.b];
  if (e.kind === 'column') return [[e.x, e.y, e.z0], [e.x, e.y, e.z1]];
  if (e.kind === 'wall') return [[...e.a, e.z0], [...e.b, e.z1]];
  return [[e.x, e.y, e.z]];
}
function moveRc(e, [dx, dy, dz]) {
  if (e.kind === 'beam') return { ...e, a: add(e.a, [dx, dy, dz]), b: add(e.b, [dx, dy, dz]) };
  if (e.kind === 'column') return { ...e, x: e.x + dx, y: e.y + dy, z0: e.z0 + dz, z1: e.z1 + dz };
  if (e.kind === 'wall') return { ...e, a: [e.a[0] + dx, e.a[1] + dy], b: [e.b[0] + dx, e.b[1] + dy], z0: e.z0 + dz, z1: e.z1 + dz };
  return { ...e, x: e.x + dx, y: e.y + dy, z: e.z + dz };
}

export function readClip(obj) {
  let j = obj;
  if (typeof j === 'string') { try { j = JSON.parse(j); } catch { throw new Error(t('clip.err.not-parts')); } }
  if (!j || typeof j !== 'object' || j.format !== CLIP_FORMAT) throw new Error(t('clip.err.not-parts'));
  if (!Number.isInteger(j.version) || j.version < 1) throw new Error(t('clip.err.no-version'));
  if (j.version > CLIP_VERSION) throw new Error(t('clip.err.newer'));
  if (!Array.isArray(j.base) || j.base.length !== 3) throw new Error(t('clip.err.no-base'));
  const base = j.base.map(Number);
  if (base.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e7)) throw new Error(t('clip.err.base'));
  const list = (k) => {
    if (j[k] === undefined) return [];
    if (!Array.isArray(j[k])) throw new Error(t('clip.err.damaged', { what: k }));
    if (j[k].length > MAX[k]) throw new Error(t('clip.err.too-many', { what: k }));
    return j[k];
  };
  // the same field-by-field checks as opening a model file
  const { state, warnings } = readModel({
    format: 'detailcraft', version: 1, name: 'Clipboard', grids: { x: [], y: [] }, levels: [{ name: 'Clipboard', z: 0 }],
    members: list('members'), connections: list('connections'), footings: list('footings'), stairs: list('stairs'), profiles: list('profiles'), seq: 1,
    bolts: list('bolts'), spotWelds: list('spotWelds'), edgeWelds: list('edgeWelds'),
    ...(list('rc').length || list('hand').length ? { rc: { elements: list('rc'), placed: list('hand') }, dappedEnds: list('dappedEnds'), corbels: list('corbels') } : {}),
  });
  const rc = state.rc?.elements || [], hand = state.rc?.placed || [];
  if (!state.members.length && !state.footings.length && !state.stairs.length && !rc.length && !hand.length) throw new Error(t('clip.err.empty'));
  return {
    format: CLIP_FORMAT, version: CLIP_VERSION,
    source: String(j.source ?? '').replace(/[^\w-]/g, '').slice(0, 40),
    from: String(j.from ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80),
    base, members: state.members, connections: state.connections, footings: state.footings, stairs: state.stairs, profiles: state.profiles, warnings,
    ...tiedTo(state, new Set(state.members.map((m) => m.id))),
    ...(rc.length ? { rc, dappedEnds: state.dappedEnds || [], corbels: state.corbels || [] } : {}),
    ...(hand.length ? { hand } : {}),
  };
}

export function pasteInto(tx, clip, offset = [0, 0, 0]) {
  const off = offset.map(Number);
  if (off.length !== 3 || off.some((n) => !Number.isFinite(n))) throw new Error(t('clip.err.offset'));
  if (['spotWelds', 'edgeWelds'].some((k) => clip[k]?.length && (tx.s[k]?.length || 0) + clip[k].length > MAX[k])) throw new Error(t('clip.err.welds', { edge: MAX_EDGE_WELDS, spot: MAX_SPOTS }));   // the model would leave the rest out
  for (const k of ['dappedEnds', 'corbels']) if (clip[k]?.length && (tx.s[k]?.length || 0) + clip[k].length > MAX_PLACED_ON) throw new Error(t('clip.err.placed', { n: MAX_PLACED_ON }));
  let profilesKept = 0;
  for (const p of clip.profiles) {
    if (tx.s.profiles.some((x) => x.name.toUpperCase() === p.name.toUpperCase())) profilesKept++;   // the model's own profile of that name wins
    else tx.addProfile(p);
  }
  const ids = new Map(), refs = [];
  for (const m of clip.members) {
    const id = tx.addMember({ ...m, panel: undefined, start: add(m.start, off), end: add(m.end, off) });
    for (const h of m.holes || []) tx.addHole(id, h);
    for (const c of m.cuts || []) tx.addCut(id, c);
    for (const g of m.preps || []) { try { tx.addPrep(id, g); } catch { /* a preparation that no longer fits is left out */ } }   // FX.1153
    ids.set(m.id, id);
    refs.push({ kind: 'member', id });
  }
  // FX.852: welded-on parts go to the copy of their main part; one copied without it comes in loose
  for (const m of clip.members) if (m.attach && ids.has(m.attach)) tx.setAttach([ids.get(m.id)], ids.get(m.attach), m.weld || 0);
  const tied = tiedTo(clip, ids);
  for (const b of tied.bolts || []) { tx.ensurePhase(b.phase); tx.addBolt({ ...b, on: ids.get(b.on), head: add(b.head, off) }); }
  if (tied.spotWelds) tx.addSpotWelds(tied.spotWelds.map((w) => ({ ...w, on: ids.get(w.on), p: add(w.p, off) })));
  for (const w of tied.edgeWelds || []) tx.addEdgeWeld({ ...w, on: ids.get(w.on) });
  for (const c of clip.connections) {
    if (!membersOf(c).every((m) => ids.has(m))) continue;
    const id = c.type === 'splice' ? tx.addConnection({ type: 'splice', a: ids.get(c.a), aEnd: c.aEnd, b: ids.get(c.b), params: c.params })
      : c.type === 'gusset' ? tx.addConnection({ type: 'gusset', brace: ids.get(c.brace), end: c.end, support: ids.get(c.support), params: c.params })
      : c.type === 'purlin' ? tx.addConnection({ type: 'purlin', purlin: ids.get(c.purlin), support: ids.get(c.support), params: c.params })
      : c.type === 'mitre' ? tx.addConnection({ type: 'mitre', a: ids.get(c.a), aEnd: c.aEnd, b: ids.get(c.b), bEnd: c.bEnd, params: c.params })
      : tx.addConnection({ type: c.type, beam: c.beam ? ids.get(c.beam) : undefined, end: c.end, column: ids.get(c.column), params: c.params });
    refs.push({ kind: 'conn', id });
  }
  for (const f of clip.footings) {
    const { id: _old, ...rest } = f;
    const id = tx.addFooting({ ...rest, x: f.x + off[0], y: f.y + off[1], top: f.top + off[2] });
    refs.push({ kind: 'footing', id });
  }
  for (const x of clip.stairs || []) {
    const { id: _old, ...rest } = x;
    const id = tx.addStair({ ...rest, x: x.x + off[0], y: x.y + off[1], z: x.z + off[2] });
    refs.push({ kind: 'stair', id });
  }
  // MW.1506: concrete members and, with new ids, the dapped ends and corbels placed on them
  const rcIds = new Map();
  for (const e of clip.rc || []) {
    const { id: old, ...rest } = e;
    const id = tx.addRc(moveRc(rest, off));
    rcIds.set(old, id);
    refs.push({ kind: 'rc', id });
  }
  for (const [key, prefix] of [['dappedEnds', 'de'], ['corbels', 'cb']]) {
    for (const r of clip[key] || []) {
      if (!rcIds.has(r.host?.el)) continue;
      const have = tx.s[key] || [];
      let n = 1; while (have.some((x) => x.id === prefix + n)) n++;
      const host = { ...r.host, el: rcIds.get(r.host.el) };
      if (key === 'corbels') host.z += off[2];
      tx.s[key] = [...have, { ...r, id: prefix + n, host }];
    }
  }
  // MW.1513: placed bars and sets
  for (const b of clip.hand || []) {
    const { id: _old, host, ...rest } = b;
    const at = (p) => add(p, off);
    const id = tx.addPlaced({ ...rest, ...(host && rcIds.has(host) ? { host: rcIds.get(host) } : {}), frame: { ...b.frame, o: at(b.frame.o) }, ...(b.set ? { set: { ...b.set, path: b.set.path.map(at) } } : {}) });
    refs.push({ kind: 'rchand', id });
  }
  return { refs, profilesKept };
}

/** Inside model.change, before the members go: a plain delete leaves their bolts and spot welds standing, after Cut they would then be there twice. */
export function cutTied(tx, ids) {
  const { bolts, spotWelds } = tiedTo(tx.s, new Set(ids));
  if (bolts) tx.removeBolts(bolts.map((b) => b.id));
  if (spotWelds) tx.removeSpotWelds(spotWelds.map((w) => w.id));
}

export const spotsLeftText = (counts) => (counts.spotsLeft ? t('clip.spots-left', { n: counts.spotsLeft }) : '');

/** Lines to draw for the ghost: member axes, and each footing's top outline (relative to the base). */
export function clipSegments(clip) {
  const b = clip.base, rel = (p) => [p[0] - b[0], p[1] - b[1], p[2] - b[2]];
  const segs = clip.members.map((m) => [rel(m.start), rel(m.end)]);
  for (const f of clip.footings) {
    const a = (f.rotation || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const pt = (u, v) => rel([f.x + u * c - v * s, f.y + u * s + v * c, f.top]);
    const q = [pt(-f.L / 2, -f.B / 2), pt(f.L / 2, -f.B / 2), pt(f.L / 2, f.B / 2), pt(-f.L / 2, f.B / 2)];
    for (let i = 0; i < 4; i++) segs.push([q[i], q[(i + 1) % 4]]);
  }
  for (const x of clip.stairs || []) segs.push(...stairOutline(x).map(([a, c]) => [rel(a), rel(c)]));
  for (const e of clip.rc || []) { const q = rcPoints(e); if (q.length > 1) segs.push([rel(q[0]), rel(q[1])]); }
  for (const h of clip.hand || []) { const q = h.set ? h.set.path : [h.frame.o, add(h.frame.o, h.frame.x.map((v) => v * (h.dims.A || 500)))]; for (let i = 1; i < q.length; i++) segs.push([rel(q[i - 1]), rel(q[i])]); }
  return segs;
}
