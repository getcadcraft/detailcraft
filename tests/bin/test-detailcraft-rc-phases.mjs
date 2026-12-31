#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-phases.mjs — the weight of bars by phase: footings, concrete elements and bars read from a file, each in its phase,
 * adding up to the bending schedule; the report's table, CSV and PDF. Invented examples only.
 *   node bin/test-detailcraft-rc-phases.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + x)); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Rd = await load('rc-detail.js'), Rp = await load('report.js');

/** The report of a model, with the schedule the window keeps. */
function made(m) {
  const built = build(m.state), rcb = Rd.rcBuild(m.state), schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings), rcb);
  const rep = Rp.phaseReport(m.state, built, Mk.markParts(built, {}), schedule);
  return { rcb, schedule, rep, kg: rep.phases.map((p) => p.totals.rebar), total: schedule.rows.reduce((s, r) => s + r.totalWeight, 0) };
}
const fresh = (fn) => { const m = new Md.Model(Md.emptyState('Bars')); m.change('made', fn); return m; };
const COL = (x, phase) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, phase });
const foot = (x, more = {}) => ({ x, y: 0, top: 0, L: 1500, B: 1500, H: 400, ...more });
const pdfOf = (r) => Rp.reportSheets(r.rep).flatMap((p) => p.items).filter((i) => i.k === 'text').map((i) => i.s);

// By hand, one column 400 x 400 x 3000 of the form's own values:
//   8 #8: 3000 + a compression lap of 0.071 · 420 · 25.4 = 757 → up to 775 = 3775 mm; 8 · 3.775 · 3.973 = 120.0 kg
//   #3 ties of 320 x 320 outside, 1425.8 mm each; 15 of them: 15 · 1.4258 · 0.5595 = 12.0 kg          132.0 kg in all
{
  const r = made(fresh((tx) => { tx.addPhase('Up'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2)); }));
  near(r.kg[1], 132.0, 0.15, 'the column of phase 2 weighs there'); ok(r.kg[0] > 10, 'the footing in phase 1');
  near(r.kg[0] + r.kg[1], r.total, 1e-6, 'and they add up to the bending schedule'); near(r.rep.totals.rebar, r.total, 1e-6, 'as the total does');
  const pdf = pdfOf(r); ok(pdf.includes(`Rebar in this phase's footings: ${r.kg[0].toFixed(1)} kg (see the bending schedule).`) && pdf.includes("Rebar in this phase's footings and concrete: 132.0 kg (see the bending schedule)."), 'the PDF says whose bars they are');
  ok(Rp.reportCsv(r.rep).includes('Phase 2: Up: rebar (kg),132.0'), 'the CSV has them'); ok(Rp.reportTables(r.rep).summary.length === 4, 'and no line that is not needed');
}

// one mark in two phases: each has its own bars, three columns and one of the same marks
{
  const r = made(fresh((tx) => { tx.addPhase('Two'); for (const [x, p] of [[0, 1], [4000, 1], [8000, 1], [12000, 2]]) tx.addRc(COL(x, p)); }));
  ok(r.schedule.rows.length === 2, 'the four columns share their two marks'); near(r.kg[0], 3 * r.kg[1], 1e-6, 'three columns weigh three times one'); near(r.kg[0] + r.kg[1], r.total, 1e-6, 'and add up');
}

// a beam, a slab with an opening and a wall, bar by bar
{
  const m = fresh((tx) => {
    tx.addPhase('Frame'); tx.addFooting(foot(6000, { phase: 2 })); tx.addRc(COL(0, 1)); tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000], phase: 2 });
    tx.addRc({ kind: 'slab', x: 3000, y: 3000, z: 3000, L: 6000, B: 4000, t: 200, phase: 2, open: [{ x: 1000, y: 1000, w: 800, h: 800 }] }); tx.addRc({ kind: 'wall', a: [0, 6000], b: [5000, 6000], z0: 0, z1: 3000, phase: 1 });
  }), r = made(m);
  const one = (n) => m.state.footings.filter((f) => f.phase === n).flatMap((f) => Rb.footingBars(f)).concat(r.rcb.items.filter((i) => i.el.phase === n).flatMap((i) => i.res.groups)).reduce((s, g) => s + g.count * g.length / 1000 * Rd.barOf(g.bar).mass, 0);
  ok(r.rcb.items.length === 4 && r.rcb.items.every((i) => i.res.groups.length), 'four elements, all with bars');
  r.kg.forEach((v, i) => near(v, one(i + 1), 0.05, 'phase ' + (i + 1) + ' bar by bar')); near(r.kg[0] + r.kg[1], r.total, 1e-6, 'the phases add up to the bending schedule');
}

