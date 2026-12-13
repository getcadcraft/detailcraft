#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cstiff.mjs — MW.502: column stiffeners in line with the beam flanges (connections.js) and connection templates
 * (conn-templates.js, model.js). DOM-free, light (well under a second). Steel geometry is checked against hand-worked numbers:
 * stiffener length = d − 2·tf, full width = (bf − tw)/2, level = beam flange mid-plane, clipped face = w·L − 2·(c²/2).
 *   node bin/test-detailcraft-cstiff.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js'), Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js');
const Clash = await load('clash.js');
const Cn = await load('connections.js'), Tp = await load('conn-templates.js'), Pl = await load('plate.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);

function joint(colProfile = 'W12x50', beamProfile = 'W16x26', extra = {}) {
  const m = new Md.Model(Md.starterState('S'));
  const c = m.change('C', (tx) => tx.addMember({ type: 'column', profile: colProfile, start: [0, 0, 0], end: [0, 0, 6000], rotation: 0 }));
  const b = m.change('B', (tx) => tx.addMember({ type: 'beam', profile: beamProfile, start: [0, 0, 4000], end: [6000, 0, 4000] }));
  const j = m.change('EP', (tx) => tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: extra }));
  return { m, c, b, j };
}
const stiff = (built, j) => built.parts.filter((p) => p.id.startsWith(j + '.cs'));
const cp = Pr.getProfile('W12x50'), bp = Pr.getProfile('W16x26');
const L = cp.d - 2 * cp.tf, full = Math.floor((cp.bf - cp.tw) * 5) / 10;   // (bf - tw)/2 to 0.1 mm down: the section name carries one decimal

// off by default: the parts are the same as before
{ const s = joint(); const r = build(s.m.state); ok(stiff(r, s.j).length === 0, 'no stiffeners by default'); }

// both sides: four plates (two levels × two sides)
{
  const s = joint('W12x50', 'W16x26', { cstSides: 2, cstT: 12, cstWidth: 0, cstClip: 20, cstWeld: 6 });
  const r = build(s.m.state), sp = stiff(r, s.j);
  ok(sp.length === 4, 'four stiffeners for both sides: ' + sp.length);
  ok(sp.every((p) => p.attachTo === s.c), 'stiffeners belong to the column assembly');
  near(sp[0].length, L, 1e-6, 'length = d - 2tf');
  near(sp[0].profile.b, full, 1e-9, 'full width = (bf - tw)/2 to 0.1 mm down'); ok(full <= (cp.bf - cp.tw) / 2 && (cp.bf - cp.tw) / 2 - full < 0.1, 'within 0.1 mm of (bf - tw)/2');
  // the beam's top is at z 4000 (position top): top flange mid-plane 4000 - tf/2, bottom flange 4000 - d + tf/2
  const zs = sp.map((p) => p.start[2]).sort((a, b) => a - b);
  near(zs[0], 4000 - bp.d + bp.tf / 2, 1e-6, 'bottom stiffener on the bottom flange mid-plane');
  near(zs[3], 4000 - bp.tf / 2, 1e-6, 'top stiffener on the top flange mid-plane');
  const area = sp[0].outline ? Pl.outlineArea(sp[0].outline) : 0;
  near(area, full * L - 2 * (20 * 20 / 2), 1e-6, 'clipped face = w*L - 2*(c^2/2)');
  near(sp[0].weight, area * 12 * 7850e-9, 1e-9, 'weight = clipped face x t x 7850');
  const w = r.welds.find((x) => x.between && x.between[1] === s.j + '.cs1');
  ok(!!w, 'a weld is listed for the stiffener');
  near(w.length, 2 * (L - 40) + 4 * (full - 20), 1e-6, 'weld length: both sides of the web and flange edges, less the clips');
  // parts list, assembly, clash check: the stiffeners are in them
  const marks = Mk.markParts(r);
  const bom = Mk.bomTables(marks, r.bolts);
  const row = bom.parts.find((q) => String(q[2]).startsWith('PL12x'));
  ok(row && row[5] === '4' && new Set([1, 2, 3, 4].map((i) => marks.partMark.get(s.j + '.cs' + i))).size === 1, 'the parts list has the four stiffeners under one mark (sides turned over)');
  ok(bom.assemblies.some((q) => q[1] === marks.partMark.get(s.c) && (q[2].match(/p1/g) || []).length === 4), 'the column assembly lists the four stiffeners');
  // 'the parts list names the column stiffeners');
  const sol = Clash.solids(s.m.state, r);
  ok(sp.every((p) => sol.some((q) => q.id === p.id || q.part?.id === p.id || JSON.stringify(q).includes(p.id))), 'the clash check has a solid for each stiffener');
  const cl = Clash.clashCheck(s.m.state, r);
  console.log('  info clash pairs naming a stiffener: ' + (JSON.stringify(cl).match(new RegExp(s.j + '\\.cs', 'g')) || []).length);
  // sides sit on both faces of the web, between the flanges
  const us = new Set(sp.map((p) => Math.round(p.start[1] * 10) / 10));
  ok(us.size === 2 && [...us].every((u) => Math.abs(Math.abs(u) - (cp.tw / 2 + full / 2)) < 0.11), 'one plate each side of the web');
  // inside the column: |y| + w/2 <= bf/2, and the plate x run is between the flange inner faces
  ok(sp.every((p) => Math.abs(p.start[0]) <= cp.d / 2 - cp.tf + 1e-6 && Math.abs(p.end[0]) <= cp.d / 2 - cp.tf + 1e-6), 'between the flanges');
}
// one side
{ const s = joint('W12x50', 'W16x26', { cstSides: 1 }); ok(stiff(build(s.m.state), s.j).length === 2, 'one side: two plates (two levels)'); }
// part width, no clip
{
  const s = joint('W12x50', 'W16x26', { cstSides: 1, cstWidth: 60, cstClip: 0 });
  const sp = stiff(build(s.m.state), s.j);
  near(sp[0].profile.b, 60, 1e-9, 'part width');
  ok(!sp[0].outline, 'no clip: an ordinary rectangle');
}
// a number that does not fit is changed and listed
{
  const s = joint('W12x50', 'W16x26', { cstSides: 2, cstWidth: 500, cstClip: 200 });
  const r = build(s.m.state), sp = stiff(r, s.j), pr = r.problems.filter((x) => x.ref === s.j).map((x) => x.text).join('|');
  near(sp[0].profile.b, full, 1e-6, 'width cut back to the flange tip');
  ok(/changed to/.test(pr) && /width/i.test(pr), 'width change listed: ' + pr);
  near(Pl.outlineArea(sp[0].outline), full * L - 2 * (Cn.maxStiffClip(full, L) ** 2 / 2), 1e-6, 'clip cut back to half the width / quarter of the length');
  const s2 = joint('W12x50', 'W16x26', { cstSides: 1, cstClip: 2 });
  ok(/fillet/.test(build(s2.m.state).problems.map((x) => x.text).join('|')), 'a clip below the fillet radius is raised and listed');
}
// to a column web: refused with a note, nothing added
{
  const m = new Md.Model(Md.starterState('W'));
  const c = m.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000], rotation: 90 }));
  const b = m.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }));
  const j = m.change('EP', (tx) => tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { cstSides: 2 } }));
  const r = build(m.state);
  ok(stiff(r, j).length === 0 && r.problems.some((x) => x.ref === j && /flange only/.test(x.text)), 'web joint: no stiffeners, a note');
}

