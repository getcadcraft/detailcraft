#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rebar-csa.mjs — Canadian metric bars, CSA G30.18 10M to 35M (rebar.js): sizes, bends and hooks against the published figures, marks,
 * cut lengths and weights against figures worked by hand, what the checks say of them (the grade's strength, a hooked anchorage never passed), the
 * file version, and the IFC file there and back. DOM-free.
 *   node bin/test-detailcraft-rebar-csa.mjs [--build dev]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Rb = await load('rebar.js'), Md = await load('model.js'), R = await load('rc-detail.js'), B = await load('rc/bars.js'), An = await load('rc/anchorage.js'), F = await load('foundation.js'), Lo = await load('rc/loose.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const near = (a, b, m, tol = 0.05) => ok(Math.abs(a - b) <= tol, m, [a, b]);
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name} threw: ${e.message}`); } };

await part('sizes', () => {
  // diameter mm, mass kg/m, area mm², bend of a hook (400R), of a tie, 90° hook leg
  const pub = { '10M': [11.3, 0.785, 100, 70, 45, 180], '15M': [16, 1.57, 200, 100, 65, 260], '20M': [19.5, 2.355, 300, 120, 120, 310], '25M': [25.2, 3.925, 500, 150, 150, 400], '30M': [29.9, 5.495, 700, 250, 250, 510], '35M': [35.7, 7.85, 1000, 300, 300, 610] };
  ok(Rb.BAR_SETS.csa?.join() === Object.keys(pub).join(), 'the set holds 10M to 35M', Rb.BAR_SETS.csa);
  for (const [n, [db, mass, area, D, tie, leg]] of Object.entries(pub)) {
    const b = Rb.BARS.get(n);
    ok(b.db === db && b.mass === mass && b.area === area && Math.abs(area * 7850e-6 - mass) < 1e-9, n + ': diameter, mass and area', [b.db, b.mass, b.area]);
    ok(B.bend(b).D === D && B.bend(b, 'tie').D === tie && Rb.hookLeg(b) === leg, n + ': bends and hook leg', [B.bend(b).D, B.bend(b, 'tie').D, Rb.hookLeg(b)]);
    ok(Math.abs(leg - (D / 2 + 13 * db)) <= 5, n + ': the leg is the bend and 12 diameters past it, rounded to 10 mm');
    ok(Rb.barLabel(n, 'metric') === n, n + ': keeps its name');
  }
  ok(Rb.BAR_SETS.astm.length === 9 && Rb.BAR_SETS.bs.length === 8, 'the other sets are as they were');
});

const footing = (o = {}) => ({ x: 0, y: 0, top: 0, L: 2400, B: 2400, H: 600, concrete: '28 MPa', mat: { barX: '20M', sX: 250, barY: '20M', sY: 250, cover: 75, hooks: true }, starters: { on: true, bar: '15M', nx: 2, ny: 2, sx: 250, sy: 250, projection: 600, hook: true }, ...o });
const withFooting = (o) => { const m = new Md.Model(Md.starterState('CA')); m.change('F', (tx) => tx.addFooting(footing(o))); return m; };
await part('a footing', () => {
  const m = withFooting(), sch = Rb.bendingSchedule(m.state.footings), mat = sch.rows.find((r) => r.bar === '20M'), st = sch.rows.find((r) => r.bar === '15M');
  ok(mat.mark === '20MF1' && st.mark === '15MF1', 'marks start with the size', sch.rows.map((r) => r.mark));
  // U: 2250 + 310 + 310 out to out, less 4 × (60 + 19.5) and with two quarter turns at 69.75
  near(mat.length, 2870 - 318 + Math.PI * 69.75, 'cut length of the mat bars');
  // L: 600 + 600 - 75 - 39 up, 260 along, less 2 × (50 + 16) and with a quarter turn at 58
  near(st.length, 1086 + 260 - 132 + Math.PI / 2 * 58, 'cut length of the starters');
  const size = Rb.scheduleTable(sch.rows).find((r) => r.isTotal && r[0].includes('20M')), kg = mat.count * mat.length / 1000 * 2.355;
  ok(size && Math.abs(Number(size[12]) - kg) < 0.06 && Math.abs(Number(size[9]) * 7.85 - kg) < 0.06, 'weight, and volume times 7850, in the totals of the size', size);
  ok(!m.state.footings[0].problems && Rb.footingProblems(m.state.footings[0]).length === 0, 'a sound footing has no warning');
});

const beam = (o = {}) => ({ id: 'b', kind: 'beam', a: [0, 0, 3000], b: [7000, 0, 3000], w: 300, h: 600, cover: 40, top: { bar: '25M', n: 2 }, bot: { bar: '25M', n: 3 }, skin: { bar: '10M', n: 0 }, stir: { bar: '10M', hook: 135, s: 250, ends: { len: 1200, s: 125 }, first: 50 }, ends: { top: 'hook', bot: 'straight' }, sup: [800, 800], lap: { top: 0, bot: 0 }, ...o });
const build = (els, settings = {}) => R.rcBuild({ rc: R.cleanRc({ settings, elements: els.map((e, i) => ({ ...e, id: 'r' + i })) }) });
await part('a beam', () => {
  const rb = build([beam()], { fy: 420 }), it = rb.items[0], chk = (id) => it.checks.find((c) => c.id === id), words = (c) => R.checkText(c);
  const stir = it.res.groups.find((g) => g.role === 'stir'), top = it.res.groups.find((g) => g.role.startsWith('top'));
  near(stir.rc, 22.5 + 5.65, 'stirrups turn round 45 mm'); near(top.rc, 75 + 12.6, 'hooked bars round 150 mm');
  near(top.dims.B, 400, 'the hook leg is 400'); ok(rb.schedule.rows.some((r) => r.mark === '25MB1'), 'marks', rb.schedule.rows.map((r) => r.mark));
  ok(chk('csa')?.status === 'note' && /CSA A23\.3 is not checked/.test(words(chk('csa'))) && /ACI 318-19/.test(words(chk('csa'))) && /400 MPa/.test(words(chk('csa'))), 'says what is checked and what is not', chk('csa') && words(chk('csa')));
  ok(chk('csa-fy')?.status === 'fail' && /420 MPa is set: the checks take 400 MPa/.test(words(chk('csa-fy'))), '420 MPa is no grade of these bars: said');
  near(chk('as-min').req.value, 1.4 / 400 * 300 * it.res.info.d, 'least steel for 400 MPa, not 420', 0.1);
  // ldh = 400 × 1.0 (bars 6 db apart) × 1.25 × (28/105 + 0.6) / (23 √28) × 25.2^1.5 = 450.4 mm, and 800 - 40 - 11.3 is there
  const hook = chk('anchor:top:0');
  ok(hook.status === 'note' && /not checked/.test(words(hook)) && Math.abs(hook.vars.need - 450.4) < 0.3 && Math.abs(hook.vars.have - 748.7) < 0.1, 'a hook long enough by ACI is not passed', hook);
  ok(R.rcProblems(rb).some((p) => p.code === 'rc.anchor-csa' && p.severity === 'note'), 'and Problems says so');
  ok(build([beam({ sup: [500, 500] })]).items[0].checks.find((c) => c.id === 'anchor:top:0').status === 'fail', 'one too short fails as before');
  ok(build([beam()], { fy: 400 }).items[0].checks.every((c) => c.id !== 'csa-fy'), 'at 400 MPa nothing is said of the grade');
  const ec = build([beam()], { code: 'ec2', fy: 500 }).items[0].checks;
  ok(/EN 1992-1-1/.test(words(ec.find((c) => c.id === 'csa'))) && !ec.some((c) => c.id.startsWith('anchor:top') && c.status === 'ok') && !ec.some((c) => c.id === 'csa-fy'), 'the same to EN 1992-1-1, where 500 is a grade');
  const us = build([beam({ top: { bar: '#8', n: 2 }, bot: { bar: '#8', n: 3 }, stir: { ...beam().stir, bar: '#3' }, skin: { bar: '#4', n: 0 } })]).items[0].checks;
  ok(!us.some((c) => /csa/.test(c.code)) && us.find((c) => c.id === 'anchor:top:0').status === 'ok', 'ASTM bars are checked as before');
});
await part('laps and a wall', () => {
  // 1.3 × 400 / (1.7 √28) × 19.5: the strength of the grade under the one typed
  const o = { fc: 28, clear: 200, cover: 40 };
  for (const [fy, use] of [[420, 400], [400, 400], [500, 500], [350, 350]]) near(An.lap(Rb.BARS.get('20M'), { ...o, fy }).value, 1.3 * use * (use === 500 ? 1.15 : 1) / (1.7 * Math.sqrt(28)) * 19.5, 'lap of 20M with ' + fy + ' MPa typed');
  near(An.lap(Rb.BARS.get('#6'), { ...o, fy: 420 }).raw ?? An.develop(Rb.BARS.get('#6'), { ...o, fy: 420 }).value, 420 / (2.1 * Math.sqrt(28)) * 19.05, 'an ASTM bar takes the strength typed');
  const wall = { kind: 'wall', a: [0, 0], b: [5000, 0], z0: 0, z1: 3000, t: 250, cover: 25, faces: 2, u: { bar: '10M', s: 300 }, v: { bar: '10M', s: 300 }, open: [], ends: { on: true, bar: '10M' }, top: 'straight', trim: { bar: '15M' }, lap: 0 };
  const c = build([wall], { fy: 420 }).items[0].checks;
  ok(c.find((x) => x.id === 'rho:v').req.value === 0.15 && c.find((x) => x.id === 'rho:u').req.value === 0.25, 'least wall steel: ACI’s lower share is for 420 MPa and up', c.filter((x) => x.id.startsWith('rho')));
});
await part('footing checks', () => {
  const load = [{ x: 0, y: 0, cx: 300, cy: 300, service: { P: 300 }, strength: { P: 420 } }];
  const run = (L, bar, fy = 420) => F.checkFooting(withFooting({ L, B: L, mat: { ...footing().mat, barX: bar, barY: bar } }).state.footings[0], load.map((l) => ({ ...l, service: { P: 300, Vx: 0, Vy: 0, Mx: 0, My: 0 }, strength: { P: 420, Vx: 0, Vy: 0, Mx: 0, My: 0 } })), { ...F.SOIL_DEFAULTS, fy }).checks;
  const get = (c, id) => c.find((x) => x.id === id);
  ok(get(run(1500, '20M'), 'csa')?.vars.fy === 400 && get(run(1500, '20M', 500), 'csa')?.vars.fy === 500, 'a line says what the bars are checked to');
  ok(get(run(1500, '20M'), 'flexure-x').vars.req === get(run(1500, '20M', 400), 'flexure-x').vars.req && get(run(1500, '20M'), 'flexure-x').vars.req > get(run(1500, '20M', 500), 'flexure-x').vars.req, 'bending steel for 400 MPa');
  const d = get(run(1500, '20M'), 'development-x');   // 525 mm there: 867 needed straight, 307 with ACI's hook
  ok(d.status === 'note' && d.vars.by === 'hook-csa' && d.vars.ld === 307 && d.vars.avail === 525, 'a bar only its hook could hold: not checked', d);
  ok(get(run(3000, '20M'), 'development-x').status === 'ok' && get(run(3000, '20M'), 'development-x').vars.by === 'straight', 'long enough without its hook: passes');
  const s = get(run(1000, '20M'), 'development-x');
  ok(s.status === 'fail' && s.vars.by === 'straight' && s.vars.ldh === undefined && get(run(800, '#6'), 'development-x').vars.by === 'hook-too', 'too short either way: fails, and no hook length of ACI is offered', s);
  const strip = (B, bar) => F.checkFooting(withFooting({ L: 4000, B, mat: { ...footing().mat, barX: bar, barY: bar } }).state.footings[0], [{ wall: 'concrete', t: 250, y: 0, service: { P: 150, Vy: 0, Mx: 0 }, strength: { P: 210, Vy: 0, Mx: 0 } }], F.SOIL_DEFAULTS).checks;
  ok(get(strip(1500, '20M'), 'csa')?.vars.fy === 400 && get(strip(1500, '20M'), 'development-y').vars.by === 'hook-csa' && get(strip(1500, '#6'), 'development-y').vars.by === 'hook', 'the same under a wall', get(strip(1500, '20M'), 'development-y'));
  ok(get(run(1500, '#6'), 'development-x').vars.by === 'hook' && !get(run(1500, '#6'), 'csa'), 'an ASTM bar passes with its hook as before');
});

await part('the file', () => {
  const ver = (m) => JSON.parse(m.toJSON()).version, rc = (o) => { const m = new Md.Model(Md.starterState('CA')); m.change('E', (tx) => tx.addRc(beam(o))); return m; };
  const us = { top: { bar: '#8', n: 2 }, bot: { bar: '#8', n: 3 }, stir: { ...beam().stir, bar: '#3' }, skin: { bar: '#4', n: 0 } };
  const old = withFooting({ mat: { ...footing().mat, barX: 'H16', barY: '#5' }, starters: { ...footing().starters, bar: 'H20' } });
  ok(ver(old) < 10 && ver(rc(us)) < 10, 'a model without them keeps its file version', [ver(old), ver(rc(us))]);
  ok(Md.VERSION_CSA > Md.VERSION_CUT && ver(withFooting()) === Md.VERSION_CSA && ver(rc({ ...us, skin: { bar: '10M', n: 0 } })) === Md.VERSION_CSA, 'one Canadian bar raises it, so an older build refuses the file');
  const back = Md.readModel(withFooting().toJSON()).state.footings[0];
  ok(back.mat.barX === '20M' && back.starters.bar === '15M', 'saved and opened: the same bars', back.mat);
  // bars read from an IFC file before the table had these sizes: they were stored as Ø11.3 and Ø29.9, and stay so
  const was = JSON.parse(new Md.Model(Md.starterState('CA')).toJSON()), bar = (b, db) => ({ id: 'x' + db, bar: b, db, rc: 0, mark: '', pts: [[0, 0, 0], [1000, 0, 0]] });
  was.rc = { settings: {}, elements: [], loose: [bar('Ø11.3', 11.3), bar('Ø29.9', 29.9), bar('#6', 19.5), bar('10M', 11.3)] };
  const old2 = Md.readModel(JSON.stringify(was)).state.rc.loose.map((b) => b.bar).join();
  ok(old2 === 'Ø11.3,Ø29.9,#6,10M', 'bars of an older file keep the size they were saved with', old2);
});

await part('IFC', async () => {
  const names = (db, name) => Lo.barFor(db, Rb.BARS, name)?.name ?? null;
  ok(names(16) === 'H16' && names(16, 'Rebar Bar : 15M : 17A') === '15M' && names(16, '115M') === 'H16', '16 mm is H16 unless the name says 15M');
  ok(names(30) === null && names(29.9) === '30M' && names(36) === '#11' && names(35.7) === '35M', 'a 30 mm bar is not a 30M, a 36 mm one not a 35M', [names(30), names(29.9), names(36), names(35.7)]);
  ok(names(11.3) === '10M' && names(19.5) === '20M' && names(25.2) === '25M' && names(25.4, 'No. 25M') === '#8' && names(25) === 'H25' && names(20) === 'H20' && names(19.05) === '#6', 'the others by their own diameter');
  const { markParts } = await load('marks.js'), { writeIfc } = await load('ifc.js'), bd = await load('build.js'), { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), api = new W.IfcAPI();
  await api.Init();
  const there = async (o) => {
    const m = withFooting(o), b = bd.build(m.state), text = writeIfc(m.state, b, Object.assign(markParts(b), { footingMark: new Map() }), Rb.bendingSchedule(m.state.footings), { now: new Date('2026-01-01T00:00:00Z') });
    const r = await importIfc(W, api, new TextEncoder().encode(text));
    return { text, sizes: [...new Set(r.state.rc.loose.map((x) => x.bar))].sort().join(), version: JSON.parse(new Md.Model(r.state).toJSON()).version };
  };
  const a = await there();
  ok(a.sizes === '15M,20M' && a.version === Md.VERSION_CSA, 'written and read back: 15M and 20M', [a.sizes, a.version]);
  ok(/IFCREINFORCINGBAR\([^;]*'20MF1 20M'[^;]*,19\.5,300\.,/.test(a.text), 'with the nominal diameter and area', a.text.match(/IFCREINFORCINGBAR\([^;]*/)?.[0].slice(0, 200));
  const h = await there({ mat: { ...footing().mat, barX: 'H16', barY: 'H16' }, starters: { ...footing().starters, bar: 'H20' } });
  ok(h.sizes === 'H16,H20' && h.version < 10, 'BS bars come back as BS bars', h.sizes);
});

await part('words', () => {
  const lang = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), en = lang('en'), keys = ['app.bars.note.csa', 'fnd.chk.csa', 'fnd.chk.development.note', 'rc.chk.csa', 'rc.chk.csa-fy', 'rc.chk.anchor-csa', 'rc.sheet.note.csa'], holes = (s) => (s?.match(/\{\w+\}/g) || []).sort().join();
  for (const l of ['es-ES', 'es-MX']) { const x = lang(l); ok(keys.every((k) => x[k] && x[k] !== en[k] && holes(x[k]) === holes(en[k])), l + ': the new messages, with the same blanks', keys.filter((k) => holes(x[k]) !== holes(en[k]))); }
  ok(/not checked/i.test(en['fnd.chk.development.note']) && /not checked/i.test(en['rc.chk.anchor-csa']) && /Not checked to CSA A23\.3/.test(en['app.bars.note.csa']), 'what is not checked is said in those words');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
