/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-detail.js — DetailCraft's thin adapter over cc-rc (./rc/, a byte-identical copy of lib/rc by `node tools/rc/sync.mjs detailcraft`;
 * 0.9 RC.1, session rc-09): reinforced concrete beams, columns, slabs and walls with their bars, imported loose bars, the checks as shared
 * Problems (source `detailcraft.rebar`), and the bending schedule over the whole structure. No DOM: tools/rc/test.mjs runs it in Node.
 *
 *   cleanRc(j, uid)           → state.rc | null      the file's `rc` (untrusted): { settings, elements: [{ id, phase, …element }], loose: [{ id, …bar }] }
 *   rcBuild(state)            → { items: [{ el, res, checks }], loose: { groups, byGroup }, schedule: { rows, byElement }, byId, labels }
 *   mergeSchedule(foot, rc)   → the schedule detailcraft.js keeps: footing rows then the structure's rows (one table, one CSV, one total)
 *   rcProblems(rb, labelOf)   → [problem]                                  the checks that fail (and supports nobody gave), shared shape
 *   checkText(c)              → the check in words (rc.chk.<code>)
 *   barOf(name)               → a bar of rebar.js, or a size read from a file (Ø<d>)
 *   rcAnchor(state, ref)      → [x, y, z] where a ⚠ marker sits
 *   mergeInto(obj, patch)     → a deep merge (objects only; arrays and values replace)
 * State `rc` is optional (an older build drops the key; same file version 2), so every older model opens unchanged.
 */
import { BARS } from './rebar.js';
import { cleanElement, cleanSettings, elementBars, checkElement, bodyOf, beamFrame, columnFrame, SETTINGS_DEFAULTS, DEFAULTS, KINDS } from './rc/elements.js';
import { placedOf, placedChecks } from './placed-rc.js';   // MW.1506: dapped ends and corbels placed on members
import { rcSchedule } from './rc/schedule.js';
import { cleanSheetType, assignMarks, meshList } from './rc/mesh.js';
import { cleanLoose, classify, bendKey } from './rc/loose.js';
import { cleanPlaced, placedGroups, formOf, bendOf, MAX_PLACED } from './rc/handbars.js';   // MW.1513: bars placed by hand
import { outDims, centerLength } from './rc/bars.js';
import { tw } from './curved-words.js';   // MW.1645
import { t } from './i18n.js';

export { SETTINGS_DEFAULTS, DEFAULTS, KINDS, cleanSettings as cleanSettingsRc };
export const MAX_ELEMENTS = 5000, MAX_LOOSE = 200000;

const custom = new Map();
/** A bar of the table, or one read from a file at a size the table does not have (named by its diameter). */
export function barOf(name) {
  if (BARS.has(name)) return BARS.get(name);
  const m = /^Ø(\d+(?:\.\d+)?)$/.exec(String(name || ''));
  if (!m) return null;
  if (!custom.has(name)) {
    const db = Number(m[1]), area = Math.PI * db * db / 4;
    custom.set(name, Object.freeze({ name, num: db, db, area, mass: area * 7850 * 1e-6, bendD: 4 * db, set: 'other', markPre: 'D' + Math.round(db), metric: name }));
  }
  return custom.get(name);
}
/** The bar map the engine reads (the table, plus any file sizes in use). */
const barsMap = { get: (n) => barOf(n), has: (n) => !!barOf(n), values: () => BARS.values() };

export function mergeInto(obj, patch) {
  const out = Array.isArray(obj) ? obj.slice() : { ...(obj || {}) };
  for (const [k, v] of Object.entries(patch || {})) out[k] = v && typeof v === 'object' && !Array.isArray(v) && obj && typeof obj[k] === 'object' && !Array.isArray(obj[k]) ? mergeInto(obj[k], v) : v;
  return out;
}

/** The words of an element's refusal (rc.err.<code>); `box`: the key of the box a number was typed in. */
export const errText = (r) => t('rc.err.' + r.code, r.vars?.box ? { ...r.vars, name: t(r.vars.box) } : r.vars || {});

/** One element, checked (throws the refusal in words). */
export function cleanOne(e) { const r = cleanElement(e, barsMap); if (!r.ok) throw new Error(errText(r)); return r.element; }

