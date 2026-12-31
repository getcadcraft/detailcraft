/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-ui.js — MW.1513: bars placed by hand in the 3D view, one bar or a set spaced along a path. mountBarUi(ctx) is called once by start().
 * The tool 'bar': a click on a concrete face (or the current level or grid plane) takes the place, a second click the turn; a bar with any
 * bends (K) is clicked point by point. "Along a path" takes the path's points and a rule and shows every bar before the set is made.
 * The records and their geometry are rc/handbars.js; every change is one undo step through ctx.edit.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { readNum } from './numtext.js';
import { BARS, BAR_SETS, barLabel } from './rebar.js';
import { cleanPlaced, layout, placedGroups, localPts, endsUsed, toWorld, bendOf, SHAPE_DIMS, HAND_SHAPES, MAX_POINTS } from './rc/handbars.js';
import { END_KINDS, HOOK_ANGLES, FIT_SIZES, MAX_CRANKS } from './rc/barends.js';   // MW.1656
import { flipRec, barAtPlace } from './rc/barops.js';
import { tessellate } from './rc/bars.js';
import { cleanBarLap, flatten, pointAt, dragLap, barLine } from './rc/barlaps.js';   // MW.1514
import { tw } from './curved-words.js';   // MW.1645
import { lapShift } from './rc/laps.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const show = (p) => p.map((v) => String(Math.round(v * 10) / 10 + 0)).join(', ');
const SNAP = 12, TURN_STEP = 15, EDGE_STEP = 10;

/** A face's own axes: level across and up on an upright face; along X on a level one. */
function faceAxes(n) {
  const x = Math.abs(n[2]) < 0.9 ? norm(cross([0, 0, 1], n)) : norm(sub([1, 0, 0], mul(n, n[0])));
  return { x, y: norm(cross(n, x)) };
}
const turned = (x, y, deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return { x: add(mul(x, c), mul(y, s)), y: add(mul(y, c), mul(x, -s)) }; };

