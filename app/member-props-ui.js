/* SPDX-License-Identifier: Apache-2.0 */
/**
 * member-props-ui.js: detailcraft.js's 5 bindings for this topic, moved out of start() unchanged (0.11 PERF.71 round two + PERF.78 panel sections, perf-finish-11 r2 civil-detail; no behaviour change).
 * mountMemberProps(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { getProfile, plateName, holeFaces } from './profiles.js';
import { nodeName } from './model.js';
import { shopRefusal } from './shop.js';
import { rollData, cutLength } from './curve.js';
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
    out.push(...(ST.welds?.assemblyBlocks([m.id]) || []), ...ctx.plateUi.assemblyProps(m), ...ctx.plateUi.outlineProps(m), ...holeEditor(m, part), ...(ST.prep?.memberBlocks(m, part) || []), ...copeEditor(m), ...bendEditor(m, upd), ...xfBlock([{ kind: 'member', id: m.id }]));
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
    for (const h of m.holes) list.append(el('li', {}, el('span', {}, tr('app.holes.item', { face: FACE_NAME[h.face], d: ctx.r1(h.d), x: ctx.r1(h.x), y: ctx.r1(h.y) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.holes.remove'), 'aria-label': tr('app.holes.remove'), onclick: () => edit(tr('app.undo.remove-hole'), (tx) => tx.removeHole(m.id, h.id)) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    const fromConn = part ? part.holes.filter((h) => h.conn) : [];
    if (fromConn.length) list.append(el('li', { className: 'dc-muted' }, tr('app.holes.from-conn', { n: fromConn.length })));
    if (!m.holes.length && !fromConn.length) list.append(el('li', { className: 'dc-muted' }, tr('app.holes.none')));
    box.append(list);
    if (!faces.length) { box.append(el('p', { className: 'dc-note' }, tr('app.holes.where'))); return [box]; }
    const f = { face: faces[0], x: 100, y: 0, d: 22 };
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.holes.face'), selectIn(faces.map((x) => [x, FACE_NAME[x]]), f.face, (v) => { f.face = v; })),
      ...field(tr('app.holes.x'), numIn(f.x, (v) => { f.x = v; })),
      ...field(tr('app.holes.y'), numIn(f.y, (v) => { f.y = v; })),
      ...field(tr('app.holes.d'), numIn(f.d, (v) => { f.d = v; }, { min: 1 })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.holes.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of form.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      if (edit(tr('app.undo.add-hole'), (tx) => tx.addHole(m.id, f))) print(tr('app.holes.added'));
    });
    box.append(form);
    return [box];
  }
  function copeEditor(m) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    if (!prof || !COPE_KINDS.includes(prof.kind)) return [];   // I-shapes, channels and rectangular tubes: the drawings, the NC file and the views cut all three
    const box = el('div', { className: 'dc-block', dataset: { copes: '' } }, el('p', { className: 'dc-sub' }, tr('app.copes.title')));
    const list = el('ul', { className: 'dc-list' });
    const copes = m.cuts.filter((c) => c.kind === 'cope');
    for (const c of copes) list.append(el('li', {}, el('span', {}, tr(c.r > 0 ? 'app.copes.item-r' : 'app.copes.item', { side: tr('app.side.' + c.side), end: tr('app.word.' + c.end), length: ctx.r1(c.length), depth: ctx.r1(c.depth), r: ctx.r1(c.r || 0) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.copes.remove'), 'aria-label': tr('app.copes.remove'), onclick: () => edit(tr('app.undo.remove-cope'), (tx) => tx.removeCut(m.id, c.id)) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    if (!copes.length) list.append(el('li', { className: 'dc-muted' }, tr('app.copes.none')));
    const f = { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40, r: 13 };   // r: the inside corner's radius (cope.js), 0 = square
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.copes.end'), selectIn([['start', tr('app.member.start')], ['end', tr('app.member.end')]], f.end, (v) => { f.end = v; })),
      ...field(tr('app.copes.side'), selectIn([['top', tr('app.side.top')], ['bottom', tr('app.side.bottom')]], f.side, (v) => { f.side = v; })),
      ...field(tr('app.copes.length'), numIn(f.length, (v) => { f.length = v; }, { min: 1 })),
      ...field(tr('app.copes.depth'), numIn(f.depth, (v) => { f.depth = v; }, { min: 1 })),
      ...field(tr('app.copes.radius'), numIn(f.r, (v) => { f.r = v; }, { min: 0, max: COPE_R_MAX })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.copes.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const i of form.querySelectorAll('input')) i.dispatchEvent(new Event('change'));
      edit(tr('app.undo.add-cope'), (tx) => tx.addCut(m.id, f));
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