export function cleanRc(j, uid = (id, p) => id || p + '1') {
  if (!j || typeof j !== 'object') return null;
  const out = { settings: cleanSettings(j.settings), elements: [], loose: [] };
  const warnings = [];
  const mt = cleanMeshTypes(j.meshTypes);   // MW.407: saved mesh sheet types (kept with the structure; a file from before has none)
  if (mt.length) out.meshTypes = mt;
  for (const e of (Array.isArray(j.elements) ? j.elements : []).slice(0, MAX_ELEMENTS)) {
    const r = cleanElement(e, barsMap);
    if (!r.ok) { warnings.push(errText(r)); continue; }
    const ph = Number(e.phase);
    out.elements.push({ id: uid(e.id, 'r'), phase: Number.isInteger(ph) && ph >= 1 && ph <= 999 ? ph : 1, ...r.element });
  }
  // MW.1513: bars placed by hand and sets along a path (only a file that has them gets the key)
  const hand = [];
  let badHand = 0;
  for (const b of (Array.isArray(j.placed) ? j.placed : []).slice(0, MAX_PLACED)) {
    const r = cleanPlaced(b, BARS);
    if (!r.ok) { badHand++; continue; }
    const ph = Number(b.phase);
    hand.push({ id: uid(b.id, 'b'), phase: Number.isInteger(ph) && ph >= 1 && ph <= 999 ? ph : 1, ...r.rec });
  }
  if (hand.length) out.placed = hand;
  if (badHand) warnings.push(t('rc.warn.hand-dropped', { n: badHand }));
  let dropped = 0;
  for (const b of (Array.isArray(j.loose) ? j.loose : []).slice(0, MAX_LOOSE)) {
    const c = cleanLoose(b, BARS);
    if (!c) { dropped++; continue; }
    if (!c.bar) c.bar = 'Ø' + Math.round(c.db * 10) / 10;
    out.loose.push({ id: uid(b.id, 'x'), ...c });
  }
  if (dropped) warnings.push(t('rc.warn.loose-dropped', { n: dropped }));
  out.warnings = warnings;
  return out.elements.length || out.loose.length || out.placed || j.settings || mt.length ? out : null;
}

/** The saved sheet types of a file: named, each cleaned, no repeated name, at most 100. */
export function cleanMeshTypes(list) {
  const out = [], seen = new Set();
  for (const x of (Array.isArray(list) ? list : []).slice(0, 100)) {
    const r = cleanSheetType(x);
    if (!r.ok || !r.type.name || seen.has(r.type.name)) continue;
    seen.add(r.type.name); out.push(r.type);
  }
  return out;
}

/** Element labels: its name, else "Concrete beam 2" (numbered per kind in the model's order). */
export function rcLabels(rc) {
  const n = {}, out = new Map();
  for (const el of rc?.elements || []) { n[el.kind] = (n[el.kind] || 0) + 1; out.set(el.id, el.name || t('rc.label', { kind: t('rc.kind.' + el.kind), n: n[el.kind] })); }
  return out;
}

/** What a bar does, in words, for the schedule's "used for" column. */
export function roleText(el, g) {
  const base = g.role.replace(/:.*$/, '');
  // MW.1645: a corner radius of its own and a bar out of plane are said in words
  const curve = (g.radii ? ', ' + tw('rc.role.radius', { r: [...new Set(g.radii)].join(' / ') }) : '') + (g.space ? ', ' + tw('rc.role.space') : '');
  if (el.kind === 'placed') return t(g.set ? 'rc.role.hand-set' : 'rc.role.hand') + curve;
  if (el.kind === 'loose') return (g.hostName ? t('rc.role.loose-in', { host: g.hostName }) : t('rc.role.loose')) + curve + (g.bends ? ': ' + g.bends : '');
  return t('rc.role.' + base) + ' (' + t('rc.kind.' + el.kind).toLowerCase() + ')';
}

