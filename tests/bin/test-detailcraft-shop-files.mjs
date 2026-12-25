#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-files.mjs — the files the app writes and reads: KISS, the DXF of a sheet, IFC out and in. Each figure is worked by hand or by
 * another route. DOM-free, invented models.
 *   node bin/test-detailcraft-shop-files.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Rc = await load('rc-detail.js');
const { kissFile } = await load('kiss.js'), { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js');
const { sheetDxf } = await load('dwgout.js');
const PS = await load('plantsteel/plantsteel.js'), { exportInSchema } = await load('ifc/export-schema.js');
const W = await load('ifc/api.js'), api = new W.IfcAPI();
await api.Init();

let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);

const all = (m, ids) => { const s = m.state, b = Object.assign(build(s), { rc: Rc.rcBuild(s) }); return { m, s, b, ids, k: Object.assign(Mk.markParts(b), { footingMark: Mk.markFootings(s.footings) }) }; };
const make = (fn) => { const m = new Md.Model(Md.emptyState('Example')); let ids; m.change('x', (tx) => { ids = fn(tx); }); return all(m, ids); };
const beam = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [0, 0, 3000], end: [6000, 0, 3000], ...o });
const column = (tx, o = {}) => tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', position: 'middle', start: [0, 0, 0], end: [0, 0, 4000], ...o });
const kiss = (q, o) => kissFile(q.s, q.b, q.k, o).lines;
const ifc = (q) => writeIfc(q.s, q.b, q.k, Rc.mergeSchedule(Rb.bendingSchedule(q.s.footings), q.b.rc), { now: new Date('2026-01-01T00:00:00Z') });
const read = async (text) => (await importIfc(W, api, new TextEncoder().encode(text))).state;

if (process.argv.includes('--plate-bar')) {   // run by the check at the end, which gives it 20 seconds
  const q = make((tx) => beam(tx, { profile: 'PL20x30', end: [400, 0, 3000] })), p = build(await read(ifc(q))).parts[0];
  console.log([p.profileName, p.length].join());
  process.exit(0);
}

// ---- the KISS file ----
{
  const holes = (profile, face) => kiss(make((tx) => { const b = beam(tx, { profile }); tx.addHole(b, { face, x: 500, y: 0, d: 22 }); })).filter((l) => l.startsWith('L,Holes')).map((l) => l.split(',')[4]);
  // 3/8 in = 9.525; an HSS6.625x0.280 has a design wall of 0.26 in = 6.604, two of them across
  eq([holes('L4x4x3/8', 'web'), holes('L4x4x3/8', 'bottom'), holes('HSS6.625x0.280', 'web'), holes('HSS6.625x0.280', 'top'), holes('W12x26', 'web')], [['9.52'], ['9.52'], ['13.21'], ['6.60'], ['5.84']], 'the steel a hole goes through');
  const stair = kiss(make((tx) => [tx.addStair({ x: 0, y: 0, z: 0, rise: 3000 })])), ladder = kiss(make((tx) => [tx.addPlant({ rec: PS.defaults('ladder', { code: 'AISC' }) })]));
  ok(![...stair, ...ladder].some((l) => /undefined|NaN/.test(l)), 'a stair and a ladder have names', stair.filter((l) => /undefined/.test(l)));
  eq(kiss(make((tx) => [beam(tx)]), { job: 'Año Ñu 7' })[1].split(',')[1], 'ANONU7', 'an accented letter in the job number is written plain, not dropped');
}

// ---- DXF of a sheet ----
{
  const out = sheetDxf({ w: 420, h: 297, items: [{ k: 'path', pts: [[10, 10], [100, 10]], w: 0.25 }] }), L = (typeof out === 'string' ? out : out.text ?? new TextDecoder().decode(out.bytes ?? out)).split(/\r?\n/).map((s) => s.trim());
  const i = L.indexOf('CONTINUOUS'), codes = L.slice(i + 1, i + 11).filter((v, k) => k % 2 === 0);
  eq(codes, ['70', '3', '72', '73', '40'], 'the continuous line type has its number of dashes and its length');
}

