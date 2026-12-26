/* SPDX-License-Identifier: Apache-2.0 */
/**
 * joint-check-ui.js — the EN 1993-1-8 connection check panel (0.13 FX.745, lane plant-joints). The engine is lib/frame/frame-joint-en.js, the model
 * adapter joint-check.js. To be checked by an engineer: every block here says so.
 *
 *   jointBlock(ctx, conn) → node          P1: in a connection's properties — typed forces, the table of components (Ed, Rd, ratio, clause, JRC page)
 *   jointAllBlock(app) → node             P3: in the Analysis tab — "Check connections": every connection, forces from the solved frame
 *   jointProblemList() / onJointProblems(fn)   the shared Problems for connections over 1 (merged into the Analysis problems by analysis-ui.js)
 *
 * ctx (conn-props-ui.js): { ST, edit, field, numIn, selectIn, el, tr }.  app (analysis-ui.js): { getModel, getBuilt, getResult, select, rerender }.
 */
import { el } from './ui-util.js';
import { t, has } from './i18n.js';
import { checkOne, typedForces, enValues, checkAll } from './joint-check.js';
import { EN_EXTRA } from './connections.js';
import { jointProblems } from './problems-detailcraft.js';

// ------------------------------------------------------------------------------------------------------------- Problems

const store = new Map();      // connection id → [problem]
let listener = null;
export const jointProblemList = () => [...store.values()].flat();
export const onJointProblems = (fn) => { listener = fn; };
function publish(connId, list) {
  const before = JSON.stringify(store.get(connId) || []);
  if (list.length) store.set(connId, list); else store.delete(connId);
  if (JSON.stringify(list) !== before) listener?.();
}
export function clearJointProblems(ids = null) {
  const gone = [...store.keys()].filter((k) => !ids || ids.includes(k));
  for (const k of gone) store.delete(k);
  if (gone.length) listener?.();
}

// ------------------------------------------------------------------------------------------------------------- tables

const fmt = (v, unit) => (Number.isFinite(v) ? (unit === 'kNm' ? v.toFixed(2) : unit === 'MPa' ? v.toFixed(1) : v.toFixed(1)) : '—');
const word = (key, fallback) => (has(key) ? t(key) : fallback);
const noteText = (n) => word(('frame.joint.note.' + n).toLowerCase(), n);

/** The table of components: Component | Clause | JRC page | Ed | Rd | Ed / Rd. */
export function resultTable(res, attrs = {}) {
  const head = el('tr', {}, ...['component', 'clause', 'page', 'ed', 'rd', 'ratio'].map((k) => el('th', { scope: 'col', className: k === 'clause' || k === 'page' ? 'dc-joint-wide' : '' }, t('frame.joint.col.' + k))));
  const rows = res.rows.map((r) => el('tr', { className: r.ratio > 1 ? 'is-hard' : '', 'data-joint-row': r.id, 'data-ratio': r.ratio.toFixed(4) },
    el('td', {}, word(('frame.joint.row.' + r.id).toLowerCase(), r.id) + (r.unverified ? ' (' + t('frame.joint.unverified') + ')' : r.simplified ? ' (' + t('frame.joint.simplified') + ')' : ''),
      el('small', { className: 'dc-joint-clause' }, r.clause + ', p. ' + r.page)),
    el('td', { className: 'dc-joint-wide' }, r.clause), el('td', { className: 'dc-joint-wide' }, 'p. ' + r.page),
    el('td', { className: 'dc-num-cell' }, fmt(r.Ed, r.unit) + ' ' + r.unit), el('td', { className: 'dc-num-cell' }, fmt(r.Rd, r.unit) + ' ' + r.unit),
    el('td', { className: 'dc-num-cell' }, Number.isFinite(r.ratio) ? r.ratio.toFixed(3) : '∞')));
  return el('table', { className: 'dc-table fa-table dc-joint-table', 'data-joint-table': '', ...attrs }, el('thead', {}, head), el('tbody', {}, ...rows));
}

// ------------------------------------------------------------------------------------------------------------- P1: one connection

