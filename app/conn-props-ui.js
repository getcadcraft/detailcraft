/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-props-ui.js: detailcraft.js's 3 bindings for this topic, moved out of start() unchanged (0.11 PERF.71 round two + PERF.78 panel sections, perf-finish-11 r2 civil-detail; no behaviour change).
 * mountConnProps(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { t as tr, has as hasKey } from './i18n.js';
import { effectiveBoltClass } from './joint-check.js';
import { BOLT_CLASSES } from './frame/frame-joint-en.js';
import { jointBlock } from './joint-check-ui.js';   // 0.13 FX.745: the EN 1993-1-8 check of this connection
import { DEFAULTS_OF, isBeamEnd, CHECK_KEYS, GIRDER_KEYS, FLANGE_JOINT, haunchHides, weldHides, seatHides, weldKey, weldSays, gussetHides, COLWEB_KEYS, SIGNED_KEYS, EN_EXTRA, PARAM_LABELS, PARAM_CHOICES, PARAM_HELP, dg1Row, similarMitres, similarBraceEnds, similarSplices, similarJoints, similarColumns } from './connections.js';
import { similarCrossings } from './purlin.js';
import { el, fillDl } from './ui-util.js';
import { shopRefusal } from './shop.js';
import { nodeName } from './model.js';
import { mountConnTemplates } from './conn-templates-ui.js';   // 0.14 MW.502
import { pictureSizeMm, OPACITY_MIN } from './picture.js';

export function mountConnProps(ctx) {
  const { ST, print, edit, deleteSelection, openMitre, applySimilar, renderProps, field, numIn, textIn, selectIn } = ctx;

  const { templateBlock } = mountConnTemplates({ ST, print, edit, field, textIn, selectIn, renderProps, label: (k) => PARAM_LABELS[k], get r1() { return ctx.r1; }, get download() { return ctx.download; }, get fileHost() { return ctx.fileHost; } });

  function connProps(c) {
    const out = [];
    const mInfo = c.type === 'mitre' ? ST.built.infos?.get(c.id) : null;
    const girder = isBeamEnd(c) && ST.model.member(c.column)?.type === 'beam';
    const joined = c.type === 'mitre' ? [[tr('app.k.piece-a'), partLabel(c.a)], [tr('app.k.piece-b'), partLabel(c.b)], ...(mInfo ? [[tr('app.k.angle'), tr('app.conn.mitre-angle', { angle: ctx.r1(mInfo.angle), cut: ctx.r1(mInfo.cut) })]] : [])]
      : c.type === 'splice' ? [[tr('app.k.piece-a'), partLabel(c.a)], [tr('app.k.piece-b'), partLabel(c.b)]]
      : c.type === 'purlin' ? [[tr('app.k.purlin'), partLabel(c.purlin)], [tr('app.k.support'), partLabel(c.support)]]
      : c.type === 'gusset' ? [[tr('app.k.brace'), partLabel(c.brace)], [tr('app.k.end'), hasKey('app.word.' + c.end) ? tr('app.word.' + c.end) : c.end], [tr('app.k.support'), partLabel(c.support)]] : isBeamEnd(c)
      ? [[tr('app.k.beam'), partLabel(c.beam)], [tr('app.k.end'), hasKey('app.word.' + c.end) ? tr('app.word.' + c.end) : c.end], [tr(girder ? 'app.k.girder' : 'app.k.column'), partLabel(c.column)]]
      : [[tr('app.k.column'), partLabel(c.column)]];
    const dl = el('dl', { className: 'dc-props' });
    for (const [k, v] of joined) dl.append(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v));
    out.push(dl);
    const p = el('div', { className: 'dc-props dc-block' }, el('p', { className: 'dc-sub' }, tr('app.conn.params')));
    const all = { ...EN_EXTRA[c.type], ...DEFAULTS_OF[c.type], ...c.params }, { face, slope } = ST.built.infos.get(c.id) || {};
    for (const [k, v] of [...Object.entries(all).filter(([k]) => !(k in FLANGE_JOINT)), ...Object.entries(all).filter(([k]) => k in FLANGE_JOINT)]) {
      if (GIRDER_KEYS.has(k) && !girder) continue;
      if (CHECK_KEYS.has(k)) continue;   // the typed forces of the EN check live in the check block below
      if (c.type === 'gusset' && gussetHides(c.params, k, ST.built.byId.get(c.brace)?.profile.kind, ST.model.member(c.support)?.type === 'plate')) continue;
      if (k in FLANGE_JOINT && weldHides(all, k, 'f')) continue;   // what says nothing for the weld chosen
      // what says nothing for this joint or for the weld chosen
      if (c.type === 'clipangle' && seatHides(c.params, k)) continue;
      if (c.type === 'moment' && (weldHides(all, k) || (face === 'flange' && COLWEB_KEYS.has(k)) || (k === 'plumb' && !(slope > 0.06)))) continue;
      const set = (val) => edit(tr('app.undo.change', { what: (PARAM_LABELS[k] || k).toLowerCase() }), (tx) => tx.updateConnection(c.id, { [k]: val }));
      const choices = PARAM_CHOICES[k];
      if (c.type === 'endplate' && haunchHides(all, k)) continue;
      const eff = k === 'boltClass' ? effectiveBoltClass(ST.model.state, { ...c.params, boltClass: '' }) : '';
      const input = k === 'boltClass' ? selectIn([['', eff ? tr('conn.param.bolt-class-project', { cls: eff }) : tr('conn.param.bolt-class-none')], ...BOLT_CLASSES.map((n) => [n, n])], String(v || ''), set)   // FX.1101: never an empty box
        : choices ? selectIn(choices.map((n) => [String(n), tr('app.conn.choice.' + k.toLowerCase() + '.' + n)]), String(v), (val) => set(Number(val)))
        : typeof v === 'number' ? numIn(v, set, (c.type === 'moment' || c.type === 'sheartab') && SIGNED_KEYS.has(k) ? {} : { min: 0 }) : textIn(v, set, { max: 30 });
      if (PARAM_HELP[k]) input.title = PARAM_HELP[k];
      p.append(...field(PARAM_LABELS[k] || k, input));
    }
    if (c.type === 'baseplate' && c.params.washers && !(c.params.washerSize && c.params.washerT)) {
      const row = dg1Row(c.params.rodD);
      p.append(el('p', { className: 'dc-note' }, row ? tr('app.conn.washer-dg1', { size: ctx.r1(c.params.washerSize || row.washer), t: ctx.r1(c.params.washerT || row.washerT), rod: ctx.r1(row.rod) }) : tr('conn.warn.washer-size')));
    }
    out.push(p);
    const bolts = ST.built.bolts.filter((b) => b.conn === c.id || b.also === c.id), tube = c.type === 'gusset' && c.params.tube === 1, welds = ST.built.welds.filter((w) => w.conn === c.id).slice(0, tube ? 2 : Infinity);
    const info = el('dl', { className: 'dc-props dc-block' });
    const rows = [];
    // one row per bolt length (a splice has flange and web bolts)
    const byLen = new Map();
    for (const b of bolts) { const k = b.length + '|' + ctx.r1(b.grip); if (!byLen.has(k)) byLen.set(k, []); byLen.get(k).push(b); }
    for (const g of byLen.values()) rows.push([tr(c.type !== 'baseplate' ? 'app.k.bolts' : 'app.k.anchor-rods'), tr('app.conn.bolts', { n: g.length, d: g[0].d, length: g[0].length, grade: g[0].grade, grip: ctx.r1(g[0].grip) })]);
    const said = welds.filter((w, i) => !i || w.zone !== undefined || w.moment || w.site || tube).map((w) => tr('app.conn.weld' + weldKey(w), { ...weldSays(w), length: ctx.mm(w.length) }));   // the first; of grooved flanges, every kind; a site weld beside a shop one; of a bolted tube's gusset, both
    for (const x of tube ? said : new Set(said)) rows.push([tr('app.k.weld'), x]);
    const plate = ST.built.byId.get(c.id + '.plate') || ST.built.byId.get(c.id + '.angle1');
    if (plate) rows.push([tr(plate.type === 'angle' ? 'app.k.angles' : 'app.k.plate'), plate.profileName + ' x ' + ctx.r1(plate.length) + ' — ' + (ST.marks.partMark.get(plate.id) || '')]);
    for (const [k, v] of rows) info.append(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v));
    if (rows.length) out.push(info);
    out.push(el('p', { className: 'dc-note' }, tr('app.conn.note')));
    if (['sheartab', 'endplate', 'moment', 'baseplate', 'gusset', 'splice', 'mitre'].includes(c.type)) out.push(jointBlock({ ST, edit, field, numIn, selectIn }, c));
    out.push(templateBlock([c]));
    out.push(...(ST.welds?.connBlock(c) || []));   // MW.659: execution class and treatment
    const probs = ST.built.problems.filter((x) => x.ref === c.id);
    if (probs.length) out.push(el('ul', { className: 'dc-msgs' }, ...probs.map((x) => el('li', { className: x.hard ? 'is-hard' : '' }, x.text))));
    const n = c.type === 'mitre' ? similarMitres(ST.model.state, c).length : c.type === 'gusset' ? similarBraceEnds(ST.model.state, c).length : c.type === 'purlin' ? similarCrossings(ST.model.state, c).length : c.type === 'splice' ? similarSplices(ST.model.state, c).length : isBeamEnd(c) ? similarJoints(ST.model.state, c).length : similarColumns(ST.model.state, c).length;
    const acts = el('div', { className: 'dc-actions' },
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: applySimilar, disabled: !n }, tr('app.conn.similar', { n })));
    if (c.type === 'mitre') acts.prepend(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { mitreOpen: '' }, onclick: () => openMitre({ conn: c }) }, tr('app.conn.mitre-dialog')));
    if (plate && !shopRefusal(plate)) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: ctx.openShop }, tr('app.btn.plate-drawing')));
    acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete')));
    out.push(acts);
    return out;
  }
  const partLabel = (id) => { const m = ST.model.member(id); return m ? m.profile + ' ' + (ST.marks.partMark.get(id) || '') + ' (' + nodeName(ST.model.state, m.start) + ')' : tr('app.conn.missing'); };

  /** D8.15: a reference picture — where it lies, how big a pixel is, how strong it shows. */
  function pictureProps(p) {
    const upd = (label, patch) => edit(label, (tx) => tx.updatePicture(p.id, patch));
    const [w, h] = pictureSizeMm(p);
    const lv = ST.model.state.levels.find((l) => Math.abs(l.z - p.z) < 0.5);
    const g = el('div', { className: 'dc-props' });
    g.append(...field(tr('pic.f.x'), numIn(p.x, (v) => upd(tr('pic.undo.move'), { x: v }))),
      ...field(tr('pic.f.y'), numIn(p.y, (v) => upd(tr('pic.undo.move'), { y: v }))),
      ...field(tr('pic.f.z'), numIn(p.z, (v) => upd(tr('pic.undo.move'), { z: v }))),
      ...field(tr('pic.f.scale'), numIn(p.mmPerPx, (v) => { if (!(v > 0)) { print(tr('pic.err.value')); renderProps(); return; } upd(tr('pic.undo.scale'), { mmPerPx: v }); })),
      ...field(tr('pic.f.opacity'), numIn(Math.round(p.opacity * 100), (v) => { if (!(v >= OPACITY_MIN * 100 && v <= 100)) { print(tr('pic.err.opacity')); renderProps(); return; } upd(tr('pic.undo.opacity'), { opacity: v / 100 }); })));
    const info = el('dl', { className: 'dc-props dc-block' });
    fillDl(info, [[tr('pic.k.name'), p.name || tr('pic.unnamed')], [tr('pic.k.pixels'), tr('pic.k.pixels.v', { w: String(p.px[0]), h: String(p.px[1]) })], [tr('pic.k.size'), tr('pic.k.size.v', { w: ctx.mm(w), h: ctx.mm(h) })], [tr('pic.k.level'), lv ? lv.name : tr('pic.k.level.none')]]);
    for (const n of info.querySelectorAll('dt')) n.className = 'k';
    for (const n of info.querySelectorAll('dd')) n.className = 'v';
    return [g, info, el('p', { className: 'dc-note' }, tr(p.size === 'paper' ? 'pic.note.paper' : 'pic.note.real')),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete')))];
  }

  return { connProps, pictureProps, templateBlock };
}
