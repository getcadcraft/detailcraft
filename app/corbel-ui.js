/* SPDX-License-Identifier: Apache-2.0 */
/**
 * corbel-ui.js — DetailCraft's Corbels tab (MW.1055): the corbels you describe (a bracket on a column), corbel.js's checks to ACI 318-19 16.5 with their
 * clauses, and the section drawn to scale. An aid for an engineer to check; nothing is placed in the 3D model.
 *
 *   mountCorbel(app) → { panel() → [nodes], problems() → [problem], check(id) }
 *   app = { getModel, edit(label, fn), print(text), rerender(), setProblems(list) }
 */
import { el } from './ui-util.js';
import { t, has } from './i18n.js';
import { readNum } from './numtext.js';
import { BAR_SETS } from './rebar.js';
import { CORBEL_DEFAULTS, cleanCorbel, checkCorbel, corbelDrawing } from './corbel.js';

const SVG = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); for (const k of kids) if (k != null) e.append(k); return e; };

/** The drawing list as an SVG element: lines in the page's text colour so it follows the theme. */
export function drawingSvg(dr, label) {
  const style = { column: ['currentColor', 2, ''], outline: ['currentColor', 3, ''], plate: ['currentColor', 2, 'currentColor'], main: ['#c0392b', 7, ''], tie: ['#2874a6', 3, ''], dim: ['currentColor', 1, ''], arrow: ['#d35400', 3, ''] };
  const svg = sv('svg', { viewBox: `0 0 ${dr.w} ${dr.h}`, class: 'dc-corbel-svg', role: 'img', 'aria-label': label, width: '100%', style: 'max-width:640px;height:auto;color:inherit' });
  for (const p of dr.paths) { const [stroke, w, fill] = style[p.k] || style.dim; svg.append(sv('path', { d: p.d, fill: fill || 'none', 'fill-opacity': fill ? 0.35 : 0, stroke, 'stroke-width': w, 'stroke-linejoin': 'round', 'data-k': p.k })); }
  for (const c of dr.circles) svg.append(sv('circle', { cx: c.cx, cy: c.cy, r: c.r, fill: '#c0392b', stroke: 'none' }));
  for (const x of dr.texts) svg.append(sv('text', { x: x.x, y: x.y, 'text-anchor': x.a, 'font-size': 20, fill: 'currentColor' }, x.s));
  return svg;
}

