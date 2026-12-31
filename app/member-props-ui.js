/* SPDX-License-Identifier: Apache-2.0 */
/**
 * member-props-ui.js: detailcraft.js's 5 bindings for this topic, moved out of start() unchanged (0.11 PERF.71 round two + PERF.78 panel sections, perf-finish-11 r2 civil-detail; no behaviour change).
 * mountMemberProps(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { getProfile, plateName, holeFaces } from './profiles.js';
import { nodeName, HOLE_D_MAX } from './model.js';
import { offSteel, copeFault } from './on-steel.js';
import { shopRefusal } from './shop.js';
import { holeSize } from './slot.js';
import { rollData, cutLength, radiusOf, riseOfRadius, arcThrough } from './curve.js';
import { saddleFit } from './saddle.js';
import { frame, voffFor, dot, sub } from './geom.js';
import { COPE_R_MAX } from './cope.js';

/** The sections a cope can be asked for by hand. An angle or a round tube is not coped (the NC writer refuses them with one). */
export const COPE_KINDS = Object.freeze(['I', 'C', 'RHS']);

export function mountMemberProps(ctx) {
  const { ST, print, edit, deleteSelection, addEndPlates, addShearTabs, addClipAngles, addMoments, addBasePlate, phaseField, field, numIn, textIn, selectIn, profileOptions, materialOptions, positionOptions, ROW_START, xfBlock } = ctx;

  function memberProps(m) {
    const part = ST.built.byId.get(m.id);
    // 0.13 FX.745: a member a rack or platform made follows that record; changing its size or place by hand asks to detach it first (a name or phase change does not)
    const upd = (label, patch) => {
      if (m.gen && ['start', 'end', 'rotation', 'position', 'profile', 'material', 'bends'].some((k) => k in patch)) {
        if (!window.confirm(tr('plant.detach.ask'))) { ctx.renderProps(); return null; }
        return edit(label, (tx) => { tx.detachMember(m.id); tx.updateMember(m.id, patch); });
      }
      return edit(label, (tx) => tx.updateMember(m.id, patch));
    };
    const out = [];
    if (m.gen) {
      const pid = m.gen.slice(0, m.gen.indexOf(':')), pl = ST.model.plant(pid);
      if (pl) out.push(el('div', { className: 'dc-block', dataset: { plantPart: pid } }, el('p', { className: 'dc-sub' }, tr('plant.props.part', { kind: tr('plant.kind.' + pl.kind).toLowerCase(), id: pid })),
        el('div', { className: 'dc-actions' },
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantEditRack: '' }, onclick: () => ctx.openPlant({ id: pid }) }, tr('plant.props.edit')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantDetach: '' }, onclick: () => { if (edit(tr('plant.props.detach'), (tx) => tx.detachMember(m.id)) !== null) print(tr('plant.detached')); } }, tr('plant.props.detach')))));
    }
    const p = el('div', { className: 'dc-props' });
    p.append(...field(tr('app.f.name'), textIn(m.name, (v) => upd(tr('app.undo.rename'), { name: v }))));
    if (m.type === 'plate') {
      const pr = getProfile(m.profile, ST.model.state.profiles);
      p.append(...field(tr('app.f.thickness'), numIn(pr?.t ?? 20, (v) => upd(tr('app.undo.plate-size'), { profile: plateName(v, pr?.b ?? 200) }), { min: 1 })));
      if (!m.outline) p.append(...field(tr('app.f.width'), numIn(pr?.b ?? 200, (v) => upd(tr('app.undo.plate-size'), { profile: plateName(pr?.t ?? 20, v) }), { min: 1 })));   // FX.852: a shaped plate's size is its outline's
    } else p.append(...field(tr('app.f.profile'), selectIn(profileOptions(), m.profile, (v) => upd(tr('app.undo.profile'), { profile: v }))));
    p.append(...field(tr('app.f.material'), selectIn(materialOptions(), m.material, (v) => upd(tr('app.undo.material'), { material: v }))));
    if (m.type !== 'plate') p.append(...field(tr('app.f.position'), selectIn(positionOptions, m.position, (v) => upd(tr('app.undo.position'), { position: v }))));
    p.append(...field(tr('app.f.rotation'), numIn(m.rotation, (v) => upd(tr('app.undo.rotate'), { rotation: v }))));
    p.append(...phaseField([{ kind: 'member', id: m.id }], m.phase || 1));
    // FX.1099: left out of the Erection plan (temporary works, a crane modeled as steel); it stays in the drawing, the parts list and the exports
    const lift = el('input', { type: 'checkbox', className: 'dc-check', id: 'dc-no-lift', checked: !!m.noLift });
    lift.addEventListener('change', () => upd(tr('app.undo.no-lift'), { noLift: lift.checked }));
    lift.title = tr('app.f.no-lift-help');
    p.append(...field(tr('app.f.no-lift'), lift));
    if (m.type !== 'plate') {   // curve.js: rolled to an arc over its line; 0 = straight
      const cv = m.curve || null, axis = cv ? cv.axis : 'strong';
      p.append(...field(tr('app.f.curve-rise'), numIn(cv ? cv.rise : 0, (v) => upd(tr('app.undo.curve'), { curve: v ? { rise: v, axis } : null }), { id: 'dc-curve-rise' })));
      if (cv) {
        p.append(...field(tr('app.f.curve-axis'), selectIn([['strong', tr('app.curve.strong')], ['weak', tr('app.curve.weak')]], axis, (v) => upd(tr('app.undo.curve'), { curve: { rise: cv.rise, axis: v } }), { id: 'dc-curve-axis' })));
        const r = part && rollData(part);
        if (r) p.append(el('p', { className: 'dc-note', id: 'dc-curve-data' }, tr('app.curve.data', { r: r.R, dev: r.dev })));
      }
      // GH.12: the same arc by its radius, or through a third point
      const chord = Math.hypot(...[0, 1, 2].map((k) => m.end[k] - m.start[k])), side = cv && cv.rise < 0 ? -1 : 1;
      p.append(...field(tr('app.f.curve-radius'), numIn(cv ? ctx.r1(radiusOf(chord, cv.rise)) : 0, (v) => {
        if (!v) { upd(tr('app.undo.curve'), { curve: null }); return; }
        const rise = riseOfRadius(chord, v);
        if (rise === null) { print(tr('app.curve.err.radius', { min: ctx.r1(chord / 2) })); return; }
        upd(tr('app.undo.curve'), { curve: { rise: side * rise, axis } });
      }, { id: 'dc-curve-radius', min: 0 })));
      const pt = el('input', { type: 'text', id: 'dc-curve-point', className: 'cc-input', placeholder: 'x, y, z' });   // i18n-ignore (axis names)
      pt.title = tr('app.f.curve-point-help');
      const go = el('button', { type: 'button', className: 'btn-line btn-sm-dc', id: 'dc-curve-through' }, tr('app.curve.through'));
      go.addEventListener('click', () => {
        const q = pt.value.trim().split(/[\s,;]+/).map(Number);
        if (q.length !== 3 || !q.every(Number.isFinite)) { print(tr('app.curve.err.point')); return; }
        const a = arcThrough(m.start, m.end, m.rotation, axis, q);
        if (a.error) { print(tr('app.curve.err.' + a.error)); return; }
        upd(tr('app.undo.curve'), { curve: { rise: a.rise, axis: a.axis }, rotation: a.rotation });
      });
      p.append(...field(tr('app.f.curve-point'), pt), el('div', { className: ROW_START }, go));
    }
    out.push(p);
    const ends = el('div', { className: 'dc-props dc-block' }, el('p', { className: 'dc-sub' }, tr('app.member.ends')));
    for (const end of ['start', 'end']) {
      const row = el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => numIn(m[end][k], (v) => { const pt = [...m[end]]; pt[k] = v; upd(tr('app.undo.move.' + end), { [end]: pt }); }, { id: 'dc-' + end + k })));
      for (const [k, inp] of [...row.children].entries()) inp.setAttribute('aria-label', tr('app.member.' + end + '.axis', { axis: 'xyz'[k] }));
      ends.append(el('span', { className: 'k' }, tr('app.member.' + end)), row, el('span', { className: 'v span dc-muted' }, nodeName(ST.model.state, m[end])));   // i18n-ignore (class names)
    }
    out.push(ends);
    if (part) {
      const info = el('dl', { className: 'dc-props dc-block' });
      const rows = [[tr('app.k.part-mark'), ST.marks.partMark.get(m.id)], [tr('app.k.assembly'), ST.marks.asmMark.get(ST.marks.asmOf.get(m.id))], [tr('app.k.cut-length'), tr('app.unit.mm', { v: ctx.r1(cutLength(part)) })], [tr('app.k.weight'), tr('app.member.weight', { kg: ctx.kg(part.weight), mass: part.profile.mass.toFixed(2) })], [tr('app.k.profile-from'), part.profile.massPub !== undefined ? PROFILE_SOURCES[part.profile.source] : part.profile.massFrom]];
      if (part.setback.start || part.setback.end) rows.push([tr('app.k.cut-back'), tr('app.member.cut-back', { start: ctx.r1(part.setback.start), end: ctx.r1(part.setback.end) })]);
      for (const [k, v] of rows) if (v) info.append(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v));
      out.push(info);
    }
    out.push(...(ST.welds?.assemblyBlocks([m.id]) || []), ...ctx.plateUi.assemblyProps(m), ...ctx.plateUi.outlineProps(m), ...holeEditor(m, part), ...(ST.prep?.memberBlocks(m, part) || []), ...endEditor(m, part), ...copeEditor(m, part), ...bendEditor(m, upd), ...xfBlock([{ kind: 'member', id: m.id }]));
    const acts = el('div', { className: 'dc-actions' });
    if (m.type === 'beam') acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addEndPlates }, tr('app.btn.endplates')));
    if (m.type === 'beam') acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addShearTabs }, tr('app.btn.sheartabs')), el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addClipAngles }, tr('app.btn.clipangles')));
    if (m.type === 'beam') acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addMoments }, tr('app.btn.moments')));
    if (m.type === 'column') acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addBasePlate }, tr('app.btn.baseplate')));
    if (part && !shopRefusal(part)) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: ctx.openShop }, tr('app.btn.shop')));
    acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete')));
    out.push(acts);
    const probs = ST.built.problems.filter((x) => x.ref === m.id);
    if (probs.length) out.push(el('ul', { className: 'dc-msgs' }, ...probs.map((x) => el('li', { className: x.hard ? 'is-hard' : '' }, x.text))));
    // lock.js: a locked member (or a part welded to one) says so first, with the way to unlock it; its other fields are greyed out
    const main = m.attach ? ST.model.member(m.attach) : null, by = m.locked ? m : main?.locked ? main : null;
    const lockBtn = (on, ids, label) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { lock: on ? 'on' : 'off' },
      onclick: () => { const n = edit(tr(on ? 'app.undo.lock' : 'app.undo.unlock'), (tx) => tx.setLocked(ids, on)); if (n !== null) print(tr(on ? 'app.lock.done' : 'app.unlock.done', { n })); } }, label);
    if (by) {
      for (const b of out) for (const x of b.querySelectorAll?.('input, select, textarea, button') || []) x.disabled = true;
      out.unshift(el('div', { className: 'dc-block', dataset: { locked: '' } }, el('p', { className: 'dc-sub' }, tr(by === m ? 'app.lock.is' : 'app.lock.is-asm', { main: ST.marks?.partMark.get(by.id) || by.name || by.id })),
        el('div', { className: 'dc-actions' }, lockBtn(false, [by.id], tr(by === m ? 'app.lock.off' : 'app.lock.off-asm')))));
    } else out.push(el('div', { className: 'dc-actions' }, lockBtn(true, [m.id], tr('app.lock.on'))));
    return out;
  }

  const PROFILE_SOURCES = { aisc: 'AISC Shapes Database v16.0', en: 'EN 10365:2017' };   // i18n-ignore: names of the published tables
  const FACE_NAME = { web: tr('app.face.web'), top: tr('app.face.top'), bottom: tr('app.face.bottom'), plate: tr('app.face.plate') };
  function holeEditor(m, part) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    const faces = holeFaces(prof);
    const box = el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr('app.holes.title')));
    const list = el('ul', { className: 'dc-list' });
    const faceName = (x) => (prof?.kind === 'L' ? tr(x === 'web' ? 'app.face.leg-up' : 'app.face.leg-flat') : FACE_NAME[x]);   // an angle: its two legs
    for (const h of m.holes) list.append(el('li', {}, el('span', {}, tr('app.holes.item', { face: faceName(h.face), d: holeSize(h, ctx.r1), x: ctx.r1(h.x), y: ctx.r1(h.y) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.holes.remove'), 'aria-label': tr('app.holes.remove'), onclick: () => edit(tr('app.undo.remove-hole'), (tx) => tx.removeHole(m.id, h.id)) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    const fromConn = part ? part.holes.filter((h) => h.conn) : [];
    if (fromConn.length) list.append(el('li', { className: 'dc-muted' }, tr('app.holes.from-conn', { n: fromConn.length })));
    if (!m.holes.length && !fromConn.length) list.append(el('li', { className: 'dc-muted' }, tr('app.holes.none')));
    box.append(list);
    if (!faces.length) { box.append(el('p', { className: 'dc-note' }, tr('app.holes.where'))); return [box]; }
    const f = { face: faces[0], x: 100, y: 0, d: 22, l: 0, a: 0 };
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.holes.face'), selectIn(faces.map((x) => [x, faceName(x)]), f.face, (v) => { f.face = v; })),
      ...field(tr('app.holes.x'), numIn(f.x, (v) => { f.x = v; })),
      ...field(tr('app.holes.y'), numIn(f.y, (v) => { f.y = v; })),
      ...field(tr('app.holes.d'), numIn(f.d, (v) => { f.d = v; }, { min: 1 })),
      ...field(tr('app.holes.l'), numIn(f.l, (v) => { f.l = v; }, { min: 0 })),
      ...field(tr('app.holes.a'), selectIn([['0', tr('app.holes.a.along')], ['90', tr('app.holes.a.across')]], '0', (v) => { f.a = Number(v); })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.holes.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of form.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      if (form.querySelector('[aria-invalid]')) return;   // a box that was refused has said why: nothing is added with the number it held before
      if (f.d > HOLE_D_MAX) { print(tr('app.holes.too-big', { max: HOLE_D_MAX })); return; }
      const hole = { face: f.face, x: f.x, y: f.y, d: f.d, ...(f.l > f.d ? { slot: { run: f.l - f.d, a: f.a } } : {}) };
      if (edit(tr('app.undo.add-hole'), (tx) => tx.addHole(m.id, hole))) print(tr(part && offSteel({ ...part, holes: [hole] }).length ? 'app.holes.added-off' : 'app.holes.added'));
    });
    box.append(form);
    return [box];
  }
  /** How each end is cut: square, plumb, or at an angle both ways. A connection that cuts the end on a plane of its own has the say. */
  /** The round tube this end of round tube m is drawn to (its axis passes nearest that end point, within reach of its wall), and the saddle cut that fits it. */
  function nearestTube(m, end) {
    const s = ST.model.state, own = getProfile(m.profile, s.profiles), f = frame(m.start, m.end, m.rotation), voff = voffFor(m.position, own.depth);
    const E = m[end].map((x, i) => x + f.v[i] * voff);
    let best = null;
    for (const o of s.members) {
      const p = o.id !== m.id && o.type !== 'plate' ? getProfile(o.profile, s.profiles) : null;
      if (!p || p.kind !== 'CHS' || o.curve) continue;
      const g = frame(o.start, o.end, o.rotation), vo = voffFor(o.position, p.depth), a = o.start.map((x, i) => x + g.v[i] * vo);
      const along = Math.max(0, Math.min(g.len, dot(sub(E, a), g.x))), q = a.map((x, i) => x + g.x[i] * along), dist = Math.hypot(...sub(E, q));
      if (dist > p.depth / 2 + own.depth / 2 + 50 || (best && dist >= best.dist)) continue;
      const cut = saddleFit({ E, x: f.x, u: f.u, v: f.v, s: end === 'start' ? 1 : -1 }, { o: a, x: g.x, d: p.depth });
      if (cut) best = { dist, on: o, cut };
    }
    return best;
  }
  function endEditor(m, part) {
    if (m.type === 'plate' || m.curve || !part) return [];
    const box = el('div', { className: 'dc-block dc-props', dataset: { endCuts: '' } }, el('p', { className: 'dc-sub' }, tr('app.ends.title')));
    const rise = Math.abs(part.frame.x[2]), sloped = rise > 1e-4 && rise < 0.985;
    for (const end of ['start', 'end']) {
      const c = m.cuts.find((x) => x.kind !== 'cope' && x.end === end), set = (cut) => edit(tr('app.undo.end-cut'), (tx) => { if (c) tx.removeCut(m.id, c.id); if (cut) tx.addCut(m.id, { end, ...cut }); });
      const round = part.profile.kind === 'CHS';   // GH.31: a round tube can be saddle cut to sit on another
      const kinds = [['', tr('app.ends.square')], ...(sloped || c?.kind === 'plumb' ? [['plumb', tr('app.ends.plumb')]] : []), ['skew', tr('app.ends.skew')], ...(round || c?.kind === 'saddle' ? [['saddle', tr('app.ends.saddle')]] : [])];
      // a saddle cut starts fitted to the round tube this end is drawn to, when there is one (saddle.js)
      const found = (x) => print(tr('app.saddle.fit.done', { profile: x.on.profile, mark: ST.marks?.partMark.get(x.on.id) || x.on.name || x.on.id }));
      const fitted = () => { const x = nearestTube(m, end); if (x) found(x); else print(tr('app.saddle.fit.none')); return x ? x.cut : { kind: 'saddle', d: part.profile.depth, angle: 90, turn: 0, offset: 0, shift: 0, gap: 0 }; };
      box.append(...field(tr('app.ends.' + end), selectIn(kinds, c?.kind || '', (v) => set(v === 'plumb' ? { kind: 'plumb', back: 0 } : v === 'skew' ? { kind: 'skew', web: 15, flange: 0, back: 0 } : v === 'saddle' ? fitted() : null))));
      if (c?.kind === 'saddle') {
        const one = (k, o = {}) => { const i = numIn(c[k], (v) => set({ ...c, [k]: v }), o); i.title = tr('app.saddle.' + k + '.help'); i.dataset.saddle = end + '-' + k; return field(tr('app.saddle.' + k), i); };
        box.append(...one('d', { min: 10 }), ...one('angle', { min: 20, max: 160 }), ...one('turn', { min: 0, max: 180 }), ...one('offset'), ...one('shift'), ...one('gap', { min: 0, max: 50 }),
          el('div', { className: ROW_START }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { saddleFit: end }, title: tr('app.saddle.fit.help'), onclick: () => { const x = nearestTube(m, end); if (!x) { print(tr('app.saddle.fit.none')); return; } set({ ...x.cut, gap: c.gap }); found(x); } }, tr('app.saddle.fit'))));
        continue;
      }
      if (c?.kind === 'skew') {
        const ang = (k) => { const i = numIn(c[k], (v) => set({ ...c, [k]: v }), { min: -75, max: 75 }); i.title = tr('app.ends.' + k + '.help'); return i; };
        box.append(...field(tr('app.ends.web'), ang('web')), ...field(tr('app.ends.flange'), ang('flange')));
      }
      if (c) { const i = numIn(c.back, (v) => set({ ...c, back: v }), { min: 0 }); i.title = tr('app.ends.back.help'); box.append(...field(tr('app.ends.back'), i)); }
    }
    return [box];
  }
  function copeEditor(m, part) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    if (!prof || !COPE_KINDS.includes(prof.kind)) return [];   // I-shapes, channels and rectangular tubes: the drawings, the NC file and the views cut all three
    const box = el('div', { className: 'dc-block', dataset: { copes: '' } }, el('p', { className: 'dc-sub' }, tr('app.copes.title')));
    const list = el('ul', { className: 'dc-list' });
    const copes = m.cuts.filter((c) => c.kind === 'cope');
    for (const c of copes) list.append(el('li', {}, el('span', {}, tr(c.r > 0 ? 'app.copes.item-r' : 'app.copes.item', { side: tr('app.side.' + c.side), end: tr('app.word.' + c.end), length: ctx.r1(c.length), depth: c.depthIn > 0 ? tr('cope.depths', { end: ctx.r1(c.depth), corner: ctx.r1(c.depthIn) }) : ctx.r1(c.depth), r: ctx.r1(c.r || 0) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.copes.remove'), 'aria-label': tr('app.copes.remove'), onclick: () => edit(tr('app.undo.remove-cope'), (tx) => tx.removeCut(m.id, c.id)) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    if (!copes.length) list.append(el('li', { className: 'dc-muted' }, tr('app.copes.none')));
    const f = { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40, r: 13, more: 0 };   // r: the inside corner's radius (cope.js), 0 = square; more: how much deeper at the inside corner (a cut at an angle)
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.copes.end'), selectIn([['start', tr('app.member.start')], ['end', tr('app.member.end')]], f.end, (v) => { f.end = v; })),
      ...field(tr('app.copes.side'), selectIn([['top', tr('app.side.top')], ['bottom', tr('app.side.bottom')]], f.side, (v) => { f.side = v; })),
      ...field(tr('app.copes.length'), numIn(f.length, (v) => { f.length = v; }, { min: 1 })),
      ...field(tr('app.copes.depth'), numIn(f.depth, (v) => { f.depth = v; }, { min: 1 })),
      ...field(tr('app.copes.more'), numIn(f.more, (v) => { f.more = v; }, { id: 'dc-cope-more' })),
      ...field(tr('app.copes.radius'), numIn(f.r, (v) => { f.r = v; }, { min: 0, max: COPE_R_MAX })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.copes.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of form.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      if (form.querySelector('[aria-invalid]')) return;
      const { more, ...cut } = f;
      if (more && !(f.depth + more > 0)) { print(tr('app.copes.more.bad')); return; }
      const cope = more ? { ...cut, depthIn: f.depth + more } : cut, no = part && f.length > 0 && f.depth > 0 && copeFault(part, cope);
      if (no) { print(tr(no.why === 'deep' ? 'app.copes.too-deep' : 'app.copes.too-long', { max: ctx.r1(no.max) })); return; }
      if (edit(tr('app.undo.add-cope'), (tx) => tx.addCut(m.id, cope))) print(tr('app.copes.added'));
    });
    box.append(list, form);
    return [box];
  }

  /** A rectangular plate's bends on a press brake (bend.js): each one across the width, at a place along the flat plate. */
  function bendEditor(m, upd) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    if (m.type !== 'plate' || m.outline || !prof || prof.kind !== 'PL') return [];
    const box = el('div', { className: 'dc-block', dataset: { bends: '' } }, el('p', { className: 'dc-sub' }, tr('app.bends.title')));
    const list = el('ul', { className: 'dc-list' }), bends = m.bends || [];
    const set = (next, label) => upd(label, { bends: next });
    bends.forEach((b, i) => list.append(el('li', {}, el('span', {}, tr('app.bends.item', { n: i + 1, at: ctx.r1(b.at), way: tr(b.angle > 0 ? 'app.bends.up' : 'app.bends.down'), angle: ctx.r1(Math.abs(b.angle)), r: ctx.r1(b.r ?? prof.t) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.bends.remove'), 'aria-label': tr('app.bends.remove'), onclick: () => set(bends.filter((x) => x !== b), tr('app.undo.remove-bend')) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })))));
    if (!bends.length) list.append(el('li', { className: 'dc-muted' }, tr('app.bends.none')));
    const len = Math.hypot(...[0, 1, 2].map((k) => m.end[k] - m.start[k]));
    const f = { at: Math.round(len / 2), angle: 90, way: 'up', r: prof.t };
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.bends.at'), numIn(f.at, (v) => { f.at = v; }, { min: 1, id: 'dc-bend-at' })),
      ...field(tr('app.bends.angle'), numIn(f.angle, (v) => { f.angle = v; }, { min: 1, max: 179, id: 'dc-bend-angle' })),
      ...field(tr('app.bends.way'), selectIn([['up', tr('app.bends.up')], ['down', tr('app.bends.down')]], f.way, (v) => { f.way = v; })),
      ...field(tr('app.bends.r'), numIn(f.r, (v) => { f.r = v; }, { min: 0, id: 'dc-bend-r' })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.bends.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of form.querySelectorAll('input')) i.dispatchEvent(new Event('change'));   // a number still being typed counts
      if (form.querySelector('[aria-invalid]')) return;
      set([...bends, { at: f.at, angle: f.way === 'down' ? -f.angle : f.angle, r: f.r }], tr('app.undo.add-bend'));
    });
    box.append(list, el('p', { className: 'dc-note' }, tr('app.bends.note')), form);
    return [box];
  }

  return { memberProps };
}