/** The bends of a bar with no standard shape, as the schedule shows them: "45° / −45°" (− = back the other way), "90° ∠30°" (its plane turned 30°). */
function bendText(pts) {
  let way = 1;
  return bendKey(pts).map(({ a, d }) => { if (d === 180) way = -way; return (way < 0 ? '−' : '') + a + '°' + (d && d !== 180 ? ' ∠' + String(d).replace('-', '−') + '°' : ''); }).join(' / ');
}
/** Loose bars as groups (identical bars of one host together), for the schedule, the view and the IFC writer. */
export function looseGroups(list) {
  const groups = [], byKey = new Map();
  for (const b of list || []) {
    const bar = barOf(b.bar);
    if (!bar) continue;
    const shape = classify(b.pts);
    const rc = b.radii || b.rc;   // MW.1645: a corner radius of its own
    const dims = outDims(shape === 'T' || shape === 'T90' || shape === 'K' || shape === 'S' || shape === 'L' || shape === 'U' ? shape : 'K', b.pts, bar, b.rc);
    const length = centerLength(b.pts, rc);
    const form = shape === 'K' ? formOf(b.pts, rc, b.radii ? bendOf({ shape: 'K' }, bar) : b.rc) : null;
    const bends = shape === 'K' ? bendText(b.pts) : '';
    const key = [b.bar, shape, bends, b.mark || '', b.host?.guid || '', ...Object.values(dims).map((v) => Math.round(v)), Math.round(length), form?.key || ''].join('|');
    let g = byKey.get(key);
    if (!g) { g = { role: 'loose', bar: b.bar, shape, bends, dims, length, rc, ...(form ? { radii: form.radii, space: form.space, form: form.key } : {}), polys: [], ids: [], count: 0, mark: b.mark || '', hostName: b.host?.name || '', host: b.host || null }; byKey.set(key, g); groups.push(g); }
    g.polys.push(b.pts); g.ids.push(b.id); g.count++;
  }
  return groups;
}

export function rcBuild(state) {
  const rc = state.rc || null;
  const settings = rc ? rc.settings : cleanSettings({});
  const elements = rc?.elements || [];
  const placed = placedOf(state);
  const ctx = { bars: barsMap, settings, elements, footings: state.footings || [], placed };
  const items = [], byId = new Map();
  for (const el of elements) {
    let res, checks;
    try { res = elementBars(el, ctx); checks = checkElement(el, res, ctx); }
    catch (e) { res = { groups: [], laps: [], anchors: [], body: bodyOf(el, placed.get(el.id)), info: {} }; checks = [{ id: 'build', code: 'build', clause: '', status: 'fail', severity: 'error', vars: { why: String(e.message || e).slice(0, 80) } }]; }
    const it = { el, res, checks };
    items.push(it); byId.set(el.id, it);
  }
  const seats = placedChecks(items, placed, barsMap, { beamFrame, columnFrame });
  const loose = looseGroups(rc?.loose || []);
  const hand = placedGroups(rc?.placed || [], BARS, settings);   // MW.1513; MW.1514: lapped bars as their pieces
  // mesh sheets: marked over the whole structure, one list (MW.407)
  const meshLaids = items.flatMap((i) => i.res.info?.mesh || []);
  assignMarks(meshLaids);
  const mesh = { ...meshList(meshLaids), laids: meshLaids };
  const schedule = rcSchedule([...items.map((i) => ({ el: i.el, groups: i.res.groups })), ...(hand.length ? [{ el: { id: 'placed', kind: 'placed' }, groups: hand }] : []), ...(loose.length ? [{ el: { id: 'loose', kind: 'loose' }, groups: loose }] : [])], { bars: barsMap, barOf, roleLabel: roleText });
  return { items, loose, hand, schedule, byId, settings, mesh, placed, seats, labels: rcLabels(rc) };
}

/** The mesh list as a table (header, rows, total) for the tab and the CSV: sizes in mm, areas in m², weight in kg. */
export function meshTable(mesh) {
  const m2 = (v) => Math.round(v / 1e4) / 100, kg = (v) => Math.round(v * 100) / 100;
  const head = ['rc.mesh.col.mark', 'rc.mesh.col.kind', 'rc.mesh.col.length', 'rc.mesh.col.width', 'rc.mesh.col.count', 'rc.mesh.col.wl', 'rc.mesh.col.wc', 'rc.mesh.col.laid', 'rc.mesh.col.bought', 'rc.mesh.col.kg'].map((k) => t(k));
  const rows = mesh.rows.map((r) => [r.mark, t(r.full ? 'rc.mesh.kind.full' : 'rc.mesh.kind.cut'), Math.round(r.length), Math.round(r.width), r.count, r.nL, r.nC, m2(r.areaLaid), m2(r.areaBought), kg(r.weight)]);
  const T = mesh.totals;
  return [head, ...rows, [t('rc.mesh.col.total'), '', '', '', T.count, '', '', m2(T.areaLaid), m2(T.areaBought), kg(T.weight)]];
}