// bars read from a file: in no phase, unless one says a phase the project has; one has the mark of a footing's bar
{
  const base = fresh((tx) => { tx.addPhase('Two'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2)); }), own = made(base), j = JSON.parse(base.toJSON());
  j.rc.loose = [{}, { phase: 2 }, { phase: 7 }, { mark: own.schedule.footRows[0].mark, phase: 1 }].map((o, i) => ({ bar: '#5', db: 15.875, pts: [[500 * i, 0, 0], [500 * i + 1000, 0, 0]], rc: 0, mark: '', ...o }));
  const r = made(new Md.Model(Md.readModel(JSON.stringify(j)).state));
  // 1 m of #5 is 1.552 kg
  near(r.rep.loose, 2 * 1.552, 0.003, 'on their own: with no phase, and with one the project does not have');
  near(r.kg[0], own.kg[0] + 1.552, 0.003, 'phase 1 has only what says so'); near(r.kg[1], own.kg[1] + 1.552, 0.003, 'and phase 2');
  near(r.kg[0] + r.kg[1] + r.rep.loose, r.total, 1e-6, 'phases and the rest add up'); near(r.rep.totals.rebar, r.total, 1e-6, 'and are the total');
  ok(Rp.reportTables(r.rep).summary.at(-2).join('|') === 'Bars read from a file, in no phase|||||3.1', 'a line of their own'); ok(Rp.reportCsv(r.rep).includes('"Bars read from a file, in no phase",,,,,3.1'), 'in the CSV too');
}

// bars placed by hand, each in its own phase: a set of five 1 m bars, and a single one with a mark of its own
{
  const at = (x) => ({ o: [x, 0, 0], x: [1, 0, 0], y: [0, 1, 0] }), one = { bar: '#5', shape: 'S', dims: { A: 1000 }, mark: '' };
  const r = made(fresh((tx) => {
    tx.addPhase('Two'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2));
    tx.addPlaced({ ...one, frame: at(5000), phase: 2, set: { path: [[5000, 0, 0], [5000, 0, 800]], rule: { kind: 'fixed', n: 5 }, startOff: 0, endOff: 0, side: 1 } });
    tx.addPlaced({ ...one, frame: at(9000), phase: 1, mark: 'H1' });
  })), none = made(fresh((tx) => { tx.addPhase('Two'); tx.addFooting(foot(0)); tx.addRc(COL(0, 2)); }));
  near(r.kg[1] - none.kg[1], 5 * 1.552, 0.01, 'the set weighs in phase 2'); near(r.kg[0] - none.kg[0], 1.552, 0.003, 'and the single bar in phase 1');
  near(r.kg[0] + r.kg[1], r.total, 1e-6, 'the phases add up to the schedule'); near(r.rep.totals.rebar, r.total, 1e-6, 'as the total does'); ok(r.rep.loose === 0, 'none is without a phase');
  ok(pdfOf(r).some((x) => x.startsWith("Rebar in this phase's footings and concrete") && x.includes(r.kg[0].toFixed(1))), 'the PDF of phase 1 no longer says footings only');
  // a lapped bar: its pieces weigh more than the bar, all in its phase
  const long = made(fresh((tx) => { tx.addPhase('Two'); tx.addPlaced({ ...one, dims: { A: 20000 }, frame: at(0), phase: 2, lapPlan: { mode: 'equal' } }); }));
  near(long.kg[1], long.total, 1e-6, 'a lapped bar, in pieces'); ok(long.kg[0] === 0 && long.total > 20 * 1.552 && long.schedule.rows.length > 0, 'and nothing in phase 1: ' + long.total);
}

// a project whose first phase is not 1: what names a phase it lost goes in the first, as its steel does
{
  const m = fresh((tx) => { tx.addPhase('Two'); tx.addRc(COL(0, 2)); }); m.change('x', (tx) => { tx.s.phases = [{ n: 2, name: '' }, { n: 3, name: '' }]; tx.s.rc.elements = tx.s.rc.elements.map((e) => ({ ...e, phase: 1 })); });
  const r = made(m); near(r.kg[0], r.total, 1e-6, 'nothing is lost'); ok(r.total > 100, 'and there is something');
}

console.log(`rc-phases: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
