/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plant-ui.js: Place > Plant steel (0.13 FX.745). The dialog for pipe racks, platforms, guard rails and fixed ladders. plantsteel/plantsteel.js decides (the engine is lib/plantsteel,
 * copied byte for byte); this file draws its fields, a preview of what it makes, its problems and the rule's sources, and writes the result through the model's one edit path
 * (model.js addPlant / updatePlant / removePlant: one undo step each).
 *
 *   mountPlant(ctx) -> { openPlant({ id?, kind? }) }
 *     no argument: the list of plant records in the model with Edit / Delete, and the four New buttons
 *     { kind }:    a new record of that kind           { id }: the dialog of an existing record
 *   A rack or platform writes REAL members (gen: '<id>:<key>'); the guard, ladder and deck are parts build.js makes. "Connect it" runs the connection autopilot on the new members.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { getProfile } from './profiles.js';
import { RULES, KINDS, defaults, clean, build as plantBuild } from './plantsteel/plantsteel.js';
import { propose as autoPropose, apply as autoApply } from './autopilot.js';
import { membersOf } from './connections.js';
import { ANALYSIS_DEFAULTS, cleanAnalysis } from './analysis.js';

const HARD = new Set(['record', 'section', 'host-gone', 'no-path', 'short']);
const EDGE = ['south', 'east', 'north', 'west'];

