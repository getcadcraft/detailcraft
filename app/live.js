/* SPDX-License-Identifier: Apache-2.0 */
/**
 * live.js — DetailCraft's Studio Live adapter (0.5 LV.22, session live-apps; spec docs/STUDIO-LIVE-SPEC.md § 4, keys and
 * `touched` rules docs/LIVE-PROTOCOL.md § 6). DOM-free: tools/live-apps-test/test-state-apps-live.mjs drives it in Node
 * with DetailCraft's own Model (model.js) against the real session server.
 *
 *   const live = createLive(() => model)   → the adapter (spec § 4);  live.bind(client) / live.unbind()
 *   createLiveAdapter({ host })            → Studio's entry point, for window.detailcraft
 *
 * The model is DetailCraft's state (members, connections, footings, stairs, bolts, profiles, issues, grids, levels,
 * phases…). Every edit is one model.change() with a copy before it; the ops are the difference, through the state core:
 * members, connections, footings, stairs, bolts and issues merge per item and field; profiles per name; grids, levels and
 * phases as values (the later one wins). A connection names the members it joins (reads), so one made on a member someone
 * deleted is refused. Built geometry, marks and the schedule are never sent: every window works them out. Ids: each
 * person's new objects number from their own range (client c: c × 1e6 + n); `seq` is personal.
 */

import { pack, unpack, joinPageInvite } from './live-client.js';
import { stateCore, messages, canonical } from './live-state.js';
import { t } from './i18n.js';
import { pngSize } from './areaclip.js';
import { idsHash } from './ids/record.js';
import { attachPresence, threeView, pointsBox } from './live-presence.js';
import { threeFollow } from './live-follow.js';   // 0.9 ED.1: follow a view (the camera)
import { cleanCustom } from './profiles.js';
import { lostProfiles, oneEach } from './profile-edit.js';