export function mountBarUi(ctx) {
  const { ST, opts, print, edit } = ctx;
  const renderProps = () => ctx.renderProps();
  const field = (...a) => ctx.field(...a), numIn = (...a) => ctx.numIn(...a), selectIn = (...a) => ctx.selectIn(...a);
  opts.hand = { bar: 'H12', shape: 'S', dims: { A: 1000, B: 300, C: 300 }, cover: 30, turn: 0, mark: '',
    rule: { kind: 'max', s: 200, n: 8, g: 25 }, startOff: 0, endOff: 0, side: 1 };
  // step: 'place' (the place), 'turn' (turn it), 'path' (the path's points)
  let st = { step: 'place' };
  let pathFor = null;
  const rec = (id) => ST.model.state.rc?.placed?.find((x) => x.id === id) || null;
  const lengthWord = (mm) => String(Math.round(mm));
  const why = (r) => tw('rc.hand.err.' + r.code, r.vars || {});
  /** MW.1645: what the radius column of the K rows holds, as the record keeps it: one per inner point, or nothing. */
  const radiiOf = (rows) => { const v = rows.slice(1, -1).map((q) => (q.r === undefined ? null : q.r)); return v.some((x) => x !== null) ? { radii: v } : {}; };

  // ---------------------------------------------------------------- geometry of what is being made
  const offset = () => opts.hand.cover + BARS.get(opts.hand.bar).db / 2;
  /** The frame of a bar placed at a click, turned in its plane. A face click puts the plane inside the face by cover + half the bar. */
  function frameAt(c, deg) {
    const a = faceAxes(c.n), r = turned(a.x, a.y, deg);
    return { o: (c.face ? sub(c.p, mul(c.n, offset())) : c.p).map(r3), x: r.x, y: r.y };
  }
  const draft = (frame, pts) => ({ bar: opts.hand.bar, shape: opts.hand.shape, dims: { ...opts.hand.dims }, mark: opts.hand.mark, frame, ...(pts ? { pts } : {}), ...(st.host ? { host: st.host } : {}), ...((st.click || st.plane)?.face ? { cover: opts.hand.cover } : {}) });
  const setFrom = (path) => {
    const o = opts.hand, k = o.rule.kind;
    return { path, rule: { kind: k, ...(k === 'max' || k === 'nAt' ? { s: o.rule.s } : {}), ...(k === 'fixed' || k === 'nAt' ? { n: o.rule.n } : {}), ...(k === 'clear' ? { g: o.rule.g } : {}) }, startOff: o.startOff, endOff: o.endOff, side: o.side };
  };
  const lines = (r) => placedGroups([{ id: 'preview', ...r }], BARS, ST.rcb?.settings).flatMap((g) => g.polys.map((p) => tessellate(p, g.rc, 4)));

  function preview(list) {
    if (!ST.view) return;
    ST.view.preview = list;
  }
  /** What the pointer would make: the turning bar, the K outline, every bar of the set. */
  function update(hover = null) {
    if (ST.tool !== 'bar') return;
    st.hover = hover;
    st.info = null;
    let list = [];
    if (st.step === 'turn') {
      const c = cleanPlaced(draft(frameAt(st.click, st.turn)), BARS);
      if (c.ok) list = lines(c.rec);
      st.refused = c.ok ? null : why(c);
    } else if (st.step === 'place' && st.plane) {
      const F = frameAt(st.plane, 0), at = (q) => toWorld(F, q);
      const pts = st.pts.map(at);
      if (hover) pts.push(hover.snap && !st.plane.face ? hover.p : at(to2(F, hover.p)));
      list = [pts];
    } else if (st.step === 'path') {
      const base = rec(st.forId);
      if (!base) return;
      const path = [...st.path, ...(hover ? [hover.p] : [])];
      list = st.path.length ? [path] : [];
      if (path.length > 1) {
        const c = cleanPlaced({ ...base, set: setFrom(path) }, BARS);
        if (c.ok) { const L = layout(c.rec, BARS.get(c.rec.bar)); st.info = L.info; list.push(...lines(c.rec)); st.refused = null; }
        else st.refused = why(c);
      }
      const line = document.querySelector('[data-hand-count]');
      if (line) line.textContent = countLine();
    }
    preview(list);
  }
  const countLine = () => (st.info ? tr('rc.hand.path.count', { n: st.info.n, s: Math.round(st.info.spacing * 10) / 10, max: Math.round(st.info.max * 10) / 10, rest0: Math.round(st.info.rest[0]), rest1: Math.round(st.info.rest[1]) }) : st.refused || tr('rc.hand.path.none'));
  const to2 = (F, p) => { const d = sub(p, F.o); return [r3(dot(d, F.x)), r3(dot(d, F.y))]; };

  // ---------------------------------------------------------------- picking: nodes, bar ends, concrete corners and edges, faces, planes
  function barEnds() {
    const out = [], take = (polys) => { for (const p of polys) out.push(p[0], p[p.length - 1]); }, off = ST.hidden.off;   // no snapping to what is hidden
    for (const it of ST.rcb?.items || []) if (!off?.('rc:' + it.el.id)) for (const g of it.res.groups) take(g.polys);
    for (const g of ST.rcb?.hand || []) if (!off?.('rchand:' + g.recId)) take(g.polys);
    for (const g of ST.rcb?.loose || []) take(off ? g.polys.filter((_, i) => !off('rcbar:' + g.ids[i])) : g.polys);
    return out;
  }
  function concreteEdges() {
    const corners = [], edges = [];
    for (const it of ST.rcb?.items || []) {
      if (ST.hidden.off?.('rc:' + it.el.id)) continue;
      const B = it.res.body, [a, b, c] = B.size;
      const q = (i, j, k) => add(add(add(B.o, mul(B.ex, a * i)), mul(B.ey, b * j)), mul(B.ez, c * k));
      for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) corners.push(q(i, j, k));
      for (const u of [0, 1]) for (const v of [0, 1]) edges.push([q(0, u, v), q(1, u, v)], [q(u, 0, v), q(u, 1, v)], [q(u, v, 0), q(u, v, 1)]);
    }
    return { corners, edges };
  }
  /** The node under the pointer for this tool (view3d asks it). → { p, n?, face?, snap?, host? } */
  function pick(px, py, touch = false) {
    const V = ST.view, r = V.canvas.getBoundingClientRect(), l = { x: px, y: py, w: r.width, h: r.height };
    if (st.step === 'turn') {
      const hit = V.rayPlane(l, st.click.n, st.click.p);   // on the face clicked: the pointer's own spot, not the plane inside it
      return hit ? { p: hit.map(r3) } : null;
    }
    const screen = V.screenFn(), reach = touch ? 24 : SNAP, ends = barEnds();
    const { corners, edges } = concreteEdges();
    let best = null, bd = reach;
    for (const p of [...ends, ...corners, ...V.activeNodes().map((n) => n.p)]) {
      const s = screen(p);
      if (s.behind) continue;
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bd) { bd = d; best = p; }
    }
    const under = V.pickRef(l, (ref) => ref && (ref.kind === 'rc' || ref.kind === 'footing' || ref.kind === 'member'));
    const host = under.ref?.kind === 'rc' ? under.ref.id : null;
    if (best) return { p: best.map(r3), snap: true, ...(under.normal ? { n: under.normal, onFace: !ends.includes(best) } : {}), host };
    bd = reach * 0.6;
    for (const [a, b] of edges) {
      const s = screen(a), e = screen(b);
      if (s.behind || e.behind) continue;
      const vx = e.x - s.x, vy = e.y - s.y, ll = vx * vx + vy * vy;
      if (ll < 1) continue;
      const t = Math.max(0, Math.min(1, ((px - s.x) * vx + (py - s.y) * vy) / ll));
      const d = Math.hypot(s.x + vx * t - px, s.y + vy * t - py);
      if (d < bd) {
        const L = Math.hypot(...sub(b, a)), along = Math.min(L, Math.round(t * L / EDGE_STEP) * EDGE_STEP);
        bd = d; best = add(a, mul(sub(b, a), L ? along / L : 0));
      }
    }
    if (best) return { p: best.map(r3), snap: true, ...(under.normal ? { n: under.normal, onFace: true } : {}), host };
    const step = opts.shape.step > 0 ? opts.shape.step : 10;
    const snapPlane = (p, n) => p.map((v, i) => (Math.abs(n[i]) > 0.5 ? r3(v) : Math.round(v / step) * step + 0));
    if (under.point && under.normal) return { p: snapPlane(under.point, under.normal), n: under.normal, face: true, host };
    const P = ctx.plateUi.planes().find((q) => q.key === opts.shape.plane) || ctx.plateUi.plane();
    if (!P) return null;
    const hit = V.rayPlane(l, P.n, P.to3(0, 0));
    return hit ? { p: snapPlane(hit, P.n), n: P.n } : null;
  }

  // ---------------------------------------------------------------- clicks
  function commit(r) {
    const c = cleanPlaced(r, BARS);
    if (!c.ok) { print(why(c)); return null; }
    const id = edit(tr('rc.hand.undo.place'), (tx) => tx.addPlaced({ ...c.rec, phase: ST.curPhase }));
    if (!id) return null;
    preview(null);
    ctx.setTool('select');
    ctx.setSelection([{ kind: 'rchand', id }]);
    print(tr('rc.hand.placed', { bar: barLabel(c.rec.bar, ST.settings.barNames), at: show(c.rec.frame.o) }));
    return id;
  }
  const upNormal = (n) => n || (ctx.plateUi.plane()?.n ?? [0, 0, 1]);
  function click(node) {
    if (st.step === 'path') {
      const p = node.face ? sub(node.p, mul(node.n, offset())) : node.p;
      return addPathPoints([p.map(r3)]);
    }
    if (st.step === 'turn') {
      const d = sub(node.p, st.click.p);
      if (Math.hypot(...d) > 60) st.turn = angleTo(frameAt(st.click, 0), d);
      return commit(draft(frameAt(st.click, st.turn)));
    }
    if (opts.hand.shape === 'K') {
      if (!st.plane) {
        st.plane = { p: node.p, n: upNormal(node.n), face: !!(node.face || node.onFace) };
        st.host = node.host || null;
        st.pts = [[0, 0]];
      } else {
        const F = frameAt(st.plane, 0), q = to2(F, node.p), last = st.pts[st.pts.length - 1];
        // MW.1645: a node snapped in space off the first plane keeps its own place (a face click's cover offset is not one)
        const depth = r3(dot(sub(node.p, F.o), norm(cross(F.x, F.y))));
        if (node.snap && Math.abs(depth) > (st.plane.face ? offset() + 1 : 1)) q.push(depth);
        if (Math.hypot(q[0] - last[0], q[1] - last[1], (q[2] || 0) - (last[2] || 0)) < 0.5 || st.pts.length >= MAX_POINTS) return null;
        st.pts.push(q);
      }
      print(tr('rc.hand.k.points', { n: st.pts.length }));
      update();
      renderProps();
      return null;
    }
    st.click = { p: node.p, n: upNormal(node.n), face: !!(node.face || node.onFace) };
    st.host = node.host || null;
    st.step = 'turn';
    st.turn = opts.hand.turn;
    print(tr('rc.hand.turn.how', { step: TURN_STEP }));
    update();
    ST.view?.drawOverlay();
    renderProps();
    return null;
  }
  const angleTo = (F, d) => { const a = Math.round(Math.atan2(dot(d, F.y), dot(d, F.x)) * 180 / Math.PI / TURN_STEP) * TURN_STEP; return (a + 360) % 360; };
  /** The view's hover while the tool is on. */
  function hover(node) {
    if (ST.tool !== 'bar') return;
    if (st.step === 'turn' && node) {
      const d = sub(node.p, st.click.p);
      if (Math.hypot(...d) > 60) { st.turn = angleTo(frameAt(st.click, 0), d); const i = document.getElementById('dc-hand-turn'); if (i) i.value = String(st.turn); }
    }
    update(st.step === 'turn' ? null : node);
  }
  function finishK() {
    if (!st.plane || st.pts.length < 2) { print(tr('rc.hand.err.few')); return null; }
    return commit(draft(frameAt(st.plane, 0), st.pts));
  }
  /** MW.1645: a bar with any bends typed as "x, y, z, r" rows in the model's own axes (r and z may be left out). */
  function typeBar(text) {
    const rows = String(text).split(/[;\n]+/).map((s) => s.trim()).filter(Boolean), pts = [];
    let last = [0, 0, 0];
    for (const row of rows) {
      const rel = row.startsWith('@'), nums = (rel ? row.slice(1) : row).split(',').map((c) => readNum(c.trim()));
      if (nums.length < 2 || nums.length > 4 || nums.some((n) => !n.ok)) { print(tr('free.err.line', { line: row })); return false; }
      last = [0, 1, 2].map((i) => r3((rel ? last[i] : 0) + (nums[i]?.value || 0)));
      pts.push({ p: last, r: nums[3]?.value });
    }
    if (pts.length < 2) { print(tr('rc.hand.err.few')); return false; }
    const o = pts[0].p;
    return !!commit({ ...draft({ o, x: [1, 0, 0], y: [0, 1, 0] }, pts.map((q) => sub(q.p, o).map(r3))), ...radiiOf(pts) });
  }
  function addPathPoints(points) {
    for (const p of points) {
      const last = st.path[st.path.length - 1];
      if (st.path.length >= MAX_POINTS) { print(tr('rc.hand.err.points', { max: MAX_POINTS })); break; }
      if (!last || Math.hypot(...sub(p, last)) > 0.5) st.path.push(p);
    }
    update();
    ST.view?.drawOverlay();
    renderProps();
    print(tr('rc.hand.path.points', { n: st.path.length }) + (st.info ? ' ' + countLine() : ''));
    return null;
  }
  /** "x, y, z" per line (or ";"); "@dx, dy, dz" counts from the point before. */
  function typePoints(text) {
    const rows = String(text).split(/[;\n]+/).map((s) => s.trim()).filter(Boolean), out = [];
    let last = st.path[st.path.length - 1] || [0, 0, 0];
    for (const row of rows) {
      const rel = row.startsWith('@'), nums = (rel ? row.slice(1) : row).split(',').map((c) => readNum(c.trim()));
      if (nums.length !== 3 || nums.some((n) => !n.ok)) { print(tr('free.err.line', { line: row })); return false; }
      last = nums.map((n, i) => r3((rel ? last[i] : 0) + n.value));
      out.push(last);
    }
    if (!out.length) return false;
    addPathPoints(out);
    return true;
  }
  function finishPath() {
    if (st.path.length < 2) { print(tr('rc.hand.err.path')); return null; }
    const id = st.forId, set = setFrom(st.path.map((p) => p.slice()));
    if (!edit(tr('rc.hand.undo.set'), (tx) => tx.updatePlaced(id, { set }))) return null;
    preview(null);
    ctx.setTool('select');
    ctx.setSelection([{ kind: 'rchand', id }]);
    print(tr('rc.hand.set.done', { n: layout(rec(id), BARS.get(rec(id).bar)).info.n }));
    return id;
  }
  function startPath(id) {
    const r = rec(id);
    if (!r) return;
    pathFor = id;
    ctx.setTool('bar');
  }
  function toolStarted(tool) {
    if (!ST.view) return;
    ST.view.pointPick = null;
    ST.view.preview = null;
    if (tool !== 'bar') { pathFor = null; return; }
    if (pathFor && rec(pathFor)) {
      const r = rec(pathFor), o = opts.hand;
      st = { step: 'path', forId: pathFor, path: [] };
      o.bar = r.bar; o.shape = r.shape; o.dims = { ...o.dims, ...r.dims };
    } else st = { step: 'place' };
    pathFor = null;
    if (!opts.shape.plane) opts.shape.plane = 'z:0';
    ST.view.pointPick = pick;
    setTimeout(() => { if (ST.tool === 'bar') print(tr(st.step === 'path' ? 'rc.hand.path.how' : opts.hand.shape === 'K' ? 'rc.hand.k.how' : 'rc.hand.how')); }, 0);
  }
  /** Enter, Backspace and Escape while the tool is on. → true when used. */
  function key(e) {
    if (ST.tool !== 'bar') return false;
    if (e.key === 'Enter') {
      if (e.target instanceof HTMLElement && e.target.closest('button, summary, a, input, textarea, select')) return false;
      if (st.step === 'path') finishPath(); else if (st.step === 'turn') commit(draft(frameAt(st.click, st.turn))); else if (opts.hand.shape === 'K') finishK();
      return true;
    }
    if (e.key === 'Backspace') {
      if (st.step === 'path' && st.path.length) st.path.pop(); else if (st.plane && st.pts.length > 1) st.pts.pop(); else return false;
      update(); ST.view?.drawOverlay(); renderProps();
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- the cards
  const button = (text, onclick, data = {}, cls = '') => el('button', { type: 'button', className: 'btn-line btn-sm-dc' + cls, onclick, dataset: data }, text);
  const sizes = () => [...BAR_SETS.astm, ...BAR_SETS.bs].map((b) => [b, barLabel(b, ST.settings.barNames) + ' (' + Math.round(BARS.get(b).db * 10) / 10 + ' mm)']);
  const shapes = () => HAND_SHAPES.map((s) => [s, tr('rc.hand.shape.' + s.toLowerCase())]);
  /** The shape drawn with its legs named as the schedule's columns are. */
  function picture(shape) {
    const D = { S: ['M10 30H110', [['A', 60, 22]]], L: ['M10 45H100V10', [['A', 52, 40], ['B', 110, 30]]], U: ['M20 10V45H100V10', [['A', 60, 40], ['B', 9, 30], ['C', 111, 30]]],
      T: ['M30 10H95V48H30V10L45 25', [['A', 62, 8], ['B', 105, 32], ['C', 52, 30]]], K: ['M10 45H40L60 15H90L110 40', []] }[shape];
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 120 56'); svg.setAttribute('width', '120'); svg.setAttribute('height', '56'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', tr('rc.hand.shape.' + shape.toLowerCase())); svg.dataset.handPicture = shape;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', D[0]); path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '3');
    svg.append(path);
    for (const [name, x, y] of D[1]) { const t = document.createElementNS(NS, 'text'); t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('fill', 'currentColor'); t.setAttribute('font-size', '11'); t.setAttribute('text-anchor', 'middle'); t.textContent = name; svg.append(t); }
    return el('div', { className: 'dc-block' }, svg);
  }
  const ruleRows = (rule, change) => {
    const k = rule.kind, out = [...field(tr('rc.rule.by'), selectIn([['max', tr('rc.rule.max')], ['fixed', tr('rc.rule.fixed')], ['nAt', tr('rc.rule.nat')], ['clear', tr('rc.rule.clear')], ...(k === 'at' ? [['at', tw('rc.rule.at')]] : [])], k, (v) => change({ kind: v }), { id: 'dc-hand-rule' }))];
    if (k === 'max' || k === 'nAt') out.push(...field(tr('rc.f.s'), numIn(rule.s ?? opts.hand.rule.s, (v) => change({ s: v }), { id: 'dc-hand-s' })));
    if (k === 'fixed' || k === 'nAt') out.push(...field(tr('rc.rule.n'), numIn(rule.n ?? opts.hand.rule.n, (v) => change({ n: v }), { id: 'dc-hand-n', count: true })));
    if (k === 'clear') out.push(...field(tr('rc.rule.g'), numIn(rule.g ?? opts.hand.rule.g, (v) => change({ g: v }), { id: 'dc-hand-g' })));
    return out;
  };

  /** The card while the tool is on. */
  function options() {
    const o = opts.hand, again = () => { update(); ST.view?.drawOverlay(); renderProps(); };
    if (st.step === 'path') {
      const p = el('div', { className: 'dc-props' });
      p.append(...ruleRows(o.rule, (x) => { Object.assign(o.rule, x); again(); }),
        ...field(tr('rc.hand.f.startoff'), numIn(o.startOff, (v) => { o.startOff = Math.max(0, v); again(); }, { id: 'dc-hand-startoff' })),
        ...field(tr('rc.hand.f.endoff'), numIn(o.endOff, (v) => { o.endOff = Math.max(0, v); again(); }, { id: 'dc-hand-endoff' })),
        ...field(tr('rc.hand.f.side'), selectIn([['1', tr('rc.hand.side.a')], ['-1', tr('rc.hand.side.b')]], String(o.side), (v) => { o.side = Number(v); again(); }, { id: 'dc-hand-side' })),
        ...field(tr('shape.f.plane'), selectIn(ctx.plateUi.planes().map((q) => [q.key, q.label]), ctx.plateUi.plane().key, (v) => { opts.shape.plane = v; again(); }, { id: 'dc-hand-plane' })));
      const typed = el('textarea', { className: 'dc-input', rows: 3, id: 'dc-hand-type', spellcheck: false, placeholder: '0, 0, 0; @2000, 0, 0; @0, 1500, 0' });   // i18n-ignore: coordinates
      const form = el('form', { className: 'dc-block', dataset: { handType: '' } }, el('label', { for: 'dc-hand-type', className: 'dc-sub' }, tr('rc.hand.path.type')), typed,
        el('div', { className: 'dc-actions' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('shape.add'))));
      form.addEventListener('submit', (e) => { e.preventDefault(); if (typePoints(typed.value)) typed.value = ''; });
      update();
      return [p, el('p', { className: 'dc-note' }, tr('rc.hand.path.how')),
        el('ol', { className: 'dc-list', dataset: { handPath: '' } }, ...st.path.map((q) => el('li', {}, show(q)))),
        el('p', { className: 'dc-note', dataset: { handCount: '' }, role: 'status' }, countLine()),
        el('div', { className: 'dc-actions' }, button(tr('rc.hand.path.make'), finishPath, { handMake: '' }),
          button(tr('shape.remove-last'), () => { st.path.pop(); again(); }, { handUndo: '' })), form];
    }
    const restart = () => { st = { step: 'place' }; preview(null); ST.view?.drawOverlay(); renderProps(); };
    const p = el('div', { className: 'dc-props' });
    p.append(...field(tr('rc.hand.f.size'), selectIn(sizes(), o.bar, (v) => { o.bar = v; again(); }, { id: 'dc-hand-bar' })),
      ...field(tr('rc.hand.f.shape'), selectIn(shapes(), o.shape, (v) => { o.shape = v; restart(); }, { id: 'dc-hand-shape' })));
    for (const k of SHAPE_DIMS[o.shape]) p.append(...field(k, numIn(o.dims[k], (v) => { o.dims[k] = v; again(); }, { id: 'dc-hand-' + k })));
    p.append(...field(tr('rc.f.cover'), numIn(o.cover, (v) => { o.cover = v >= 0 && v <= 500 ? v : o.cover; again(); }, { id: 'dc-hand-cover' })));
    if (o.shape !== 'K') p.append(...field(tr('rc.hand.f.turn'), numIn(st.step === 'turn' ? st.turn : o.turn, (v) => { o.turn = v; st.turn = v; again(); }, { id: 'dc-hand-turn' })));
    p.append(...field(tr('shape.f.plane'), selectIn(ctx.plateUi.planes().map((q) => [q.key, q.label]), ctx.plateUi.plane().key, (v) => { opts.shape.plane = v; restart(); }, { id: 'dc-hand-plane' })));
    const acts = el('div', { className: 'dc-actions' });
    if (st.step === 'turn') acts.append(button(tr('rc.hand.place'), () => commit(draft(frameAt(st.click, st.turn))), { handPlace: '' }), button(tr('rc.hand.again'), restart));
    if (o.shape === 'K') acts.append(button(tr('rc.hand.k.finish'), finishK, { handFinish: '' }), button(tr('rc.hand.again'), restart));
    const out = [picture(o.shape), p, el('p', { className: 'dc-note' }, tr(st.step === 'turn' ? 'rc.hand.turn.how' : o.shape === 'K' ? 'rc.hand.k.how' : 'rc.hand.how', { step: TURN_STEP })), acts];
    if (o.shape === 'K') {   // MW.1645
      const typed = el('textarea', { className: 'dc-input', rows: 4, id: 'dc-hand-ktype', spellcheck: false, placeholder: '0, 0, 0; @5000, 0, 0, 4000; @2500, 4300, 0' });   // i18n-ignore: coordinates
      const form = el('form', { className: 'dc-block', dataset: { handKtype: '' } }, el('label', { for: 'dc-hand-ktype', className: 'dc-sub' }, tw('rc.hand.k.typed')), typed,
        el('div', { className: 'dc-actions' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('rc.hand.k.finish'))));
      form.addEventListener('submit', (e) => { e.preventDefault(); typeBar(typed.value); });
      out.push(form);
    }
    return out;
  }

  /** Properties of a placed bar or set. */
  function props(r) {
    const set = (patch, label = 'rc.hand.undo.change') => { if (!edit(tr(label), (tx) => tx.updatePlaced(r.id, patch))) renderProps(); };
    const groups = (ST.rcb?.hand || []).filter((x) => x.recId === r.id), g = groups[0], bar = BARS.get(r.bar);
    let mark = (ST.rcb?.schedule.byElement.get('placed') || []).find((m) => m.group === g)?.mark || '';
    if (g?.part) mark = mark.slice(0, -g.part.length);
    const p = el('div', { className: 'dc-props', dataset: { handProps: r.id } });
    p.append(...field(tr('rc.hand.f.mark'), ctx.textIn(r.mark, (v) => set({ mark: v }), { id: 'dc-hp-mark', max: 20 })),
      ...(ctx.phaseField ? ctx.phaseField([{ kind: 'rchand', id: r.id }], r.phase || 1) : []),
      ...field(tr('rc.hand.f.size'), selectIn(sizes(), r.bar, (v) => set({ bar: v }), { id: 'dc-hp-bar' })),
      ...field(tr('rc.hand.f.shape'), selectIn(shapes(), r.shape, (v) => set({ shape: v, ...(v === 'T' ? { ends: null, cranks: null } : {}), ...(v === 'K' ? { pts: localPts(r, bar).base.pts.map((q) => (Math.abs(q[2]) > 1e-6 ? q : [q[0], q[1]])), radii: null } : { dims: { A: r.dims.A || 1000, B: r.dims.B || 300, C: r.dims.C || 300 } }) }), { id: 'dc-hp-shape' })));
    for (const k of SHAPE_DIMS[r.shape]) p.append(...field(k, numIn(r.dims[k], (v) => set({ dims: { [k]: v } }), { id: 'dc-hp-' + k })));
    const z = norm(cross(r.frame.x, r.frame.y));
    p.append(...field(tr('rc.hand.f.turnby'), numIn(0, (v) => { if (v) set(turnedRec(r, v)); }, { id: 'dc-hp-turn' })));
    if (!r.set) for (const [i, axis] of ['X', 'Y', 'Z'].entries()) p.append(...field(axis, numIn(r.frame.o[i], (v) => set({ frame: { ...r.frame, o: r.frame.o.map((q, j) => (j === i ? v : q)) } }, 'rc.hand.undo.move'), { id: 'dc-hp-' + axis })));
    if (r.shape === 'K') {
      const ta = el('textarea', { className: 'dc-input', rows: 4, id: 'dc-hp-pts' });
      // MW.1645: x, y, z, radius: the last two columns only where the bar needs them
      const space = r.pts.some((q) => q.length === 3), cols = (q, i) => {
        const rad = r.radii?.[i - 1];
        return rad !== null && rad !== undefined && i > 0 ? [q[0], q[1], q[2] || 0, rad] : space ? [q[0], q[1], q[2] || 0] : q;
      };
      ta.value = r.pts.map((q, i) => cols(q, i).join(', ')).join('\n');
      ta.addEventListener('change', () => {
        const rows = ta.value.split(/[;\n]+/).filter((s) => s.trim()).map((s) => s.split(',').map((c) => { const n = readNum(c.trim()); return n.ok ? n.value : NaN; }));
        const pts = rows.map((c) => (c.length >= 3 ? c.slice(0, 3) : c));
        set({ pts, radii: radiiOf(rows.map((c) => ({ r: c[3] }))).radii || null });
      });
      p.append(...field(tw('rc.hand.f.points3'), ta));
    }
    if (r.set) {
      const s = r.set;
      // changing the rule starts from what the set holds now, never from more bars than the new spacing lets on to the path
      const change = (x) => {
        const next = { s: opts.hand.rule.s, n: g?.count || opts.hand.rule.n, g: opts.hand.rule.g, ...s.rule, ...x };
        if (x.kind === 'nAt' && g) next.n = Math.max(1, Math.min(next.n, Math.floor((g.info.path - s.startOff - s.endOff) / next.s + 1e-9) + 1));
        set({ set: { ...s, rule: next } });
      };
      p.append(...ruleRows(s.rule, change),
        ...field(tr('rc.hand.f.startoff'), numIn(s.startOff, (v) => set({ set: { ...s, startOff: v } }), { id: 'dc-hp-startoff' })),
        ...field(tr('rc.hand.f.endoff'), numIn(s.endOff, (v) => set({ set: { ...s, endOff: v } }), { id: 'dc-hp-endoff' })),
        ...field(tr('rc.hand.f.side'), selectIn([['1', tr('rc.hand.side.a')], ['-1', tr('rc.hand.side.b')]], String(s.side), (v) => set({ set: { ...s, side: Number(v) } }), { id: 'dc-hp-side' })));
      const ta = el('textarea', { className: 'dc-input', rows: 4, id: 'dc-hp-path' });
      ta.value = s.path.map((q) => q.join(', ')).join('\n');
      ta.addEventListener('change', () => set({ set: { ...s, path: ta.value.split(/[;\n]+/).filter((x) => x.trim()).map((x) => x.split(',').map((c) => { const n = readNum(c.trim()); return n.ok ? n.value : NaN; })) } }));
      p.append(...field(tr('rc.hand.f.path'), ta));
    }
    const out = [el('p', { className: 'dc-note' }, describe(r.id)), p];
    const least = bar ? bendOf(r, bar) : 0;
    if (r.radii?.some((v) => v !== null && v < least - 0.5)) out.push(el('p', { className: 'dc-note', dataset: { handTight: '' } }, tw('rc.hand.tight', { min: Math.round(least) })));
    if (g) {
      const each = g.length, n = g.info.n, total = groups.reduce((a, q) => a + q.length * q.count, 0), dl = el('dl', { className: 'dc-props', dataset: { handTotals: '' } });
      for (const [k, key, v] of [['rc.hand.k.mark', 'mark', mark], ['rc.hand.k.count', 'count', String(n)], ['rc.hand.k.cut', 'cut', g.part ? groups.map((q) => q.part + ': ' + lengthWord(q.length) + ' mm × ' + q.count).join('; ') : lengthWord(each) + ' mm'], ['rc.hand.k.length', 'length', (total / 1000).toFixed(2) + ' m'], ['rc.hand.k.weight', 'weight', (bar.mass * total / 1000).toFixed(2) + ' kg']]) dl.append(el('dt', { className: 'k' }, tr(k)), el('dd', { className: 'v', dataset: { handValue: key } }, v));
      out.push(dl);
      if (r.set) out.push(el('p', { className: 'dc-note', dataset: { handSpacing: '' } }, tr('rc.hand.path.count', { n: g.info.n, s: Math.round(g.info.spacing * 10) / 10, max: Math.round(g.info.max * 10) / 10, rest0: Math.round(g.info.rest[0]), rest1: Math.round(g.info.rest[1]) })));
    }
    if (r.shape !== 'T') out.push(...endsBlock(r, bar), ...cranksBlock(r, bar), ...flipBlock(r));
    if (r.set && g) out.push(...splitBlock(r, g.info.n));
    if (g) out.push(...lapBlock(r, g));
    out.push(el('div', { className: 'dc-actions' }, button(tr(r.set ? 'rc.hand.path.redraw' : 'rc.hand.path'), () => startPath(r.id), { handAlong: '' }),
      ...(r.set ? [button(tr('rc.hand.path.single'), () => set({ set: null }), { handSingle: '' })] : []),
      button(tr('app.btn.delete'), ctx.deleteSelection, { handDelete: '' }, ' btn-danger')), ...ctx.xfBlock([{ kind: 'rchand', id: r.id }]));
    return out;
  }
  // ---------------------------------------------------------------- ends, cranks, Flip and Split (MW.1656)
  const save = (id, patch, label = 'rc.hand.undo.change') => { const ok = edit(tr(label), (tx) => tx.updatePlaced(id, patch)); if (!ok) renderProps(); return ok; };
  const blank = (v) => (v === undefined || v === null ? '' : String(v));
  /** A number box that may be left empty (empty = not typed). */
  const typedIn = (value, on, id) => ctx.textIn(blank(value), (v) => { const s = String(v).trim(); if (!s) return on(undefined); const n = readNum(s); if (n.ok) on(n.value); else renderProps(); }, { id, max: 10 });
  function endsBlock(r, bar) {
    const code = ST.rcb?.settings?.code || 'aci', used = endsUsed(r, bar, code), def = bendOf(r, bar);
    const out = [el('h4', { className: 'dc-sub' }, tw('rc.hand.end.title'))];
    for (const i of [0, 1]) {
      const e = r.ends?.[i] || { kind: 'plain' }, key = i ? 'end' : 'start';
      const change = (next) => { const now = rec(r.id); const ends = [0, 1].map((j) => now.ends?.[j] || { kind: 'plain' }); ends[i] = next; save(r.id, { ends }); };
      const p = el('div', { className: 'dc-props', dataset: { handEnd: key } });
      p.append(...field(tw('rc.hand.end.' + key), selectIn(END_KINDS.map((k) => [k, tw('rc.hand.end.kind.' + k)]), e.kind, (v) => change(v === 'hook' ? { kind: v, angle: 90 } : { kind: v }), { id: 'dc-hp-end' + i })));
      const notes = [];
      if (e.kind === 'hook') {
        const table = endsUsed({ ...r, ends: [{ kind: 'hook', angle: e.angle }, {}] }, bar, code)[0].tail;
        p.append(...field(tw('rc.hand.end.angle'), selectIn(HOOK_ANGLES.map((a) => [String(a), a + '°']), String(e.angle), (v) => change({ kind: 'hook', angle: Number(v) }), { id: 'dc-hp-endangle' + i })),
          ...field(tw('rc.hand.end.tail'), typedIn(e.tail, (v) => change({ kind: 'hook', angle: e.angle, ...(v !== undefined ? { tail: v } : {}) }), 'dc-hp-endtail' + i)));
        if (table !== null && e.tail === undefined) notes.push(tw('rc.hand.end.fromtable', { tail: Math.round(table) }));
        if (table === null && e.tail === undefined) notes.push(tw('rc.hand.end.notable'));
        notes.push(tw('rc.hand.end.adds', { mm: Math.round(def * e.angle * Math.PI / 180 + (used[i].tail || 0)) }));
      } else if (FIT_SIZES[e.kind]) {
        for (const k of [...FIT_SIZES[e.kind], 'allow']) p.append(...field(tw('rc.hand.end.' + k), typedIn(e[k], (v) => { const next = { ...(rec(r.id).ends?.[i] || e), [k]: v }; if (v === undefined) delete next[k]; change(next); }, 'dc-hp-end' + k + i)));
        if (FIT_SIZES[e.kind].some((k) => e[k] === undefined)) notes.push(tw('rc.hand.end.nosize'));
      }
      out.push(p, ...notes.map((n) => el('p', { className: 'dc-note', dataset: { handEndNote: key } }, n)));
    }
    return out;
  }
  function cranksBlock(r, bar) {
    const list = r.cranks || [], out = [el('h4', { className: 'dc-sub' }, tw('rc.hand.crank.title'))];
    const change = (next) => save(r.id, { cranks: next.length ? next : null });
    list.forEach((c, i) => {
      const patch = (x) => change((rec(r.id).cranks || []).map((q, j) => (j === i ? { ...q, ...x } : q)));
      const p = el('div', { className: 'dc-props', dataset: { handCrank: String(i) } });
      for (const k of ['at', 'offset', 'length']) p.append(...field(tw('rc.hand.crank.' + k), numIn(c[k], (v) => patch({ [k]: v }), { id: 'dc-hp-crank' + k + i })));
      p.append(...field(tw('rc.hand.crank.way'), selectIn([['1', tw('rc.hand.crank.way.a')], ['-1', tw('rc.hand.crank.way.b')], ['2', tw('rc.hand.crank.way.up')], ['-2', tw('rc.hand.crank.way.down')]], String(c.side), (v) => patch({ side: Number(v) }), { id: 'dc-hp-crankway' + i })));
      const tick = el('input', { type: 'checkbox', id: 'dc-hp-cranksteep' + i });
      tick.checked = !!c.steep;
      tick.addEventListener('change', () => patch({ steep: tick.checked }));
      p.append(...field(tw('rc.hand.crank.steep'), tick));
      const lap = el('input', { type: 'checkbox', id: 'dc-hp-cranklap' + i });
      lap.checked = !!c.lap;
      lap.addEventListener('change', () => patch({ lap: lap.checked }));
      p.append(...field(tw('rc.hand.crank.lap'), lap));
      out.push(el('p', { className: 'dc-note' }, tw('rc.hand.crank.n', { n: i + 1 })), p,
        el('div', { className: 'dc-actions' }, button(tw('rc.hand.crank.remove'), () => change((rec(r.id).cranks || []).filter((_, j) => j !== i)), { handCrankRemove: String(i) })));
    });
    if (list.length < MAX_CRANKS) out.push(el('div', { className: 'dc-actions' }, button(tw('rc.hand.crank.add'), () => {
      // the first free place from 1 m on, with a gentle joggle of one bar diameter in ten
      const now = rec(r.id).cranks || [], last = now.length ? now[now.length - 1] : null, offset = Math.round(bar.db * 2), length = offset * 10;
      let found = null, why_ = null;
      for (const at of [last ? last.at + last.length + 100 : 1000, 500, 200, 100]) {
        const c = cleanPlaced({ ...rec(r.id), cranks: [...now, { at, offset, length, side: 1 }] }, BARS);
        if (c.ok) { found = c.rec.cranks; break; }
        why_ = why_ || c;
      }
      if (found) change(found); else print(why(why_));
    }, { handCrankAdd: '' })));
    return out;
  }
  function flipBlock(r) {
    const flip = () => {
      const now = rec(r.id), res = flipRec(now, BARS.get(now.bar), ST.rcb?.settings);
      if (!res.ok) { print(why(res)); return; }
      const next = res.rec;
      save(r.id, { flip: next.flip, cranks: next.cranks || null, ...(next.lapPlan ? { lapPlan: next.lapPlan } : {}) }, 'rc.hand.undo.flip');
    };
    return [el('div', { className: 'dc-actions' }, button(tw('rc.hand.flip'), flip, { handFlip: '' }), button(tw('rc.hand.flipside'), () => save(r.id, { turned: !rec(r.id).turned }, 'rc.hand.undo.flipside'), { handFlipside: '' })),
      el('p', { className: 'dc-note' }, tw('rc.hand.flip.note'))];
  }
  /** Splits the set so that bar number k + 1 starts the second set. */
  function split(id, k) {
    let other = null;
    if (!edit(tw('rc.hand.undo.split'), (tx) => { other = tx.splitPlaced(id, k); return true; })) { renderProps(); return false; }
    ctx.setSelection([{ kind: 'rchand', id }]);
    print(tw('rc.hand.split.done', { a: k, b: layout(rec(other), BARS.get(rec(other).bar)).info.n }));
    return true;
  }
  function splitBlock(r, n) {
    if (n < 2) return [];
    const half = Math.ceil(n / 2) + 1;
    const num = el('input', { type: 'text', inputMode: 'numeric', className: 'dc-input', id: 'dc-hp-splitbar', value: String(half) });
    const place = el('input', { type: 'text', inputMode: 'decimal', className: 'dc-input', id: 'dc-hp-splitplace', value: '' });
    const go = () => {
      let k = null;
      if (place.value.trim()) { const v = readNum(place.value.trim()); if (v.ok) k = barAtPlace(rec(r.id), BARS.get(r.bar), v.value); }
      else { const v = readNum(num.value.trim()); if (v.ok) k = v.value - 1; }
      if (!(Number.isInteger(k) && k >= 1 && k < n)) { print(tw('rc.hand.err.split-at', { n })); return; }   // a bar's number: 2.5 is none
      split(r.id, k);
    };
    const p = el('div', { className: 'dc-props', dataset: { handSplitForm: '' } });
    p.append(...field(tw('rc.hand.split.bar'), num), ...field(tw('rc.hand.split.place'), place));
    return [el('h4', { className: 'dc-sub' }, tw('rc.hand.split.title')), p, el('div', { className: 'dc-actions' }, button(tw('rc.hand.split.do'), go, { handSplit: '' }))];
  }
  function describe(id) {
    const r = rec(id), g = (ST.rcb?.hand || []).find((x) => x.recId === id);
    return r ? tr(r.set ? 'rc.hand.ref.set' : 'rc.hand.ref.bar', { bar: barLabel(r.bar, ST.settings.barNames), shape: tr('rc.hand.shape.' + r.shape.toLowerCase()), n: g?.info?.n || 1 }) : '';
  }

  // ---------------------------------------------------------------- laps (MW.1514)
  const lapOf = (id) => (ST.rcb?.hand || []).find((x) => x.recId === id)?.lapInfo || null;
  const lapWhy = (q) => tr('rc.hand.lap.err.' + q.code, { n: q.n, len: Math.round(q.len || 0), need: Math.round(q.need || 0), at: Math.round(q.at || 0), stock: q.stock });
  /** Saves a lap plan; a plan that cannot be laid on this bar is refused in words. */
  function setLaps(r, patch) {
    const next = cleanBarLap({ ...cleanBarLap(r.lapPlan), ...patch });
    if (next.mode !== 'none' && r.lapPlan?.mode !== next.mode) {
      const g = placedGroups([{ ...r, lapPlan: next }], BARS, ST.rcb.settings)[0];
      const q = g?.lapInfo?.issues.find((x) => x.code === 'lap-straight' || x.code === 'no-lap');
      if (q) { print(lapWhy(q)); renderProps(); return false; }
    }
    if (!edit(tr('rc.hand.undo.laps'), (tx) => tx.updatePlaced(r.id, { lapPlan: next }))) { renderProps(); return false; }
    for (const q of lapOf(r.id)?.issues || []) print(lapWhy(q));
    return true;
  }
  function lapBlock(r, g) {
    const plan = cleanBarLap(r.lapPlan), info = g.lapInfo, a = info?.bars[0];
    const p = el('div', { className: 'dc-props', dataset: { handLapForm: '' } });
    const change = (patch) => setLaps(rec(r.id), patch);
    p.append(...field(tr('rc.hand.lap.f.mode'), selectIn([['none', tr('rc.hand.lap.mode.none')], ['equal', tr('rc.hand.lap.mode.equal')], ['at', tr('rc.hand.lap.mode.at')]], plan.mode, (v) => {
      // by hand starts from the places the bar has now
      change(v === 'at' ? { mode: v, at: a?.laps.map((l) => l.at) || plan.at, bars: {} } : { mode: v });
    }, { id: 'dc-hp-lapmode' })));
    if (plan.mode === 'none') return [el('h4', { className: 'dc-sub' }, tr('rc.hand.lap.title')), p];
    p.append(...field(tr('rc.hand.lap.f.draw'), selectIn([['side', tr('rc.hand.lap.draw.side')], ['ticks', tr('rc.hand.lap.draw.ticks')], ['mark', tr('rc.hand.lap.draw.mark')]], plan.draw, (v) => change({ draw: v }), { id: 'dc-hp-lapdraw' })));
    if (plan.draw === 'side') p.append(...field(tr('rc.hand.lap.f.side'), selectIn([['plane', tr('rc.hand.lap.side.plane')], ['square', tr('rc.hand.lap.side.square')]], plan.side, (v) => change({ side: v }), { id: 'dc-hp-lapside' })));
    if (r.set) p.append(...field(tr('rc.hand.lap.f.half'), selectIn([['0', tr('rc.hand.lap.half.all')], ['1', tr('rc.hand.lap.half.half')]], plan.half ? '1' : '0', (v) => change({ half: v === '1' }), { id: 'dc-hp-laphalf' })));
    const inp = a?.inputs;
    p.append(...field(tr('rc.f.cover'), numIn(inp?.cover ?? 0, (v) => change({ cover: v }), { id: 'dc-hp-lapcover' })),
      ...field(tr('rc.hand.lap.f.clear'), ctx.textIn(inp && inp.clear !== null ? String(inp.clear) : '', (v) => { const n = readNum(String(v).trim()); change({ clear: n.ok ? n.value : undefined }); }, { id: 'dc-hp-lapclearance', max: 10 })));
    const top = el('input', { type: 'checkbox', id: 'dc-hp-laptop' });
    top.checked = plan.top;
    top.addEventListener('change', () => change({ top: top.checked }));
    p.append(...field(tr('rc.hand.lap.f.top'), top));
    if (plan.mode === 'at') {
      p.append(...field(tr('rc.hand.lap.f.places'), ctx.textIn(plan.at.map(Math.round).join(' '), (v) => change({ at: String(v).split(/[\s;,]+/).filter(Boolean).map((c) => { const n = readNum(c); return n.ok ? n.value : NaN; }), bars: {} }), { id: 'dc-hp-lapat', max: 200 })));
    }
    const out = [el('h4', { className: 'dc-sub' }, tr('rc.hand.lap.title')), p];
    if (!a) return out;
    out.push(el('p', { className: 'dc-note', dataset: { handLapLength: '' } }, tr('rc.hand.lap.length', { len: a.L, clause: a.req.clause, cover: inp.cover, coverFrom: tr('rc.hand.lap.from.' + inp.coverFrom),
      clear: inp.clear === null ? '—' : inp.clear, clearFrom: tr('rc.hand.lap.from.' + inp.clearFrom), top: tr(inp.top ? 'rc.hand.lap.yes' : 'rc.hand.lap.no'), share: Math.round(a.share) })));
    out.push(el('p', { className: 'dc-note' }, tr('rc.hand.lap.zone', { mm: Math.round(a.clear), d: ST.rcb.settings.lapClear ?? 5, stock: ST.rcb.settings.stock })));
    if (a.line.bends.some((b) => b.wide)) out.push(el('p', { className: 'dc-note', dataset: { handLapArc: '' } }, tw('rc.sheet.arc', { d: ST.rcb.settings.lapArc ?? 20 })));   // MW.1645
    if (!a.laps.length && !info.issues.length) out.push(el('p', { className: 'dc-note', dataset: { handLapFits: '' } }, tr('rc.hand.lap.fits', { len: Math.round(a.line.total), stock: ST.rcb.settings.stock })));
    const rows = info.bars.slice(0, r.set ? 2 : 1).flatMap((b, i) => b.laps.map((l, j) => el('li', { dataset: { handLap: i + ':' + j, at: String(l.at) } },
      tr(r.set ? 'rc.hand.lap.row.set' : 'rc.hand.lap.row', { bar: i + 1, n: j + 1, at: Math.round(l.at), from: Math.round(l.at - l.len / 2), to: Math.round(l.at + l.len / 2) }))));
    if (rows.length) out.push(el('ul', { className: 'dc-list', dataset: { handLaps: '' } }, ...rows));
    for (const q of info.issues) out.push(el('p', { className: 'dc-note', dataset: { handLapIssue: q.code }, role: 'alert' }, lapWhy(q)));
    return out;
  }

  // one grip for each lap of the selected bar or set; a drag makes the plan "by hand"
  const lapGrips = {
    list() {
      const sel = ST.tool === 'select' && !ST.multi.length && ST.sel?.kind === 'rchand' ? rec(ST.sel.id) : null;
      const info = sel && lapOf(sel.id);
      if (!info) return [];
      const L = layout(sel, BARS.get(sel.bar)), out = [], db = BARS.get(sel.bar).db;
      info.bars.forEach((b, i) => b.laps.forEach((l, j) => {
        if (out.length >= 200) return;
        const q = pointAt(b.line, l.at), f = L.frames[i];
        out.push({ hand: true, key: sel.id + ':' + i + ':' + j, id: sel.id, bar: i, j, at: l.at, p: toWorld(f, q.p), a: sub(toWorld(f, add(q.p, q.dir)), toWorld(f, q.p)), r: Math.max(20, Math.min(90, b.L / 8, db * 3)) });
      }));
      return out;
    },
    begin(g) { lapNow = null; print(tr('rc.hand.lap.grip', { n: g.j + 1, bar: g.bar + 1 })); },
    move(g, delta) {
      const info = lapOf(g.id), b = info?.bars[g.bar];
      if (!b) return null;
      const q = dragLap({ line: b.line, L: b.L, clear: b.clear, from: g.at, want: g.at + delta, others: b.laps.filter((_, j) => j !== g.j).map((l) => l.at) });
      lapNow = q;
      print(q.stop ? tr('rc.hand.lap.stop.' + q.stop) : tr('rc.lapdrag.at', { at: Math.round(q.at) }));
      return { p: toWorld(layout(rec(g.id), BARS.get(rec(g.id).bar)).frames[g.bar], pointAt(b.line, q.at).p) };
    },
    end(g, all) {
      const q = lapNow; lapNow = null;
      const r = rec(g.id), info = lapOf(g.id);
      if (!q || !r || !info || Math.abs(q.at - g.at) < 0.05) return;
      const plan = cleanBarLap(r.lapPlan), L = info.L, shift = (i) => (plan.half && i % 2 ? lapShift(L) : 0);
      const mine = info.bars[g.bar].laps.map((l, j) => (j === g.j ? q.at : l.at));
      let at, bars = {};
      if (all) at = mine.map((c) => c - shift(g.bar));
      else {
        // the other bars keep the places they have: only what differs from the shared list is written for a bar
        at = plan.mode === 'at' ? plan.at : info.bars[0].laps.map((l) => l.at);
        info.bars.forEach((b, i) => {
          const now = i === g.bar ? mine : b.laps.map((l) => l.at);
          if (now.length !== at.length || now.some((c, j) => Math.abs(c - at[j] - shift(i)) > 0.5)) bars[i] = now;
        });
      }
      if (setLaps(r, { mode: 'at', at, bars })) print(tr(all && r.set ? 'rc.hand.lap.moved.set' : 'rc.hand.lap.moved', { at: Math.round(q.at) }));
    },
    cancel() { lapNow = null; },
  };
  let lapNow = null;

  // ---------------------------------------------------------------- a bar read from a file made a placed bar (MW.1514)
  function fromLoose(ids) {
    const list = (ST.model.state.rc?.loose || []).filter((b) => ids.includes(b.id));
    const made = [], done = [];
    let refused = null;
    for (const b of list) {
      const bar = BARS.get(b.bar);
      if (!bar || b.pts.length < 2) continue;
      // MW.1645: a flat bar in its own plane as before; a bar out of plane keeps its points in space. Radii off the size's bend are kept.
      const f = flatten(b.pts), o = b.pts[0];
      const frame = f.ok ? f.frame : { o, x: [1, 0, 0], y: [0, 1, 0] };
      const pts = f.ok ? f.pts : b.pts.map((p) => sub(p, o).map(r3));
      const least = bendOf({ shape: 'K' }, bar);
      const radii = b.pts.slice(1, -1).map((_, i) => { const v = b.radii ? b.radii[i] : b.rc; return v >= bar.db / 2 && Math.abs(v - least) > 0.5 ? v : null; });
      const c = cleanPlaced({ bar: b.bar, shape: 'K', dims: {}, pts, frame, mark: b.mark || '', ...(radii.some((v) => v !== null) ? { radii } : {}) }, BARS);
      if (c.ok) { made.push(c.rec); done.push(b.id); } else refused = c;
    }
    if (!made.length && refused) { print(why(refused)); return []; }
    if (!made.length) { print(tr('rc.hand.lap.loose.none', { n: list.length })); return []; }
    let newIds = [];
    if (!edit(tr('rc.hand.undo.loose'), (tx) => { newIds = made.map((r) => tx.addPlaced({ ...r, phase: ST.curPhase })); tx.removeLoose(done); return true; })) return [];
    ctx.setSelection(newIds.map((id) => ({ kind: 'rchand', id })));
    print(tr('rc.hand.lap.loose.done', { n: newIds.length, left: list.length - newIds.length }));
    return newIds;
  }

  /** A record's frame after its first bar is turned by `deg`: a single bar in its plane, a set's about the path there. */
  function turnedRec(r, deg) {
    if (!r.set) return { frame: { o: r.frame.o, ...turned(r.frame.x, r.frame.y, deg) } };
    const f = layout(r, BARS.get(r.bar)).frames[0], c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    const x = add(mul(f.x, c), mul(cross(f.z, f.x), s));
    return { frame: { o: r.frame.o, x, y: cross(f.z, x) }, set: { ...r.set, side: 1 } };
  }

  // ---------------------------------------------------------------- grips: a set's path points and first bar, a bar's place and the end of its first leg
  let dragged = null;
  /** MW.1645: the model axis that faces the eye most, the normal of the plane a corner is dragged in. */
  const facing = () => {
    const e = ST.view?.camera?.getWorldDirection(ST.view.camera.position.clone());
    const d = e ? [e.x, e.y, e.z].map(Math.abs) : [0, 0, 1], n = [0, 0, 0];
    n[d.indexOf(Math.max(...d))] = 1;
    return n;
  };
  const grips = {
    list() {
      const sel = ST.tool === 'select' && !ST.multi.length && ST.sel?.kind === 'rchand' ? rec(ST.sel.id) : null;
      if (!sel) return [];
      const z = norm(cross(sel.frame.x, sel.frame.y));
      // MW.1656: a grip for each crank's place, on the first bar
      const cranked = [];
      if (sel.cranks) {
        const bar = BARS.get(sel.bar), L = layout(sel, bar);
        if (L.ok) {
          const line = barLine(localPts(sel, bar).core.pts, localPts(sel, bar).core.rc);
          sel.cranks.forEach((c, i) => {
            const q = pointAt(line, c.at), f = L.frames[0], p = toWorld(f, q.p);
            cranked.push({ hand: 'crank', id: sel.id, i, p, n: facing(), t: sub(toWorld(f, add(q.p, q.dir)), p) });
          });
        }
      }
      if (sel.set) {
        const out = sel.set.path.map((p, i) => ({ hand: 'path', id: sel.id, i, p, n: [0, 0, 1] }));
        const L = layout(sel, BARS.get(sel.bar));
        if (L.ok) {
          const f = L.frames[0], end = add(f.o, mul(f.x, sel.dims.A || 500));
          // the first bar's place slides along the path (the length left free at the start); its far end turns it
          out.push({ hand: 'first', id: sel.id, p: f.o, n: f.x, t: f.z }, { hand: 'turn', id: sel.id, p: end, n: f.z });
          // MW.1645: the first bar's points move in space; every bar of the set follows
          out.push(...cranked);
          if (sel.shape === 'K') out.push(...sel.pts.slice(1).map((q, i) => ({ hand: 'vertex', id: sel.id, i: i + 1, p: toWorld(f, q), n: facing() })));
        }
        return out;
      }
      if (sel.shape === 'K') {   // MW.1645: the first point moves the bar; every other point moves by itself, in the plane facing the eye
        const n = facing(), at = { ...sel.frame, z };
        return [{ hand: 'place', id: sel.id, p: sel.frame.o, n }, ...sel.pts.slice(1).map((q, i) => ({ hand: 'vertex', id: sel.id, i: i + 1, p: toWorld(at, q), n })), ...cranked];
      }
      return [{ hand: 'place', id: sel.id, p: sel.frame.o, n: z }, { hand: 'turn', id: sel.id, p: add(sel.frame.o, mul(sel.frame.x, sel.dims.A || 500)), n: z }, ...cranked];
    },
    begin() { dragged = null; },
    move(grip, q) {
      const r = rec(grip.id);
      if (!r) return null;
      const step = opts.shape.step > 0 ? opts.shape.step : 10;
      const by = sub(q, grip.p).map((v) => Math.round(v / step) * step), p = add(grip.p, by).map(r3);
      if (grip.hand === 'path') dragged = { set: { ...r.set, path: r.set.path.map((w, i) => (i === grip.i ? p : w)) } };
      else if (grip.hand === 'place') dragged = { frame: { ...r.frame, o: p } };
      else if (grip.hand === 'crank') {   // MW.1656: along the bar only
        const at = Math.max(0, Math.round((r.cranks[grip.i].at + dot(sub(q, grip.p), grip.t)) / step) * step);
        dragged = { cranks: r.cranks.map((c, i) => (i === grip.i ? { ...c, at } : c)) };
      }
      else if (grip.hand === 'vertex') {   // MW.1645
        const F = r.set ? layout(r, BARS.get(r.bar)).frames[0] : { ...r.frame, z: norm(cross(r.frame.x, r.frame.y)) }, v = sub(p, F.o);
        const m = [r3(dot(v, F.x)), r3(dot(v, F.y)), r3(dot(v, F.z))];
        dragged = { pts: r.pts.map((w, i) => (i === grip.i ? m : w)) };
      }
      else if (grip.hand === 'first') {
        dragged = { set: { ...r.set, startOff: Math.max(0, Math.round((r.set.startOff + dot(sub(q, grip.p), grip.t)) / step) * step) } };
      } else {
        const F = r.set ? layout(r, BARS.get(r.bar)).frames[0] : { ...r.frame, z: norm(cross(r.frame.x, r.frame.y)) };
        const d = sub(q, F.o), a = Math.round(Math.atan2(dot(d, cross(F.z, F.x)), dot(d, F.x)) * 180 / Math.PI / TURN_STEP) * TURN_STEP;
        dragged = turnedRec(r, a);
      }
      const next = cleanPlaced({ ...r, ...dragged }, BARS);
      if (!next.ok) { print(why(next)); dragged = null; return null; }
      print(grip.hand === 'vertex' ? tw('rc.hand.vertex', { n: grip.i + 1, at: show(p) }) : tr('rc.hand.drag', { at: show(p), n: layout(next.rec, BARS.get(next.rec.bar)).info.n }));
      return lines(next.rec)[0] || null;
    },
    end(grip) {
      const d = dragged; dragged = null;
      if (d) edit(tr('rc.hand.undo.move'), (tx) => tx.updatePlaced(grip.id, d));
    },
    cancel() { dragged = null; },
  };

  return { click, hover, key, options, props, describe, startPath, toolStarted, grips, typePoints, finishPath, lapGrips, fromLoose };
}