// ---- IFC out ----
{
  const opening = (profile, face) => { const t = ifc(make((tx) => { const b = beam(tx, { profile }); tx.addHole(b, { face, x: 500, y: 0, d: 22 }); })).split('\n'), i = t.findIndex((l) => l.includes('IFCOPENINGELEMENT')); const pt = t.slice(0, i).filter((l) => /IFCCARTESIANPOINT\(\([^)]*,500\.\)\)/.test(l)).pop(); return [Number(pt?.match(/\(\(([^,]*)/)[1]), Number(t.slice(0, i).filter((l) => l.includes('IFCEXTRUDEDAREASOLID')).pop().match(/,([^,]*)\);$/)[1])]; };
  // from 1 mm outside the steel to 1 mm past it. The angle's leg: 101.6 / 2 + 1 = 51.8, 9.525 + 2 deep; the channel's web: 66.04 / 2 + 1 = 34.02, 6.096 + 2
  const [ax, ad] = opening('L4x4x3/8', 'web'), [cx, cd] = opening('C10x15.3', 'web');
  near(ax, -51.8, 0.001, 'an angle\'s hole starts at its leg'); near(ad, 11.525, 0.001, 'and goes through it');
  near(cx, -34.02, 0.001, 'a channel\'s hole starts at its web'); near(cd, 8.096, 0.001, 'and goes through it');

  const q = make((tx) => [0, 6000].map((x) => { const c = column(tx, { start: [x, 0, 0], end: [x, 0, 4000] }), b = beam(tx, { start: [x, 0, 3000], end: [x + 4000, 0, 3000] }); return tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: {} }); }));
  const bolts = (t) => [...t.matchAll(/IFCMECHANICALFASTENER\('([^']+)'/g)].map((x) => x[1]), before = bolts(ifc(q));
  q.m.change('x', (tx) => tx.removeConnections([q.ids[0]]));
  const after = bolts(ifc(all(q.m)));
  ok(new Set(before).size === before.length && after.length === before.length / 2 && after.every((x) => before.includes(x)), 'the bolts of a connection keep their ids when another one goes');

  const text = ifc(make((tx) => tx.addFooting({ x: 0, y: 0, top: 0 }))), lists = (t) => t.split('\n').filter((l) => l.includes('IFCCARTESIANPOINTLIST'));
  ok(lists(text).length > 0 && lists(text).every((l) => !l.includes('$')), 'IFC4: a point list has one attribute, its points', lists(text)[0]?.slice(-20));
  const v43 = await exportInSchema(text);
  ok(v43.converted && !v43.errors && lists(v43.text).every((l) => l.endsWith(',$);')), 'IFC 4.3: the place of its tags is there');
}

