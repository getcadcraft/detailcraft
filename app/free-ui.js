/* SPDX-License-Identifier: Apache-2.0 */
/**
 * free-ui.js — FX.852 (suggestion 2406): free placing of single bolts and single welds, anywhere, not only where a connection or a CSV file puts them.
 * mountFreeUi(ctx) is called once by start(). Two tools share the plate tool's picking plane (a level, a lettered or a numbered grid line):
 *   bolt  a click puts one loose bolt (or anchor rod) there, its axis along the plane's normal (or the other way); typed "x, y, z" works too.
 *   weld  a click puts one spot weld on the plate face nearest the point (within the tolerance), the same record the Welds tab's CSV makes.
 * A placed bolt is the model's loose bolt (the kind an IFC file brings in): it stays where it is, shows in 3D, in the bolt list and in the IFC export.
 * Every change is one undo step (ctx.edit); everything is stored through Model.addBolt / removeBolts / addSpotWelds / removeSpotWelds.
 */
import { pieceKey } from './view-hidden.js';
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { readNum } from './numtext.js';
import { plateShapes, snapPoint, SPOT_TOL, fmt } from './weld-list.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const MAX_LIST = 200;

export function mountFreeUi(ctx) {
  const { ST, opts, print, edit } = ctx;
  const renderProps = () => ctx.renderProps();
  const field = (...a) => ctx.field(...a), numIn = (...a) => ctx.numIn(...a), selectIn = (...a) => ctx.selectIn(...a);
  opts.free = { kind: 'BOLT', d: 20, length: 60, grade: '8.8', flip: false, spotD: 0, tol: SPOT_TOL };
  const state = () => ST.model.state;

  /** The bolt the options describe, at a point, along the plane's normal (or against it). */
  function boltAt(p, axis) {
    const o = opts.free, n = ctx.plateUi.plane().n.map((v) => (o.flip ? -v : v));
    return { kind: o.kind, d: o.d, length: o.length, grade: o.grade, head: p.map(r3), axis: axis || n, phase: ST.curPhase };
  }
  /** FX.1358: the plate member a bolt goes through (its head or shank within 1 mm of it): the bolt is tied to it. */
  function plateUnder(b, shapes) {
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const hit = snapPoint(shapes, b.head.map((v, i) => v + b.axis[i] * b.length * k), 1);
      if (hit && ST.model.member(hit.on)) return hit.on;
    }
    return null;
  }
  function addBolts(list) {
    const ids = [];
    const shapes = plateShapes(ST.built?.parts || []);
    for (const b of list) { const on = plateUnder(b, shapes); if (on) b.on = on; }
    const ok = edit(tr('free.undo.bolt'), (tx) => { for (const b of list) ids.push(tx.addBolt(b)); });
    return ok === null || ok === false ? [] : ids;
  }
  /** One click or one typed point puts a bolt there. */
  function placeBolt(n) {
    const o = opts.free;
    const [id] = addBolts([boltAt(n.p)]);
    if (id) print(tr('free.bolt.done', { kind: tr(o.kind === 'ANCHORBOLT' ? 'free.kind.rod' : 'free.kind.bolt'), d: fmt(o.d), l: fmt(o.length), at: n.p.map(fmt).join(', ') }));
    return id || null;
  }
  /** One click puts a spot weld on the nearest plate face. */
  function placeWeld(n) {
    const o = opts.free, off = ST.hidden.off, hit = snapPoint(plateShapes(off ? ST.built.parts.filter((p) => !off(pieceKey(p))) : ST.built.parts), n.p, o.tol);   // never on a plate that is not seen
    if (!hit) { print(tr('free.weld.off', { tol: fmt(o.tol) })); return null; }
    if ((state().spotWelds || []).some((w) => Math.hypot(w.p[0] - hit.p[0], w.p[1] - hit.p[1], w.p[2] - hit.p[2]) <= 0.5)) { print(tr('free.weld.dup')); return null; }
    const id = edit(tr('free.undo.weld'), (tx) => tx.addSpotWelds([{ p: hit.p.map(r3), on: hit.on, ...(o.spotD > 0 ? { d: o.spotD } : {}) }]));
    if (id === null || id === false) return null;
    ST.reportTab = 'welds';
    print(tr('free.weld.done', { mark: ST.marks.partMark.get(hit.on) || '', at: hit.p.map(fmt).join(', ') }));
    return hit.on;
  }
  /** A click in the view (placeAt hands it here for both tools). */
  function click(n) { return ST.tool === 'weld' ? placeWeld(n) : placeBolt(n); }

  /** "x, y, z" per line (or ";"); for a bolt optionally ", ax, ay, az" (a direction). */
  function typePoints(text) {
    const rows = String(text).split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
    if (!rows.length) { print(tr('free.err.type')); return false; }
    const pts = [];
    for (const row of rows) {
      const cells = row.split(',').map((s) => s.trim()), nums = cells.map((c) => readNum(c));
      const n = nums.length;
      if (nums.some((x) => !x.ok) || (n !== 3 && !(ST.tool === 'bolt' && n === 6))) { print(tr('free.err.line', { line: row })); return false; }
      const v = nums.map((x) => x.value);
      if (n === 6 && Math.hypot(v[3], v[4], v[5]) < 1e-9) { print(tr('free.err.axis', { line: row })); return false; }
      pts.push({ p: v.slice(0, 3), axis: n === 6 ? v.slice(3) : null });
    }
    if (ST.tool === 'weld') { let done = 0; for (const q of pts) if (placeWeld({ p: q.p })) done++; return done > 0; }
    const ids = addBolts(pts.map((q) => boltAt(q.p, q.axis)));
    if (ids.length) print(tr('free.bolt.many', { n: ids.length }));
    return ids.length > 0;
  }

  const button = (text, onclick, data = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick, dataset: data }, text);
  const removeX = (label, onclick, data = {}) => el('button', { type: 'button', className: 'shell-x', title: label, 'aria-label': label, onclick, dataset: data }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));

  /** The right-hand panel of the two tools. */
  function options() {
    const o = opts.free, bolt = ST.tool === 'bolt', P = ctx.plateUi.plane();
    const p = el('div', { className: 'dc-props' });
    if (bolt) {
      p.append(...field(tr('free.f.kind'), selectIn([['BOLT', tr('free.kind.bolt')], ['ANCHORBOLT', tr('free.kind.rod')]], o.kind, (v) => { o.kind = v; })),
        ...field(tr('free.f.d'), numIn(o.d, (v) => { o.d = v; }, { id: 'dc-free-d', min: 3 })),
        ...field(tr('free.f.length'), numIn(o.length, (v) => { o.length = v; }, { id: 'dc-free-length', min: 5 })),
        ...field(tr('free.f.grade'), selectIn(['4.6', '5.6', '8.8', '10.9', '12.9', 'A2-70', 'A4-80'].map((g) => [g, g]), o.grade, (v) => { o.grade = v; })));
      const flip = el('input', { type: 'checkbox', id: 'dc-free-flip', checked: !!o.flip, onchange: (e) => { o.flip = e.target.checked; } });
      p.append(...field(tr('free.f.flip'), flip));
    } else {
      p.append(...field(tr('free.f.spot-d'), numIn(o.spotD, (v) => { o.spotD = v >= 0 ? v : 0; }, { id: 'dc-free-spotd', min: 0 })),
        ...field(tr('free.f.tol'), numIn(o.tol, (v) => { o.tol = v > 0 && v <= 100 ? v : SPOT_TOL; }, { id: 'dc-free-tol', min: 0 })));
    }
    p.append(...field(tr('shape.f.plane'), selectIn(ctx.plateUi.planes().map((q) => [q.key, q.label]), P.key, (v) => { opts.shape.plane = v; ctx.plateUi.follow(); renderProps(); }, { id: 'dc-free-plane' })),
      ...field(tr('shape.f.step'), numIn(opts.shape.step, (v) => { opts.shape.step = v > 0 ? v : 1; if (ST.view?.free) ST.view.free.step = opts.shape.step; }, { id: 'dc-free-step' })));

    const typed = el('textarea', { className: 'dc-input', rows: 3, id: 'dc-free-type', spellcheck: false, placeholder: bolt ? '1200, 300, 0; 1200, 450, 0, 0, 0, 1' : '1200, 300, 0' });   // i18n-ignore: coordinates
    const form = el('form', { className: 'dc-block', dataset: { freeType: '' } },
      el('label', { for: 'dc-free-type', className: 'dc-sub' }, tr(bolt ? 'free.type.bolt' : 'free.type.weld')), typed,
      el('p', { className: 'dc-note' }, tr(bolt ? 'free.type.note.bolt' : 'free.type.note.weld')),
      el('div', { className: 'dc-actions' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('free.add'))));
    form.addEventListener('submit', (e) => { e.preventDefault(); if (typePoints(typed.value)) typed.value = ''; });

    const out = [p, el('p', { className: 'dc-note' }, tr(bolt ? 'free.help.bolt' : 'free.help.weld')), form];
    const s = state(), list = bolt ? (s.bolts || []) : (s.spotWelds || []);
    if (list.length) {
      out.push(el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr(bolt ? 'free.list.bolts' : 'free.list.welds', { n: list.length })),
        el('ul', { className: 'dc-list', dataset: bolt ? { freeBolts: '' } : { freeWelds: '' } }, ...list.slice(0, MAX_LIST).map((x, i) => {
          const label = bolt ? tr('free.item.bolt', { n: i + 1, d: fmt(x.d), l: fmt(x.length), at: x.head.map(fmt).join(', ') })
            : tr('free.item.weld', { n: x.name || String(i + 1), mark: ST.marks.partMark.get(x.on) || tr('weld.spot.no-plate'), at: x.p.map(fmt).join(', ') });
          const gone = () => { if (edit(tr(bolt ? 'free.undo.bolt-remove' : 'free.undo.weld-remove'), (tx) => (bolt ? tx.removeBolts([x.id]) : tx.removeSpotWelds([x.id]))) !== null) renderProps(); };
          return el('li', {}, el('span', { className: 'dc-ellip' }, label), removeX(tr(bolt ? 'free.remove.bolt' : 'free.remove.weld', { n: i + 1 }), gone, { freeRemove: String(x.id) }));
        })),
        list.length > MAX_LIST ? el('p', { className: 'dc-note' }, tr('free.list.more', { n: MAX_LIST, total: list.length })) : null));
    }
    return out;
  }

  return { click, placeBolt, placeWeld, typePoints, options };
}