export function mergeSchedule(foot, rcs) {
  return { rows: [...foot.rows, ...rcs.schedule.rows], byFooting: foot.byFooting, byElement: rcs.schedule.byElement, fittings: rcs.schedule.fittings, footRows: foot.rows, rcRows: rcs.schedule.rows };
}

const r1 = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);
/** A check in words. */
export function checkText(c) {
  const rnd = c.req?.unit === 'pct' ? (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v) : r1;   // 0.17 % against 0.18 % must not read as 0.2 and 0.2
  const vars = { ...c.vars, clause: c.clause, found: rnd(c.found?.value), req: rnd(c.req?.value), unit: c.req?.unit === 'pct' ? '%' : c.req?.unit || '' };
  if (vars.role) vars.role = t('rc.role.' + String(vars.role).replace(/:.*$/, '').replace(/^(f[12])-u$/, '$1-h'));
  if (vars.end !== undefined) vars.end = t(vars.end ? 'rc.end.end' : 'rc.end.start');
  if (vars.zone) vars.zone = t('rc.zone.' + vars.zone);
  if (vars.exposure) vars.exposure = t('rc.exposure.' + vars.exposure);
  if (vars.from) vars.from = t('rc.from.' + vars.from);
  if (vars.dir) vars.dir = vars.dir.toUpperCase();
  if (vars.kind) vars.kind = t('rc.lapkind.' + vars.kind);
  if (vars.layer && /^(bottom|top|near|far)$/.test(vars.layer)) vars.layer = t('rc.mesh.layer.' + vars.layer);
  return t('rc.chk.' + c.code, vars);
}
/** The checks the Problems panel shows: failures, and anchorage that is not checked (the support is not known, or a Canadian hook). */
export function rcProblems(rb, labelOf = (id) => rb.labels.get(id) || id) {
  const out = [];
  for (const { el, checks } of rb.items) {
    const label = labelOf(el.id);
    for (const c of checks) {
      if (c.status === 'ok' || (c.status === 'note' && c.code !== 'anchor-unknown' && c.code !== 'anchor-csa')) continue;
      out.push({
        id: 'rc:' + el.id + ':' + c.id, code: 'rc.' + c.code, severity: c.status === 'note' ? 'note' : c.severity,
        msg: { key: 'rc.chk.' + c.code, vars: Object.fromEntries(Object.entries(c.vars || {}).filter(([, v]) => typeof v === 'number' || (typeof v === 'string' && v.length < 60))) },
        text: label + ': ' + checkText(c) + (c.clause ? ' (' + c.clause + ')' : ''),
        about: [{ kind: 'rc', id: el.id, label }], source: { kind: 'check', name: 'detailcraft.rebar' }, clause: c.clause,
        ...(c.req ? { req: c.req } : {}), ...(c.found ? { found: c.found } : {}),
      });
    }
  }
  return out;
}

export function rcAnchor(state, ref) {
  if (!ref || !state?.rc) return null;
  if (ref.kind === 'rcbar') { const b = state.rc.loose.find((x) => x.id === ref.id); return b ? b.pts[Math.floor(b.pts.length / 2)].slice() : null; }
  if (ref.kind === 'rchand') { const b = state.rc.placed?.find((x) => x.id === ref.id); return b ? (b.set ? b.set.path[0] : b.frame.o).slice() : null; }
  if (ref.kind !== 'rc') return null;
  const el = state.rc.elements.find((x) => x.id === ref.id);
  if (!el) return null;
  const B = bodyOf(el), [a, b, c] = B.size;
  return [0, 1, 2].map((i) => B.o[i] + B.ex[i] * a / 2 + B.ey[i] * b / 2 + B.ez[i] * c);
}