// ---- IFC in ----
{
  const holesOf = (s) => build(s).parts[0].holes.map((h) => [h.face, Math.round(h.x), Math.round(h.y), h.d]).sort((a, b) => String(a).localeCompare(String(b)));
  const angle = ifc(make((tx) => { const b = beam(tx, { profile: 'L6x4x1/2' }); tx.addHole(b, { face: 'web', x: 400, y: 20, d: 20.6375 }); tx.addHole(b, { face: 'bottom', x: 700, y: 10, d: 22 }); }));
  eq(holesOf(await read(angle)), [['bottom', 700, 10, 22], ['web', 400, 20, 20.64]], 'an angle\'s holes come back where they were, 13/16 in to the hundredth');
  const bolt = make((tx) => tx.addBolt({ d: 19.05, length: 63.5, grade: 'A325', head: [0, 0, 0], axis: [0, 0, 1] }));
  eq((await read(ifc(bolt))).bolts.map((b) => [b.d, b.length]), [[19.05, 63.5]], 'a 3/4 in bolt keeps its size');

  // a tube 152.4 wide and 101.6 high, as another program writes it: the catalog's HSS6x4x1/4 with its two sides changed over
  const text = ifc(make((tx) => beam(tx, { profile: 'HSS6x4x1/4' }))), sect = text.match(/IFCRECTANGLEHOLLOWPROFILEDEF\([^;]*;/)[0];
  const size = (s) => { const p = build(s).parts[0], up = Math.abs(p.frame.v[2]) > 0.9; return [p.profileName, ...[up ? p.profile.width : p.profile.depth, up ? p.profile.depth : p.profile.width].map((v) => Math.round(v * 10) / 10)]; };
  eq(size(await read(text)), ['HSS6x4x1/4', 101.6, 152.4], 'a tube that stands');
  eq(size(await read(text.replace(sect, sect.replace(/(#\d+),([\d.]+),([\d.]+),/, '$1,$3,$2,')))), ['HSS6x4x1/4', 152.4, 101.6], 'a tube that lies on its side');

  // one opening run on through the whole depth of the beam: a hole in each flange
  const flange = ifc(make((tx) => { const b = beam(tx); tx.addHole(b, { face: 'bottom', x: 500, y: 40, d: 22 }); })), solid = [...flange.matchAll(/=IFCEXTRUDEDAREASOLID\(#\d+,#\d+,#\d+,([\d.]+)\);/g)].pop();
  eq(holesOf(await read(flange)).map((h) => h[0]), ['bottom'], 'an opening in one flange: one hole');
  eq(holesOf(await read(flange.replace(solid[0], solid[0].replace(solid[1] + ')', '400.)')))), [['bottom', 500, 40, 22], ['top', 500, 40, 22]], 'an opening through both flanges: two');

  // the material given to the element's type, not to the element
  const own = ifc(make((tx) => beam(tx, { material: 'S355' }))), rel = own.match(/#\d+=IFCRELASSOCIATESMATERIAL\([^;]*\((#\d+)\),(#\d+)\);/), last = Math.max(...[...own.matchAll(/^#(\d+)=/gm)].map((x) => Number(x[1])));
  const typed = own.replace(rel[0], rel[0].replace('(' + rel[1] + ')', '(#' + (last + 1) + ')')).replace(/ENDSEC;\nEND-ISO/, `#${last + 1}=IFCBEAMTYPE('0000000000000000000001',$,'W12x26',$,$,$,$,$,$,.BEAM.);\n#${last + 2}=IFCRELDEFINESBYTYPE('0000000000000000000002',$,$,$,(${rel[1]}),#${last + 1});\nENDSEC;\nEND-ISO`);
  eq([own, typed].map((t) => t.includes('IFCBEAMTYPE')), [false, true], 'the two files');
  eq((await read(typed)).members[0].material, 'S355', 'a grade given to the type is the element\'s');

  eq((await read(ifc(make((tx) => { beam(tx, { phase: 4 }); })))).members[0].phase, 4, 'a part comes back in its phase');
  const rc = make((tx) => { tx.setRcSettings({ code: 'ec2', fc: 40, fy: 500, stock: 6000 }); tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [8000, 0, 3000], w: 300, h: 500 }); });
  const again = await read(ifc(rc)), bars = (s) => Rc.rcBuild(s).items.map((i) => i.res.groups.map((g) => [g.bar, g.count, Math.round(g.length)]));
  eq([again.rc.settings.code, again.rc.settings.fc, bars(again)], ['ec2', 40, bars(rc.s)], 'concrete comes back with the settings its bars were made with');
}
{
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), '--plate-bar'], { timeout: 20000, encoding: 'utf8' });
  eq([r.status, String(r.stdout).trim()], [0, 'PL20x30,400'], 'a thick flat bar called PL20x30 comes back, and the reading ends');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
