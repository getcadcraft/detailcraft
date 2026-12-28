/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-templates.js — a connection's settings kept under a name (0.14 MW.502). No DOM. Millimeters.
 *
 * A template is { name, type, params }: every number and choice of one connection type (the parameters the type's defaults name; the typed
 * forces of the EN check are not kept). Two lists hold them: the project's (model.state.connTemplates, saved with the file and undoable) and the
 * person's own on this computer (localStorage). Both can be written to and read from a file.
 *
 * Using a template on a joint copies the numbers, then FITS them to the members at that joint: a number that does not fit is changed to the
 * nearest one that does and listed ({ key, from, to }), or, when no value can fit, the joint is skipped and the reason named.
 * Fits are worked out for end plates (plate width against the column flange or the space between flanges, bolt gauge against the flange,
 * the column stiffeners); the other types take the numbers as they are.
 */
import { DEFAULTS_OF, UNWRITTEN, slimParams, GUSSET_TUBE, FLANGE_JOINT, SIGNED_KEYS, maxStiffClip, stiffFull, findJoints } from './connections.js';
import { getProfile } from './profiles.js';

export const TEMPLATE_FORMAT = 'detailcraft-connection-templates';
export const LOCAL_KEY = 'detailcraft.connection-templates';
export const MAX_TEMPLATES = 500, NAME_MAX = 40;
const TOL = 1e-6;
const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const r3 = (v) => Math.round(v * 1000) / 1000;

/** One template (untrusted): its type must be one with defaults; only the parameter names of those defaults are kept, numbers 0–10000. Null if unusable. */
export function cleanTemplate(x) {
  if (!x || typeof x !== 'object' || !Object.hasOwn(DEFAULTS_OF, x.type)) return null;
  const name = text(x.name, NAME_MAX);
  if (!name) return null;
  const base = DEFAULTS_OF[x.type], params = {};
  for (const k of Object.keys(base)) {
    const v = x.params?.[k];
    if (typeof base[k] === 'number') { const n = Number(v); params[k] = v !== undefined && v !== null && v !== '' && Number.isFinite(n) && n >= ((x.type === 'moment' || x.type === 'sheartab') && SIGNED_KEYS.has(k) ? -10000 : 0) && n <= 10000 ? r3(n) : base[k]; }
    else params[k] = text(v === undefined ? base[k] : v, 30) || base[k];
  }
  if (x.type === 'gusset') for (const k of Object.keys(GUSSET_TUBE)) { const v = x.params?.[k]; if (typeof v === 'number' && v >= 0 && v <= 10000) params[k] = r3(v); }   // only when it has them
  if ((x.type === 'endplate' || x.type === 'baseplate') && x.params?.fJoint > 0) for (const k of Object.keys(FLANGE_JOINT)) { const n = Number(x.params[k]); params[k] = n >= 0 && n <= 10000 ? r3(n) : 0; }   // the flanges' groove welds, when it has them
  return { name, type: x.type, params: slimParams(x.type, params) };
}
/** The template a connection makes: every parameter of its type. */
export const templateFromConn = (conn, name) => cleanTemplate({ name, type: conn.type, params: conn.params });
/** A list with `tpl` in it: a template of the same type and name is replaced, else it is added. */
export function withTemplate(list, tpl) {
  const i = list.findIndex((x) => x.type === tpl.type && x.name.toLowerCase() === tpl.name.toLowerCase());
  const out = list.map((x) => ({ ...x, params: { ...x.params } }));
  if (i >= 0) out[i] = { ...tpl, ...(list[i].id ? { id: list[i].id } : {}) }; else out.push({ ...tpl });
  return out.slice(0, MAX_TEMPLATES);
}

/** The file: { format, version, templates: [{ name, type, params }] }. */
export const templateFileText = (list) => JSON.stringify({ format: TEMPLATE_FORMAT, version: 1, templates: list.map(({ name, type, params }) => ({ name, type, params })) }, null, 1);
/** Reads a file (untrusted): { list, dropped }; throws a plain Error when it is not a template file. */
export function readTemplateFile(src, fail = (code) => new Error(code)) {
  let j;
  try { j = JSON.parse(src); } catch { throw fail('json'); }
  if (!j || j.format !== TEMPLATE_FORMAT || !Array.isArray(j.templates)) throw fail('format');
  if (!(Number(j.version) <= 1)) throw fail('version');
  const list = [];
  let dropped = 0;
  for (const x of j.templates.slice(0, MAX_TEMPLATES)) { const c = cleanTemplate(x); if (c) { list.splice(0, list.length, ...withTemplate(list, c)); } else dropped++; }
  return { list, dropped };
}

/** The person's own list on this computer (`storage` is localStorage or a stand-in; a refusing store gives an empty list). */
export function readLocal(storage) {
  try { return readTemplateFile(storage.getItem(LOCAL_KEY) || '', () => new Error('x')).list; } catch { return []; }
}
export function writeLocal(storage, list) {
  try { storage.setItem(LOCAL_KEY, templateFileText(list)); return true; } catch { return false; }
}

/**
 * Fits the numbers of an end plate to its joint. Returns { params, changes: [{ key, from, to, why }], skip } — `skip` is a reason code
 * ('no-room-gauge', 'not-i' …) when no value fits. why is a key for the language file. `state` is the model state.
 */
