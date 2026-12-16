/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prep-ui.js — FX.1153 / FX.1154 on the page: the "Weld preparation" and "Countersunk holes" blocks of a member's Properties, and the
 * preparation list (table, CSV, JSON) at the end of the Welds tab. prep.js does the work; this draws it.
 * mountPrepUi(ctx) is called once by start(); every edit goes through ctx.edit (one undo step).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { getProfile } from './profiles.js';
import { PREP_TYPES, SIDES, PREP_DEFAULT, CONE_DEFAULT, ANGLE_RANGE, CONE_RANGE, GAP_MAX, COLUMNS, edgesOf, partPreps, prepText, coneText, prepMark, coneMark, prepRows, prepCsv, prepJson, cellText } from './prep.js';

const SHOWN = 300;
const f1 = (v) => String(Math.round(v * 10) / 10 + 0);

export function mountPrepUi(ctx) {
  const { ST, print, edit, field, numIn, selectIn, download, safeName } = ctx;
  const draft = { prep: { ...PREP_DEFAULT, edge: 0 }, cone: { ...CONE_DEFAULT, D: 0, hole: '' } };
  const rmButton = (label, data, onclick) => el('button', { type: 'button', className: 'shell-x', 'aria-label': label, dataset: { [data]: '' }, onclick }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));

  /** The block for the edge preparations of a plate. */
  function prepBlock(m, part) {
    const box = el('div', { className: 'dc-block', dataset: { prepBlock: '' } }, el('p', { className: 'dc-sub' }, tr('prep.block.title')));
    const edges = edgesOf(part), made = partPreps(part), mark = ST.marks.partMark.get(m.id) || '';
    const list = el('ul', { className: 'dc-list', dataset: { prepList: '' } });
    for (const g of made) {
      const rec = m.preps.find((x) => x.edge === g.edge);
      list.append(el('li', {}, el('span', {}, tr('prep.item', { mark: prepMark(mark, g.n), edge: g.edge + 1, text: prepText(g) })),
        rmButton(tr('prep.remove'), 'prepRemove', () => { if (edit(tr('prep.undo.remove'), (tx) => tx.removePrep(m.id, rec.id)) !== null) print(tr('prep.removed')); })));
    }
    const gone = (m.preps || []).filter((g) => g.edge >= edges.length);
    for (const g of gone) list.append(el('li', { className: 'dc-muted' }, el('span', {}, tr('prep.item.gone', { edge: g.edge + 1 })), rmButton(tr('prep.remove'), 'prepRemove', () => edit(tr('prep.undo.remove'), (tx) => tx.removePrep(m.id, g.id)))));
    if (!list.children.length) list.append(el('li', { className: 'dc-muted' }, tr('prep.none')));
    box.append(list);
    const f = draft.prep;
    if (f.edge >= edges.length) f.edge = 0;
    const form = el('form', { className: 'dc-props', dataset: { prepForm: '' } },
      ...field(tr('prep.f.edge'), selectIn(edges.map((e) => [String(e.i), tr('prep.edge.opt', { n: e.i + 1, len: f1(e.len), from: f1(e.a[0]) + ', ' + f1(e.a[1] + part.profile.b / 2), to: f1(e.b[0]) + ', ' + f1(e.b[1] + part.profile.b / 2) })]), String(f.edge), (v) => { f.edge = Number(v); })),
      ...field(tr('prep.f.type'), selectIn(PREP_TYPES.map((x) => [x, tr('prep.type.' + x)]), f.type, (v) => { f.type = v; })),
      ...field(tr('prep.f.angle'), numIn(f.angle, (v) => { f.angle = v; }, { min: ANGLE_RANGE[0] })),
      ...field(tr('prep.f.land'), numIn(f.land, (v) => { f.land = v; }, { min: 0 })),
      ...field(tr('prep.f.gap'), numIn(f.gap, (v) => { f.gap = v; }, { min: 0 })),
      ...field(tr('prep.f.side'), selectIn(SIDES.map((x) => [x, tr('prep.side.' + x)]), f.side, (v) => { f.side = v; })),
      el('div', { className: 'dc-actions span' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc', dataset: { prepAdd: '' } }, tr('prep.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of form.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      if (edit(tr('prep.undo.add'), (tx) => tx.addPrep(m.id, f))) print(tr('prep.added'));
    });
    box.append(form, el('p', { className: 'dc-note' }, tr('prep.note.edge', { thickness: f1(part.profile.t) })), el('p', { className: 'dc-note' }, tr('prep.note.weight')));
    return box;
  }

  /** The block for the cone holes of any member that has holes of its own. */
  function coneBlock(m, part) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    if (!m.holes.length) return null;
    const mark = ST.marks.partMark.get(m.id) || '';
    const box = el('div', { className: 'dc-block', dataset: { coneBlock: '' } }, el('p', { className: 'dc-sub' }, tr('cone.block.title')));
    const list = el('ul', { className: 'dc-list', dataset: { coneList: '' } });
    const withCone = m.holes.filter((h) => h.cone);
    withCone.forEach((h, k) => list.append(el('li', {}, el('span', {}, tr('cone.item', { mark: coneMark(mark, k + 1), text: coneText(h.d, h.cone), x: f1(h.x), y: f1(h.y) })),
      rmButton(tr('cone.remove'), 'coneRemove', () => { if (edit(tr('cone.undo.remove'), (tx) => tx.setHoleCone(m.id, h.id, null)) !== null) print(tr('cone.removed')); }))));
    if (!withCone.length) list.append(el('li', { className: 'dc-muted' }, tr('cone.none')));
    box.append(list);
    const f = draft.cone;
    if (!m.holes.some((h) => h.id === f.hole)) { f.hole = m.holes[0].id; f.D = 0; }
    const cur = () => m.holes.find((h) => h.id === f.hole);
    if (!(f.D > 0)) f.D = Math.round(cur().d * 1.6 * 10) / 10;
    const form = el('form', { className: 'dc-props', dataset: { coneForm: '' } },
      ...field(tr('cone.f.hole'), selectIn(m.holes.map((h) => [h.id, tr('cone.hole.opt', { d: f1(h.d), x: f1(h.x), y: f1(h.y) })]), f.hole, (v) => { f.hole = v; f.D = 0; ctx.renderProps(); })),
      ...field(tr('cone.f.D'), numIn(f.D, (v) => { f.D = v; }, { min: 1 })),
      ...field(tr('cone.f.angle'), numIn(f.angle, (v) => { f.angle = v; }, { min: CONE_RANGE[0] })),
      ...field(tr('cone.f.side'), selectIn(SIDES.map((x) => [x, tr('prep.side.' + x)]), f.side, (v) => { f.side = v; })),
      el('div', { className: 'dc-actions span' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc', dataset: { coneAdd: '' } }, tr('cone.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of form.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      if (edit(tr('cone.undo.add'), (tx) => tx.setHoleCone(m.id, f.hole, { D: f.D, angle: f.angle, side: f.side }))) print(tr('cone.added'));
    });
    box.append(form, el('p', { className: 'dc-note' }, tr('cone.note')));
    return box;
  }

  /** The blocks of one member's Properties. */
  function memberBlocks(m, part) {
    if (!part || (m.type !== 'plate' && !m.holes.length)) return [];
    const out = [];
    if (m.type === 'plate' && part.profile.kind === 'PL') out.push(prepBlock(m, part));
    const c = coneBlock(m, part);
    if (c) out.push(c);
    return out;
  }

  /** The preparation list at the end of the Welds tab. */
  function panel() {
    const rows = prepRows(ST.built, ST.marks), out = [];
    const exportList = (kind) => {
      if (!rows.length) { print(tr('prep.list.none')); return; }
      const stem = safeName() + ' ' + tr('prep.file');
      if (kind === 'json') download(stem + '.json', prepJson(rows, ST.model.state.name), 'application/json');
      else download(stem + '.csv', '﻿' + prepCsv(rows), 'text/csv');
      print(tr('prep.list.saved', { n: rows.length }));
    };
    const btn = (label, data, fn) => el('button', { type: 'button', className: 'dc-linkbtn', dataset: { [data]: '' }, onclick: fn }, label);
    out.push(el('div', { className: 'dc-rep-head', dataset: { prepPanel: '' } }, el('h3', {}, tr('prep.list.title', { n: rows.length })), btn(tr('weld.export.csv'), 'prepCsv', () => exportList('csv')), btn(tr('weld.export.json'), 'prepJson', () => exportList('json'))));
    if (!rows.length) out.push(el('p', { className: 'dc-note' }, tr('prep.list.empty')));
    else {
      const numeric = new Set(['angle', 'land', 'gap', 'depth', 'length', 'hole', 'cone', 'x', 'y', 'number']);
      out.push(el('table', { className: 'dc-table', dataset: { prepTable: '' } },
        el('thead', {}, el('tr', {}, ...COLUMNS.map((c) => el('th', { scope: 'col', className: numeric.has(c) ? 'n' : '' }, tr('prep.col.' + c))))),
        el('tbody', {}, ...rows.slice(0, SHOWN).map((r) => el('tr', {}, ...COLUMNS.map((c) => el('td', { className: numeric.has(c) ? 'n' : '' }, cellText(r, c))))))));
      if (rows.length > SHOWN) out.push(el('p', { className: 'dc-note' }, tr('weld.list.more', { n: SHOWN, total: rows.length })));
    }
    out.push(el('p', { className: 'dc-note' }, tr('prep.list.note')));
    return out;
  }

  return { memberBlocks, panel };
}