export const SCHEMA = 1;
export const ID_BLOCK = 1e6;
const CORE = stateCore({
  lists: { members: 'id', 'members/*/holes': 'id', 'members/*/cuts': 'id', connections: 'id', footings: 'id', stairs: 'id', bolts: 'id', profiles: 'name', issues: 'guid', spotWelds: 'id', edgeWelds: 'id', keptMarks: 'id', dimEdits: 'id', sheetNotes: 'id' },
  personal: ['seq'],
  depth: 2,
  // a connection, bolt group or stair names the members it is made on: they must still be there (a kept mark or a drawing's note outlives its parts)
  refs: (op) => { const out = new Set(); const walk = (v) => { if (typeof v === 'string' && /^m\d+$/.test(v)) out.add('e:members/#' + v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; if (op.path[0] !== 'members' && op.path[0] !== 'keptMarks' && op.path[0] !== 'sheetNotes') walk(op.v); return [...out]; },
});

/** Lists a model has only when there is something in them (model.js). They are compared as empty ones, so the first weld or kept mark goes out as one
 *  record and not as the whole list, and two people who each add the first keep both; an emptied one is taken off again, as the model does. */
const OPTIONAL = ['spotWelds', 'keptMarks', 'sheetNotes'];
const whole = (s) => ({ ...s, ...Object.fromEntries(OPTIONAL.map((k) => [k, s[k] || []])) });
const diffOf = (a, b) => CORE.diff(whole(a), whole(b));
const applyTo = (s, ops) => { CORE.apply(s, ops); for (const k of OPTIONAL) if (s[k] && !s[k].length) delete s[k]; return s; };

/** What a save writes into the drawing details: when, by whom and how many times, and their first date when they have none (shell-mount.js beforeSave). The next edit takes it
 *  along to the others, but it is no part of what that edit changed: two people who have both saved did not change the same thing, and an undo leaves it as it is. */
const STAMPS = new Set(['created', 'modified', 'modifiedBy', 'revision']);
const isStamp = (op) => op?.o === 'put' && op.path?.length === 2 && op.path[0] === 'docinfo' && STAMPS.has(op.path[1]);
const unstamped = (ops) => ops.filter((op) => !isStamp(op));

/** Every id in the model, whatever it is of (members, holes, pictures, plant steel, concrete …): a letter and a number. */
function eachId(v, see) {
  if (Array.isArray(v)) v.forEach((x) => eachId(x, see));
  else if (v && typeof v === 'object') { if (typeof v.id === 'string' && /^[a-z]\d+$/.test(v.id)) see(v.id); for (const k in v) if (typeof v[k] === 'object') eachId(v[k], see); }
}
CORE.touched = oneEach(CORE.touched);   // two people who change one of the model's own profiles at once (profile-edit.js)

/** Texts the state only names by hash (the pictures' PNGs, the IDS): how much of them goes along with one edit (1 MB at most, its own words taken off) and with a snapshot (one frame). */
const STEP_TEXT = 600 * 1024, SNAPSHOT_TEXT = 12 * 1024 * 1024;

/** An edit that comes from others names a place in the model, never an object's own machinery (live-state.js walks the path as it is). */
const NAMES = new Set(['__proto__', 'constructor', 'prototype']);
const pathOk = (op) => op?.o === 'g' || (Array.isArray(op?.path) && op.path.length > 0 && op.path.every((s) => typeof s === 'string' && s !== '' && !NAMES.has(s)));

export function createLive(getModel) {
  let client = null, g = 0, queued = false, bound = null;
  const M = () => bound || getModel();   // from bind on, the model the session was started on: what comes in late never reaches a file opened since
  const num = (s) => +String(s).replace(/^\D+/, '');
  function claimIds() {
    if (!client || !client.c) return;
    const s = M().state, lo = client.c * ID_BLOCK, hi = lo + ID_BLOCK;
    let next = lo + 1;
    const see = (id) => { const n = num(id); if (n > lo && n < hi && n >= next) next = n + 1; };
    eachId(s, see);
    s.seq = Math.max(next, s.seq > lo && s.seq < hi ? s.seq : 0);
    adopt(['k:seq']);
  }
  function releaseIds() {
    const s = M().state;
    let top = s.seq || 1;
    eachId(s, (id) => { top = Math.max(top, num(id) + 1 || 0); });
    s.seq = top;
    adopt(['k:seq']);
  }
  // 0.11 (live-fix-11): the model keeps its undo history as chunks (lib/history ChunkHistory, model.h); an edit that reaches the state
  // from outside a step (others' ops, the client's own undo, a claimed counter) is adopted into that table without a step, or the
  // next local step is cut against a stale table (its `before` names chunks that are gone, and others' edits look like this person's)
  const adopt = (keys) => { const m = M(); if (m.h && typeof m.h.sync === 'function') m.h.sync(m.state, keys ? { keys } : {}); };
  const changed = () => { const m = M(); m.version++; if (!queued) { queued = true; Promise.resolve().then(() => { queued = false; M().emit('change'); }); } };
  /** The pictures' PNGs and the IDS text that `ops` (or, without ops, the whole state) name, up to `max` characters in all. */
  function textsOf(max, ops = null) {
    const m = M(), said = ops && JSON.stringify(ops.map((o) => o.v ?? null)), out = [];
    let left = max - (said ? said.length : 0);
    const take = (h, store) => { const text = h && (!said || said.includes(h)) ? store?.get(h) : null; if (text && text.length <= left && !out.includes(text)) { out.push(text); left -= text.length; } };
    take(m.state.ids?.hash, m.idsTexts);
    for (const p of m.state.pictures || []) take(p.hash, m.pictureSrcs);
    return out;
  }
  /** Keeps the texts that came with an edit or a snapshot, when the state names them. */
  function keepTexts(list) {
    if (!Array.isArray(list)) return;
    const m = M();
    for (const text of list.slice(0, 60)) {
      if (typeof text !== 'string' || text.length > 8e6) continue;
      const h = idsHash(text);
      if ((m.state.pictures || []).some((p) => p.hash === h)) { if (pngSize(text)) m.pictureSrcs?.put(text); } else if (m.state.ids?.hash === h) m.idsTexts?.put(text);
    }
  }
  const live = {
    app: 'detailcraft', schema: SCHEMA,
    get client() { return client; },
    onLocalChange(cb) { live.report = cb; if (!client) bound = null; },   // a new session starts on the model open now, not on the last one's
    apply(ops) { const good = ops.filter(pathOk); applyTo(M().state, good); for (const op of good) if (op.o === 'g') keepTexts(op.texts); adopt(); changed(); },
    invert(ops) { return CORE.invert(M().state, unstamped(ops)); },
    /** An edit always names something: one that only takes a save along, or its undo (`stamps` on the mark), reads the details. */
    touched(ops) { const out = CORE.touched(unstamped(ops)); return out.length || !ops.some((op) => isStamp(op) || op.stamps) ? out : [{ k: 'meta:docinfo', m: 'r' }]; },
    /** EG.41 (studio_PART_2; the adapter line from detail_PART_3): where a step landed. A DetailCraft model is one place, so the sheet is always ''
     *  (the model); the area is the plan extent (x, y in mm) of every member, footing, stair, connection or bolt group an op adds, changes or removes
     *  (an item that is gone, or a connection whose members are, is looked up as it is now; one that cannot be found is unbounded). A step with
     *  nothing in space (name, levels, settings, phases) has no area: under an area scope it is refused, never let through. */
    where(ops) {
      const st = M().state, box = [Infinity, Infinity, -Infinity, -Infinity];
      let any = false, unbounded = false;
      const grow = (x, y) => { if (!Number.isFinite(x) || !Number.isFinite(y)) return; if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; any = true; };
      const byId = (list, id) => (st[list] || []).find((x) => x && x.id === id);
      const member = (m) => { if (Array.isArray(m.start)) grow(m.start[0], m.start[1]); if (Array.isArray(m.end)) grow(m.end[0], m.end[1]); };
      const names = (v, out, depth = 0) => { if (depth > 5) return out; if (typeof v === 'string' && /^m\d+$/.test(v)) out.add(v); else if (Array.isArray(v)) v.forEach((x) => names(x, out, depth + 1)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => names(x, out, depth + 1)); return out; };
      const item = (list, v) => {
        if (list === 'members') member(v);
        else if (list === 'footings') { const r = Math.max(+v.L || 0, +v.B || 0) / 2; grow(v.x - r, v.y - r); grow(v.x + r, v.y + r); }
        else if (list === 'stairs') grow(v.x, v.y);
        else { let found = false; for (const id of names({ ...v, id: undefined }, new Set())) { const m = byId('members', id); if (m) { member(m); found = true; } } if (!found && !(Number.isFinite(v.x) && Number.isFinite(v.y))) unbounded = true; else if (Number.isFinite(v.x)) grow(v.x, v.y); }
      };
      for (const op of ops || []) {
        if (!op || !Array.isArray(op.path) || op.o === 'g') continue;
        const list = op.path[0];
        if (!['members', 'connections', 'footings', 'stairs', 'bolts'].includes(list)) continue;
        const hash = op.path.find((x) => typeof x === 'string' && x[0] === '#');
        const id = hash ? hash.slice(1) : op.id;
        if (op.v !== undefined && (op.o === 'add' || op.o === 'atom' && !hash) && op.v && typeof op.v === 'object') { item(list, op.v); continue; }
        const cur = id !== undefined ? byId(list, String(id)) : null;
        if (cur) item(list, cur); else unbounded = true;
      }
      if (!any) return unbounded ? { sheet: '', box: null } : null;
      return { sheet: '', box: unbounded ? null : [box[0], box[1], box[2], box[3]], cur: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] };
    },
    sheetLabel() { return t('live.where.model'); },
    /** The host's checks: every member a connection, bolt group or stair names is in the model once the edit is in, and so is every profile the edit
     *  leaves in use (one person removes or renames a profile while another places a member with it); a profile two people changed at once can still be made. */
    validate(ops) {
      if (!Array.isArray(ops) || !ops.every(pathOk)) return 'invalid';
      let s;
      try { s = CORE.apply(JSON.parse(JSON.stringify(M().state)), ops); } catch { return 'invalid'; }
      const ids = new Set((s.members || []).map((m) => m.id));
      const bad = (v) => (typeof v === 'string' && /^m\d+$/.test(v) ? !ids.has(v) : Array.isArray(v) ? v.some(bad) : v && typeof v === 'object' ? Object.values(v).some(bad) : false);
      for (const k of ['connections', 'bolts', 'stairs', 'footings']) for (const x of s[k] || []) if (bad({ ...x, id: undefined })) return 'invalid';
      if (ops.some((op) => op.path?.[0] === 'profiles') && !(s.profiles || []).every((p) => cleanCustom(p, { saved: true }).ok)) return 'invalid';
      if (ops.some((op) => ['profiles', 'members', 'stairs', 'plant'].includes(op.path?.[0]))) { const before = lostProfiles(M().state); for (const name of lostProfiles(s)) if (!before.has(name)) return 'invalid'; }
      return null;
    },
    /** `lean`: without the pictures' PNGs and the IDS text (a class room's copy has a small limit). An older window reads only `state`. */
    snapshot({ lean = false } = {}) { const texts = lean ? [] : textsOf(SNAPSHOT_TEXT); return pack({ v: SCHEMA, state: JSON.stringify(M().state), ...(texts.length ? { texts } : {}) }); },
    load(bytes) {
      const x = unpack(bytes);
      if (!x || x.v !== SCHEMA || typeof x.state !== 'string') throw new Error('live snapshot: unknown format');   // i18n-ignore (protocol)
      const m = M(), seq = m.state.seq;
      m.state = Object.assign(JSON.parse(x.state), { seq });
      keepTexts(x.texts);
      m.undoStack = []; m.redoStack = [];
      claimIds();
      m.version++; m.emit('load');
    },
    hash() { const s = JSON.parse(JSON.stringify(M().state)); delete s.seq; return canonical(s); },
    bind(c) {
      client = c;
      const m = bound = getModel();
      m.undoStack = []; m.redoStack = [];
      claimIds(); adopt();   // what was put in outside an edit before the session (the details of a new model) is in every window's copy: it is no part of the first edit here
      c.on('welcome', () => claimIds());
      const orig = { change: m.change, undo: m.undo, redo: m.redo };
      m.change = function (label, fn) {
        const n = m.undoStack.length, top0 = m.undoStack[n - 1];
        const r = orig.change.call(m, label, fn);
        const top = m.undoStack[m.undoStack.length - 1];
        if (client && top && top !== top0 && !top.live) {
          top.live = true;
          const a = JSON.parse(top.before), b = m.state;
          const ops = diffOf(a, b), back = unstamped(diffOf(b, a));
          if (ops.length) { const mark = { o: 'g', g: 's' + (++g), ...(back.length ? {} : { stamps: 1 }) }, texts = textsOf(STEP_TEXT, ops); client.localChange({ label: label || '', ops: [{ ...mark, ...(texts.length ? { texts } : {}) }, ...ops], inverse: [mark, ...back] }); }
        }
        return r;
      };
      const topLabel = (st) => (st.length ? st[st.length - 1].label || '' : '');
      m.undo = () => { const l = topLabel(client.undoStack); if (!client.undo()) return null; m.emit('undo'); return l; };
      m.redo = () => { const l = topLabel(client.redoStack); if (!client.redo()) return null; m.emit('redo'); return l; };
      Object.defineProperty(m, 'canUndo', { configurable: true, get: () => !!client && (client.canUndo() || client.pending.some((p) => p.kind === 'do')) });
      Object.defineProperty(m, 'canRedo', { configurable: true, get: () => !!client && client.canRedo() });
      live.restore = () => { for (const k of ['change', 'undo', 'redo', 'canUndo', 'canRedo']) delete m[k]; };
      return live;
    },
    unbind() { live.restore?.(); releaseIds(); const m = M(); m.undoStack = []; m.redoStack = []; client = null; },
    afterApply() { if (!queued) { queued = true; Promise.resolve().then(() => { queued = false; M().emit('change'); }); } },
  };
  return live;
}

/** Studio's entry point: the adapter for the model open in this window (window.detailcraft), or null. */
export function createLiveAdapter({ host } = {}) {
  const app = globalThis.detailcraft;
  if (!app || !app.model) return null;
  const a = createLive(() => app.model);
  const lv = host && host.live;
  if (lv && lv.on) {
    let offs = [];
    const say = (m) => { try { app.print && app.print(m); } catch { /* no message line */ } };
    const off = lv.on((c) => {
      if (c && c.adapter === a) { a.bind(c); offs = messages(c, say); offs.push(attachPresence(c, a, presenceView(app), { t })); app.live = a; }
      else if (!c && a.client) { offs.forEach((f) => f()); a.unbind(); app.live = null; off(); }
    });
  }
  return a;
}

/**
 * Where DetailCraft's pointer is and where others' go (0.9 SU.1112, live-presence.js): model millimetres, the point on the
 * part under the pointer (else the plane through the view's centre); selections as boxes round each part's points.
 */
export function presenceView(app) {
  const v = () => app.view;
  const tv = threeView({
    camera: () => v() && v().camera, scale: 0.001,
    target: () => { const c = v() && v().controls && v().controls.target; return c ? [c.x, c.y, c.z] : null; },
    hit: (x, y, w, h) => { const r = v() && v().pickRef ? v().pickRef({ x, y, w, h }) : null; return r && r.point ? r.point : null; },
  });
  const boxOf = (m, r) => {
    if (!r) return null;
    if (r.kind === 'member') { const x = m.member(r.id); return x ? pointsBox({ s: x.start, e: x.end }) : null; }
    if (r.kind === 'conn') { const x = m.connection(r.id); return x ? pointsBox([x.a, x.b, x.support, x.brace, x.purlin, x.beam, x.column].filter(Boolean).map((id) => { const q = m.member(id); return q ? [q.start, q.end] : null; })) : null; }
    const x = r.kind === 'footing' ? m.footing(r.id) : r.kind === 'stair' ? m.stair(r.id) : null;
    return x ? pointsBox(x) : null;
  };
  return {
    get el() { return v() && v().canvas; },
    toModel: tv.toModel, toScreen: tv.toScreen,
    ...threeFollow({ camera: () => v() && v().camera, controls: () => v() && v().controls, scale: 0.001, render: () => { const x = v(); if (x && x.render) x.render(); } }),   // 0.9 ED.1
    selection: () => { const m = app.model; return (app.selected || []).slice(0, 64).map((r) => boxOf(m, r)).filter(Boolean); },
    hidden: () => { const c = v() && v().canvas; return !c || !c.isConnected || c.offsetParent === null; },
  };
}
/** A browser opening a link with #live=<code> (a page a host serves on the LAN) or ?live=<ROOM>#<secret> joins. */
export async function joinFromPage(app, fileHost, w = globalThis) {
  return joinPageInvite(app, fileHost, w, createLiveAdapter, () => t('live.guest'));
}
