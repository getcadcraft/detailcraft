/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dapped-ui.js — DetailCraft's Dapped ends tab (MW.1413): the notched precast beam ends you describe, dapped.js's checks with their clauses, and the
 * end drawn to scale. An aid for an engineer to check. A record can be placed on a concrete beam end of the model (MW.1506): the beam then gives
 * bw, h and cover, and the notch and bars are drawn there.
 *
 *   mountDapped(app) → { panel() → [nodes], problems() → [problem], check(id) }
 *   app = { getModel, edit(label, fn), print(text), rerender(), setProblems(list) }
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { readNum, readCount } from './numtext.js';
import { BAR_SETS, BARS } from './rebar.js';
import { starOf } from './unit-prefs.js';
import { hosted } from './rc/placed.js';
import { dappedDefaults, cleanDapped, checkDapped, dappedDrawing, num, shown, toShown, fromShown, MARKS, RANGE, COUNTS } from './dapped.js';

const SVG = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); for (const k of kids) if (k != null) e.append(k); return e; };
const STYLE = { outline: ['currentColor', 3], plate: ['currentColor', 2, 'currentColor'], main: ['#c0392b', 8], tie: ['#2874a6', 4], hanger: ['#1e8449', 6], crack: ['#d35400', 3, '', '14 10'], dim: ['currentColor', 1], arrow: ['#d35400', 3] };
function drawing(dr, label) {
  const svg = sv('svg', { viewBox: `0 0 ${dr.w} ${dr.h}`, class: 'dc-dapped-svg', role: 'img', 'aria-label': label, width: '100%', style: 'max-width:760px;height:auto;color:inherit' });
  for (const p of dr.paths) { const [stroke, w, fill, dash] = STYLE[p.k] || STYLE.dim; svg.append(sv('path', { d: p.d, fill: fill || 'none', 'fill-opacity': fill ? 0.35 : 0, stroke, 'stroke-width': w, 'stroke-linejoin': 'round', 'data-k': p.k, ...(dash ? { 'stroke-dasharray': dash } : {}) })); }
  for (const x of dr.texts) svg.append(sv('text', { x: x.x, y: x.y, 'text-anchor': x.a, 'font-size': 26, fill: 'currentColor' }, x.s));
  return svg;
}