export function fitEndPlate(state, conn, params, ctx = null) {
  const p = { ...params }, changes = [];
  const by = ctx?.by || new Map(state.members.map((m) => [m.id, m]));   // FX.1102: planUse hands these over, made once for all the joints
  const B = by.get(conn.beam), C = by.get(conn.column);
  if (!B || !C) return { params: p, changes, skip: 'missing' };
  const cp = getProfile(C.profile, state.profiles), bp = getProfile(B.profile, state.profiles);
  if (!cp || !bp || cp.kind !== 'I' || bp.kind !== 'I') return { params: p, changes, skip: 'not-i' };
  const j = ctx ? ctx.joint(conn.beam, conn.end) : findJoints(state).find((x) => x.beam === conn.beam && x.end === conn.end);
  const onWeb = j ? j.face === 'web' : false;
  const set = (key, to, why) => { if (Math.abs(p[key] - to) > TOL) { changes.push({ key, from: p[key], to: r3(to), why }); p[key] = r3(to); } };
  // plate width: not wider than the flange (or than the clear space between the flanges for a joint to the web)
  const wMax = onWeb ? cp.d - 2 * cp.tf - 2 * cp.r : cp.bf;
  if (p.width > wMax + TOL) set('width', wMax, onWeb ? 'tpl.why.width-web' : 'tpl.why.width-flange');
  // bolt gauge: holes inside the flange edge, and clear of the web and its fillets (flange joints only)
  if (!onWeb) {
    const gMax = cp.bf - p.hole, gMin = cp.tw + 2 * cp.r + p.hole;
    if (gMin > gMax + TOL) return { params: p, changes, skip: 'no-room-gauge' };
    if (p.gauge > gMax + TOL) set('gauge', gMax, 'tpl.why.gauge-max');
    else if (p.gauge < gMin - TOL) set('gauge', gMin, 'tpl.why.gauge-min');
  }
  // column stiffeners (flange joints): width out to the flange tip at most, clip within what leaves a land to weld
  // FX.1117: column stiffeners are made for a beam into a column flange only; on a joint to the web the template turns them off (said in the list), not a Problems message
  if (p.cstSides && onWeb) set('cstSides', 0, 'tpl.why.cst-web');
  if (p.cstSides && !onWeb) {
    const L = cp.d - 2 * cp.tf, full = stiffFull(cp);
    if (!(L > 1) || !(full > 1)) return { params: p, changes, skip: 'no-room-stiff' };
    if (p.cstWidth > full + TOL) set('cstWidth', full, 'tpl.why.cst-width');
    const w = p.cstWidth > 0 ? p.cstWidth : full, cMax = maxStiffClip(w, L);
    if (p.cstClip > cMax + TOL) set('cstClip', cMax, 'tpl.why.cst-clip-max');
    else if (p.cstClip > 0 && p.cstClip < cp.r - TOL) set('cstClip', Math.min(cp.r, cMax), 'tpl.why.cst-clip-min');
  }
  return { params: p, changes, skip: null };
}
const FIT = { endplate: fitEndPlate };

/**
 * What using `tpl` on the connections `connIds` would do: { set: [{ id, params, changes }], skipped: [{ id, reason }] }.
 * A connection of another type than the template's is skipped ('type'). Nothing is changed here.
 */
export function planUse(state, tpl, connIds) {
  const set = [], skipped = [];
  // FX.1102: the members and the joints of the model are read once for all the connections (findJoints scans the whole model: once per connection took about 60 s for 1,900 joints)
  let by = null, byEnd = null;
  const ctx = {
    get by() { return by || (by = new Map(state.members.map((m) => [m.id, m]))); },
    joint(beam, end) { if (!byEnd) { byEnd = new Map(); for (const x of findJoints(state)) { const k = x.beam + ':' + x.end; if (!byEnd.has(k)) byEnd.set(k, x); } } return byEnd.get(beam + ':' + end); },
  };
  const byId = new Map(state.connections.map((x) => [x.id, x]));
  for (const id of connIds) {
    const c = byId.get(id);
    if (!c) { skipped.push({ id, reason: 'missing' }); continue; }
    if (c.type !== tpl.type) { skipped.push({ id, reason: 'type' }); continue; }
    const base = { ...c.params };
    for (const k of Object.keys(DEFAULTS_OF[c.type])) if (Object.hasOwn(tpl.params, k)) base[k] = tpl.params[k];
    if (c.type === 'gusset') for (const [k, d] of Object.entries(GUSSET_TUBE)) if (Object.hasOwn(tpl.params, k)) base[k] = tpl.params[k]; else if (Object.hasOwn(base, k)) base[k] = d;   // a template without them is a gusset that does not use them
    for (const k of UNWRITTEN[c.type] || []) if (!Object.hasOwn(tpl.params, k) && Object.hasOwn(base, k)) base[k] = DEFAULTS_OF[c.type][k];   // a template without them means their defaults
    for (const k of Object.keys(FLANGE_JOINT)) if (Object.hasOwn(tpl.params, k)) base[k] = tpl.params[k]; else if (Object.hasOwn(base, k)) base[k] = 0;
    const fit = FIT[c.type] ? FIT[c.type](state, c, base, ctx) : { params: base, changes: [], skip: null };
    if (fit.skip) skipped.push({ id, reason: fit.skip }); else set.push({ id, params: fit.params, changes: fit.changes });
  }
  return { set, skipped };
}
