/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-place-ui.js — the Concrete wall and Concrete slab tools: clicks in the plan or the 3D view. rc-place.js has the geometry; this asks, shows and adds.
 * mountRcPlace(ctx) is called once by start(). Both draw on one level (the one the plan shows, or the one chosen on the right) with the view's own picking on
 * a plane: a grid intersection when one is near, else a point rounded to the pick step. Walls go in a chain: each starts where the last one ended. Each wall
 * and each slab is one undo step, with the same starting bars as one added by grid. The first point in hand is ST.pending, as for a beam.
 *
 *   toolStarted()  viewChanged()  refreshed()   a tool was chosen; the view or its level changed; the model changed (an edit, an undo, another file)
 *   click(n)  hover(n)  key(e) → true when used  options() → the right-hand panel
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { DEFAULTS } from './rc/elements.js';
import { TO_HEIGHT, spanOf, wallFrom, slabFrom, outlineOf } from './rc-place.js';

const CLOSE = 12, CLOSE_TOUCH = 24;   // pixels: this near the first point a click closes the ring

export function mountRcPlace(ctx) {
  const { ST, opts, print, edit } = ctx;
  opts.wall = { t: DEFAULTS.wall.t, to: '', height: 3000 };
  opts.slab = { t: DEFAULTS.slab.t };
  let on = '';                 // the name of the level drawn on
  let first = null, last = null, count = 0;   // the chain: its first point, the id of its last wall, how many it has
  const mine = () => ST.tool === 'wall' || ST.tool === 'slab', wall = () => ST.tool === 'wall';
  const levels = () => ST.model.state.levels, level = () => levels().find((l) => l.name === on) || levels()[0];
  const why = (r) => tr('rc.draw.err.' + r.why, r.vars || {});

  /** What a click at b would make of the point in hand. */
  function made(b) {
    const a = ST.pending.p, L = level();
    if (!wall()) return slabFrom(a, b, opts.slab.t, L.z);
    const S = spanOf(levels(), L, opts.wall);
    return S.why ? S : wallFrom(a, b, opts.wall.t, S);
  }
  /** Is this the first point of the chain again? Nothing in the view catches it, so it is told on the screen; a grid intersection that is nearer wins. */
  function closes(n) {
    if (!last) return false;
    if (Math.hypot(n.p[0] - first[0], n.p[1] - first[1]) < 1) return true;
    const v = ST.view; if (!v) return false;
    const q = v.toScreen(n.p), f = v.toScreen([first[0], first[1], level().z]), at = v.lastPointer || q, d = Math.hypot(f.x - at.x, f.y - at.y);
    return !f.behind && d <= (v.lastPointer ? CLOSE : CLOSE_TOUCH) && (!!n.free || d + 1 < Math.hypot(q.x - at.x, q.y - at.y));
  }
  function hover(n) {
    if (!mine() || !ST.view) return;
    const r = n && ST.pending && level() ? made(closes(n) ? first : n.p) : null;
    ST.view.preview = r?.e ? outlineOf(r.e) : null;
  }
  /** The view picks on the level, and shows the point in hand there. */
  function aim() {
    const v = ST.view, L = level(); if (!v || !mine()) return;
    v.free = L && ST.viewMode !== 'elevation' ? { n: [0, 0, 1], p: [0, 0, L.z], step: opts.shape.step } : null;
    v.sketch = ST.pending && L ? [[ST.pending.p[0], ST.pending.p[1], L.z]] : [];
    v.updateHover(); hover(v.hoverNode); v.drawOverlay();
  }
  function drop() { ST.pending = first = last = null; count = 0; }
  function stop(text) { drop(); aim(); ctx.renderProps(); print(text); }
  const endChain = () => stop(tr(last ? 'rc.draw.chain-end' : 'app.place.cancelled'));

  function click(n) {
    if (ST.viewMode === 'elevation' || !level()) { print(tr('rc.draw.err.elev')); return; }
    if (!ST.pending) {
      const S = wall() ? spanOf(levels(), level(), opts.wall) : {}; if (S.why) { print(why(S)); return; }
      ST.pending = { p: [...n.p] }; first = ST.pending.p;
      aim(); ctx.renderProps(); print(tr(wall() ? 'rc.draw.first' : 'rc.draw.corner')); return;
    }
    const end = closes(n); if (end && count === 1) { endChain(); return; }   // back over the only wall there is
    const b = end ? first : [...n.p], r = made(b); if (r.why) { print(why(r)); return; }
    const kind = tr('rc.kind.' + r.e.kind), id = edit(tr('rc.undo.add', { kind }), (tx) => tx.addRc(ctx.rcMake(r.e))); if (!id) return;
    if (!wall()) { stop(tr('rc.add.done', { kind })); return; }
    if (end) { stop(tr('rc.add.done', { kind }) + ' ' + tr('rc.draw.chain-end')); return; }
    ST.pending = { p: b }; last = id; count++;
    aim(); print(tr('rc.draw.next'));
  }

  function toLevel(name) { on = name; drop(); print(tr('app.tool.how.' + ST.tool)); }
  const planLevel = () => (ST.viewMode === 'plan' && ST.view?.modeOpts.level?.name) || '';
  function toolStarted() { drop(); if (planLevel()) on = planLevel(); aim(); }
  function viewChanged() {
    if (!mine()) return;
    const to = planLevel(); if (to && to !== level()?.name) toLevel(to);
    aim(); ctx.renderProps();
  }
  function refreshed() {
    if (!mine()) return;
    if (!ST.pending) drop();   // another file
    if (last && !ST.model.state.rc?.elements.some((x) => x.id === last)) { endChain(); return; }   // its last wall was undone
    aim();
  }
  function key(e) {
    if (!mine() || !ST.pending) return false;
    if (e.key === 'Enter' && (!wall() || e.target?.closest?.('button, summary, a'))) return false;
    if (e.key !== 'Escape' && e.key !== 'Enter') return false;
    endChain(); return true;
  }

  function options() {
    const o = opts[ST.tool], L = level(), { field, numIn, selectIn } = ctx, p = el('div', { className: 'dc-props' }), names = (list) => list.map((l) => [l.name, l.name]);
    if (!L) return [el('p', { className: 'dc-note' }, tr('rc.add.nogrid'))];
    const go = (name) => { toLevel(name); if (ST.viewMode === 'plan') ctx.showPlan(name); aim(); ctx.renderProps(); };
    p.append(...field(tr(wall() ? 'rc.add.from' : 'rc.add.level'), selectIn(names(levels()), L.name, go, { id: 'dc-rcp-level' })));
    if (wall()) {
      const above = levels().filter((l) => l.z > L.z + 0.5); if (o.to !== TO_HEIGHT && !above.some((l) => l.name === o.to)) o.to = '';
      p.append(...field(tr('app.f.up-to'), selectIn([['', tr('app.f.up-to.next')], ...names(above), [TO_HEIGHT, tr('rc.draw.to.height')]], o.to, (v) => { o.to = v; ctx.renderProps(); }, { id: 'dc-rcp-to' })),
        ...(o.to === TO_HEIGHT ? field(tr('rc.draw.height'), numIn(o.height, (v) => { o.height = v; }, { id: 'dc-rcp-height' })) : []));
    }
    p.append(...field(tr('rc.f.t'), numIn(o.t, (v) => { o.t = v; }, { id: 'dc-rcp-t' })),
      ...field(tr('shape.f.step'), numIn(opts.shape.step, (v) => { opts.shape.step = v > 0 ? v : 1; aim(); }, { id: 'dc-rcp-step' })));
    const end = wall() && ST.pending ? [el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcEndChain: '' }, onclick: endChain }, tr('rc.draw.end-chain')))] : [];
    return [p, ...end, el('p', { className: 'dc-note' }, tr('rc.draw.by-grid'))];
  }

  return { toolStarted, viewChanged, refreshed, click, hover, key, options };
}
