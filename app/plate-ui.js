/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plate-ui.js — the page side of FX.852: drawing a plate by its outline (picked or typed points), editing a plate's points,
 * the tapered welded I-beam tool and its sizes, and welding parts into one assembly. mountPlateUi(ctx) is called once by
 * start(); every edit goes through ctx.edit (one undo step).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { nodeName } from './model.js';
import { getProfile, plateName } from './profiles.js';
import { plateFromWorld, bulgeFromRadius, radiusOf, rectOutline, outlineArea, arcOf, tessellate } from './plate.js';
import { edgeWeldPath, edgeLength } from './edge-weld.js';   // FX.1358
import { BUILTUP_DEFAULTS, addBuiltup, updateBuiltup, builtupOf } from './builtup.js';
import { toWorld, toLocal, frame, voffFor, dist } from './geom.js';
import { readNum } from './numtext.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const show = (v) => String(Math.round(v * 100) / 100 + 0);

export function mountPlateUi(ctx) {
  const { ST, opts, print, edit, ui } = ctx;
  // made further down in start(): read when used, never at mount
  const renderProps = () => ctx.renderProps(), setSelection = (r) => ctx.setSelection(r), setView = (m) => ctx.setView(m);
  const field = (...a) => ctx.field(...a), numIn = (...a) => ctx.numIn(...a), selectIn = (...a) => ctx.selectIn(...a), materialOptions = () => ctx.materialOptions();
  opts.shape = { t: 12, material: 'S355', plane: '', step: 10 };
  opts.taper = { ...BUILTUP_DEFAULTS, material: 'S355', dir: 0 };
  let sketch = [];                       // the outline being drawn: [{ a, b (plane coordinates), r (radius of the edge that leaves it) }]

  // ---- the plane a plate is drawn on: a level (plan), a lettered grid line (elevation) or a numbered one ----
  function planes() {
    const s = ST.model.state;
    return [
      ...s.levels.map((l, i) => ({ key: 'z:' + i, label: tr('shape.plane.level', { name: l.name }), n: [0, 0, 1], axes: ['X', 'Y'], to3: (a, b) => [a, b, l.z], to2: (p) => [p[0], p[1]], at: l })),
      ...s.grids.y.map((g) => ({ key: 'y:' + g.label, label: tr('shape.plane.lettered', { name: g.label }), n: [0, -1, 0], axes: ['X', 'Z'], to3: (a, b) => [a, g.at, b], to2: (p) => [p[0], p[2]], at: g })),
      ...s.grids.x.map((g) => ({ key: 'x:' + g.label, label: tr('shape.plane.numbered', { name: g.label }), n: [1, 0, 0], axes: ['Y', 'Z'], to3: (a, b) => [g.at, a, b], to2: (p) => [p[1], p[2]], at: g })),
    ];
  }
  const plane = () => planes().find((p) => p.key === opts.shape.plane) || planes()[0];

  /** The view follows the plane, and the pointer picks points on it. Called by setTool for every tool. */
  function toolStarted(tool) {
    sketch = [];
    if (!ST.view) return;
    ST.view.free = null;
    ST.view.sketch = null;
    if (tool !== 'shape' && tool !== 'bolt' && tool !== 'weld') return;   // FX.852: single bolts and welds pick on the same plane
    if (!opts.shape.plane) {
      const p = ST.viewMode === 'elevation' ? 'y:' + ui.vgrid.value : 'z:' + Math.max(0, ST.model.state.levels.findIndex((l) => l.name === ui.vlevel.value));
      opts.shape.plane = p;
    }
    follow();
  }
  function follow() {
    const P = plane();
    if (!ST.view || !P) return;
    if (P.key.startsWith('z:')) { ui.vlevel.value = P.at.name; setView('plan'); }
    else if (P.key.startsWith('y:')) { ui.vgrid.value = P.at.label; setView('elevation'); }
    else setView('3d');
    ST.view.free = { n: P.n, p: P.to3(0, 0), step: opts.shape.step };
    drawSketch();
  }
  function drawSketch() {
    if (!ST.view) return;
    const P = plane();
    ST.view.sketch = sketch.map((q) => P.to3(q.a, q.b));
    ST.view.drawOverlay();
  }
  function addPoint(a, b, r = 0) {
    const last = sketch[sketch.length - 1];
    if (last && Math.hypot(last.a - a, last.b - b) < 0.5) return;
    sketch.push({ a: r3(a), b: r3(b), r });
    drawSketch();
    renderProps();
    print(tr(sketch.length < 3 ? 'shape.how.more' : 'shape.how.close', { n: sketch.length, a: show(a), b: show(b) }));
  }
  /** A click in the view: a point; on the first point again, the plate is made. */
  function shapeClick(n) {
    const P = plane(), [a, b] = P.to2(n.p);
    if (sketch.length >= 3 && Math.hypot(sketch[0].a - a, sketch[0].b - b) <= Math.max(opts.shape.step, 0.5)) { finishShape(); return; }
    addPoint(a, b);
  }
  function dropPoint() { if (sketch.length) { sketch.pop(); drawSketch(); renderProps(); print(tr('shape.undone', { n: sketch.length })); return true; } return false; }

  /** The plate from the points; arcs: a radius is the edge from its point to the next, + bulging outward. */
  function finishShape() {
    const P = plane(), o = opts.shape;
    if (sketch.length < 2 || (sketch.length === 2 && !sketch.some((q) => q.r))) { print(tr('shape.err.few')); return null; }
    let area = 0;
    for (let i = 0; i < sketch.length; i++) { const p = sketch[i], q = sketch[(i + 1) % sketch.length]; area += p.a * q.b - q.a * p.b; }
    const loop = [];
    for (let i = 0; i < sketch.length; i++) {
      const p = sketch[i], q = sketch[(i + 1) % sketch.length];
      const k = bulgeFromRadius([p.a, p.b], [q.a, q.b], p.r);
      if (k === null) { print(tr('shape.err.radius', { n: i + 1 })); return null; }
      const w = P.to3(p.a, p.b);
      loop.push(k ? [w[0], w[1], w[2], area < 0 ? -k : k] : w);
    }
    const g = plateFromWorld({ loops3: [loop], normal: P.n, thickness: o.t });
    if (g.error) { print(tr('plate.err.' + g.error)); return null; }
    const id = edit(tr('app.undo.place.plate'), (tx) => tx.addMember({ type: 'plate', profile: plateName(g.t, g.w), material: o.material, position: 'middle', rotation: g.rotation, start: g.start, end: g.end, ...(g.outline ? { outline: g.outline } : {}), phase: ST.curPhase }));
    if (!id) return null;
    sketch = [];
    drawSketch();
    renderProps();
    const part = ST.built.byId.get(id);
    print(tr('shape.done', { mark: ST.marks.partMark.get(id) || '', l: show(g.L), w: show(g.w), t: show(g.t), kg: (part?.weight || 0).toFixed(2) }));
    return id;
  }

  /** "x, y" lines (or ";"-separated), each optionally ", radius"; "@dx, dy" counts from the point before. */
  function typePoints(text) {
    const rows = String(text).split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
    if (!rows.length) { print(tr('shape.err.type')); return false; }
    const added = [];
    let last = sketch[sketch.length - 1] || { a: 0, b: 0 };
    for (const row of rows) {
      const rel = row.startsWith('@');
      const cells = (rel ? row.slice(1) : row).split(',').map((s) => s.trim());
      const nums = cells.map((c) => readNum(c));
      if (cells.length < 2 || cells.length > 3 || nums.some((n) => !n.ok)) { print(tr('shape.err.line', { line: row })); return false; }
      const q = { a: r3((rel ? last.a : 0) + nums[0].value), b: r3((rel ? last.b : 0) + nums[1].value), r: nums[2]?.value || 0 };
      added.push(q);
      last = q;
    }
    sketch.push(...added);
    drawSketch();
    renderProps();
    print(tr(sketch.length < 3 ? 'shape.how.more' : 'shape.how.close', { n: sketch.length, a: show(last.a), b: show(last.b) }));
    return true;
  }

  const button = (text, onclick, o = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc' + (o.danger ? ' btn-danger' : ''), onclick, disabled: !!o.disabled, dataset: o.data || {} }, text);

  function shapeOptions() {
    const o = opts.shape, P = plane();
    const p = el('div', { className: 'dc-props' });
    p.append(...field(tr('app.f.thickness'), numIn(o.t, (v) => { o.t = v; }, { id: 'dc-shape-t' })),
      ...field(tr('app.f.material'), selectIn(materialOptions(), o.material, (v) => { o.material = v; })),
      ...field(tr('shape.f.plane'), selectIn(planes().map((q) => [q.key, q.label]), P.key, (v) => { o.plane = v; sketch = []; follow(); renderProps(); }, { id: 'dc-shape-plane' })),
      ...field(tr('shape.f.step'), numIn(o.step, (v) => { o.step = v > 0 ? v : 1; if (ST.view?.free) ST.view.free.step = o.step; }, { id: 'dc-shape-step' })));
    const list = el('ol', { className: 'dc-list', dataset: { shapePoints: '' } }, ...sketch.map((q) => el('li', {}, el('span', {}, tr(q.r ? 'shape.point.arc' : 'shape.point', { a: P.axes[0], av: show(q.a), b: P.axes[1], bv: show(q.b), r: show(q.r) })))));
    const typed = el('textarea', { className: 'dc-input', rows: 3, id: 'dc-shape-type', spellcheck: false, placeholder: '0, 0; @1000, 0; @0, 200; @-1000, -100' });   // i18n-ignore: coordinates
    const form = el('form', { className: 'dc-block', dataset: { shapeType: '' } },
      el('label', { for: 'dc-shape-type', className: 'dc-sub' }, tr('shape.type', { a: P.axes[0], b: P.axes[1] })), typed,
      el('p', { className: 'dc-note' }, tr('shape.type.note')),
      el('div', { className: 'dc-actions' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('shape.add'))));
    form.addEventListener('submit', (e) => { e.preventDefault(); typePoints(typed.value); });
    const acts = el('div', { className: 'dc-actions' },
      button(tr('shape.finish'), finishShape, { disabled: sketch.length < 2, data: { shapeFinish: '' } }),
      button(tr('shape.remove-last'), dropPoint, { disabled: !sketch.length }));
    return [p, el('p', { className: 'dc-note' }, tr('shape.help')), el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr('shape.points', { n: sketch.length })), list, acts), form];
  }

  // ---- the tapered beam ----
  const TAPER_FIELDS = ['d0', 'd1', 'L', 'bf', 'tf', 'tw', 'weld'];
  const taperFields = (spec, p, id) => { for (const k of TAPER_FIELDS) p.append(...field(tr('builtup.f.' + k), numIn(spec[k], (v) => { spec[k] = v; }, { id: id + k }))); };
  function taperOptions() {
    const o = opts.taper;
    const p = el('div', { className: 'dc-props' });
    taperFields(o, p, 'dc-tp-');
    p.append(...field(tr('app.f.material'), selectIn(materialOptions(), o.material, (v) => { o.material = v; })),
      ...field(tr('builtup.f.dir'), numIn(o.dir, (v) => { o.dir = v; }, { id: 'dc-tp-dir' })));
    return [p, el('p', { className: 'dc-note' }, tr('builtup.help'))];
  }
  /** The underside of the bottom flange starts on the node and runs in the plan direction. */
  function placeTaper(n) {
    const o = opts.taper, a = o.dir * Math.PI / 180;
    const made = edit(tr('builtup.undo.place'), (tx) => addBuiltup(tx, { ...o, P: n.p, x: [r3(Math.cos(a)), r3(Math.sin(a)), 0], up: [0, 0, 1], phase: ST.curPhase }));
    if (made) print(tr('builtup.done', { mark: ST.marks.asmMark.get(made.web) || '', node: nodeName(ST.model.state, n.p), d0: show(o.d0), d1: show(o.d1), L: show(o.L) }));
  }

  // ---- a selected plate's points ----
  function outlineProps(m) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    if (m.type !== 'plate' || !prof || prof.kind !== 'PL') return [];
    const w = prof.b, o = m.outline || rectOutline(dist(m.start, m.end), w);
    const loops = [o.pts, ...(o.inner || [])];
    const save = (next, label = 'plate.undo.points') => {
      const ok = edit(tr(label), (tx) => tx.updateMember(m.id, { outline: { pts: next[0], inner: next.slice(1) } }));
      if (!ok) renderProps();
      return ok;
    };
    const copy = () => loops.map((l) => l.map((q) => q.slice()));
    const box = el('details', { className: 'dc-block', dataset: { outline: '' }, open: !!m.outline || ST.outlineOpen === m.id },
      el('summary', { className: 'dc-sub' }, tr('plate.points', { n: loops.reduce((s, l) => s + l.length, 0) })));
    box.addEventListener('toggle', () => { ST.outlineOpen = box.open ? m.id : null; });
    const table = el('table', { className: 'dc-points' }, el('thead', {}, el('tr', {}, ...['plate.col.no', 'plate.col.x', 'plate.col.y', 'plate.col.r'].map((k) => el('th', { scope: 'col' }, tr(k))), el('th', {}, el('span', { className: 'visually-hidden' }, tr('plate.col.actions'))))));
    const body = el('tbody', {});
    let no = 0;
    loops.forEach((loop, li) => {
      if (li) body.append(el('tr', {}, el('td', { colSpan: 5, className: 'dc-muted' }, tr('plate.cutout', { n: li }))));
      loop.forEach((q, i) => {
        const n = ++no, nextAt = (i + 1) % loop.length;
        const cell = (value, key, onSet) => { const inp = numIn(value, onSet, { id: 'dc-pt-' + n + key }); inp.value = show(value); inp.setAttribute('aria-label', tr('plate.pt.' + key, { n })); return el('td', {}, inp); };
        const setXY = (k, v) => { const next = copy(); next[li][i][k] = k ? r3(v - w / 2) : r3(v); save(next); };
        const setR = (v) => {
          const next = copy(), k = bulgeFromRadius(next[li][i], next[li][nextAt], v);
          if (k === null) { print(tr('shape.err.radius', { n })); renderProps(); return; }
          next[li][i] = k ? [next[li][i][0], next[li][i][1], k] : [next[li][i][0], next[li][i][1]];
          save(next);
        };
        const insert = () => {
          const next = copy(), a = next[li][i], b = next[li][nextAt], g = arcOf(a, b, a[2] || 0);
          let mid;
          if (g) { const ang = g.a0 + g.sweep / 2, half = Math.tan(g.sweep / 8); mid = [g.c[0] + g.r * Math.cos(ang), g.c[1] + g.r * Math.sin(ang), half]; next[li][i] = [a[0], a[1], half]; }
          else mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          next[li].splice(i + 1, 0, mid);
          if (save(next, 'plate.undo.point-add')) print(tr('plate.point.added', { n: n + 1 }));
        };
        const remove = () => { const next = copy(); next[li].splice(i, 1); if (li && next[li].length < 3) next.splice(li, 1); save(next, 'plate.undo.point-remove'); };
        body.append(el('tr', {}, el('th', { scope: 'row' }, String(n)), cell(q[0], 'x', (v) => setXY(0, v)), cell(q[1] + w / 2, 'y', (v) => setXY(1, v)), cell(radiusOf(q, loop[nextAt], q[2] || 0), 'r', setR),
          el('td', { className: 'dc-points-acts' },
            el('button', { type: 'button', className: 'shell-x', title: tr('plate.point.add', { n }), 'aria-label': tr('plate.point.add', { n }), onclick: insert, dataset: { addPoint: String(n) } }, el('i', { className: 'bi bi-plus-lg', 'aria-hidden': 'true' })),
            el('button', { type: 'button', className: 'shell-x', title: tr('plate.point.remove', { n }), 'aria-label': tr('plate.point.remove', { n }), onclick: remove, dataset: { removePoint: String(n) } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })))));
      });
    });
    table.append(body);
    box.append(table, el('p', { className: 'dc-note' }, tr('plate.points.note')));
    return [box, edgeWeldBlock(m)];
  }

  // ---- FX.1358: fillet welds along the selected plate's edges ----
  const edgeAdd = { edge: 0, from: 0, length: 0, size: 6, side: 'near' };
  function edgeWeldBlock(m) {
    const part = ST.built.byId.get(m.id), mine = (ST.model.state.edgeWelds || []).filter((w) => w.on === m.id);
    const box = el('details', { className: 'dc-block', dataset: { edgeWelds: '' }, open: ST.edgeWeldsOpen === m.id }, el('summary', { className: 'dc-sub' }, tr('edgeweld.title', { n: mine.length })));
    box.addEventListener('toggle', () => { ST.edgeWeldsOpen = box.open ? m.id : null; });
    if (!part) return box;
    const count = (part.outline || rectOutline(part.length, part.profile.b)).pts.length;
    if (edgeAdd.edge >= count) edgeAdd.edge = 0;
    const edges = Array.from({ length: count }, (_, i) => [String(i), tr('edgeweld.edge', { n: i + 1, a: i + 1, b: (i + 1) % count + 1, len: show(edgeLength(part, i)) })]);
    const num = (key, min) => numIn(edgeAdd[key], (v) => { edgeAdd[key] = v; }, { id: 'dc-ew-' + key, min });
    const p = el('form', { className: 'dc-props', dataset: { edgeWeldForm: '' } },
      ...field(tr('edgeweld.f.edge'), selectIn(edges, String(edgeAdd.edge), (v) => { edgeAdd.edge = Number(v); }, { id: 'dc-ew-edge' })),
      ...field(tr('edgeweld.f.from'), num('from', 0)), ...field(tr('edgeweld.f.length'), num('length', 0)), ...field(tr('edgeweld.f.size'), num('size', 1)),
      ...field(tr('edgeweld.f.side'), selectIn([['near', tr('prep.side.near')], ['far', tr('prep.side.far')]], edgeAdd.side, (v) => { edgeAdd.side = v; }, { id: 'dc-ew-side' })),
      el('div', { className: 'dc-actions span' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc', dataset: { edgeWeldAdd: '' } }, tr('edgeweld.add'))));
    p.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of p.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      const rec = { on: m.id, ...edgeAdd }, path = edgeWeldPath(part, rec);
      const total = edgeLength(part, rec.edge);
      if (!path || !(rec.size >= 1 && rec.size <= 50) || rec.from < 0 || rec.length < 0 || rec.from + rec.length > total + 0.5) { print(tr('edgeweld.err', { n: rec.edge + 1, len: show(total) })); return; }
      ST.edgeWeldsOpen = m.id;
      if (edit(tr('edgeweld.undo.add'), (tx) => tx.addEdgeWeld(rec))) print(tr('edgeweld.done', { len: show(path.length), n: rec.edge + 1 }));
    });
    const list = el('ul', { className: 'dc-list', dataset: { edgeWeldList: '' } }, ...mine.map((w, i) => {
      const label = tr('edgeweld.item', { n: w.edge + 1, from: show(w.from), len: show(edgeWeldPath(part, w)?.length || 0), size: show(w.size), side: tr('prep.side.' + w.side) });
      const gone = () => { ST.edgeWeldsOpen = m.id; if (edit(tr('edgeweld.undo.remove'), (tx) => tx.removeEdgeWelds([w.id])) !== null) renderProps(); };
      return el('li', {}, el('span', { className: 'dc-ellip' }, label), el('button', { type: 'button', className: 'shell-x', title: tr('edgeweld.remove', { n: i + 1 }), 'aria-label': tr('edgeweld.remove', { n: i + 1 }), onclick: gone, dataset: { edgeWeldRemove: w.id } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })));
    }));
    box.append(p, list);
    return box;
  }

  // ---- FX.1358: the selected plate's corners as grips in the view ----
  function gripPlate() {
    const m = ST.tool === 'select' && !ST.multi.length && ST.sel?.kind === 'member' ? ST.model.member(ST.sel.id) : null;
    const prof = m && m.type === 'plate' ? getProfile(m.profile, ST.model.state.profiles) : null;
    if (!prof || prof.kind !== 'PL' || !ST.built.byId.get(m.id)) return null;
    const o = m.outline || rectOutline(dist(m.start, m.end), prof.b);
    return { m, f: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, prof.depth), loops: [o.pts, ...(o.inner || [])] };
  }
  let dragged = null;
  const cornerGrips = {
    list() {
      const g = gripPlate();
      return g ? g.loops.flatMap((loop, li) => loop.map((q, i) => ({ id: g.m.id, li, i, p: toWorld(g.f, q[0], q[1], 0, g.voff), n: g.f.v }))).slice(0, 400) : [];
    },
    begin() { dragged = null; },
    /** The pointer is at `p` on the plate's plane: the corner moves by whole pick steps. Returns the loop to draw. */
    move(grip, p) {
      const g = gripPlate();
      if (!g || g.m.id !== grip.id) return null;
      const step = opts.shape.step > 0 ? opts.shape.step : 1, at = toLocal(g.f, p, g.voff);
      const loops = g.loops.map((l) => l.map((q) => q.slice()));
      const q = loops[grip.li][grip.i];
      q[0] = r3(q[0] + Math.round((at.x - q[0]) / step) * step);
      q[1] = r3(q[1] + Math.round((at.u - q[1]) / step) * step);
      const was = g.loops[grip.li][grip.i];
      dragged = q[0] === was[0] && q[1] === was[1] ? null : { id: g.m.id, loops };
      print(tr('plate.drag.at', { x: show(q[0] - was[0]), y: show(q[1] - was[1]) }));
      return tessellate(loops[grip.li]).map(([x, y]) => toWorld(g.f, x, y, 0, g.voff));
    },
    end() {
      const d = dragged; dragged = null;
      if (!d) return;
      if (edit(tr('plate.undo.points'), (tx) => tx.updateMember(d.id, { outline: { pts: d.loops[0], inner: d.loops.slice(1) } }))) print(tr('plate.drag.done'));
      else renderProps();
    },
    cancel() { dragged = null; },
  };

  /** The numbers of a selected shaped plate's corners, shown on it in the view. */
  function cornerMarks() {
    const m = ST.sel?.kind === 'member' ? ST.model.member(ST.sel.id) : null;
    if (!m?.outline) return null;
    const prof = getProfile(m.profile, ST.model.state.profiles), f = frame(m.start, m.end, m.rotation), voff = voffFor(m.position, prof.depth);
    const size = Math.max(22, Math.min(260, Math.min(dist(m.start, m.end), prof.b * 3) / 14));
    return { size, at: [m.outline.pts, ...(m.outline.inner || [])].flat().slice(0, 200).map((q, i) => ({ text: String(i + 1), p: toWorld(f, q[0], q[1], prof.t / 2 + size / 2, voff) })) };
  }

  // ---- assemblies and the tapered beam's sizes ----
  const mainOfAsm = (m) => m.attach || m.id;
  const partsOfAsm = (mainId) => ST.model.state.members.filter((q) => q.id === mainId || q.attach === mainId);
  function assemblyProps(m) {
    const out = [];
    const b = builtupOf(ST.model.state, m.id);
    if (b) {
      const spec = { ...b.spec, material: b.web.material };
      const p = el('form', { className: 'dc-props dc-block', dataset: { builtup: '' } }, el('p', { className: 'dc-sub' }, tr('builtup.title')));
      taperFields(spec, p, 'dc-bu-');
      p.append(...field(tr('app.f.material'), selectIn(materialOptions(), spec.material, (v) => { spec.material = v; })),
        el('div', { className: 'dc-actions span' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc', dataset: { builtupApply: '' } }, tr('builtup.apply'))));
      p.addEventListener('submit', (e) => {
        e.preventDefault();
        for (const i of p.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
        if (edit(tr('builtup.undo.change'), (tx) => updateBuiltup(tx, ST.model.state, m.id, spec))) print(tr('builtup.changed'));
      });
      out.push(p);
    }
    const mainId = mainOfAsm(m), parts = partsOfAsm(mainId);
    if (parts.length > 1) {
      const kg = parts.reduce((s, q) => s + (ST.built.byId.get(q.id)?.weight || 0), 0);
      out.push(el('div', { className: 'dc-block', dataset: { assembly: '' } },
        el('p', { className: 'dc-sub' }, tr('asm.title', { mark: ST.marks.asmMark.get(mainId) || '', n: parts.length, kg: kg.toFixed(2) })),
        el('div', { className: 'dc-actions' },
          button(tr('asm.select'), () => setSelection(parts.map((q) => ({ kind: 'member', id: q.id }))), { data: { asmSelect: '' } }),
          button(tr(m.attach ? 'asm.leave' : 'asm.apart'), () => { if (edit(tr('asm.undo.apart'), (tx) => tx.setAttach(m.attach ? [m.id] : parts.slice(1).map((q) => q.id).filter((id) => id !== m.id), null))) print(tr('asm.apart.done')); }))));
    }
    return out;
  }
  /** Several members selected: weld them into one assembly (the heaviest that is not a plate, else the heaviest plate, leads). */
  function multiAssembly(ids) {
    const mem = ids.map((id) => ST.model.member(id)).filter(Boolean);
    if (mem.length < 2) return [];
    const heads = new Set(mem.map(mainOfAsm));
    const one = heads.size === 1 && partsOfAsm([...heads][0]).length === mem.length && mem.some((m) => m.attach);
    const o = { weld: 6 };
    const weld = el('div', { className: 'dc-props' }, ...field(tr('builtup.f.weld'), numIn(o.weld, (v) => { o.weld = v; }, { id: 'dc-asm-weld' })));
    const make = () => {
      const rows = mem.map((m) => ({ id: m.id, plate: m.type === 'plate', kg: ST.built.byId.get(m.id)?.weight || 0 })).sort((a, b) => a.plate - b.plate || b.kg - a.kg);
      if (edit(tr('asm.undo.make'), (tx) => tx.setAttach(rows.slice(1).map((r) => r.id), rows[0].id, o.weld))) { renderProps(); print(tr('asm.made', { mark: ST.marks.asmMark.get(rows[0].id) || '', n: rows.length })); }
    };
    const apart = () => { if (edit(tr('asm.undo.apart'), (tx) => tx.setAttach(mem.map((m) => m.id), null))) { renderProps(); print(tr('asm.apart.done')); } };
    const any = mem.some((m) => m.attach);
    return [el('div', { className: 'dc-block', dataset: { assembly: '' } },
      el('p', { className: 'dc-sub' }, one ? tr('asm.title', { mark: ST.marks.asmMark.get([...heads][0]) || '', n: mem.length, kg: mem.reduce((s, m) => s + (ST.built.byId.get(m.id)?.weight || 0), 0).toFixed(2) }) : tr('asm.multi')),
      ...(one ? [] : [weld]),
      el('div', { className: 'dc-actions' }, ...(one ? [] : [button(tr('asm.make'), make, { data: { asmMake: '' } })]), ...(any ? [button(tr('asm.apart'), apart)] : [])))];
  }

  return { toolStarted, planes, plane, follow, shapeOptions, shapeClick, finishShape, dropPoint, typePoints, taperOptions, placeTaper, outlineProps, assemblyProps, multiAssembly, cornerMarks, area: outlineArea, sketching: () => sketch.length, cornerGrips };
}