export function mountPlant(ctx) {
  const { ST, print, edit, field, numIn, textIn, selectIn, profileOptions, materialOptions, root, restoreFocus } = ctx;
  const profileOf = (n) => getProfile(n, ST.model.state.profiles);
  const plants = () => ST.model.state.plant || [];
  const svgEl = (tag, attrs = {}) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
  const lookupWith = (draftId, draftRec) => {
    const list = () => plants().filter((x) => x.id !== draftId).map((x) => ({ id: x.id, kind: x.kind, rec: x.rec })).concat(draftId && draftRec ? [{ id: draftId, kind: draftRec.kind, rec: draftRec }] : []);
    const f = (id) => list().find((x) => x.id === id) || null;
    f.all = list;
    return f;
  };
  const spans = (text) => { const out = []; for (const tk of String(text).trim().split(/[\s,;]+/).filter(Boolean)) { const m = /^(\d+)\s*[x*]\s*([\d.]+)$/i.exec(tk); if (m) for (let i = 0; i < Math.min(+m[1], 60); i++) out.push(+m[2]); else out.push(Number(tk)); } return out; };
  const kindWord = (k) => tr('plant.kind.' + k);
  const platformsOf = () => plants().filter((x) => x.kind === 'platform');
  const label = (x) => x.id + ' ' + kindWord(x.kind);

  function openPlant({ id = null, kind = null } = {}) {
    ST.lastFocus = document.activeElement;
    const body = el('div', { className: 'dc-plant-body dlg-body-cc' });
    const dlg = el('dialog', { className: 'dc-dialog dc-plant', 'aria-labelledby': 'dc-plant-h', dataset: { plant: '' } },
      el('div', { className: 'dc-dlg' },
        el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-plant-h' }, tr('plant.dlg.title')),
          el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('plant.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
        body));
    dlg.addEventListener('close', () => { dlg.remove(); restoreFocus(); });
    root.append(dlg);
    const show = (a) => { if (a && a.kind) form(a.id || null, a.kind); else if (a && a.id) form(a.id, ST.model.plant(a.id).kind); else list(); };
    function list() {
      const rows = plants().map((x) => {
        const n = x.kind === 'rack' ? tr('plant.sum.rack', { bays: x.rec.bays.length, tiers: x.rec.tiers.length }) : x.kind === 'platform' ? tr('plant.sum.platform', { x: x.rec.spansX.reduce((a, b) => a + b, 0), y: x.rec.spansY.reduce((a, b) => a + b, 0) }) : x.kind === 'guard' ? tr('plant.sum.guard', { host: x.rec.host.plant || '-' }) : tr('plant.sum.ladder', { host: x.rec.host.plant || '-' });
        return el('li', { dataset: { plantRow: x.id } }, el('span', {}, label(x) + ' — ' + n),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantEdit: x.id }, onclick: () => form(x.id, x.kind) }, tr('plant.btn.edit')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', dataset: { plantDelete: x.id }, onclick: () => { const r = edit(tr('app.undo.plant.remove'), (tx) => { tx.removePlant(x.id); syncPiping(tx); }); if (r !== null) { print(tr('plant.removed', { id: x.id })); list(); } } }, tr('plant.btn.delete')));
      });
      body.replaceChildren(
        el('p', { className: 'dc-note' }, tr('plant.dlg.lede')),
        el('ul', { className: 'dc-list', dataset: { plantList: '' } }, ...(rows.length ? rows : [el('li', { className: 'dc-muted' }, tr('plant.none'))])),
        el('div', { className: 'dc-actions' }, ...KINDS.map((k) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantNew: k }, disabled: (k === 'guard' || k === 'ladder') && !platformsOf().length && false, onclick: () => form(null, k) }, tr('plant.new.' + k)))),
        el('p', { className: 'dc-note' }, tr('plant.dlg.note')));
    }

    /** The dialog of one record: `id` null = a new one of `kind`. */
    function form(pid, kind) {
      const existing = pid ? ST.model.plant(pid) : null;
      const s = ST.model.state;
      const draft = existing ? JSON.parse(JSON.stringify(existing.rec)) : defaults(kind, { code: 'EN' });
      if (!existing) {
        const lv = s.levels[0] || { z: 0 };
        if (kind === 'rack' || kind === 'platform') { draft.origin = [s.grids.x[0]?.at ?? 0, s.grids.y[0]?.at ?? 0, lv.z]; draft.baseZ = lv.z; if (kind === 'platform') draft.z = lv.z + 3000; else draft.tiers = draft.tiers.map((t) => ({ ...t })); }
        if (kind === 'guard' || kind === 'ladder') { const p = platformsOf()[0]; if (p) draft.host.plant = p.id; else if (kind === 'ladder') draft.host.plant = ''; }
        if (kind === 'ladder') draft.bottomZ = lv.z;
      }
      const cur = () => { const c = clean(draft); return c; };
      const out = el('div', { className: 'dc-plant-out' });
      const fig = svgEl('svg', { class: 'dc-plant-svg', role: 'img', 'aria-label': tr('plant.preview') });
      const fields = el('div', { className: 'dc-plant-fields' });
      const msgs = el('ul', { className: 'dc-msgs', dataset: { plantMsgs: '' }, 'aria-live': 'polite' });
      const ok = { v: false };
      let ruleOpen = false;   // the rule's sources stay open while a field redraws the window
      const btnOk = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { plantApply: '' } }, tr(existing ? 'plant.btn.apply' : 'plant.btn.place'));
      const btnConn = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantConnect: '' } }, tr(existing ? 'plant.btn.apply-connect' : 'plant.btn.place-connect'));
      const n = (labelKey, get, set, o = {}) => field(tr(labelKey), numIn(get(), (v) => { set(v); update(); }, o));
      const sec = (labelKey, get, set) => field(tr(labelKey), selectIn(profileOptions(), get(), (v) => { set(v); update(); }));
      const txt = (labelKey, get, set) => field(tr(labelKey), textIn(get(), (v) => { set(v); update(); }, { max: 80 }));
      const sel = (labelKey, options, get, set) => field(tr(labelKey), selectIn(options, String(get()), (v) => { set(v); update(true); }));
      const tick = (labelKey, get, set) => { const c = el('input', { type: 'checkbox', checked: !!get() }); c.addEventListener('change', () => { set(c.checked); update(true); }); return el('label', { className: 'dc-tick' }, c, ' ' + tr(labelKey)); };
      const p0 = el('div', { className: 'dc-props' });
      const ruleSel = () => sel('plant.f.rule', Object.values(RULES).map((r) => [r.id, r.name]), () => draft.rule, (v) => { draft.rule = v; });
      const origin = () => [0, 1, 2].flatMap((k) => n('plant.f.origin.' + 'xyz'[k], () => draft.origin[k], (v) => { draft.origin[k] = v; }));
      const hostSel = (withNone) => sel('plant.f.platform', [...(withNone ? [['', tr('plant.f.standalone')]] : []), ...platformsOf().map((x) => [x.id, label(x)])], () => draft.host.plant, (v) => { draft.host.plant = v; });

      function draw() {
        p0.replaceChildren();
        if (kind === 'rack') {
          const bays = textIn(draft.bays.join(' '), (v) => { const a = spans(v); if (a.length && a.every((x) => x >= 1000)) { draft.bays = a; if ((draft.braced || []).some((i) => i >= a.length)) draft.braced = draft.braced.filter((i) => i < a.length); } else print(tr('plant.bad.spans')); update(true); }, { max: 200 });
          bays.dataset.plantBays = '';
          const braced = textIn((draft.braced || []).map((i) => i + 1).join(' '), (v) => { draft.braced = spans(v).filter((x) => Number.isInteger(x) && x >= 1 && x <= draft.bays.length).map((x) => x - 1); update(true); }, { max: 80 });
          braced.dataset.plantBraced = '';
          p0.append(...field(tr('plant.f.bays'), bays), ...n('plant.f.width', () => draft.width, (v) => { draft.width = v; }, { min: 1000 }), ...origin(), ...n('plant.f.angle', () => draft.angle, (v) => { draft.angle = v; }),
            ...n('plant.f.basez', () => draft.baseZ, (v) => { draft.baseZ = v; }), ...sec('plant.f.column', () => draft.columnSection, (v) => { draft.columnSection = v; }),
            ...field(tr('plant.f.material'), selectIn(materialOptions(), draft.material, (v) => { draft.material = v; update(); })));
          const tiers = el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr('plant.f.tiers')));
          draft.tiers.forEach((t, i) => tiers.append(el('div', { className: 'dc-props', dataset: { plantTier: String(i) } },
            ...n('plant.f.tier.z', () => t.z, (v) => { t.z = v; }, { min: 500 }), ...sec('plant.f.tier.beam', () => t.beamSection, (v) => { t.beamSection = v; }), ...n('plant.f.tier.load', () => t.load || 0, (v) => { t.load = v; }, { min: 0 }),
            draft.tiers.length > 1 ? el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: () => { draft.tiers.splice(i, 1); update(true); } }, tr('plant.btn.tier-del')) : '')));
          tiers.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantTierAdd: '' }, onclick: () => { const l = draft.tiers[draft.tiers.length - 1]; draft.tiers.push({ z: l.z + 2000, beamSection: l.beamSection, load: l.load || 0 }); update(true); } }, tr('plant.btn.tier-add')));
          p0.append(tiers);
          const more = el('div', { className: 'dc-props' },
            ...sec('plant.f.longit', () => draft.longit.section, (v) => { draft.longit.section = v; }),
            ...sel('plant.f.longit.tiers', [['all', tr('plant.f.all')], ['none', tr('plant.f.none')]], () => (draft.longit.tiers === 'all' ? 'all' : draft.longit.tiers.length ? 'all' : 'none'), (v) => { draft.longit.tiers = v === 'all' ? 'all' : []; }),
            ...field(tr('plant.f.braced'), braced), ...sec('plant.f.brace', () => draft.brace.section, (v) => { draft.brace.section = v; }),
            ...sel('plant.f.pattern', ['X', 'K', 'diag'].map((k) => [k, tr('plant.pattern.' + k.toLowerCase())]), () => draft.brace.pattern, (v) => { draft.brace.pattern = v; }),
            ...sel('plant.f.bracesides', ['both', 'A', 'B'].map((k) => [k, tr('plant.side.' + k.toLowerCase())]), () => draft.braceSides, (v) => { draft.braceSides = v; }),
            ...sel('plant.f.portal', ['braced', 'moment'].map((k) => [k, tr('plant.portal.' + k)]), () => draft.portal, (v) => { draft.portal = v; }),
            ...sel('plant.f.base', ['pinned', 'fixed'].map((k) => [k, tr('plant.base.' + k)]), () => draft.base, (v) => { draft.base = v; }));
          p0.append(more);
          const cant = el('div', { className: 'dc-props' }, ...n('plant.f.cant.len', () => draft.cantilever ? draft.cantilever.length : 0, (v) => { draft.cantilever = v > 0 ? { side: draft.cantilever?.side || 'A', length: v, tiers: 'all' } : null; }),
            ...sel('plant.f.cant.side', ['A', 'B'].map((k) => [k, tr('plant.side.' + k.toLowerCase())]), () => draft.cantilever?.side || 'A', (v) => { if (draft.cantilever) draft.cantilever.side = v; }));
          p0.append(cant);
        } else if (kind === 'platform') {
          const sx = textIn(draft.spansX.join(' '), (v) => { const a = spans(v); if (a.length && a.every((x) => x >= 500)) draft.spansX = a; else print(tr('plant.bad.spans')); update(true); }, { max: 200 }); sx.dataset.plantSpansX = '';
          const sy = textIn(draft.spansY.join(' '), (v) => { const a = spans(v); if (a.length && a.every((x) => x >= 500)) draft.spansY = a; else print(tr('plant.bad.spans')); update(true); }, { max: 200 }); sy.dataset.plantSpansY = '';
          p0.append(...field(tr('plant.f.spansx'), sx), ...field(tr('plant.f.spansy'), sy), ...n('plant.f.platz', () => draft.z, (v) => { draft.z = v; }, { min: 300 }), ...origin(), ...n('plant.f.angle', () => draft.angle, (v) => { draft.angle = v; }),
            ...n('plant.f.basez', () => draft.baseZ, (v) => { draft.baseZ = v; }),
            ...sec('plant.f.main', () => draft.mainSection, (v) => { draft.mainSection = v; }), ...sec('plant.f.sec', () => draft.secSection, (v) => { draft.secSection = v; }),
            ...sel('plant.f.joist', ['y', 'x'].map((k) => [k, tr('plant.joist.' + k)]), () => draft.joist, (v) => { draft.joist = v; }),
            ...sel('plant.f.columns', ['corners', 'grid', 'none'].map((k) => [k, tr('plant.columns.' + k)]), () => draft.columns, (v) => { draft.columns = v; }),
            ...sec('plant.f.column', () => draft.columnSection, (v) => { draft.columnSection = v; }),
            ...sel('plant.f.deck', ['grating', 'chequer'].map((k) => [k, tr('plant.deck.' + k)]), () => draft.deck.kind, (v) => { draft.deck.kind = v; }),
            ...(draft.deck.kind === 'chequer' ? n('plant.f.deck.t', () => draft.deck.t, (v) => { draft.deck.t = v; }, { min: 2 }) : [...n('plant.f.bar-depth', () => draft.deck.barDepth, (v) => { draft.deck.barDepth = v; }), ...n('plant.f.bar-t', () => draft.deck.barT, (v) => { draft.deck.barT = v; }), ...n('plant.f.bar-pitch', () => draft.deck.barPitch, (v) => { draft.deck.barPitch = v; })]),
            ...field(tr('plant.f.material'), selectIn(materialOptions(), draft.material, (v) => { draft.material = v; update(); })), ...ruleSel());
        } else if (kind === 'guard') {
          p0.append(...hostSel(false));
          const edges = el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr('plant.f.edges')));
          for (let e = 0; e < 4; e++) edges.append(tick('plant.edge.' + EDGE[e], () => draft.host.edges.includes(e), (v) => { draft.host.edges = v ? [...new Set([...draft.host.edges, e])].sort() : draft.host.edges.filter((x) => x !== e); }));
          p0.append(edges, ...ruleSel(), ...n('plant.f.railtop', () => draft.top || Math.round(RULES[draft.rule].guard.top * 10) / 10, (v) => { draft.top = v; }, { min: 500 }),
            ...sec('plant.f.post', () => draft.postSection, (v) => { draft.postSection = v; }), ...sec('plant.f.rail', () => draft.railSection, (v) => { draft.railSection = v; }),
            ...sec('plant.f.toe', () => draft.toePlate, (v) => { draft.toePlate = v; }), ...n('plant.f.postspacing', () => draft.postSpacingMax, (v) => { draft.postSpacingMax = v; }, { min: 400 }),
            ...field(tr('plant.f.material'), selectIn(materialOptions(), draft.material, (v) => { draft.material = v; update(); })));
          p0.append(tick('plant.f.knee', () => draft.kneeRail, (v) => { draft.kneeRail = v; }));
          const gaps = el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr('plant.f.gaps')), el('p', { className: 'dc-note' }, tr('plant.f.gaps.note')));
          draft.gaps.forEach((g, i) => gaps.append(el('div', { className: 'dc-props' }, ...n('plant.f.gap.edge', () => g.edge + 1, (v) => { g.edge = Math.max(0, Math.min(3, Math.round(v) - 1)); }), ...n('plant.f.gap.at', () => g.at, (v) => { g.at = v; }), ...n('plant.f.gap.width', () => g.width, (v) => { g.width = v; }, { min: 100 }),
            el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: () => { draft.gaps.splice(i, 1); update(true); } }, tr('plant.btn.gap-del')))));
          gaps.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { draft.gaps.push({ edge: 0, at: 500, width: 1000 }); update(true); } }, tr('plant.btn.gap-add')));
          p0.append(gaps);
        } else {
          p0.append(...hostSel(true));
          if (draft.host.plant) p0.append(...sel('plant.f.edge', EDGE.map((k, i) => [String(i), tr('plant.edge.' + k)]), () => draft.host.edge, (v) => { draft.host.edge = Number(v); }), ...n('plant.f.at', () => draft.host.at, (v) => { draft.host.at = v; }, { min: 0 }));
          else {
            const ang = Math.round(Math.atan2(draft.top.n[1], draft.top.n[0]) * 180 / Math.PI);
            p0.append(...n('plant.f.top.x', () => draft.top.p[0], (v) => { draft.top.p[0] = v; }), ...n('plant.f.top.y', () => draft.top.p[1], (v) => { draft.top.p[1] = v; }), ...n('plant.f.top.z', () => draft.top.p[2], (v) => { draft.top.p[2] = v; }),
              ...n('plant.f.top.dir', () => ang, (v) => { draft.top.n = [Math.cos(v * Math.PI / 180), Math.sin(v * Math.PI / 180)]; }));
          }
          p0.append(...n('plant.f.bottomz', () => draft.bottomZ, (v) => { draft.bottomZ = v; }), ...ruleSel(), ...n('plant.f.pitch', () => draft.rungPitch, (v) => { draft.rungPitch = v; }, { min: 150 }),
            ...n('plant.f.clearwidth', () => draft.clearWidth, (v) => { draft.clearWidth = v; }, { min: 300 }), ...n('plant.f.stepacross', () => draft.stepAcross, (v) => { draft.stepAcross = v; }),
            ...sec('plant.f.stile', () => draft.stileSection, (v) => { draft.stileSection = v; }), ...sec('plant.f.rung', () => draft.rungSection, (v) => { draft.rungSection = v; }),
            ...sel('plant.f.cage', ['auto', 'on', 'off'].map((k) => [k, tr('plant.cage.' + k)]), () => draft.cage, (v) => { draft.cage = v; }),
            ...field(tr('plant.f.material'), selectIn(materialOptions(), draft.material, (v) => { draft.material = v; update(); })));
        }
        fields.replaceChildren(p0);
      }

      function preview(res) {
        fig.replaceChildren();
        const segs = [...res.members.map((m) => [m.start, m.end, m.type]), ...res.parts.map((p) => [p.start, p.end, p.markAs || p.type])];
        if (!segs.length) { fig.setAttribute('viewBox', '0 0 100 60'); return; }
        const pr = (p) => [(p[0] - p[1]) * 0.866, -(p[2] + (p[0] + p[1]) * 0.5)];
        const pts = segs.flatMap(([a, b]) => [pr(a), pr(b)]);
        const x0 = Math.min(...pts.map((q) => q[0])), x1 = Math.max(...pts.map((q) => q[0])), y0 = Math.min(...pts.map((q) => q[1])), y1 = Math.max(...pts.map((q) => q[1]));
        const pad = Math.max(x1 - x0, y1 - y0) * 0.04 + 1;
        fig.setAttribute('viewBox', [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map((v) => Math.round(v)).join(' '));
        const sw = Math.max(x1 - x0, y1 - y0) / 400;
        for (const [a, b, ty] of segs) { const [p, q] = [pr(a), pr(b)]; fig.append(svgEl('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: 'dc-plant-' + ty, 'stroke-width': ty === 'column' ? sw * 2.2 : ty === 'brace' ? sw : sw * 1.6, 'vector-effect': 'none' })); }
      }

      function update(redraw) {
        if (redraw) draw();
        const rec = cur();
        if (!rec) { ok.v = false; btnOk.disabled = btnConn.disabled = true; msgs.replaceChildren(el('li', { className: 'is-hard' }, tr('plant.prob.record'))); out.replaceChildren(); preview({ members: [], parts: [] }); return; }
        const res = plantBuild(rec, { profileOf, lookup: lookupWith(pid, rec) });
        const hard = res.problems.filter((q) => HARD.has(q.code));
        ok.v = !hard.length;
        btnOk.disabled = !ok.v; btnConn.disabled = !ok.v || !(kind === 'rack' || kind === 'platform');
        msgs.replaceChildren(...(res.problems.length ? res.problems.map((q) => el('li', { className: HARD.has(q.code) ? 'is-hard' : '' }, tr('plant.prob.' + q.code, q.fills))) : [el('li', { className: 'is-ok' }, tr('plant.ok'))]));
        const dl = el('dl', { className: 'dc-props dc-block' });
        const rows = [[tr('plant.out.members'), String(res.stats.members)], [tr('plant.out.parts'), String(res.stats.parts)], [tr('plant.out.kg'), tr('plant.out.kg.v', { kg: res.stats.kg })]];
        if (res.stats.rungs) rows.push([tr('plant.out.rungs'), tr('plant.out.rungs.v', { n: res.stats.rungs, pitch: res.stats.pitch })]);
        for (const [k, v] of rows) dl.append(el('dt', { className: 'k', dataset: { plantOut: '' } }, k), el('dd', { className: 'v' }, v));
        const ru = RULES[rec.rule];
        out.replaceChildren(dl, ...(ru && (kind === 'guard' || kind === 'ladder' || kind === 'platform') ? [el('details', { className: 'dc-fold', dataset: { plantRule: '' }, open: ruleOpen, ontoggle: (e) => { ruleOpen = e.target.open; } }, el('summary', {}, tr('plant.sec.rule')), el('p', { className: 'dc-note' }, ru.name),
          el('ul', { className: 'dc-msgs' }, ...ru.cite.map((c) => el('li', { className: c.checked === 'unverified' ? 'is-hard' : '' }, c.ref + ': ' + c.says + ' (' + tr('plant.checked.' + c.checked) + '). ' + c.note))))] : []));
        preview(res);
      }

      function commit(connect) {
        for (const i of fields.querySelectorAll('input[type="text"]')) i.dispatchEvent(new Event('change'));
        const rec = cur();
        if (!rec || !ok.v) return;
        const res = plantBuild(rec, { profileOf, lookup: lookupWith(pid, rec) });
        if (res.problems.some((q) => HARD.has(q.code))) return;
        let made = null;
        const r = edit(tr(existing ? 'app.undo.plant.edit' : 'app.undo.plant.add'), (tx) => {
          const x = existing ? { id: pid, ...tx.updatePlant(pid, rec, res.members) } : tx.addPlant({ rec, phase: ST.curPhase }, res.members);
          made = x.id;
          syncPiping(tx);
          if (connect) x.connected = connectIn(tx, x.id, rec);
          return x;
        });
        if (r === null) return;
        if (existing && r.removed) print(tr('plant.regen.lost', { n: r.removed, c: r.lostConnections }));
        print(tr(existing ? 'plant.edited' : 'plant.placed', { kind: kindWord(rec.kind), id: made, n: res.stats.members + res.stats.parts }) + (connect ? ' ' + tr('plant.connected', { n: r.connected }) : ''));
        dlg.close();
      }
      btnOk.addEventListener('click', () => commit(false));
      btnConn.addEventListener('click', () => commit(true));
      body.replaceChildren(
        el('div', { className: 'dc-plant-cols' },
          el('div', { className: 'dc-plant-left' }, el('h3', { className: 'dc-sub' }, kindWord(kind) + (pid ? ' ' + pid : '')), fields),
          el('div', { className: 'dc-plant-right' }, el('figure', { className: 'dc-plant-fig' }, fig, el('figcaption', { className: 'dc-note' }, tr('plant.preview'))), out, msgs)),
        el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('span', { className: 'dc-note' }, tr('plant.dlg.check')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantBack: '' }, onclick: list }, tr('plant.btn.back')), btnConn, btnOk));
      update(true);
    }

    show({ id, kind });
    dlg.showModal();
    return dlg;
  }

  /**
   * The pipe loads typed on a rack's tiers (kN per metre = N per mm) as a case 'Piping' (dead) of udl loads on the tier beams, replaced each time a rack is placed, changed or deleted
   * (spec 2.6). The case joins every combination that has Dead. A model with no pipe loads gets no case.
   */
  function syncPiping(tx) {
    const s = ST.model.state, loads = [];
    for (const pl of s.plant || []) {
      if (pl.kind !== 'rack') continue;
      const pre = pl.id + ':';
      for (const m of s.members) {
        const tm = m.gen && m.gen.startsWith(pre) ? /^B-T(\d+)-\d+$/.exec(m.gen.slice(pre.length)) : null;
        const w = tm ? pl.rec.tiers[+tm[1] - 1]?.load || 0 : 0;
        if (w > 0) loads.push({ type: 'udl', member: m.id, dir: 'Z', w: -w });
      }
    }
    const a = JSON.parse(JSON.stringify(s.analysis || ANALYSIS_DEFAULTS(tr)));
    const had = a.cases.findIndex((c) => c.id === 'Piping');
    if (!loads.length && had < 0) return;
    if (!loads.length) { a.cases.splice(had, 1); for (const cb of a.combos) cb.factors = cb.factors.filter((f) => f.case !== 'Piping'); }
    else {
      if (had < 0) { a.cases.push({ id: 'Piping', name: tr('plant.case.piping'), kind: 'dead', selfWeight: 0, loads }); for (const cb of a.combos) if (cb.factors.some((f) => f.case === 'D') && !cb.factors.some((f) => f.case === 'Piping')) cb.factors.push({ case: 'Piping', f: cb.factors.find((f) => f.case === 'D').f }); }   // a dead load: each combination's own factor for dead
      else {
        a.cases[had].loads = loads;
        // one factor for all the dead cases of a code combination: a 1 left there by an older version is put right
        for (const cb of a.combos) { const p = cb.factors.find((f) => f.case === 'Piping'), d = cb.factors.find((f) => f.case === 'D'); if (cb.limit && p && p.f === 1 && d) p.f = d.f; }
      }
    }
    tx.s.analysis = cleanAnalysis(a);
  }

  /** "Connect it": the connection autopilot on the joints of this record's members, inside the open change (one undo step with the placing). */
  function connectIn(tx, pid, rec) {
    const s = ST.model.state, pre = pid + ':';
    const mine = new Set(s.members.filter((m) => m.gen && m.gen.startsWith(pre)).map((m) => m.id));
    const opts = {};
    if (rec.kind === 'rack') {
      const r = {}, moment = [];
      for (const m of s.members) {
        if (!mine.has(m.id)) continue;
        const k = m.gen.slice(pre.length), tm = /^B-T(\d+)-/.exec(k);
        if (tm) { const ld = rec.tiers[+tm[1] - 1]?.load || 0; if (ld > 0) r[m.id] = ld * rec.width / 1000 / 2; if (rec.portal === 'moment') moment.push(m.id); }
      }
      if (Object.keys(r).length) opts.reactionKN = r;
      opts.moment = moment;
    }
    const prop = autoPropose(s, opts);
    // no splices: the struts of a generated frame end at the columns, where the autopilot would otherwise see two collinear ends and propose a splice
    const items = prop.items.filter((i) => i.conn.type !== 'splice' && membersOf(i.conn).some((id) => mine.has(id)));
    autoApply(tx, { items });
    return items.length;
  }

  return { openPlant };
}