export function jointBlock(ctx, conn) {
  const { ST, edit, field, numIn, selectIn } = ctx;
  const state = ST.model.state;
  const box = el('div', { className: 'dc-block dc-joint', 'data-joint-check': conn.id });
  box.append(el('p', { className: 'dc-sub' }, t('frame.joint.title')), el('p', { className: 'dc-note', 'data-joint-aid': '' }, t('frame.joint.aid')));
  const set = (patch) => edit(t('frame.joint.title'), (tx) => tx.updateConnection(conn.id, patch));
  const f = typedForces(conn), p = { ...EN_EXTRA[conn.type], ...conn.params };
  const grid = el('div', { className: 'dc-props' });
  if ('forceV' in p) grid.append(...field(t('frame.joint.f-v'), numIn(p.forceV, (v) => set({ forceV: v }), { min: 0 })));
  if ('forceV' in p && conn.type !== 'sheartab') {
    grid.append(...field(t('frame.joint.f-n'), numIn(p.forceN, (v) => set({ forceN: v }), { min: 0 })));
    grid.append(...field(t('frame.joint.f-n') + ' ', selectIn([['0', t('frame.joint.f-nt')], ['1', t('frame.joint.f-nc')]], String(p.forceNc ? 1 : 0), (v) => set({ forceNc: Number(v) }))));
  }
  if ('forceV' in p && conn.type !== 'sheartab' && conn.type !== 'gusset') grid.append(...field(t('frame.joint.f-m'), numIn(p.forceM, (v) => set({ forceM: v }), { min: 0 })));
  box.append(grid);
  if (conn.type === 'sheartab') box.append(el('p', { className: 'dc-note' }, t('frame.joint.f-m-tab')));
  const res = checkOne(state, conn, ST.built, f);
  publish(conn.id, jointProblems(conn, res, { t, labelOf: () => conn.id }));
  if (res.skip === 'needsEN' || res.needsEN) {
    box.append(el('p', { className: 'dc-note is-hard', 'data-joint-needs-en': '' }, t('frame.joint.needs-en', { what: word(('frame.joint.why.' + res.why).toLowerCase(), res.why || '') })),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-joint-use-en': '', onclick: () => set(enValues(state)) }, t('frame.joint.use-en'))));
    return box;
  }
  if (res.skip === 'geometry') { box.append(el('p', { className: 'dc-note is-hard' }, t('frame.joint.geometry', { why: word(('frame.joint.geo.' + res.why).toLowerCase(), res.why || '') }))); return box; }
  if (!res.checked) { box.append(el('p', { className: 'dc-note', 'data-joint-state': 'not-checked' }, t(res.rows.length ? 'frame.joint.part-checked' : 'frame.joint.not-checked')), ...(res.rows.length ? [el('div', { className: 'dc-joint-scroll', 'data-joint-scroll': '' }, resultTable(res))] : []), ...res.notes.map((n) => el('p', { className: 'dc-note' }, noteText(n)))); return box; }
  if (res.VRd != null) box.append(el('p', { className: 'dc-sub', 'data-joint-vrd': (res.VRd / 1000).toFixed(1) }, t('frame.joint.vrd', { v: (res.VRd / 1000).toFixed(1) })));
  box.append(el('div', { className: 'dc-joint-scroll', 'data-joint-scroll': '' }, resultTable(res)));
  box.append(el('p', { className: res.ok ? 'dc-note dc-joint-verdict is-pass' : 'dc-note is-hard dc-joint-verdict is-fail', 'data-joint-state': res.ok ? 'ok' : 'fail', 'data-joint-governing': res.governing.id },
    (res.ok ? t('frame.joint.pass') : t('frame.joint.fail')) + ' ' + t('frame.joint.gov', { name: word(('frame.joint.row.' + res.governing.id).toLowerCase(), res.governing.id), r: res.governing.ratio.toFixed(3) })));
  box.append(el('ul', { className: 'dc-msgs' }, ...[...new Set(res.notes)].map((n) => el('li', {}, noteText(n)))));
  return box;
}

// ------------------------------------------------------------------------------------------------------------- P3: every connection

let cached = null;      // the last "Check connections" table, kept while the panel redraws and the model has not changed
export function jointAllBlock(app) {
  const box = el('div', { className: 'dc-block fa-joint-all', 'data-joint-all': '' });
  box.append(el('p', { className: 'dc-sub' }, t('frame.joint.all.title')), el('p', { className: 'fa-aid' }, t('frame.joint.all.aid')));
  const out = el('div', { 'data-joint-all-out': '' });
  const run = () => {
    const r = app.getResult();
    out.replaceChildren();
    if (!r || r.error || !r.sol?.ok) { out.append(el('p', { className: 'dc-note', 'data-joint-all-state': 'no-solution' }, t('frame.joint.all.no-solution'))); return; }
    if (!r.frame.model.combos.some((c) => c.limit === 'strength')) { out.append(el('p', { className: 'dc-note', 'data-joint-all-state': 'no-combos' }, t('frame.joint.all.no-combos'))); return; }
    const model = app.getModel(), state = model.state;
    const rows = checkAll(state, app.getBuilt(), r.frame, r.sol);
    const bad = rows.filter((x) => x.status === 'fail'), ok = rows.filter((x) => x.status === 'ok'), skip = rows.length - bad.length - ok.length;
    out.append(el('p', { className: 'dc-note', 'data-joint-all-state': 'done', 'data-n': rows.length, 'data-ok': ok.length, 'data-bad': bad.length, 'data-skip': skip }, t('frame.joint.all.summary', { n: rows.length, ok: ok.length, bad: bad.length, skip })));
    const head = el('tr', {}, ...['conn', 'type', 'util', 'status', 'combo', 'gov'].map((k) => el('th', { scope: 'col' }, t('frame.joint.all.col.' + k))));
    const body = rows.map((row) => {
      const g = row.util == null ? null : row.result?.governing;
      return el('tr', { className: row.status === 'fail' ? 'is-hard' : '', 'data-joint-all-row': row.conn, 'data-status': row.status, 'data-util': row.util == null ? '' : row.util.toFixed(4) },
        el('td', {}, row.conn), el('td', {}, word('frame.joint.type.' + row.type, row.type)),
        el('td', { className: 'dc-num-cell' }, row.util == null ? '—' : row.util.toFixed(3)),
        el('td', {}, t('frame.joint.st.' + row.status) + (row.status === 'not-checked' && row.notes[0] ? ': ' + noteText(row.notes.find((n) => n.startsWith('notChecked')) || row.notes[0]) : '')),
        el('td', {}, row.comboName || ''), el('td', {}, g ? word(('frame.joint.row.' + g.id).toLowerCase(), g.id) : ''));
    });
    out.append(el('table', { className: 'dc-table fa-table', 'data-joint-all-table': '' }, el('thead', {}, head), el('tbody', {}, ...body)));
    for (const n of new Set(rows.flatMap((x) => x.notes).filter((x) => /^(notChecked|notBuilt|gusset|baseUpliftOnly)/.test(x)))) out.append(el('p', { className: 'dc-note' }, noteText(n)));
    cached = { version: app.version(), nodes: [...out.childNodes].map((n) => n.cloneNode(true)) };
    // the Problems last: they can make the panel redraw, and the redraw reads `cached`
    for (const row of rows) {
      const conn = state.connections.find((c) => c.id === row.conn);
      const over = row.result?.rows?.filter((x) => x.ratio > 1) || [];
      publish(row.conn, conn ? jointProblems(conn, { ...row.result, rows: over, checked: over.length > 0 }, { t, labelOf: () => row.conn, combo: row.comboName }) : []);
    }
  };
  box.append(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'data-joint-all-run': '', onclick: run }, t('frame.joint.all.run'))), out);
  box.append(el('p', { className: 'dc-note' }, t('frame.joint.aid')));
  if (cached && cached.version === app.version()) out.append(...cached.nodes.map((n) => n.cloneNode(true)));
  else out.append(el('p', { className: 'dc-note', 'data-joint-all-state': 'none' }, t('frame.joint.all.none')));
  return box;
}