// ---- templates ----
{
  const s = joint('W12x50', 'W16x26', { cstSides: 2, cstClip: 25, width: 180 });
  const conn = s.m.connection(s.j);
  const tpl = Tp.templateFromConn(conn, '  Beam\u0007 end  ');
  ok(tpl.name === 'Beam end' && tpl.type === 'endplate' && tpl.params.cstClip === 25 && tpl.params.width === 180, 'template keeps every number, name cleaned');
  ok(!('forceV' in tpl.params), 'typed forces are not kept');
  // project list: undoable, saved and read back
  s.m.change('save', (tx) => tx.addTemplate(tpl));
  ok(s.m.state.connTemplates.length === 1 && /^t\d+$/.test(s.m.state.connTemplates[0].id), 'project template kept with an id');
  s.m.change('save again', (tx) => tx.addTemplate({ ...tpl, params: { ...tpl.params, tp: 25 } }));
  ok(s.m.state.connTemplates.length === 1 && s.m.state.connTemplates[0].params.tp === 25, 'same name replaces');
  const back = new Md.Model(Md.starterState('R')); back.load(s.m.toJSON());
  ok(back.state.connTemplates?.[0]?.params.tp === 25, 'project templates saved with the file');
  s.m.undo(); s.m.undo();
  ok(!s.m.state.connTemplates || s.m.state.connTemplates.length === 0, 'undo removes them');
  // a tampered file field
  const t = JSON.parse(s.m.toJSON()); t.connTemplates = [{ id: 'x', name: 'x', type: 'nope', params: {} }, { id: 't5', name: 'ok', type: 'baseplate', params: { tp: 'DROP', width: 1e9, weld: 7 } }];
  const rd = new Md.Model(Md.starterState('T')); rd.load(JSON.stringify(t));
  ok(rd.state.connTemplates.length === 1 && rd.state.connTemplates[0].params.tp === Cn.BASEPLATE_DEFAULTS.tp && rd.state.connTemplates[0].params.width === Cn.BASEPLATE_DEFAULTS.width && rd.state.connTemplates[0].params.weld === 7, 'bad template dropped, bad numbers fall back');
  // file
  const text = Tp.templateFileText([tpl]);
  const r = Tp.readTemplateFile(text);
  ok(r.list.length === 1 && r.dropped === 0 && r.list[0].params.cstSides === 2, 'file round trip');
  let e1 = ''; try { Tp.readTemplateFile('{"format":"other"}', (c) => new Error(c)); } catch (e) { e1 = e.message; }
  ok(e1 === 'format', 'wrong file refused');
  // local list (a stand-in for localStorage)
  const store = new Map(); const st = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  ok(Tp.writeLocal(st, [tpl]) && Tp.readLocal(st).length === 1 && Tp.readLocal({ getItem() { throw new Error('x'); } }).length === 0, 'own list on this computer');

  // use on joints: a plate wider than the flange is changed to the nearest that fits and listed
  const wide = Tp.cleanTemplate({ name: 'wide', type: 'endplate', params: { ...tpl.params, width: 250, gauge: 200, cstWidth: 200 } });
  const plan = Tp.planUse(s.m.state, wide, [s.j]);
  ok(plan.set.length === 1 && plan.skipped.length === 0, 'applied');
  const ch = Object.fromEntries(plan.set[0].changes.map((c) => [c.key, c]));
  near(ch.width.to, cp.bf, 1e-9, 'plate width cut to the flange width'); near(ch.width.from, 250, 1e-9, 'listed from 250');
  near(ch.gauge.to, cp.bf - 22, 1e-9, 'gauge cut so the holes stay inside the flange edge');
  near(ch.cstWidth.to, full, 1e-9, 'stiffener width cut to the flange tip');
  s.m.change('use', (tx) => tx.updateConnection(s.j, plan.set[0].params));
  near(s.m.connection(s.j).params.width, cp.bf, 1e-9, 'the joint now has the fitted width');
  ok(!build(s.m.state).problems.some((x) => x.ref === s.j && /wider/.test(x.text)), 'and no plate-wider-than-flange warning');
  // a bolt gauge with no room: the joint is skipped and named (W6x9: narrow flange)
  const small = joint('W6x9', 'W8x10');
  const cps = Pr.getProfile('W6x9');
  const tight = Tp.cleanTemplate({ name: 'tight', type: 'endplate', params: { hole: 60 } });
  const p2 = Tp.planUse(small.m.state, tight, [small.j]);
  ok(cps.bf - 60 < cps.tw + 2 * cps.r + 60 && p2.set.length === 0 && p2.skipped[0].reason === 'no-room-gauge', 'no room for the gauge: skipped with the reason');
  // a different kind of joint is skipped
  const bpTpl = Tp.cleanTemplate({ name: 'b', type: 'baseplate', params: {} });
  ok(Tp.planUse(s.m.state, bpTpl, [s.j]).skipped[0].reason === 'type', 'other kind of connection skipped');
}
// FX.1117: a stiffener at a column's top end, and on a joint to the column web
{
  const mk = (zTop, beamAxis, extra) => {
    const m = new Md.Model(Md.starterState('S'));
    const c = m.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000], rotation: 0 }));
    const b = m.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, zTop], end: beamAxis === 'y' ? [0, 6000, zTop] : [6000, 0, zTop] }));
    const j = m.change('EP', (tx) => tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: extra }));
    return { m, c, b, j };
  };
  const ex = { cstSides: 2, cstT: 20, cstWidth: 0, cstClip: 20, cstWeld: 6 };
  const top = mk(6000, 'x', ex), rt = build(top.m.state), pt = rt.problems.filter((x) => x.ref === top.j);
  ok(!pt.some((x) => /outside the column/.test(x.text)), 'FX.1117: a beam at the column top end raises no "outside the column" message (' + pt.map((x) => x.text).join(' | ') + ')');
  const sp = stiff(rt, top.j);
  ok(sp.length === 4 && sp.every((q) => q.start[2] + 10 <= 6000 + 1e-6), 'FX.1117: all four stiffeners lie inside the column top (' + sp.map((q) => q.start[2]).join(',') + ')');
  // to the web: the template turns the stiffeners off (no Problems message), saying why
  const web = mk(4000, 'y', ex), wr = build(web.m.state);
  const tpl = Tp.cleanTemplate({ name: 'w', type: 'endplate', params: { ...ex, tp: 20 } });
  const plan = Tp.planUse(web.m.state, tpl, [web.j]);
  ok(plan.set.length === 1 && plan.set[0].params.cstSides === 0 && plan.set[0].changes.some((x) => x.key === 'cstSides'), 'FX.1117: a template on a web joint sets the stiffeners to none and lists it');
}
console.log(`detailcraft cstiff: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