export function mountCorbel(app) {
  const model = () => app.getModel();
  const list = () => model().state.corbels || [];
  const save = (label, fn) => app.edit(label, (tx) => {
    const cur = JSON.parse(JSON.stringify(list()));
    fn(cur);
    if (cur.length) tx.s.corbels = cur; else delete tx.s.corbels;
  });
  const again = (label, fn) => { save(label, fn); app.rerender(); };
  const cache = new Map();
  function check(id) {
    const m = model(), c = list().find((x) => x.id === id);
    if (!c) return null;
    const key = id + ':' + m.version;
    if (!cache.has(key)) { if (cache.size > 60) cache.clear(); cache.set(key, checkCorbel(c)); }
    return cache.get(key);
  }
  const keyOf = (c) => { const k = 'corbel.chk.' + c.id; if (c.id === 'shear-max' && c.status === 'note') return k + '.note.' + c.vars.why; if (c.id === 'nuc-used' && c.vars.prevented) return k + '.prevented'; if (c.id === 'scope' && c.status === 'fail') return k + '.fail'; return has(k) ? k : 'corbel.chk.note'; };
  const textOf = (c) => t(keyOf(c), { ...c.vars, status: t('corbel.status.' + c.status) });
  function problems() {
    const out = [];
    for (const cb of list()) {
      const r = check(cb.id);
      if (!r) continue;
      for (const c of r.checks) {
        if (c.status !== 'fail') continue;
        out.push({ id: 'corbel:' + c.id + ':' + cb.id, code: 'corbel.' + c.id, severity: 'error', msg: { key: keyOf(c), vars: c.vars }, text: cb.name + ': ' + textOf(c) + ' (' + c.clause + ')', about: [], source: { kind: 'engine', name: 'detailcraft.corbel' }, clause: c.clause,
          ...(Number.isFinite(c.ratio) && c.capacity ? { req: { op: '<=', value: Math.round(c.capacity * 100) / 100, unit: c.unit }, found: { value: Math.round(c.demand * 100) / 100, unit: c.unit } } : {}) });
      }
    }
    return out;
  }
  let fid = 0;
  const field = (text, input) => { input.id = input.id || 'dc-cb' + (++fid); return [el('label', { for: input.id }, text), input]; };
  const num = (value, onSet, lo = -Infinity, hi = Infinity, key = '') => {
    const i = el('input', { type: 'text', className: 'dc-input dc-num', value: String(Math.round(value * 1000) / 1000), autocomplete: 'off', spellcheck: false, dataset: key ? { corbelIn: key } : {} });
    i.addEventListener('change', () => { const r = readNum(i.value); if (!r.ok || r.value < lo || r.value > hi) { i.setAttribute('aria-invalid', 'true'); app.print(t('app.num.bad')); return; } i.removeAttribute('aria-invalid'); onSet(r.value); });
    return i;
  };
  const nextId = () => { let n = list().length + 1; while (list().some((x) => x.id === 'cb' + n)) n++; return 'cb' + n; };
  function one(cb, ci) {
    const out = [];
    const upd = (fn) => again(t('corbel.undo.edit'), (x) => { fn(x[ci]); });
    const N = (key, lo, hi) => num(cb[key], (v) => upd((q) => { q[key] = v; }), lo, hi, key);
    const nameIn = el('input', { type: 'text', className: 'dc-input', value: cb.name, maxLength: 60, dataset: { corbelIn: 'name' } });
    nameIn.addEventListener('change', () => upd((q) => { q.name = nameIn.value.trim().slice(0, 60) || q.name; }));
    const barSel = (key) => { const e = el('select', { className: 'select-cc', dataset: { corbelIn: key } }, ...BAR_SETS.astm.map((b) => el('option', { value: b, selected: cb[key] === b }, b))); e.addEventListener('change', () => upd((q) => { q[key] = e.value; })); return e; };
    const surface = el('select', { className: 'select-cc', dataset: { corbelIn: 'surface' } }, ...['monolithic', 'hardened'].map((v) => el('option', { value: v, selected: cb.surface === v }, t('corbel.surface.' + v))));
    surface.addEventListener('change', () => upd((q) => { q.surface = surface.value; }));
    const prevented = el('input', { type: 'checkbox', checked: cb.prevented, dataset: { corbelIn: 'prevented' } });
    prevented.addEventListener('change', () => upd((q) => { q.prevented = prevented.checked; }));
    out.push(el('div', { className: 'dc-props', dataset: { corbel: cb.id } }, ...field(t('corbel.name'), nameIn)));
    out.push(el('h5', { className: 'dc-fnd-h' }, t('corbel.geo')));
    out.push(el('div', { className: 'dc-props', dataset: { corbelGeo: cb.id } },
      ...field(t('corbel.bw'), N('bw', 50, 5000)), ...field(t('corbel.h'), N('h', 100, 5000)), ...field(t('corbel.h1'), N('h1', 50, 5000)), ...field(t('corbel.proj'), N('proj', 50, 5000)), ...field(t('corbel.cover'), N('cover', 0, 200)),
      ...field(t('corbel.av'), N('av', 0, 5000)), ...field(t('corbel.Vu'), N('Vu', 0, 1e6)), ...field(t('corbel.Nuc'), N('Nuc', 0, 1e6)),
      ...field(t('corbel.bl'), N('bl', 10, 5000)), ...field(t('corbel.bb'), N('bb', 10, 5000)), ...field(t('corbel.prevented'), prevented)));
    out.push(el('p', { className: 'dc-note' }, t('corbel.prevented.note')));
    out.push(el('h5', { className: 'dc-fnd-h' }, t('corbel.mat')));
    out.push(el('div', { className: 'dc-props', dataset: { corbelMat: cb.id } },
      ...field(t('corbel.fc'), N('fc', 10, 100)), ...field(t('corbel.fy'), N('fy', 200, 700)), ...field(t('corbel.lambda'), N('lambda', 0.5, 1)), ...field(t('corbel.surface'), surface),
      ...field(t('corbel.mainN'), N('mainN', 0, 50)), ...field(t('corbel.mainBar'), barSel('mainBar')), ...field(t('corbel.tieN'), N('tieN', 0, 50)), ...field(t('corbel.tieBar'), barSel('tieBar'))));
    const r = check(cb.id);
    out.push(el('h5', { className: 'dc-fnd-h' }, t('corbel.section')));
    const dr = corbelDrawing(cb, r);
    out.push(el('div', { className: 'dc-corbel-fig', dataset: { corbelFig: cb.id } }, drawingSvg(dr, t('corbel.section.aria', { name: cb.name }))));
    out.push(el('table', { className: 'dc-table', dataset: { corbelChecks: cb.id } }, el('thead', {}, el('tr', {}, ...['check', 'result', 'clause'].map((k) => el('th', {}, t('corbel.col.' + k))))),
      el('tbody', {}, ...r.checks.map((c) => el('tr', { className: c.status === 'fail' ? 'is-hard' : '', dataset: { corbelCheck: c.id, status: c.status } }, el('td', {}, textOf(c)),
        el('td', {}, c.calc ? '' : t('corbel.status.' + c.status) + (c.status !== 'note' && Number.isFinite(c.ratio) ? ' (' + t('corbel.ratio', { r: Math.round(c.ratio * 100) / 100 }) + ')' : '')), el('td', {}, c.clause))))));
    out.push(el('button', { type: 'button', className: 'dc-linkbtn', dataset: { corbelDel: cb.id }, onclick: () => again(t('corbel.undo.del'), (x) => { x.splice(ci, 1); }) }, t('corbel.del')));
    return out;
  }
  function panel() {
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, t('corbel.title')))];
    out.push(el('p', { className: 'dc-note' }, t('corbel.intro')));
    app.setProblems?.(problems());
    list().forEach((cb, ci) => { out.push(el('h4', { className: 'dc-fnd-h' }, cb.name), ...one(cb, ci)); });
    if (!list().length) out.push(el('p', { className: 'dc-note', dataset: { corbelNone: '' } }, t('corbel.none')));
    out.push(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { corbelAdd: '' }, onclick: () => again(t('corbel.undo.add'), (x) => { const id = nextId(); x.push(cleanCorbel({ ...CORBEL_DEFAULTS, id, name: t('corbel.default-name', { n: x.length + 1 }) })); }) }, t('corbel.add')));
    out.push(el('p', { className: 'dc-note' }, t('corbel.note')));
    return out;
  }
  return { panel, problems, check };
}
