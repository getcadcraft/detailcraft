/* SPDX-License-Identifier: Apache-2.0 */
/**
 * corbel-ui.js — DetailCraft's Corbels tab (MW.1055): the corbels you describe (a bracket on a column), corbel.js's checks to ACI 318-19 16.5 with their
 * clauses, and the section drawn to scale. An aid for an engineer to check. A corbel can be placed on a face of a concrete column of the model
 * (MW.1506): the column then gives the width, and a dapped end lying on it gives the load.
 *
 *   mountCorbel(app) → { panel() → [nodes], problems() → [problem], check(id) }
 *   app = { getModel, edit(label, fn), print(text), rerender(), setProblems(list) }
 */
import { el } from './ui-util.js';
import { t, has } from './i18n.js';
import { readNum, readCount } from './numtext.js';
import { BAR_SETS } from './rebar.js';
import { hosted, seatOf } from './rc/placed.js';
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
  const again = (label, fn, raw) => { if (raw) app.edit(label, raw); else save(label, fn); app.rerender(); };
  /** MW.1506: a placed corbel takes its width from the column face (or a narrower one typed). */
  const hostOf = (c) => (c.host && model().state.rc?.elements.find((x) => x.id === c.host.el && x.kind === 'column')) || null;
  const eff = (c) => { const h = hostOf(c); return h ? hosted(c, h, 'corbel') : c; };
  const cache = new Map();
  function check(id) {
    const m = model(), rec = list().find((x) => x.id === id);
    if (!rec) return null;
    const c = eff(rec);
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
    const read = key === 'mainN' || key === 'tieN' ? readCount : readNum;   // the two numbers of bars
    i.addEventListener('change', () => { const r = read(i.value); if (!r.ok || r.value < lo || r.value > hi) { i.setAttribute('aria-invalid', 'true'); app.print(r.code === 'count' ? t('calc.err.count', { text: r.text }) : t('app.num.bad')); return; } i.removeAttribute('aria-invalid'); onSet(r.value); });
    return i;
  };
  const nextId = () => { let n = list().length + 1; while (list().some((x) => x.id === 'cb' + n)) n++; return 'cb' + n; };
  function placing(cb, out) {
    const host = hostOf(cb), labels = app.labels?.() || new Map(), cols = (model().state.rc?.elements || []).filter((x) => x.kind === 'column');
    const name = (x) => labels.get(x.id) || x.id;
    const faces = [0, 1, 2, 3].map((f) => [String(f), t('rc.place.face.' + f)]);
    const box = el('div', { className: 'dc-props', dataset: { corbelPlace: cb.id } });
    out.push(el('h5', { className: 'dc-fnd-h' }, t('rc.place.title')));
    if (host) {
      out.push(el('p', { className: 'dc-note', dataset: { corbelOn: cb.id } }, t('rc.place.on.column', { name: name(host), face: t('rc.place.face.' + cb.host.face) })));
      const z = num(cb.host.z, (v) => again(t('rc.place.undo.corbel'), null, (tx) => tx.placeDetail('corbel', cb.id, { ...cb.host, z: v })), -1e6, 1e6, 'z');
      box.append(...field(t('rc.place.z'), z));
      out.push(box);
      const seat = (app.seats?.() || []).find((s) => s.corbel === cb.id);
      const row = el('div', { className: 'dc-actions' });
      if (seat) {
        const de = (model().state.dappedEnds || []).find((x) => x.id === seat.dap);
        out.push(el('p', { className: 'dc-note', dataset: { corbelSeat: cb.id } }, t('rc.place.seated', { name: de?.name || seat.dap })));
        row.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { corbelTake: cb.id }, onclick: () => again(t('rc.place.undo.take'), (x) => { const q = x.find((r) => r.id === cb.id); q.Vu = Math.round(de.Vu * 1000) / 1000; q.bl = Math.round(de.bl * 1000) / 1000; }) }, t('rc.place.take')));
      }
      row.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { corbelUnplace: cb.id }, onclick: () => again(t('rc.place.undo.off'), null, (tx) => tx.placeDetail('corbel', cb.id, null)) }, t('rc.place.off')));
      out.push(row);
      return;
    }
    if (!cols.length) { out.push(el('p', { className: 'dc-note' }, t('rc.place.nocolumn'))); return; }
    const picked = app.selection?.();
    const col = el('select', { className: 'select-cc', dataset: { corbelPlaceAt: cb.id } }, ...cols.map((x) => el('option', { value: x.id, selected: picked?.kind === 'rc' && picked.id === x.id }, name(x))));
    const face = el('select', { className: 'select-cc', dataset: { corbelPlaceFace: cb.id } }, ...faces.map(([v, label]) => el('option', { value: v }, label)));
    const z = el('input', { type: 'text', className: 'dc-input dc-num', autocomplete: 'off', spellcheck: false, dataset: { corbelPlaceZ: cb.id } });
    // a dapped end of the model whose nib is over a face of the chosen column: start at that face and height
    const suggest = (keepFace) => {
      const c = cols.find((x) => x.id === col.value);
      let best = null;
      for (const s of app.nibs?.(c, eff(cb)) || []) if (!keepFace || String(s.face) === face.value) { best = s; break; }
      if (best && !keepFace) face.value = String(best.face);
      z.value = String(Math.round(best ? best.z : (c.z0 + c.z1) / 2));
    };
    col.addEventListener('change', () => suggest(false));
    face.addEventListener('change', () => suggest(true));
    suggest(false);
    box.append(...field(t('rc.place.column'), col), ...field(t('rc.place.faceword'), face), ...field(t('rc.place.z'), z));
    out.push(box, el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { corbelPlaceGo: cb.id }, onclick: () => {
      const r = readNum(z.value);
      if (!r.ok) { z.setAttribute('aria-invalid', 'true'); app.print(t('app.num.bad')); return; }
      again(t('rc.place.undo.corbel'), null, (tx) => tx.placeDetail('corbel', cb.id, { el: col.value, face: Number(face.value), z: r.value }));
    } }, t('rc.place.col'))));
  }
  function one(rec, ci) {
    const out = [];
    const cb = eff(rec), host = hostOf(rec);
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
    placing(cb, out);
    out.push(el('h5', { className: 'dc-fnd-h' }, t('corbel.geo')));
    if (host) out.push(el('p', { className: 'dc-note', dataset: { corbelTaken: rec.id } }, t('rc.place.taken.column')));
    const widthIn = num(cb.bw, (v) => upd((q) => { q.bw = v; if (host) q.bwOwn = true; }), 50, 5000, 'bw');
    if (host && !(rec.bwOwn && rec.bw < cb.bw + 1e-9)) widthIn.classList.add('dc-from-member');
    out.push(el('div', { className: 'dc-props', dataset: { corbelGeo: cb.id } },
      ...field(t('corbel.bw'), widthIn), ...field(t('corbel.h'), N('h', 100, 5000)), ...field(t('corbel.h1'), N('h1', 50, 5000)), ...field(t('corbel.proj'), N('proj', 50, 5000)), ...field(t('corbel.cover'), N('cover', 0, 200)),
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