export function mountDapped(app) {
  const model = () => app.getModel();
  const list = () => model().state.dappedEnds || [];
  const save = (label, fn) => app.edit(label, (tx) => {
    const cur = JSON.parse(JSON.stringify(list()));
    fn(cur);
    if (cur.length) tx.s.dappedEnds = cur; else delete tx.s.dappedEnds;
  });
  const again = (label, fn, raw) => { if (raw) app.edit(label, raw); else save(label, fn); app.rerender(); };
  const cache = new Map();
  /** MW.1506: the record as it is checked and drawn: a placed one takes the beam's width, depth and cover. */
  const hostOf = (c) => (c.host && model().state.rc?.elements.find((x) => x.id === c.host.el && x.kind === 'beam')) || null;
  const eff = (c) => { const h = hostOf(c); return h ? hosted(c, h, 'dap') : c; };
  function check(id) {
    const m = model(), rec = list().find((x) => x.id === id);
    if (!rec) return null;
    const c = eff(rec);
    const key = id + ':' + m.version;
    if (!cache.has(key)) { if (cache.size > 60) cache.clear(); cache.set(key, checkDapped(c)); }
    return cache.get(key);
  }
  const keyOf = (c) => 'dapped.chk.' + c.id;
  const varsOf = (c, units) => ({ ...c.vars, ...Object.fromEntries(Object.entries(c.q).map(([k, [v, kind]]) => [k, shown(v, kind, units)])), status: t('dapped.status.' + c.status) });
  const textOf = (c, units) => t(keyOf(c), varsOf(c, units));
  const amount = (v, unit, units) => (unit ? { value: Number(num(v, unit, units)), unit: MARKS[units][unit] } : { value: Math.round(v * 100) / 100, unit: '' });
  function problems() {
    const out = [];
    for (const de of list()) {
      const r = check(de.id);
      if (!r) continue;
      for (const c of [...r.checks, ...r.limits]) {
        if (c.status === 'ok') continue;
        const vars = varsOf(c, de.units);
        out.push({ id: 'dapped:' + c.id + ':' + de.id, code: 'dapped.' + c.id, severity: c.status === 'warn' ? 'warning' : 'error', msg: { key: keyOf(c), vars }, text: de.name + ': ' + t(keyOf(c), vars) + ' (' + c.clause + ')', about: [], source: { kind: 'engine', name: 'detailcraft.dapped' }, clause: c.clause,
          ...(Number.isFinite(c.demand) && c.capacity ? { req: { op: '<=', ...amount(c.capacity, c.unit, de.units) }, found: amount(c.demand, c.unit, de.units) } : {}) });
      }
    }
    return out;
  }
  let fid = 0;
  const field = (text, input) => { input.id = input.id || 'dc-de' + (++fid); return [el('label', { for: input.id }, text), input]; };
  const nextId = () => { let n = list().length + 1; while (list().some((x) => x.id === 'de' + n)) n++; return 'de' + n; };
  /** MW.1506: where the record stands: "Place on a beam end" from a list of the model's beams, or "Remove from the model". */
  function placing(de, out) {
    const host = hostOf(de), labels = app.labels?.() || new Map(), beams = (model().state.rc?.elements || []).filter((x) => x.kind === 'beam');
    const name = (x) => labels.get(x.id) || x.id;
    const box = el('div', { className: 'dc-actions', dataset: { dappedPlace: de.id } });
    out.push(el('h5', { className: 'dc-fnd-h' }, t('rc.place.title')));
    if (host) {
      out.push(el('p', { className: 'dc-note', dataset: { dappedOn: de.id } }, t('rc.place.on.beam', { name: name(host), end: t('rc.end.' + de.host.end) })));
      box.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { dappedUnplace: de.id }, onclick: () => again(t('rc.place.undo.off'), null, (tx) => tx.placeDetail('dap', de.id, null)) }, t('rc.place.off')));
    } else if (!beams.length) out.push(el('p', { className: 'dc-note' }, t('rc.place.nobeam')));
    else {
      const picked = app.selection?.(), opts = beams.flatMap((x) => ['start', 'end'].map((end) => [x.id + '|' + end, name(x) + ', ' + t('rc.end.' + end)]));
      const sel = el('select', { className: 'select-cc', id: 'dc-de-place-' + de.id, dataset: { dappedPlaceAt: de.id } }, ...opts.map(([v, label]) => el('option', { value: v, selected: picked?.kind === 'rc' && v === picked.id + '|start' }, label)));
      box.append(el('label', { for: sel.id }, t('rc.place.where')), sel, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { dappedPlaceGo: de.id }, onclick: () => { const [id, end] = sel.value.split('|'); again(t('rc.place.undo.dap'), null, (tx) => tx.placeDetail('dap', de.id, { el: id, end })); } }, t('rc.place.beam')));
    }
    out.push(box);
  }
  function one(rec, ci) {
    const out = [];
    const de = eff(rec), host = hostOf(rec);
    const u = de.units;
    const upd = (fn) => again(t('dapped.undo.edit'), (x) => { fn(x[ci]); });
    // a figure typed in the units shown, stored in SI
    const N = (key, kind) => {
      const i = el('input', { type: 'text', className: 'dc-input dc-num', value: kind ? num(de[key], kind, u) : String(de[key]), autocomplete: 'off', spellcheck: false, dataset: { dappedIn: key } });
      i.addEventListener('change', () => {
        const r = (COUNTS.has(key) ? readCount : readNum)(i.value);
        if (r.code === 'count') { i.setAttribute('aria-invalid', 'true'); app.print(t('calc.err.count', { text: r.text })); return; }
        const v = r.ok ? (kind ? fromShown(r.value, kind, u) : r.value) : NaN, [lo, hi] = RANGE[key];
        if (!(v >= lo - 1e-9 && v <= hi + 1e-9) || (key === 'dn' && v >= de.h) || (key === 'h' && v <= rec.dn)) { i.setAttribute('aria-invalid', 'true'); app.print(t('app.num.bad')); return; }
        i.removeAttribute('aria-invalid');
        upd((q) => { q[key] = v; });
      });
      return i;
    };
    const F = (key, kind) => field(kind ? t('dapped.' + key.toLowerCase(), { u: MARKS[u][kind] }) : t('dapped.' + key.toLowerCase()), N(key, kind));
    const nameIn = el('input', { type: 'text', className: 'dc-input', value: de.name, maxLength: 60, dataset: { dappedIn: 'name' } });
    nameIn.addEventListener('change', () => upd((q) => { q.name = nameIn.value.trim().slice(0, 60) || q.name; }));
    const unitSel = el('select', { className: 'select-cc', dataset: { dappedIn: 'units' } }, ...['us', 'si'].map((v) => el('option', { value: v, selected: u === v }, t('dapped.units.' + v))));
    unitSel.addEventListener('change', () => upd((q) => { q.units = unitSel.value; }));
    const barSel = (key) => { const e = el('select', { className: 'select-cc', dataset: { dappedIn: key } }, ...BAR_SETS.astm.map((b) => el('option', { value: b, selected: de[key] === b }, u === 'si' ? `${b} (${shown(BARS.get(b).db, 'length', 'si')})` : b))); e.addEventListener('change', () => upd((q) => { q[key] = e.value; })); return e; };
    out.push(el('div', { className: 'dc-props', dataset: { dapped: de.id } }, ...field(t('dapped.name'), nameIn), ...field(t('dapped.units'), unitSel)));
    placing(rec, out);
    out.push(el('h5', { className: 'dc-fnd-h' }, t('dapped.geo')));
    if (host) out.push(el('p', { className: 'dc-note', dataset: { dappedTaken: rec.id } }, t('rc.place.taken.beam')));
    const Own = (key, kind) => { const pair = F(key, kind); if (host) { pair[1].disabled = true; pair[1].dataset.fromMember = ''; } return pair; };
    out.push(el('div', { className: 'dc-props', dataset: { dappedGeo: de.id } },
      ...Own('bw', 'length'), ...Own('h', 'length'), ...F('dn', 'length'), ...F('ln', 'length'), ...F('bl', 'length'), ...F('xb', 'length'), ...F('a', 'length'), ...F('ext', 'length'), ...Own('cover', 'length')));
    out.push(el('h5', { className: 'dc-fnd-h' }, t('dapped.mat')));
    out.push(el('div', { className: 'dc-props', dataset: { dappedMat: de.id } }, ...F('Vu', 'force'), ...F('Nu', 'force'), ...F('fc', 'stress'), ...F('fy', 'stress'), ...F('lambda')));
    out.push(el('p', { className: 'dc-note' }, t('dapped.nu.note')));
    out.push(el('h5', { className: 'dc-fnd-h' }, t('dapped.steel')));
    out.push(el('div', { className: 'dc-props', dataset: { dappedSteel: de.id } },
      ...F('nibN'), ...field(t('dapped.nibbar'), barSel('nibBar')), ...F('hanN'), ...F('hanLegs'), ...field(t('dapped.hanbar'), barSel('hanBar')),
      ...F('thN'), ...field(t('dapped.thbar'), barSel('thBar')), ...F('tvN'), ...field(t('dapped.tvbar'), barSel('tvBar'))));
    const r = check(de.id);
    out.push(el('h5', { className: 'dc-fnd-h' }, t('dapped.section')));
    const dr = dappedDrawing(de, r, { hangers: t('dapped.dw.hangers'), hties: t('dapped.dw.hties'), vties: t('dapped.dw.vties'), wide: t('dapped.dw.wide'), crack: t('dapped.dw.crack') });
    out.push(el('div', { className: 'dc-dapped-fig', dataset: { dappedFig: de.id } }, drawing(dr, t('dapped.section.aria', { name: de.name }))));
    const table = (rows, data) => el('table', { className: 'dc-table', dataset: data }, el('thead', {}, el('tr', {}, ...['check', 'result', 'clause'].map((k) => el('th', {}, t('dapped.col.' + k))))),
      el('tbody', {}, ...rows.map((c) => el('tr', { className: c.status === 'fail' ? 'is-hard' : '', dataset: { dappedCheck: c.id, status: c.status } }, el('td', {}, textOf(c, u)),
        el('td', {}, t('dapped.status.' + c.status) + (Number.isFinite(c.ratio) ? ' (' + t('dapped.ratio', { r: Math.round(c.ratio * 100) / 100 }) + ')' : '')), el('td', {}, c.clause)))));
    out.push(table(r.checks, { dappedChecks: de.id }));
    out.push(el('h5', { className: 'dc-fnd-h' }, t('dapped.limits')));
    out.push(table(r.limits, { dappedLimits: de.id }));
    out.push(el('button', { type: 'button', className: 'dc-linkbtn', dataset: { dappedDel: de.id }, onclick: () => again(t('dapped.undo.del'), (x) => { x.splice(ci, 1); }) }, t('dapped.del')));
    return out;
  }
  function panel() {
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, t('dapped.title')))];
    out.push(el('p', { className: 'dc-note' }, t('dapped.intro')));
    app.setProblems?.(problems());
    list().forEach((de, ci) => { out.push(el('h4', { className: 'dc-fnd-h', dataset: { dappedHead: de.id } }, de.name), ...one(de, ci)); });
    if (!list().length) out.push(el('p', { className: 'dc-note', dataset: { dappedNone: '' } }, t('dapped.none')));
    out.push(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { dappedAdd: '' }, onclick: () => again(t('dapped.undo.add'), (x) => {
      const star = starOf('length'), units = ['in', 'ft', 'ft-in'].includes(star) ? 'us' : 'si';
      x.push(cleanDapped({ ...dappedDefaults(units), id: nextId(), name: t('dapped.default-name', { n: x.length + 1 }) }));
    }) }, t('dapped.add')));
    out.push(el('p', { className: 'dc-note' }, t('dapped.note')));
    return out;
  }
  return { panel, problems, check };
}
