#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft.mjs — DetailCraft's DOM-free modules (the same files /lab/detailcraft loads from
 * public_html/assets/apps/detailcraft/<build>/), without a browser.
 *
 *   node bin/test-detailcraft.mjs [--build dev|x.y] [--keep] [--verbose]
 *
 * Profiles (every catalog row cross-checked: area from the dimensions vs the published area, weight vs
 * area × density), frames, the model's one edit path (undo/redo, refusals, untrusted files), the sample
 * frame built into parts (cut lengths, end plate and base plate holes lined up through both parts,
 * bolt lengths), joint finding and "apply to similar", part and assembly marks (turned-over parts,
 * tolerances, channels), the clipboard (copy/paste with new ids, connections re-pointed, marks numbered again, one
 * undo step, custom profiles, tampered clipboards refused), the bill of materials CSV, rebar (bar table, hooks, cut lengths worked two
 * ways, layouts, cover/spacing checks, the bending schedule CSV), IFC4 read back by the VENDORED
 * web-ifc (classes, counts, profile dimensions, extrusion depths, bolt and bar lengths, mesh extents
 * along each member), DSTV NC1 read back by a strict reader + the zip by `unzip -t` and by two independent
 * DSTV readers (DSTV.Net, the Rust dstv crate; tools/detailcraft-test/dstv/), shop drawings as PDF checked
 * by poppler (pdfinfo page size, pdftotext words), GA and assembly drawings (dimensions against the model,
 * an 11-page PDF read and rendered by poppler), and IFC import (DetailCraft's own export, IfcOpenShell-made
 * IFC2X3 / IFC4-in-feet fixtures, sample buildings; class counts checked against IfcOpenShell). --keep leaves the files in
 * tmp/detailcraft-test/. Exits non-zero on any failure.
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const BUILD = opt('--build', 'dev');
const VERBOSE = args.includes('--verbose');
const KEEP = args.includes('--keep');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', BUILD);
const OUT = KEEP ? path.join(ROOT, 'tmp/detailcraft-test') : fs.mkdtempSync(path.join(os.tmpdir(), 'detailcraft-test-'));
fs.mkdirSync(OUT, { recursive: true });
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

// strings DOM-free modules make (model errors, report notes) come from the app's language file, as on the page
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js');
const G = await load('geom.js');
const Md = await load('model.js');
const { build } = await load('build.js');
const Mk = await load('marks.js');
const Cn = await load('connections.js');
const Rb = await load('rebar.js');
const Csv = await load('csv.js');
const { writeIfc, guidFor, S: stepString } = await load('ifc.js');
const Nc = await load('nc1.js');
const { zip, crc32 } = await load('zip.js');
const { shopDrawing, shopSet } = await load('shop.js');
const { toPdf } = await load('pdf.js');
const { sampleModel } = await load('sample.js');
const Dw = await load('drawings.js');
const { importIfc } = await load('ifc-import.js');

let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { if (cond) { pass++; if (VERBOSE) console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };
const section = (s) => console.log('\n' + s);
function tool(bin, file, extra = []) {
  const exe = ['/usr/bin/' + bin, '/usr/local/bin/' + bin].find((f) => fs.existsSync(f));
  if (!exe) return null;
  try { return execFileSync(exe, [...extra, file, ...(bin === 'pdftotext' ? ['-'] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'Error: ' + (e.stderr || e.message); }
}

// ---------------------------------------------------------------------------
section('Profiles');
{
  const cat = [...Pr.CATALOG.values()];
  // the shared section table (lib/shapes/sections.js, 0.5 MQ.3; the UK ranges and unequal angles since 0.9 SU.1192): every family
  ok(cat.length === 2311, 'catalog has 2,311 cited sizes from the shared section table', String(cat.length));
  const legacy = ['W8x10', 'W10x49', 'W24x55', 'C12x20.7', 'L6x6x1/2', 'HSS8x8x1/2', 'HSS4.500x0.237', 'HSS6.625x0.280', 'IPE100', 'HEA300', 'HEB300'];
  ok(legacy.every((n) => Pr.isLegacyName(n) && Pr.CATALOG.get(n.toUpperCase())?.name === n), 'the 0.4 catalog names are all there, named as before');
  const w49 = Pr.getProfile('W10x49'), h45 = Pr.getProfile('HSS4.500x0.237');
  ok(near(w49.d, 9.98 * 25.4) && near(h45.massPub, 10.79 * 1.48816394) && near(Pr.getProfile('HSS6.625x0.280').D, 6.625 * 25.4), 'the three rows whose database value is rounded keep their 0.4 values (W10x49 d 9.98, HSS4.500x0.237 10.79 lb/ft, OD 6.625)');
  // families drawn with parallel flanges / square corners, and the Pipe rows whose published area the database rounds
  const famTol = { S: 0.02, UPN: 0.015, Pipe: 0.035, W: 0.008, PFC: 0.035, EA: 0.035, UEA: 0.035, UB: 0.008, UC: 0.008, CFSHS: 0.012, CFRHS: 0.012, CFCHS: 0.012, CHS: 0.012, SHS: 0.012, RHS: 0.012 };
  const ODD = new Set(['C3x3.5']);   // its nominal weight and area run 6% and 1.6% apart in the database itself
  const IN2 = 645.16, LBFT_PER_IN2 = 490 / 144;            // steel at 490 lb/ft³: lb/ft per in² of area
  for (const p0 of cat) {
    const p = Pr.getProfile(p0.name);
    const ex = Pr.exactArea(p);
    const tolA = famTol[p.family] ?? { I: 0.004, C: 0.015, L: 0.015, RHS: 0.008, CHS: 0.01 }[p.kind];
    ok(Math.abs(ex / p.areaPub - 1) <= (ODD.has(p.name) ? 0.02 : tolA), p.name + ': area from dimensions matches the published area', (ex / 100).toFixed(2) + ' vs ' + (p.areaPub / 100).toFixed(2) + ' cm²');
    if (p.source === 'uk') ok(Math.abs(p.massPub / (p.pub.A * 0.785) - 1) <= 0.007, p.name + ': Blue Book mass = published A × 7850 kg/m³', p.massPub + ' vs ' + (p.pub.A * 0.785).toFixed(2));
    else if (p.source === 'en' && p.kind === 'I') ok(near(ex / 100 * 0.785, p.massPub, 0.051), p.name + ': EN mass = A × 7850 kg/m³ (to its 0.1 kg/m)', p.massPub + ' vs ' + (ex / 100 * 0.785).toFixed(2));
    else if (p.source === 'en') ok(near(p.pub.A * 0.785, p.massPub, 0.1), p.name + ': EN mass = published A × 7850 kg/m³ (both rounded)', p.massPub + ' vs ' + (p.pub.A * 0.785).toFixed(2));
    else if (p.kind === 'RHS' || p.kind === 'CHS') {
      // AISC HSS weights use the NOMINAL wall; areas the design wall (0.93 t)
      const nomArea = p.kind === 'RHS' ? 2 * p.pub.tNom * (p.pub.H + p.pub.B - 2 * p.pub.tNom) - (4 - Math.PI) * ((2 * p.pub.tNom) ** 2 - p.pub.tNom ** 2) : Math.PI * (p.pub.D - p.pub.tNom) * p.pub.tNom;
      ok(Math.abs(p.pub.W / (nomArea * LBFT_PER_IN2) - 1) < 0.005, p.name + ': weight = nominal-wall area × 490 lb/ft³', p.pub.W + ' vs ' + (nomArea * LBFT_PER_IN2).toFixed(2));
      ok(near(p.pub.t, Math.round(p.pub.tNom * 0.93 * 1000) / 1000, p.family === 'Pipe' ? 0.0025 : 0.0015), p.name + ': design wall = 0.93 × nominal');
    } else ok(Math.abs(p.pub.W / (p.pub.A * LBFT_PER_IN2) - 1) < (ODD.has(p.name) ? 0.06 : 0.025), p.name + ': nominal weight ≈ A × 490 lb/ft³', (p.pub.W / (p.pub.A * LBFT_PER_IN2)).toFixed(3));
    const outer = p.loops[0];
    ok(Pr.shoelace(outer) > 0, p.name + ': outer loop counter-clockwise');
    const net = p.loops.reduce((s, l) => s + Pr.shoelace(l), 0);
    ok(Math.abs(net / ex - 1) < 0.01, p.name + ': drawn outline area within 1% of the exact area', (net / ex).toFixed(4));
    const bb = Pr.bbox(outer);
    ok(near(bb.x0 + bb.x1, 0, 1e-6) && near(bb.y0 + bb.y1, 0, 1e-6), p.name + ': outline centered on its bounding box');
  }
  const w = Pr.getProfile('w16x26');
  ok(w && w.name === 'W16x26' && near(w.d, 15.7 * 25.4) && near(w.mass, 26 * 1.48816394, 1e-9), 'names are case-insensitive; W16x26 d = 398.78 mm, 38.69 kg/m');
  ok(near(Pr.getProfile('HEB200').area, 7808.0, 1), 'HEB200 exact area 78.08 cm²');
  const pl = Pr.getProfile('PL20x200');
  ok(pl && pl.kind === 'PL' && pl.t === 20 && pl.b === 200 && near(pl.mass, 0.02 * 0.2 * 7850), 'PL20x200: parametric plate, mass from area × 7850');
  ok(Pr.getProfile('PL0x200') === null && Pr.getProfile('W99x1') === null && Pr.getProfile(42) === null, 'unknown sizes resolve to null');
  ok(!Pr.cleanCustom({ name: 'W12x26', kind: 'I', d: 1, bf: 1, tw: 1, tf: 1, r: 0 }).ok, 'a custom profile cannot take a catalog name');
  {
    // a model saved before W12x35 joined the catalog, with a custom profile of that name: it opens, and its own profile wins
    const old = Pr.cleanCustom({ name: 'W12x35', kind: 'I', d: 300, bf: 150, tw: 8, tf: 12, r: 0 }, { saved: true });
    ok(old.ok && Pr.getProfile('W12x35', [old.profile]).d === 300 && Pr.getProfile('W12x35').d > 300, 'a saved custom profile named like a newer catalog size opens and wins in its model; elsewhere the name is the catalog size');
    ok(!Pr.cleanCustom({ name: 'W12x35', kind: 'I', d: 300, bf: 150, tw: 8, tf: 12, r: 0 }).ok && !Pr.cleanCustom({ name: 'W12x26', kind: 'I', d: 300, bf: 150, tw: 8, tf: 12, r: 0 }, { saved: true }).ok, 'new custom profiles still cannot take a catalog name, and a saved one cannot take a 0.4 catalog name');
  }
  ok(!Pr.cleanCustom({ name: 'X', kind: 'I', d: 100, bf: 50, tw: 60, tf: 5, r: 0 }).ok, 'custom I: web wider than flange refused');
  const cu = Pr.cleanCustom({ name: 'Built-up 600', kind: 'I', d: 600, bf: 250, tw: 10, tf: 20, r: 0 });
  ok(cu.ok && near(Pr.getProfile('Built-up 600', [cu.profile]).area, 2 * 250 * 20 + 560 * 10), 'custom welded I: area from its plates');
  ok(Pr.catalogGroups().every((g) => g.names.length && g.source), 'catalog groups name their source');
}

// ---------------------------------------------------------------------------
section('Frames');
{
  const f = G.frame([0, 0, 0], [6000, 0, 0]);
  ok(near(f.len, 6000) && f.v[2] === 1 && near(f.u[1], 1), 'level beam along x: v = +z, u = +y');
  const c = G.cross(f.x, f.u);
  ok(near(c[0], f.v[0]) && near(c[1], f.v[1]) && near(c[2], f.v[2]), 'x × u = v (right-handed)');
  const fc = G.frame([0, 0, 0], [0, 0, 4000]);
  ok(near(fc.v[0], 1) && near(fc.u[1], -1), 'vertical member: v = +x, u = −y');
  const fr = G.frame([0, 0, 0], [0, 0, 4000], 90);
  ok(near(fr.v[1], 1) && near(fr.u[0], 1), 'rotation 90° turns the column depth to +y');
  const fs2 = G.frame([0, 0, 0], [3000, 4000, 2000], 30);
  for (const [a, b, n] of [[fs2.x, fs2.u, 'x·u'], [fs2.u, fs2.v, 'u·v'], [fs2.v, fs2.x, 'v·x']]) ok(near(G.dot(a, b), 0, 1e-12), 'sloped, rotated frame: ' + n + ' = 0');
  const p = G.toWorld(fs2, 1200, -35, 80, -150);
  const l = G.toLocal(fs2, p, -150);
  ok(near(l.x, 1200, 1e-9) && near(l.u, -35, 1e-9) && near(l.v, 80, 1e-9), 'toWorld → toLocal round trip');
  ok(G.clipLoopV([[0, 0], [10, 0], [10, 10], [0, 10]], 4).length === 4 && near(Pr.shoelace(G.clipLoopV([[0, 0], [10, 0], [10, 10], [0, 10]], 4)), 40), 'clip a section below a cope line');
}

// ---------------------------------------------------------------------------
section('Model: one edit path, undo, files');
{
  const m = new Md.Model(Md.starterState('T'));
  ok(m.state.grids.x.length === 3 && m.state.grids.y.length === 2 && m.state.grids.x[2].at === 12000, 'starter grids 1–3 at 6 m, A–B');
  const id = m.change('Add beam', (tx) => tx.addMember({ type: 'beam', start: [0, 0, 4000], end: [6000, 0, 4000] }));
  ok(m.state.members.length === 1 && m.dirty && m.canUndo, 'add a beam: one undo step, dirty');
  m.change('Hole', (tx) => tx.addHole(id, { face: 'web', x: 100, y: 50, d: 22 }));
  const before = JSON.stringify(m.state);
  ok(throws(() => m.change('Bad', (tx) => { tx.addHole(id, { face: 'web', x: 1, y: 1, d: 22 }); tx.addMember({ type: 'beam', profile: 'W99x1', start: [0, 0, 0], end: [1, 0, 0] }); }), /Unknown profile/), 'a bad edit throws');
  ok(JSON.stringify(m.state) === before, '… and changes nothing (half an edit is rolled back)');
  ok(throws(() => m.change('Zero', (tx) => tx.addMember({ type: 'beam', start: [0, 0, 0], end: [0.2, 0, 0] })), /same/), 'zero-length member refused');
  ok(throws(() => m.change('Hole', (tx) => tx.addHole(id, { face: 'web', x: 1, y: 1, d: 0 })), /diameter/), 'zero-diameter hole refused');
  m.undo();
  ok(m.state.members[0].holes.length === 0, 'undo removes the hole');
  m.redo();
  ok(m.state.members[0].holes.length === 1, 'redo puts it back');
  m.undo(); m.undo();
  ok(m.state.members.length === 0 && !m.canUndo && m.canRedo, 'undo back to empty');
  m.redo(); m.redo();
  m.change('Cope', (tx) => tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40 }));
  m.change('Levels', (tx) => tx.setLevels([{ name: 'Roof', z: 8000 }, { name: 'Level 1', z: 0 }]));
  ok(m.state.levels[0].name === 'Level 1', 'levels sorted by elevation');
  ok(throws(() => m.change('L', (tx) => tx.setLevels([{ name: 'A', z: 0 }, { name: 'A', z: 1 }])), /Two levels/), 'duplicate level names refused');
  const text = m.toJSON();
  const m2 = new Md.Model();
  const { warnings } = m2.load(text);
  ok(!warnings.length && JSON.stringify(m2.state) === JSON.stringify(m.state), 'save → open: identical model, no warnings');
  ok(!m2.dirty && !m2.canUndo, 'an opened model starts clean, no undo history');
  ok(JSON.parse(text).format === 'detailcraft' && JSON.parse(text).version === 2, 'file carries format + version (2 since phases, 0.4 D13)');
  ok(throws(() => Md.readModel(JSON.stringify({ format: 'detailcraft', version: Md.VERSION_CUT + 1 })), /newer/), 'a newer file version is refused plainly');
  ok(throws(() => Md.readModel('not json'), /not a DetailCraft model/), 'not JSON → plain refusal');
  ok(throws(() => Md.readModel('{"format":"other","version":1}'), /not a DetailCraft model/), 'another format → refusal');
  const bad = JSON.parse(text);
  bad.name = 'Evil <img src=x onerror=alert(1)>\u0000';
  bad.members.push({ id: 'm1', type: 'beam', profile: 'W16x26', start: [0, 0, 'x'], end: [1, 1, 1] });
  bad.members.push({ id: 'm1', type: 'rocket', profile: 'W16x26', start: [0, 0, 0], end: [5, 0, 0], holes: [{ face: 'web', x: 1, y: 1, d: -4 }, { face: 'web', x: 2, y: 2, d: 18 }] });
  bad.connections = [{ id: 'j9', type: 'endplate', beam: 'nope', column: 'nope', end: 'start' }, { id: 'j8', type: 'baseplate', column: 'm1', params: { tp: 'DROP', width: 1e9 } }];
  bad.footings = [{ id: 'f1', x: 0, y: 0, top: 0, L: 10, B: 10, H: 10 }];
  const r = Md.readModel(JSON.stringify(bad));
  ok(r.state.name === 'Evil <img src=x onerror=alert(1)>', 'control characters stripped (text stays text; the UI shows it with textContent)');
  ok(r.state.members.length === 2 && r.state.members[1].type === 'beam' && r.state.members[1].holes.length === 1, 'bad member dropped, unknown type → beam, bad hole dropped');
  ok(new Set(r.state.members.map((x) => x.id)).size === 2, 'duplicate ids renumbered');
  ok(r.state.connections.length === 1 && r.state.connections[0].params.tp === Cn.BASEPLATE_DEFAULTS.tp && r.state.connections[0].params.width === Cn.BASEPLATE_DEFAULTS.width, 'connection to missing parts dropped; bad params fall back to defaults');
  ok(r.state.footings.length === 0 && r.warnings.length >= 3, 'invalid footing dropped with warnings');
  const g = Md.gridsFromSpacings('A B C', '6000, 7500', '1 2', '5000');
  ok(g.x[2].at === 13500 && g.y[1].at === 5000 && Md.spacingsOf(g.x) === '6000 7500', 'grids from labels + spacings and back');
  ok(throws(() => Md.gridsFromSpacings('A B C', '6000', '', ''), /one spacing/), 'spacing count must match');
}

// ---------------------------------------------------------------------------
section('Sample frame built into parts');
const sample = sampleModel();
const built = build(sample.state);
const W12 = Pr.getProfile('W12x50'), W16 = Pr.getProfile('W16x26');
{
  const S = sample.state;
  ok(S.members.length === 11 && S.connections.length === 14 && S.footings.length === 7, 'sample: 11 members, 14 connections, 7 footings');
  ok(built.problems.length === 0, 'sample builds without problems', JSON.stringify(built.problems.slice(0, 3)));
  const beams = built.parts.filter((p) => p.type === 'beam'), cols = built.parts.filter((p) => p.type === 'column');
  const plates = built.parts.filter((p) => p.type === 'plate');
  ok(beams.length === 4 && cols.length === 6 && plates.length === 14, '4 beams, 6 columns, 14 plates (8 end, 6 base)');
  const beamLen = 6000 - 2 * (W12.d / 2 + Cn.ENDPLATE_DEFAULTS.tp);
  ok(beams.every((b) => near(b.length, beamLen, 1e-6)), 'beams cut back to the end plates: 6000 − 2 × (309.88/2 + 20) = ' + beamLen.toFixed(2));
  ok(cols.every((c) => near(c.length, 4000 - Cn.BASEPLATE_DEFAULTS.tp, 1e-9) && near(c.start[2], 25, 1e-9)), 'columns stand on their 25 mm base plates (3975 long)');
  const b0 = beams[0];
  ok(near(b0.start[2] + b0.voff + W16.d / 2, 4000, 1e-6) && near(b0.voff, -W16.d / 2, 1e-9), 'beam top of steel on Level 2');
  const ep = plates.find((p) => p.role === 'End plate' && p.attachTo === b0.member);
  ok(ep && ep.holes.length === 8 && near(ep.length, W16.d, 1e-9), 'end plate: flush (beam depth tall), 8 holes');
  // every end-plate hole has a column flange hole on the same axis
  let aligned = 0, total = 0;
  for (const pl of plates.filter((p) => p.role === 'End plate')) {
    const conn = S.connections.find((c) => c.id === pl.conn);
    const col = built.byId.get(conn.column);
    for (const h of pl.holes) {
      total++;
      const wp = G.toWorld(pl.frame, h.x, h.y, 0, pl.voff);
      const axis = pl.frame.v;
      const hit = col.holes.find((ch) => {
        const tf = col.profile.tf, sgn = ch.face === 'top' ? 1 : -1;
        const wc = G.toWorld(col.frame, ch.x, ch.y, sgn * (col.profile.d / 2 - tf / 2), col.voff);
        const d = G.sub(wc, wp), along = G.dot(d, axis), off = G.len(G.sub(d, G.mul(axis, along)));
        return off < 1e-6 && Math.abs(along) < 40;
      });
      if (hit && hit.d === h.d) aligned++;
    }
  }
  ok(total === 64 && aligned === 64, 'all 64 end plate holes line up with a column flange hole (same axis, same diameter)', aligned + '/' + total);
  const edgeCol = cols.find((c) => Math.abs(c.start[0]) < 1);
  const midCol = cols.find((c) => Math.abs(c.start[0] - 6000) < 1);
  ok(edgeCol.holes.length === 8 && midCol.holes.length === 16, 'edge columns: 8 flange holes; middle columns: 16 (beams both sides)');
  ok(new Set(midCol.holes.map((h) => h.face)).size === 2 && new Set(edgeCol.holes.map((h) => h.face)).size === 1, '… on both flanges / one flange');
  const zc = 4000 - W16.d / 2;
  const colZ = edgeCol.holes.map((h) => edgeCol.start[2] + h.x).sort((a, b) => a - b);
  ok(near(colZ[0], zc - 1.5 * 75, 1e-6) && near(colZ[7], zc + 1.5 * 75, 1e-6), 'bolt rows centered on the beam, 75 mm pitch');
  ok(edgeCol.holes.every((h) => near(Math.abs(h.y), 50, 1e-6)), 'gauge 100: holes ±50 across the flange');
  const bolts = built.bolts.filter((b) => b.kind === 'BOLT'), rods = built.bolts.filter((b) => b.kind === 'ANCHORBOLT');
  const grip = 20 + W12.tf;
  ok(bolts.length === 64 && bolts.every((b) => b.length === Math.ceil((grip + 30) / 5) * 5 && near(b.grip, grip, 1e-9)), 'bolts: 64, grip 20 + 16.26, length rounded up to 70', String(bolts[0].length));
  ok(rods.length === 24 && rods.every((b) => b.length === 450 + 25 + 100), '24 anchor rods, 575 long (embed + plate + projection)');
  ok(rods.every((b) => b.proj === 100 && b.grip === 25) && bolts.every((b) => b.proj === undefined), 'a rod says how far its top is above the plate: the 3D view seats its washer and nut there');
  const bp = plates.find((p) => p.role === 'Base plate');
  ok(bp.holes.length === 4 && bp.holes.every((h) => near(Math.abs(h.y), 150, 1e-6) && (near(h.x, 50, 1e-6) || near(h.x, 400, 1e-6))), 'base plate rod holes at ±175 along, ±150 across');
  ok(built.welds.length === 14 && built.welds.every((w) => w.size === 8 && w.length > 0), 'a fillet weld (8 mm, all round) per connection');
}

// ---------------------------------------------------------------------------
section('Joints, refusals, apply to similar');
{
  const m = new Md.Model(Md.starterState('J'));
  let c1, c2, c3, bA, bB;
  m.change('frame', (tx) => {
    c1 = tx.addMember({ type: 'column', start: [0, 0, 0], end: [0, 0, 4000] });
    c2 = tx.addMember({ type: 'column', start: [6000, 0, 0], end: [6000, 0, 4000] });
    c3 = tx.addMember({ type: 'column', start: [12000, 0, 0], end: [12000, 0, 4000], rotation: 90 });
    bA = tx.addMember({ type: 'beam', start: [0, 0, 4000], end: [6000, 0, 4000] });
    bB = tx.addMember({ type: 'beam', start: [6000, 0, 4000], end: [12000, 0, 4000] });
  });
  const joints = Cn.findJoints(m.state);
  ok(joints.length === 4, 'four beam ends meet columns', String(joints.length));
  ok(joints.filter((j) => j.face === 'flange').length === 3 && joints.find((j) => j.column === c3).face === 'web', 'the turned column is met at its web');
  m.change('ep', (tx) => tx.addConnection({ type: 'endplate', beam: bA, end: 'start', column: c1 }));
  const sim = Cn.similarJoints(m.state, m.state.connections[0]);
  ok(sim.length === 2 && sim.every((j) => j.face === 'flange'), 'apply to similar: the two other flange joints (not the web one)');
  m.change('similar', (tx) => { for (const j of sim) tx.addConnection({ type: 'endplate', beam: j.beam, end: j.end, column: j.column, params: m.state.connections[0].params }); });
  ok(m.state.connections.length === 3 && Cn.similarJoints(m.state, m.state.connections[0]).length === 0, '… added once; nothing similar left');
  ok(throws(() => m.change('dup', (tx) => tx.addConnection({ type: 'endplate', beam: bA, end: 'start', column: c1 })), /already/), 'a second connection on the same beam end is refused');
  m.change('web', (tx) => tx.addConnection({ type: 'endplate', beam: bB, end: 'end', column: c3 }));
  const b = build(m.state);
  const W12x = Pr.getProfile('W12x50');
  const webPlate = b.parts.find((p) => p.conn === m.state.connections[3].id);
  ok(webPlate && !b.problems.some((p) => p.ref === m.state.connections[3].id && p.hard), 'a web joint now builds an end plate on the column web (0.4 D6)');
  ok(near(b.byId.get(bB).length, 6000 - (309.88 / 2 + 20) - (W12x.tw / 2 + 20), 1e-6), '… the beam is cut back to the web face + plate (tw/2 + tp)');
  ok(b.byId.get(c3).holes.filter((h) => h.face === 'web').length === 8, '… with 8 bolt holes in the column web');
  m.change('tight', (tx) => tx.updateConnection(m.state.connections[0].id, { pitch: 30, gauge: 40 }));
  const b2 = build(m.state);
  ok(b2.problems.some((p) => /bolt spacing 30 mm is under 2⅔·d = 53\.3 mm \(AISC 360-22 J3\.4\)/.test(p.text)) && b2.problems.some((p) => /web or its fillet/.test(p.text)), 'tight pitch and gauge warned (A325 with no design code: AISC 360-22 J3.4, column web)');
  ok(throws(() => m.change('neg', (tx) => tx.updateConnection(m.state.connections[0].id, { tp: -3 }))), 'negative plate thickness refused');
  m.change('bp', (tx) => tx.addConnection({ type: 'baseplate', column: c1 }));
  const simC = Cn.similarColumns(m.state, m.state.connections.find((c) => c.type === 'baseplate'));
  ok(simC.length === 2, 'base plate: two similar columns (same profile, standing on nothing)');
  m.change('move', (tx) => tx.updateMember(c1, { start: [0, 0, 0], end: [0, 0, 5000] }));
  ok(build(m.state).byId.get(c1).length === 5000 - 25, 'moving a column end: the base plate cut follows (nothing stored to go stale)');
  m.change('del', (tx) => tx.removeMembers([bA]));
  ok(!m.state.connections.some((c) => c.beam === bA), 'deleting a beam deletes its connections');
}

// ---------------------------------------------------------------------------
section('Marks and bill of materials');
const marks = Mk.markParts(built);
{
  const by = (mk) => marks.parts.find((p) => p.mark === mk);
  ok(marks.parts.map((p) => p.mark).join(' ') === 'c1 c2 b1 br1 p1 p2', 'part marks: c1 c2 b1 br1 p1 p2', marks.parts.map((p) => p.mark).join(' '));
  ok(by('b1').count === 4 && by('c1').count === 2 && by('c2').count === 4 && by('p1').count === 8 && by('p2').count === 6, 'identical parts share a mark (4 beams, 2 middle + 4 edge columns, 8 end plates, 6 base plates)');
  ok(marks.assemblies.map((a) => a.mark + ':' + a.count).join(' ') === 'C1:2 C2:4 B1:4 BR1:1', 'assembly marks C1 C2 B1 BR1');
  ok(marks.assemblies.find((a) => a.mark === 'B1').members.join('+') === 'b1+p1+p1', 'B1 = beam + two end plates');
  const asmW = marks.assemblies.find((a) => a.mark === 'B1').weight;
  ok(near(asmW, by('b1').unitWeight + 2 * by('p1').unitWeight, 1e-9), 'assembly weight = its parts');
  ok(near(by('b1').unitWeight, W16.mass * built.parts.find((p) => p.type === 'beam').length / 1000, 1e-9), 'beam weight = 38.69 kg/m × cut length');
  // turned-over parts, tolerance, channels
  const mk = (profile, holes, opts = {}) => {
    const m = new Md.Model(Md.starterState('M'));
    m.change('x', (tx) => {
      const a = tx.addMember({ type: 'beam', profile, start: [0, 0, 0], end: [5000, 0, 0] });
      const b = tx.addMember({ type: 'beam', profile, start: opts.reversed ? [5000, 9000, 0] : [0, 9000, 0], end: opts.reversed ? [0, 9000, 0] : [5000, 9000, 0] });
      tx.addHole(a, holes[0]);
      tx.addHole(b, holes[1]);
      if (opts.cope) { tx.addCut(a, opts.cope[0]); tx.addCut(b, opts.cope[1]); }
    });
    return Mk.markParts(build(m.state)).parts.length;
  };
  ok(mk('W16x26', [{ face: 'web', x: 100, y: 50, d: 22 }, { face: 'web', x: 4900, y: -50, d: 22 }]) === 1, 'I-shape: a hole near one end = the same hole near the other end turned over (one mark)');
  ok(mk('W16x26', [{ face: 'web', x: 100, y: 50, d: 22 }, { face: 'web', x: 100, y: 50.4, d: 22 }]) === 1, 'within 1 mm tolerance: one mark');
  ok(mk('W16x26', [{ face: 'web', x: 100, y: 50, d: 22 }, { face: 'web', x: 103, y: 50, d: 22 }]) === 2, '3 mm off: two marks');
  ok(mk('W16x26', [{ face: 'web', x: 100, y: 50, d: 22 }, { face: 'web', x: 100, y: 50, d: 24 }]) === 2, 'different hole size: two marks');
  ok(mk('W16x26', [{ face: 'top', x: 300, y: 40, d: 22 }, { face: 'bottom', x: 300, y: -40, d: 22 }]) === 1, 'top-flange hole = bottom-flange hole when turned over about its axis');
  ok(mk('C10x15.3', [{ face: 'web', x: 100, y: 50, d: 22 }, { face: 'web', x: 100, y: -50, d: 22 }]) === 2, 'channel: up-down mirror is a different part');
  ok(mk('C10x15.3', [{ face: 'web', x: 100, y: 50, d: 22 }, { face: 'web', x: 4900, y: -50, d: 22 }]) === 1, 'channel: end for end about its u axis is the same part');
  ok(mk('W16x26', [{ face: 'web', x: 100, y: 50, d: 22 }, { face: 'web', x: 100, y: 50, d: 22 }], { reversed: true }) === 1, 'a beam drawn end to start gets the same mark as its twin (holes measured from each cut start)');
  ok(mk('W16x26', [{ face: 'web', x: 100, y: 0, d: 22 }, { face: 'web', x: 100, y: 0, d: 22 }], { cope: [{ kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40 }, { kind: 'cope', end: 'start', side: 'bottom', length: 120, depth: 40 }] }) === 1, 'top cope = bottom cope turned over');
  const tables = Mk.bomTables(marks, built.bolts);
  const csv = Csv.sectionsCsv([['Parts', tables.parts], ['Assemblies', tables.assemblies], ['Bolts', tables.bolts]]);
  const rows = Csv.parseCsv(csv);
  const partRows = rows.slice(2, 2 + marks.parts.length);
  ok(rows[0][0] === 'Parts' && rows[1][0] === 'Part mark' && partRows.length === 6, 'BOM CSV: Parts table with header');
  const sumW = partRows.reduce((s, r) => s + Number(r[7]), 0);
  const totalRow = rows[2 + marks.parts.length];
  ok(totalRow[0] === 'Total' && near(Number(totalRow[7]), sumW, 0.31) && near(Number(totalRow[7]), built.parts.reduce((s, p) => s + p.weight, 0), 0.06), 'BOM total weight = sum of rows = sum of parts', totalRow[7]);
  ok(partRows.every((r) => near(Number(r[7]), Number(r[6]) * Number(r[5]), 0.05 * Number(r[5]) + 0.051)), 'each row: total = unit × count (to the rounding)');
  ok(rows.some((r) => r[0] === 'Bolt' && r[1] === '20' && r[2] === '70' && r[4] === '64') && rows.some((r) => r[0] === 'Anchor rod' && r[4] === '24'), 'bolt list: 64 × 20 × 70, 24 anchor rods');
  ok(Csv.cell('=HYPERLINK("x")') === '"\'=HYPERLINK(""x"")"' && Csv.cell('-12.5') === '-12.5' && Csv.cell('@SUM') === "'@SUM", 'CSV: formula-looking cells neutralised, numbers kept');
}

// ---------------------------------------------------------------------------
section('Slotted holes (slot.js)');
{
  const Sl = await load('slot.js'), Nc = await load('nc1.js'), Cf = await load('cutfile.js'), Kiss = await load('kiss.js');
  ok(JSON.stringify(Sl.cleanSlot({ run: 33, a: -30 })) === '{"run":33,"a":150}' && JSON.stringify(Sl.cleanSlot({ run: 5, a: 180 })) === '{"run":5,"a":0}' && !Sl.cleanSlot({ dx: 60, dy: 0 }) && !Sl.cleanSlot(null) && !Sl.cleanSlot({ run: 0 }), 'a slot from a file: its angle from 0 to 180; anything else is no slot');
  const h0 = { x: 100, y: 10, d: 22, slot: { run: 30, a: 90 } };
  ok(JSON.stringify(Sl.slotEnds(h0).map((p) => p.map((v) => Math.round(v * 1e6) / 1e6))) === '[[100,-5],[100,25]]' && Sl.holeSize(h0) === '22x52 slotted' && near(Sl.slotReach(h0), 0), 'its round ends, its size as width x overall length');
  const { outlineArea } = await load('plate.js');
  ok(near(outlineArea({ pts: Sl.slotLoop(h0) }), 30 * 22 + Math.PI * 121, 0.01), 'its outline: a rectangle and two half circles');
  const back1 = Sl.slotOfLoop(Sl.slotLoop({ ...h0, slot: { run: 30, a: 35 } }));
  ok(back1 && near(back1.run, 30) && near(back1.r, 11) && near(Math.atan2(back1.dir[1], back1.dir[0]) * 180 / Math.PI % 180, 35) && near(back1.c[0], 100) && !Sl.slotOfLoop([[0, 0], [9, 0], [9, 5], [0, 5]]), 'read back from its outline');
  const m = new Md.Model(Md.starterState('Slots')); const id = {};
  m.change('set', (tx) => {
    const bm = (y) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [6000, y, 4000] });
    id.a = bm(0); id.b = bm(3000); id.c = bm(6000); id.d = bm(9000);
    tx.addHole(id.a, { face: 'web', x: 100, y: 50, d: 22, slot: { run: 30, a: 30 } });
    tx.addHole(id.b, { face: 'web', x: 5900, y: 50, d: 22, slot: { run: 30, a: 150 } });    // the same beam end for end
    tx.addHole(id.c, { face: 'web', x: 100, y: 50, d: 22, slot: { run: 30, a: 150 } });     // another piece
    tx.addHole(id.d, { face: 'web', x: 100, y: 50, d: 22 });                                  // round
    tx.addHole(id.d, { face: 'top', x: 300, y: 35, d: 18, slot: { run: 12, a: 90 } });
    id.p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 12000, 0], end: [400, 12000, 0] });
    tx.addHole(id.p, { face: 'plate', x: 100, y: -20, d: 22, slot: { run: 40, a: 0 } }); tx.addHole(id.p, { face: 'plate', x: 200, y: 0, d: 22, slot: { run: 40, a: 90 } }); tx.addHole(id.p, { face: 'plate', x: 300, y: 0, d: 22, slot: { run: 40, a: 20 } });
  });
  const b = build(m.state), mk = Mk.markParts(b), pm = (k) => mk.partMark.get(id[k]);
  ok(pm('a') === pm('b') && pm('a') !== pm('c') && pm('a') !== pm('d') && pm('c') !== pm('d'), 'marks: turned end for end it is the same beam; sloped the other way, or round, it is not', ['a', 'b', 'c', 'd'].map(pm).join());
  const rows = (k) => Nc.readNc1(Nc.writeNc1(b.byId.get(id[k]), { mark: 'x' })).blocks.find((q) => q.type === 'BO').rows, sp = rows('p').map((q) => [q.nums.slice(0, 3), Nc.slotOf(q)]);
  ok(JSON.stringify(sp[0]) === '[[80,80,22],{"dx":40,"dy":0,"angle":0}]' && JSON.stringify(sp[1]) === '[[200,80,22],{"dx":0,"dy":40,"angle":0}]' && near(sp[2][1].angle, 20) && near(sp[2][0][0], 300 - 20 * Math.cos(Math.PI / 9), 0.01), 'NC: from the center of the first round end, the run and its angle', JSON.stringify(sp));
  const top = rows('d').find((q) => q.face === 'o'), bf = b.byId.get(id.d).profile.bf;
  ok(Nc.slotOf(top).dy === 12 && near(top.nums[1], bf / 2 - 41, 0.01) && !rows('d').find((q) => q.face === 'v').flags, 'on a flange, and a round hole stays a plain row', JSON.stringify(top));
  const k1 = Kiss.kissFile(m.state, b, mk, { metric: true }), ks = typeof k1 === 'string' ? k1 : k1.text;
  ok(/L,Holes,1,22\.00,[\d.]+,Slotted 52\.00/.test(ks) && /L,Holes,1,22\.00,[\d.]+,Round/.test(ks), 'KISS names the slots');
  // a shaped plate: its cutting file has the slot as a closed line with two half circles, and it is the same plate however drawn
  const q = new Md.Model(Md.starterState('Plate')); let s1, s2;
  q.change('set', (tx) => {
    const o = { pts: [[0, -100], [400, -100], [400, 60], [360, 100], [0, 100]] }, mir = { pts: [[0, -100], [360, -100], [400, -60], [400, 100], [0, 100]] };
    s1 = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 0], end: [400, 0, 0], outline: o }); tx.addHole(s1, { face: 'plate', x: 100, y: 30, d: 22, slot: { run: 40, a: 30 } });
    s2 = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 900, 0], end: [400, 900, 0], outline: mir }); tx.addHole(s2, { face: 'plate', x: 100, y: -30, d: 22, slot: { run: 40, a: 150 } });
  });
  const bq = build(q.state), kq = Mk.markParts(bq), dxf = Cf.plateDxf(bq.byId.get(s1), 'p1');
  ok(kq.partMark.get(s1) === kq.partMark.get(s2), 'a shaped plate flipped over, slot and all, has one mark');
  ok(dxf.split('HOLES').length > 5 && !dxf.includes('CIRCLE'), 'the cutting file draws it as a closed line');
  // the drawings say it, and the sheet's parts list changes when a slot does
  const set = Dw.drawingSet(m.state, b, mk, {}), asm = set.sheets.find((s) => s.id === 'assembly:' + mk.asmMark.get(id.a)), tx1 = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join('|');
  ok(/1 holes? Ø22x52 slotted in /.test(tx1(asm)), 'assembly drawing: the size of the slot', tx1(asm).slice(-300));
  const sd = shopDrawing(b.byId.get(id.p), { mark: 'p1', count: 1 });
  ok(/Ø22x62 slotted in the plate/.test(sd.items.map((i) => i.s || '').join('|')) && sd.items.filter((i) => i.k === 'path' && i.closed && i.pts.length === 18).length === 3 && !sd.items.some((i) => i.k === 'circle'), 'part drawing: three slots drawn and listed');
  const was = Dw.partPrints(b, mk).detail.get('part:' + id.a); m.change('x', (tx) => { tx.removeHole(id.a, m.member(id.a).holes[0].id); tx.addHole(id.a, { face: 'web', x: 100, y: 50, d: 22, slot: { run: 33, a: 30 } }); });
  const b2 = build(m.state); ok(Dw.partPrints(b2, Mk.markParts(b2)).detail.get('part:' + id.a) !== was, 'a longer slot is a change that gets a cloud');
  const re = Md.readModel(JSON.stringify(m.state)).state; ok(JSON.stringify(re.members.map((x) => x.holes)) === JSON.stringify(m.state.members.map((x) => x.holes)), 'kept in the file');
  // the shear tab's plate with slots along the beam; the beam's holes stay round
  const j = new Md.Model(Md.starterState('Tab')); let bm1, cid;
  j.change('set', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000] }); bm1 = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000], position: 'top' }); cid = tx.addConnection({ type: 'sheartab', beam: bm1, end: 'start', column: c, params: { slot: 45 } }); });
  const bj = build(j.state), pl = bj.byId.get(cid + '.plate');
  ok(pl.holes.length === 3 && pl.holes.every((x) => x.slot && x.slot.run === 23 && near(x.slot.a, 90)) && bj.byId.get(bm1).holes.every((x) => !x.slot), 'shear tab: the plate is slotted along the beam, across the plate; the beam is not', JSON.stringify(pl.holes[0]));
  ok(bj.problems.some((x) => /1\.5 d0 = 33/.test(x.text)) === (Math.min(115 - 65 - 11.5, 38) < 33), 'the edge check is the one for slots');
  j.change('short', (tx) => tx.updateConnection(cid, { slot: 20 })); const bs = build(j.state);
  ok(bs.byId.get(cid + '.plate').holes.every((x) => !x.slot) && bs.problems.some((x) => /stay round/.test(x.text)), 'a slot shorter than the hole is said, not drawn');
}

section('Marks that stay once issued (kept-marks.js)');
{
  const K = await load('kept-marks.js'), Dr = await load('drawings.js'), Is = await load('issues.js');
  const m = new Md.Model(Md.starterState('Kept')), ids = {};
  const beam = (tx, profile, L, y, x = 0) => tx.addMember({ type: 'beam', profile, start: [x, y, 4000], end: [x + L, y, 4000] });
  m.change('set', (tx) => { ids.a = beam(tx, 'W16x26', 6000, 0); ids.b = beam(tx, 'W16x26', 5000, 3000); ids.c = beam(tx, 'W16x26', 5000, 6000); ids.d = beam(tx, 'W16x26', 4000, 9000); });
  const now = (s = m.state) => { const b = build(s), k = Mk.markParts(b, { kept: s.keptMarks }); k.footingMark = Mk.markFootings(s.footings, { kept: s.keptMarks }); return { b, k, of: (id) => k.partMark.get(id) + ' ' + k.asmMark.get(id), all: ['a', 'b', 'c', 'd'].map((q) => k.partMark.get(ids[q])).join() }; };
  const first = now();
  ok(first.all === 'b1,b2,b2,b3', 'to start, by length', first.all);
  m.change('longer', (tx) => { ids.z = beam(tx, 'W16x26', 7000, 12000); });
  ok(now().all === 'b2,b3,b3,b4', 'without kept marks a longer beam moves them all');
  m.undo();
  // issue the sheet of B2 only: its marks are kept, the others still move
  const set = Dr.drawingSet(m.state, first.b, first.k, {}), sh = set.sheets.find((s) => s.id === 'assembly:B2');
  const list = Is.planIssue(set.sheets, [], [sh.id], { date: '2026-12-17', note: 'For approval' }), rec = K.keptFrom(first.k, m.state.footings, [sh]);
  ok(rec.map((r) => r.id).sort().join() === 'asm:B2,part:b2' && rec.every((r) => r.ids.length === 2), 'what a sheet shows is what is kept', rec.map((r) => r.id).join());
  m.change('issue', (tx) => { tx.addIssues(list); tx.keepMarks(rec); });
  m.change('longer', (tx) => { ids.z = beam(tx, 'W16x26', 7000, 12000); });
  ok(now().all === 'b3,b2,b2,b4' && now().k.partMark.get(ids.z) === 'b1', 'b2 stays, the numbers go round it', now().all);
  // keep them all; a new piece then takes a new number, and a number is never given again
  m.change('keep', (tx) => tx.keepMarks(K.keptFrom(now().k, m.state.footings)));
  const was = now().all;
  m.change('shorter', (tx) => { ids.n = beam(tx, 'W12x26', 3000, 15000); ids.same = beam(tx, 'W16x26', 4000, 18000); });
  ok(now().all === was && now().k.partMark.get(ids.n) === 'b5' && now().k.partMark.get(ids.same) === 'b4', 'a new piece is b5, one more like b4 is b4');
  m.change('remove', (tx) => { tx.removeMembers([ids.a]); });
  m.change('another', (tx) => { ids.e = beam(tx, 'W18x35', 6500, 21000); });
  ok(![...now().k.partMark.values()].includes('b3'), 'the mark of a piece that is gone is not given to another');
  // one of two alike changed: it becomes a new piece; both changed the same way: a revision that keeps the mark
  const hole = (id, x) => m.change('hole', (tx) => tx.addHole(id, { face: 'web', x, y: 0, d: 22 }));
  hole(ids.b, 300);
  const one = now();
  ok(one.k.partMark.get(ids.c) === 'b2' && !['b1', 'b2', 'b3', 'b4'].includes(one.k.partMark.get(ids.b)), 'one changed: the other keeps b2, the changed one gets a new mark', one.of(ids.b));
  hole(ids.c, 300);
  const both = now(), sheets = Dr.drawingSet(m.state, both.b, both.k, {}).sheets, st = Is.sheetStatus(sheets, m.state.issues).get('assembly:B2');
  ok(both.of(ids.b) === 'b2 B2' && both.of(ids.c) === 'b2 B2' && st.issued && st.changed && st.rev === 'A', 'both changed: still B2, and its sheet says it changed since rev A', both.of(ids.b));
  ok(both.k.parts.map((p) => p.mark).join() === [...both.k.parts.map((p) => p.mark)].sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).join(), 'the list is in the order of the marks');
  const used = both.k.assemblies.map((a) => a.mark); ok(new Set(used).size === used.length, 'no two pieces share a mark');
  // in the file, in undo, and let go
  const back = Md.readModel(JSON.stringify(m.state));
  ok(JSON.stringify(back.state.keptMarks) === JSON.stringify(m.state.keptMarks) && now(back.state).all === now().all, 'kept marks survive save and open');
  const bad = Md.readModel(JSON.stringify({ ...m.state, keptMarks: [{ id: 'part:b1', m: 'b2' }, null, { id: 'asm:B9', m: 'B9', s: 'x' }, 7] }));
  ok(!bad.state.keptMarks, 'records that make no sense are dropped');
  m.change('free', (tx) => tx.releaseMarks());
  ok(!m.state.keptMarks && now().k.parts[0].mark === 'b1', 'renumbered afresh'); m.undo(); ok(now().of(ids.b) === 'b2 B2', 'and back with undo');
  // per phase: a second phase does not rename what was kept, and footings are kept too
  const q = new Md.Model(Md.starterState('Phases')); let p1, p2, f1, f2;
  q.change('set', (tx) => { p1 = beam(tx, 'W16x26', 6000, 0); f1 = tx.addFooting({ at: [0, 0], L: 2000, B: 2000 }); });
  const v = (s) => { const b = build(s), k = Mk.markParts(b, { perPhase: true, kept: s.keptMarks }); k.footingMark = Mk.markFootings(s.footings, { perPhase: true, kept: s.keptMarks }); return k; };
  q.change('keep', (tx) => tx.keepMarks(K.keptFrom(v(q.state), q.state.footings)));
  q.change('two', (tx) => { p2 = beam(tx, 'W16x26', 6000, 3000); tx.addPhase('2'); tx.setPhaseOf([{ kind: 'member', id: p2 }], 2); f2 = tx.addFooting({ at: [3000, 0], L: 2500, B: 2000 }); });
  const k2 = v(q.state);
  ok(k2.partMark.get(p1) === 'b1' && k2.partMark.get(p2) === '2-b1' && k2.footingMark.get(f1) === 'F1' && k2.footingMark.get(f1) !== k2.footingMark.get(f2), 'a second phase: b1 stays b1, the new one is 2-b1', [...k2.partMark.values(), ...k2.footingMark.values()].join());
}

// ---------------------------------------------------------------------------
section('NC files of custom sections');
{
  const Nc = await load('nc1.js'), m = new Md.Model(Md.starterState('Custom')), id = [];
  m.change('set', (tx) => { for (const c of [{ kind: 'C', name: 'C 6x2x1/8', d: 152.4, bf: 50.8, tw: 3.2, tf: 3.2 }, { kind: 'I', name: 'I custom', d: 200, bf: 100, tw: 6, tf: 9, r: 0 }, { kind: 'L', name: 'L custom', b: 60, t: 6 }, { kind: 'RHS', name: 'Box 4x6', h: 152.4, b: 101.6, t: 3.2 }]) { tx.addProfile(c); id.push(tx.addMember({ type: 'beam', profile: c.name, start: [0, id.length * 500, 0], end: [3000, id.length * 500, 0] })); } });
  const b = build(m.state);
  ok(id.every((i) => { const p = b.byId.get(i), t = Nc.writeNc1(p, { mark: 'x' }); return !/NaN|undefined/.test(t) && Nc.readNc1(t).blocks.length > 0; }), 'each kind writes a file, a channel without a fillet too');
}

section('Clipboard: copy, paste, marks, undo, tampered clipboards');
{
  const Cb = await load('clipboard.js');
  const marksOf = (st) => Mk.markParts(build(st)).parts.map((p) => p.mark + ':' + p.count).join(' ');
  const m = sampleModel();
  const s = m.state;
  const all = [...s.members.map((x) => ({ kind: 'member', id: x.id })), ...s.connections.map((c) => ({ kind: 'conn', id: c.id })), ...s.footings.map((f) => ({ kind: 'footing', id: f.id }))];
  ok(Cb.copyClip(s, []) === null && Cb.copyClip(s, [{ kind: 'conn', id: s.connections[0].id }]) === null, 'nothing, or a connection without its members: nothing to copy');
  const beam = s.members.find((x) => x.type === 'beam');
  m.change('Hole + cope', (tx) => { tx.addHole(beam.id, { face: 'web', x: 300, y: 40, d: 22 }); tx.addCut(beam.id, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40 }); });
  const one = Cb.copyClip(s, [{ kind: 'member', id: beam.id }]);
  ok(one.counts.members === 1 && one.counts.connections === 0 && one.counts.leftOut === 2, 'one beam: copied; its two end plates left out (the columns were not copied) and counted');
  ok(one.clip.format === 'detailcraft-clip' && one.clip.version === 1 && one.clip.base.join() === beam.start.join(), 'clip carries format, version and the base point (lowest corner)');
  ok(one.clip.members[0].holes.length === 1 && one.clip.members[0].cuts.length === 1, 'the beam\'s holes and copes come along');
  const whole = Cb.copyClip(s, all);
  ok(whole.counts.members === 11 && whole.counts.connections === 14 && whole.counts.footings === 7 && whole.counts.leftOut === 0, 'everything: 11 members, 14 connections, 7 footings');
  ok(Cb.copyClip(s, all, { connections: false }).counts.connections === 0, 'connections off: members only');
  const before = marksOf(s);
  const wire = JSON.stringify(whole.clip);
  const back = Cb.readClip(wire);
  ok(back.members.length === 11 && back.connections.length === 14 && back.footings.length === 7 && !back.warnings.length, 'stored as JSON and read back (as untrusted) unchanged in count, no warnings');
  const steps = m.undoStack.length;
  const r1 = m.change('Paste in place', (tx) => Cb.pasteInto(tx, back, [0, 0, 0]));
  ok(m.undoStack.length === steps + 1 && r1.refs.length === 32, 'paste in place: one undo step, 32 new things');
  const allIds = [...s.members, ...s.connections, ...s.footings].map((x) => x.id);
  ok(new Set(allIds).size === allIds.length && allIds.length === 64, 'every id unique after the paste (64)');
  ok(r1.refs.filter((x) => x.kind === 'conn').every((x) => { const c = m.connection(x.id); return r1.refs.some((y) => y.id === c.column) && (c.type !== 'endplate' || r1.refs.some((y) => y.id === c.beam)); }), 'pasted connections point at the pasted members, not the originals');
  ok(marksOf(m.state) === before.replace(/:(\d+)/g, (_, n) => ':' + 2 * n), 'marks numbered again from the model: identical copies share their part mark, every count doubles (' + marksOf(m.state) + ')');
  ok(build(m.state).problems.filter((p) => p.twice).map((p) => p.ref).join() === r1.refs.filter((x) => x.kind !== 'conn').map((x) => x.id).join(), 'all 11 members and 7 footings pasted in place are found on their originals');
  m.undo();
  ok(marksOf(m.state) === before && m.state.members.length === 11 && m.state.connections.length === 14, 'one undo takes the whole paste away');
  m.redo(); m.undo();
  // paste with an offset: points moved, marks for a changed piece renumbered
  const r2 = m.change('Paste', (tx) => Cb.pasteInto(tx, Cb.readClip(JSON.stringify(one.clip)), [0, 0, -4000]));
  const nb = m.member(r2.refs[0].id);
  ok(nb.start.join() === '0,0,0' && nb.end.join() === '6000,0,0' && nb.holes.length === 1 && nb.cuts.length === 1 && nb.holes[0].id !== beam.holes[0].id, 'paste with offset (0, 0, -4000): the beam lands 4 m lower with its own hole and cope (new ids)');
  const mk = Mk.markParts(build(m.state));
  ok(mk.partMark.get(nb.id) && mk.partMark.get(nb.id) !== mk.partMark.get(beam.id) && new Set(mk.parts.map((p) => p.mark)).size === mk.parts.length, 'a pasted beam without end plates is a different piece: its own mark (' + mk.partMark.get(nb.id) + '), marks stay unique');
  m.undo();
  // footing offset and ghost lines
  const fc = Cb.copyClip(s, [{ kind: 'footing', id: s.footings[0].id }]);
  const r3 = m.change('Paste', (tx) => Cb.pasteInto(tx, Cb.readClip(JSON.stringify(fc.clip)), [500, 250, -100]));
  const nf = m.footing(r3.refs[0].id);
  ok(nf.x === s.footings[0].x + 500 && nf.y === s.footings[0].y + 250 && nf.top === s.footings[0].top - 100 && nf.mat.barX === s.footings[0].mat.barX, 'footing pasted with its offset and bottom mat');
  m.undo();
  ok(Cb.clipSegments(back).length === 11 + 7 * 4, 'ghost: one line per member, four per footing outline');
  // custom profiles travel with the members; the model's own of that name wins
  const m3 = new Md.Model(Md.starterState('C'));
  m3.change('P', (tx) => { tx.addProfile({ name: 'MY-I', kind: 'I', d: 300, bf: 150, tw: 8, tf: 12, r: 10 }); tx.addMember({ type: 'beam', profile: 'MY-I', start: [0, 0, 4000], end: [6000, 0, 4000] }); });
  const cc = Cb.copyClip(m3.state, [{ kind: 'member', id: m3.state.members[0].id }]);
  ok(cc.clip.profiles.length === 1 && cc.clip.profiles[0].name === 'MY-I', 'a custom profile is copied with the member that uses it');
  const m4 = new Md.Model(Md.starterState('D'));
  const r4 = m4.change('Paste', (tx) => Cb.pasteInto(tx, Cb.readClip(JSON.stringify(cc.clip)), [0, 0, 0]));
  ok(m4.state.profiles.length === 1 && m4.state.members[0].profile === 'MY-I' && r4.profilesKept === 0, 'pasted into another model: the profile is added there');
  ok(m3.change('Again', (tx) => Cb.pasteInto(tx, Cb.readClip(JSON.stringify(cc.clip)), [0, 7000, 0])).profilesKept === 1 && m3.state.profiles.length === 1, 'pasted where the name exists: kept, not doubled');
  // tampered or foreign clipboards are refused plainly; bad parts inside are dropped like a bad file's
  ok(throws(() => Cb.readClip('not json'), /does not hold DetailCraft/), 'not JSON → refused');
  ok(throws(() => Cb.readClip({ format: 'modelcraft-clip', version: 1 }), /does not hold DetailCraft/), 'another app\'s clipboard → refused');
  ok(throws(() => Cb.readClip({ format: 'detailcraft-clip', version: 9, base: [0, 0, 0], members: [] }), /newer DetailCraft/), 'a newer clipboard version → refused');
  ok(throws(() => Cb.readClip({ format: 'detailcraft-clip', version: 1, base: [0, 'x', 0], members: [] }), /base point/), 'a bad base point → refused');
  ok(throws(() => Cb.readClip({ format: 'detailcraft-clip', version: 1, base: [0, 0, 0], members: { length: 1 } }), /damaged/), 'members not a list → refused');
  ok(throws(() => Cb.readClip({ format: 'detailcraft-clip', version: 1, base: [0, 0, 0], members: new Array(20001).fill(0) }), /too many/), 'too many members → refused before reading them');
  ok(throws(() => Cb.readClip({ format: 'detailcraft-clip', version: 1, base: [0, 0, 0], members: [{ id: 'm1', type: 'beam', profile: '<script>', start: [0, 0, 0], end: [1000, 0, 0] }] }), /empty/), 'only an unknown profile inside → nothing left → refused');
  const t = JSON.parse(wire);
  t.members[0].name = 'Evil\u0000 <b>';
  t.members[1].start = [0, 0, 'x'];
  t.connections.push({ id: 'j999', type: 'endplate', beam: 'nope', column: 'nope', end: 'start' });
  t.footings[0].L = -5;
  t.from = 'Model\u0007 <i>';
  const tc = Cb.readClip(JSON.stringify(t));
  ok(tc.members.length === 10 && tc.members[0].name === 'Evil <b>' && tc.footings.length === 6 && tc.warnings.length >= 3 && tc.from === 'Model <i>', 'a tampered clipboard: bad member, bad footing and stray connection dropped with warnings, control characters stripped');
  ok(tc.connections.every((c) => tc.members.some((x) => x.id === c.column)), '… and no connection left pointing at a dropped member');
  const steps2 = m.undoStack.length, json2 = JSON.stringify(m.state);
  ok(throws(() => m.change('Paste', (tx) => Cb.pasteInto(tx, back, [0, NaN, 0])), /offset/) && JSON.stringify(m.state) === json2 && m.undoStack.length === steps2, 'a bad offset throws and changes nothing');
}

// ---------------------------------------------------------------------------
section('Move, rotate, mirror a selection; one property on many members; window selection (D1)');
{
  const Tf = await load('transform.js');
  const Ws = await load('winsel.js');
  const refsOf = (st) => [...st.members.map((x) => ({ kind: 'member', id: x.id })), ...st.footings.map((f) => ({ kind: 'footing', id: f.id }))];
  const marksOf = (st) => Mk.markParts(build(st)).parts.map((p) => p.profile + ' ' + p.length.toFixed(3) + ' ×' + p.count).sort().join(' | ');
  const boltHeads = (st) => build(st).bolts.map((b) => b.head);
  const sameSet = (a, b, tol = 1e-6) => a.length === b.length && a.every((p) => b.some((q) => G.dist(p, q) <= tol));
  const before = marksOf(sample.state), heads0 = boltHeads(sample.state);
  for (const [label, xf] of [['move (1000, −2500, 300)', Tf.moveXf(1000, -2500, 300)], ['rotate 90° about B/2', Tf.rotateXf([6000, 7000], 90)], ['rotate 37° about (1234, −50)', Tf.rotateXf([1234, -50], 37)], ['mirror in grid line 3 (x = 12000)', Tf.mirrorXf([12000, 0], [12000, 1])], ['mirror in a 30° plan line', Tf.mirrorXf([500, 200], [500 + Math.cos(Math.PI / 6), 200 + Math.sin(Math.PI / 6)])]]) {
    const m = sampleModel();
    const steps = m.undoStack.length;
    const r = m.change('Transform', (tx) => Tf.transformRefs(tx, m.state, refsOf(m.state), xf));
    const b2 = build(m.state);
    ok(r.members === 11 && r.footings === 7 && r.connections === 0 && m.undoStack.length === steps + 1, label + ': 11 members and 7 footings in one undo step, no connection split');
    ok(b2.problems.length === 0, label + ': the whole frame still builds without problems (every end plate and base plate fits)', JSON.stringify(b2.problems.slice(0, 2)));
    ok(marksOf(m.state) === before, label + ': same parts (profile, cut length, count)');
    ok(sameSet(boltHeads(m.state), heads0.map((p) => Tf.applyPt(xf, p)), 1e-4), label + ': every bolt and anchor rod lands where the transform sends it (64 + 24)');
    m.undo();
    ok(marksOf(m.state) === before && sameSet(boltHeads(m.state), heads0), label + ': one undo puts it all back');
  }
  // a mirror gives the mirror image: every section kind, sloped, turned, offset
  const mx = Tf.mirrorXf([1000, -300], [1000 + 0.6, -300 + 0.8]);
  const custom = [{ name: 'MY-C', kind: 'C', d: 250, bf: 80, tw: 8, tf: 11 }];
  for (const [name, type, pos] of [['W16x26', 'beam', 'top'], ['C10x15.3', 'beam', 'top'], ['L4x4x3/8', 'brace', 'middle'], ['L4x4x3/8', 'brace', 'top'], ['UEA150x90x10.0', 'brace', 'middle'], ['UEA150x90x10.0', 'brace', 'top'], ['L8x4x1/2', 'brace', 'bottom'], ['HSS6x4x1/4', 'brace', 'bottom'], ['HSS6.625x0.280', 'brace', 'middle'], ['PL20x300', 'plate', 'middle'], ['IPE300', 'column', 'middle'], ['MY-C', 'beam', 'bottom']]) {
    const prof = Pr.getProfile(name, custom);
    if (!prof) { ok(false, 'profile ' + name + ' exists'); continue; }
    const m0 = { id: 'm1', type, profile: name, material: 'A36', start: [200, 300, 1000], end: type === 'column' ? [200, 300, 5000] : [5200, 2100, 2600], rotation: 30, position: pos, name: '', holes: [], cuts: [] };
    const out = Tf.transformMember(m0, mx, prof.kind, prof.kind === 'L' && prof.h !== undefined && prof.h !== prof.b);
    const m1 = { ...m0, ...out };
    if (out.note === 'angle-offset') { const tx = { updateMember: (id, p) => Object.assign(m1, p) }; Tf.transformRefs(tx, { members: [m0], footings: [], connections: [], profiles: custom }, [{ kind: 'member', id: 'm1' }], mx); }
    const img = Tf.worldSection(m0, prof, 700).map((p) => Tf.applyPt(mx, p));
    const got = Tf.worldSection(m1, prof, out.turned ? Math.hypot(...m0.end.map((v, i) => v - m0.start[i])) - 700 : 700);   // an unequal angle runs the other way
    ok(sameSet(got, img, 1e-6), 'mirror of ' + name + ' (' + type + ', ' + pos + ', turned 30°) is its mirror image, section for section');
  }
  // holes and copes follow a mirror
  {
    const m = new Md.Model(Md.starterState('H'));
    const id = m.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }));
    const cid = m.change('C', (tx) => tx.addMember({ type: 'beam', profile: 'C10x15.3', start: [0, 3000, 4000], end: [6000, 3000, 4000], position: 'top' }));
    m.change('Holes', (tx) => { tx.addHole(id, { face: 'top', x: 500, y: 40, d: 22 }); tx.addHole(id, { face: 'web', x: 900, y: 60, d: 18 }); tx.addHole(cid, { face: 'top', x: 400, y: 10, d: 14 }); tx.addHole(cid, { face: 'web', x: 800, y: -30, d: 14 }); tx.addCut(cid, { kind: 'cope', end: 'start', side: 'top', length: 80, depth: 30 }); });
    const holeWorld = (st) => build(st).parts.flatMap((p) => p.holes.map((h) => {
      const pr = p.profile;
      if (h.face === 'web') return G.toWorld(p.frame, h.x, pr.kind === 'C' ? -pr.bf / 2 + pr.tw / 2 : 0, h.y, p.voff);
      const s = h.face === 'top' ? 1 : -1;
      return G.toWorld(p.frame, h.x, h.y, s * (pr.depth / 2 - pr.tf / 2), p.voff);
    }));
    const w0 = holeWorld(m.state);
    const xf = Tf.mirrorXf([3000, 0], [3000, 1]);
    m.change('Mirror', (tx) => Tf.transformRefs(tx, m.state, refsOf(m.state), xf));
    ok(sameSet(holeWorld(m.state), w0.map((p) => Tf.applyPt(xf, p)), 1e-6), 'mirror: flange and web holes of a W and a channel land on the mirror image of where they were');
    const c = m.member(cid);
    ok(c.position === 'bottom' && c.cuts[0].side === 'bottom' && c.holes.find((h) => h.face === 'bottom'), 'mirrored channel: turned over about u — position, cope and flange hole swap top and bottom');
    const xf2 = Tf.mirrorXf([0, 1500], [1, 1500]);
    m.undo();
    m.change('Mirror', (tx) => Tf.transformRefs(tx, m.state, refsOf(m.state), xf2));
    ok(sameSet(holeWorld(m.state), w0.map((p) => Tf.applyPt(xf2, p)), 1e-6), 'mirror across the beams (y = 1500): holes still on the image');
  }
  // columns turn with a rotation; footings turn and mirror
  {
    const m = new Md.Model(Md.starterState('R'));
    const id = m.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000], rotation: 0 }));
    const fid = m.change('F', (tx) => tx.addFooting({ x: 6000, y: 0, top: 0, L: 2400, B: 1600, H: 600, rotation: 10 }));
    m.change('Rotate', (tx) => Tf.transformRefs(tx, m.state, refsOf(m.state), Tf.rotateXf([0, 0], 90)));
    const c = m.member(id), f = m.footing(fid);
    ok(near(c.start[0], 0, 1e-9) && near(c.start[1], 6000, 1e-9) && c.rotation === 90, 'a column rotated 90° about the origin moves to (0, 6000) and turns 90° with it', c.rotation + '');
    ok(near(f.x, 0, 1e-9) && near(f.y, 6000, 1e-9) && f.rotation === 100, 'its footing moves and turns 10° → 100°');
    m.change('Mirror', (tx) => Tf.transformRefs(tx, m.state, refsOf(m.state), Tf.mirrorXf([0, 0], [1, 1])));
    ok(m.footing(fid).rotation === 350 && near(m.footing(fid).x, 6000, 1e-9), 'footing mirrored in the 45° line: 2 × 45 − 100 = −10 → 350°');
    ok(Tf.ghostLines(m.state, refsOf(m.state), [6000, 0, 0]).length === 1 + 4, 'ghost: a line per member, four per footing');
    ok(Tf.selectionCenter(m.state, refsOf(m.state)).join() === '6000,0,0', 'selection center (plan middle, lowest z)');
  }
  // moving part of a joint is counted
  {
    const m = sampleModel();
    const beam = m.state.members.find((x) => x.type === 'beam');
    const r = m.change('Move', (tx) => Tf.transformRefs(tx, m.state, [{ kind: 'member', id: beam.id }], Tf.moveXf(0, 0, -500)));
    ok(r.connections === 2 && r.notes[0]?.key === 'xf.note.split' && build(m.state).problems.length === 0, 'one beam moved 500 mm down its columns: its 2 end plates are counted as joining moved and staying members, and still build (they follow the beam)');
    m.undo();
    m.change('Move', (tx) => Tf.transformRefs(tx, m.state, [{ kind: 'member', id: beam.id }], Tf.moveXf(0, 800, 0)));
    ok(build(m.state).problems.filter((x) => /not on the column line/.test(x.text)).length === 2, 'moved sideways off its columns: both end plates say so in Problems');
  }
  ok(throws(() => Tf.moveXf(0, NaN, 0)) && throws(() => Tf.mirrorXf([0, 0], [0, 0])) && throws(() => Tf.rotateXf([0, 0], 'x')), 'a bad offset, a mirror line of no length and a bad angle are refused');
  // dragging (D2): the held part snaps onto grid nodes reachable in the drag's plane, else 10 mm steps
  {
    const proj = (p) => ({ x: p[0] / 10, y: -p[1] / 10, behind: false });           // plan, 1 px = 10 mm
    const nodes = Md.nodes(sample.state).map((n) => n.p);
    const beamEnds = [[0, 0, 4000], [6000, 0, 4000]];
    const a = Tf.snapOffset([5930, 120, 0], beamEnds, nodes, proj, { mask: [1, 1, 0] });
    ok(a.offset.join() === '6000,0,0' && a.node.join() === '6000,0,4000', 'a beam dragged 5930, 120 across Level 2 snaps 6000, 0 onto A/2 (within 18 px)', JSON.stringify(a));
    const b = Tf.snapOffset([2345, 1234, 0], beamEnds, nodes, proj, { mask: [1, 1, 0] });
    ok(b.offset.join() === '2350,1230,0' && b.node === null, 'no node near: 10 mm steps (2350, 1230)', JSON.stringify(b));
    const c = Tf.snapOffset([0, 7020, 0], [[0, 0, 0], [0, 0, 4000]], nodes, proj, { mask: [1, 1, 0] });
    ok(c.offset.join() === '0,7000,0', 'a column dragged across a plan snaps onto B/1 (its own level\'s node, z unchanged)', JSON.stringify(c));
    const d = Tf.snapOffset([0, 7000, 3990], beamEnds, nodes, proj, { mask: [1, 1, 0] });
    ok(d.offset[2] === 0, 'a plan drag never changes z, even with a raw z');
    const side = (p) => ({ x: p[0] / 10, y: -p[2] / 10, behind: false });
    const e = Tf.snapOffset([20, 0, -3980], beamEnds, nodes, side, { mask: [1, 0, 1] });
    ok(e.offset.join() === '0,0,-4000', 'in an elevation a beam dragged down snaps onto Level 1 (x and z only)', JSON.stringify(e));
    const f = Tf.snapOffset([0, 0, 1234], beamEnds, nodes, side, { mask: [0, 0, 1] });
    ok(f.offset.join() === '0,0,1230', 'up-and-down drag: z only, 10 mm steps');
  }
  // one property on many members
  {
    const m = sampleModel();
    m.change('Plate', (tx) => tx.addMember({ type: 'plate', profile: 'PL20x200', start: [0, -1000, 0], end: [1000, -1000, 0] }));
    const ids = m.state.members.map((x) => x.id);
    const p0 = Tf.manyPatchable(m.state, ids);
    ok(p0.profile.varies && p0.profile.applies === 11 && p0.profile.skipped === 1 && p0.material.varies && p0.plateT.value === 20 && p0.plateT.applies === 1, 'many: profile varies over 11 (the plate skipped), material varies, plate thickness 20');
    const steps = m.undoStack.length;
    const r = m.change('Material', (tx) => Tf.applyToMany(tx, m.state, ids, 'material', 'S355'));
    ok(r.changed === 12 && m.undoStack.length === steps + 1 && m.state.members.every((x) => x.material === 'S355'), 'material S355 on all 12 in one undo step');
    const beams = m.state.members.filter((x) => x.type === 'beam').map((x) => x.id);
    m.change('Profile', (tx) => Tf.applyToMany(tx, m.state, [...beams, ids[11]], 'profile', 'W18x35'));
    ok(m.state.members.filter((x) => x.type === 'beam').every((x) => x.profile === 'W18x35') && m.state.members[11].profile === 'PL20x200', 'profile W18x35 on the beams; the plate keeps its plate size');
    m.change('T', (tx) => Tf.applyToMany(tx, m.state, [ids[11]], 'plateT', 25));
    ok(m.state.members[11].profile === 'PL25x200', 'plate thickness 25 → PL25x200');
    const json = JSON.stringify(m.state);
    ok(throws(() => m.change('Bad', (tx) => Tf.applyToMany(tx, m.state, ids, 'profile', 'NOPE'))) && JSON.stringify(m.state) === json, 'an unknown profile on many: refused, nothing changed');
    ok(Tf.manyPatchable(m.state, beams).profile.value === 'W18x35' && !Tf.manyPatchable(m.state, beams).profile.varies, 'shared value shown when all agree');
  }
  // window and crossing selection
  {
    const S = sample.state;
    const items = Ws.selectionItems(S, built);
    ok(items.length === 11 + 14 + 7, 'selection items: 11 members, 14 connections, 7 footings');
    const top = (p) => ({ x: p[0] / 10, y: -p[1] / 10, behind: false });           // plan, 1 px = 10 mm
    const all = Ws.windowSelect(items, top, Ws.rectPath({ x: -200, y: -1000 }, { x: 2000, y: 200 }), 'window');
    ok(all.length === 32, 'a window round everything selects all 32', String(all.length));
    const planL1 = [{ n: [0, 0, -1], d: 1500 }];
    const l1 = Ws.windowSelect(items, top, Ws.rectPath({ x: -200, y: -1000 }, { x: 2000, y: 200 }), 'window', planL1);
    ok(!l1.some((r) => r.kind === 'member' && S.members.find((x) => x.id === r.id).type === 'beam') && l1.filter((r) => r.kind === 'member').length === 7, 'Level 1 plan (cut at 1.5 m): beams above are not picked; 6 columns and the brace are');
    // around column A/1 only (footing 2 m wide: a 1 m window misses it in window mode, touches it in crossing)
    const win = Ws.windowSelect(items, top, Ws.rectPath({ x: -30, y: -30 }, { x: 30, y: 30 }), 'window');
    const col = S.members.find((x) => x.type === 'column' && x.start[0] === 0 && x.start[1] === 0);
    ok(win.some((r) => r.id === col.id) && !win.some((r) => r.kind === 'footing') && !win.some((r) => r.kind === 'member' && r.id !== col.id), 'a 600 mm window round A/1: the column (and its base plate) — not the 2 m footing, not the beams running out of it', JSON.stringify(win));
    const cross = Ws.windowSelect(items, top, Ws.rectPath({ x: 30, y: -30 }, { x: -30, y: 30 }), 'crossing');
    ok(cross.some((r) => r.kind === 'footing') && cross.filter((r) => r.kind === 'member').length >= 3, 'the same box as crossing also takes the footing, the beam, and the brace touching it', String(cross.length));
    const elev = [{ n: [0, -1, 0], d: 1000 }, { n: [0, 1, 0], d: 1000 }];
    const front = (p) => ({ x: p[0] / 10, y: -p[2] / 10, behind: false });
    const ea = Ws.windowSelect(items, front, Ws.rectPath({ x: -200, y: -800 }, { x: 2000, y: 200 }), 'window', elev);
    ok(ea.filter((r) => r.kind === 'member').length === 6 && ea.every((r) => r.kind !== 'member' || S.members.find((x) => x.id === r.id).start[1] === 0), 'elevation on grid A (±1 m): only grid A\'s 3 columns, 2 beams and the brace', String(ea.length));
    ok(Ws.clipSeg([0, 0, 0], [0, 0, 4000], planL1).map((p) => p[2]).join() === '0,1500' && Ws.clipSeg([0, 0, 2000], [0, 0, 4000], planL1) === null, 'clipSeg keeps the part below the plan cut');
  }
}

// ---------------------------------------------------------------------------
section('Assembly marks: a welded part turned another way');
{
  // two W16x26 beams, each with one part welded on by `put`: do they share an assembly mark?
  const same = (one, two, { twoBack = false } = {}) => {
    const m = new Md.Model(Md.starterState('Turned')), beams = [];
    m.change('Two beams', (tx) => [one, two].forEach((o, k) => {
      const back = k === 1 && twoBack, L = 6000, y = k * 3000;
      const W = (p) => (back ? [L - p[0], y - p[1], p[2]] : [p[0], y + p[1], p[2]]);   // the second beam drawn from its other end, with all on it
      const beam = tx.addMember({ type: 'beam', profile: 'W16x26', start: W([0, 0, 4000]), end: W([L, 0, 4000]) });
      const id = tx.addMember({ type: o.type || 'plate', profile: o.p, start: W(o.s), end: W(o.e), rotation: o.r || 0, position: 'middle' });
      for (const h of o.h || []) tx.addHole(id, { face: 'plate', ...h });
      tx.setAttach([id], beam, 6);
      beams.push(beam);
    }));
    const b = build(m.state), mk = Mk.markParts(b), [p1, p2] = beams.map((id) => b.parts.find((x) => x.attachTo === id));
    if (mk.partMark.get(p1.id) !== mk.partMark.get(p2.id)) throw new Error('the two welded parts must share a part mark for this check');
    return mk.asmMark.get(beams[0]) === mk.asmMark.get(beams[1]);
  };
  const z = 3900, u = 70;
  const clip = (r, rev = false) => ({ type: 'beam', p: 'L3x3x1/4', s: [rev ? 1300 : 1000, u, z], e: [rev ? 1000 : 1300, u, z], r });
  const flat = { p: 'PL10x150', s: [1000, 10, z], e: [1300, 10, z], r: 90 }, flatBack = { ...flat, s: flat.e, e: flat.s };
  const hole = [{ x: 50, y: 0, d: 22 }];
  ok([90, 180, 270].every((r) => !same(clip(0), clip(r))), 'a clip angle with its legs turned another way: another assembly mark');
  ok(!same(flat, { p: 'PL10x150', s: [1150, 10, z - 150], e: [1150, 10, z + 150], r: 90 }), 'a 150 x 300 plate standing up or lying along the beam: two marks');
  ok(!same({ ...flat, h: hole }, { ...flatBack, h: hole }), 'a plate with its hole at the other end: two marks');
  // the same steel, however it was drawn: still one mark
  ok(same(clip(0), clip(0)) && same(flat, flat) && same({ ...flat, h: hole }, { ...flat, h: hole }), 'the same part the same way: one mark');
  ok(same(flat, flatBack) && same({ ...flat, h: hole }, { ...flatBack, h: [{ x: 250, y: 0, d: 22 }] }), 'a plate drawn from its other end: one mark');
  ok([clip(0), clip(90), flat, { ...flat, h: hole }].every((o) => same(o, o, { twoBack: true })), 'the whole beam drawn from its other end: one mark');
  ok([90, 180, 270].some((r) => same(clip(0), clip(r, true))), 'an equal-leg angle drawn from its other end: one mark');
  const sq = { p: 'PL10x150', s: [1075, 10, z], e: [1225, 10, z], r: 90 }, sqUp = { ...sq, s: [1150, 10, z - 75], e: [1150, 10, z + 75] }, mid = [{ x: 75, y: 0, d: 22 }], off = [{ x: 40, y: 0, d: 22 }];
  ok(same(sq, sqUp) && same({ ...sq, h: mid }, { ...sqUp, h: mid }) && !same({ ...sq, h: off }, { ...sqUp, h: off }), 'a square plate turned a quarter: one mark, unless its hole moves');
  const bar = (p, r) => ({ type: 'beam', p, s: [1000, 100, z], e: [1300, 100, z], r });
  ok(same(bar('HSS4X4X1/4', 0), bar('HSS4X4X1/4', 90)) && !same(bar('HSS6X4X1/4', 0), bar('HSS6X4X1/4', 90)) && same(bar('Pipe4STD', 0), bar('Pipe4STD', 37)), 'a square tube turned a quarter and a pipe turned at all: one mark; a 6 x 4 tube: two');
}

// ---------------------------------------------------------------------------
section('Phases: model, file version 2, marks numbered per phase (D13)');
{
  const Cb = await load('clipboard.js');
  // a version 1 file opens: every part in phase 1
  const v1 = JSON.parse(sampleModel().toJSON());
  v1.version = 1; delete v1.phases; delete v1.numbering;
  for (const m of v1.members) delete m.phase;
  for (const f of v1.footings) delete f.phase;
  const r1 = Md.readModel(JSON.stringify(v1));
  ok(!r1.warnings.length && r1.state.version === 2 && JSON.stringify(r1.state.phases) === '[{"n":1,"name":""}]' && r1.state.members.every((m) => m.phase === 1) && r1.state.footings.every((f) => f.phase === 1) && r1.state.numbering.perPhase === true, 'a version 1 file opens with every part in phase 1, saved again as version 2');
  // phases in the edit path
  const m = sampleModel();
  const rowA = m.state.members.filter((x) => x.start[1] === 0 && x.end[1] === 0).map((x) => ({ kind: 'member', id: x.id }));
  const footA = m.state.footings.filter((f) => f.y === 0).map((f) => ({ kind: 'footing', id: f.id }));
  const n2 = m.change('Add phase', (tx) => tx.addPhase('Erection 2'));
  ok(n2 === 2 && m.state.phases.length === 2 && m.state.phases[1].name === 'Erection 2', 'addPhase → phase 2 with its name');
  m.change('Phase', (tx) => tx.setPhaseOf([...rowA, ...footA], 2));
  ok(rowA.length === 6 && m.state.members.filter((x) => x.phase === 2).length === 6 && m.state.footings.filter((f) => f.phase === 2).length === 3, 'grid A (3 columns, 2 beams, the brace) and its 3 footings put in phase 2 in one step');
  ok(throws(() => m.change('Remove', (tx) => tx.removePhase(2)), /still has 9 parts/), 'a phase with parts cannot be removed (says how many)');
  ok(throws(() => m.change('X', (tx) => tx.setPhaseOf(rowA, 0)), /whole number/) && throws(() => m.change('X', (tx) => tx.updateMember(rowA[0].id, { phase: 'x' })), /whole number/), 'phase 0 or not a number refused');
  const b2 = build(m.state);
  const plateOf = (beamId) => b2.parts.find((p) => p.attachTo === beamId);
  const beamA = m.state.members.find((x) => x.type === 'beam' && x.start[1] === 0);
  ok(plateOf(beamA.id).phase === 2 && b2.bolts.filter((b) => b.phase === 2).length === 32 + 12, 'end plates, base plates and bolts take their main member\'s phase (32 bolts + 12 rods in phase 2)');
  const mk = Mk.markParts(b2, { perPhase: true });
  ok(mk.phased && mk.parts.every((p) => new RegExp('^' + p.phase + '-').test(p.mark)), 'per phase: every mark starts with its phase (' + mk.parts.map((p) => p.mark + '×' + p.count).join(' ') + ')');
  const beamB = m.state.members.find((x) => x.type === 'beam' && x.start[1] === 7000);
  ok(mk.partMark.get(beamA.id) === '2-b1' && mk.partMark.get(beamB.id) === '1-b1' && mk.asmMark.get(beamA.id) === '2-B1', 'identical beams in phases 1 and 2: 1-b1 and 2-b1 (assemblies 1-B1, 2-B1), each phase numbered from 1');
  ok(mk.parts.filter((p) => p.phase === 2).reduce((t, p) => t + p.count, 0) === 6 + 4 + 3, 'phase 2 holds 6 members, 4 end plates and 3 base plates');
  const sched2 = Rb.bendingSchedule(m.state.footings);
  const ifcText = writeIfc(m.state, b2, Object.assign(mk, { footingMark: Mk.markFootings(m.state.footings, { perPhase: true }) }), sched2, {});
  ok((ifcText.match(/IFCPROPERTYSINGLEVALUE\('Phase',\$,IFCINTEGER\(2\),\$\)/g) || []).length === 13 && /IFCPROPERTYSINGLEVALUE\('PartMark',\$,IFCLABEL\('2-b1'\),\$\)/.test(ifcText), 'IFC: each part\'s DetailCraft property set carries Phase (13 parts in phase 2) and its per-phase mark');
  const flat = Mk.markParts(b2, { perPhase: false });
  ok(!flat.phased && flat.partMark.get(beamA.id) === flat.partMark.get(beamB.id) && flat.partMark.get(beamA.id) === 'b1', 'numbering per phase off: identical beams share b1 again, no prefix');
  const single = Mk.markParts(built, { perPhase: true });
  ok(!single.phased && single.parts.map((p) => p.mark).join() === Mk.markParts(built).parts.map((p) => p.mark).join(), 'one phase in use: marks exactly as before');
  const fm = Mk.markFootings(m.state.footings, { perPhase: true });
  ok(fm.get(footA[0].id) === '2-F1' && [...fm.values()].filter((v) => v.startsWith('1-')).length === 4, 'footing marks per phase: 2-F1 …, 1-F1 …');
  // round trip and tampered phases
  const back = Md.readModel(m.toJSON());
  const phaseView = (st) => JSON.stringify([st.phases, st.numbering, st.members.map((x) => x.id + ':' + x.phase), st.footings.map((x) => x.id + ':' + x.phase)]);
  ok(!back.warnings.length && phaseView(back.state) === phaseView(m.state), 'phases, names, numbering and every part\'s phase survive save → open');
  const t = JSON.parse(m.toJSON());
  t.phases = [{ n: 'x' }, { n: 1, name: 'A\u0000<b>' }, { n: 1, name: 'dup' }];
  t.members[0].phase = 7; t.members[1].phase = -3;
  const tr2 = Md.readModel(JSON.stringify(t)).state;
  ok(tr2.phases.map((p) => p.n).join() === '1,2,7' && tr2.phases[0].name === 'A<b>' && tr2.members[1].phase === 1, 'a tampered phase list: bad numbers and repeats dropped, phases members name added (2, 7), a bad member phase → 1');
  // a part pasted into a model without its phase brings the phase along
  const c = Cb.copyClip(m.state, rowA.slice(0, 1));
  const m3 = new Md.Model(Md.starterState('P'));
  m3.change('Paste', (tx) => Cb.pasteInto(tx, Cb.readClip(JSON.stringify(c.clip)), [0, 0, 0]));
  ok(m3.state.members[0].phase === 2 && m3.state.phases.map((p) => p.n).join() === '1,2', 'pasted into a model with phase 1 only: the part keeps phase 2 and the phase is added');
  // last phase, rename
  const m4 = new Md.Model(Md.starterState('Q'));
  ok(throws(() => m4.change('R', (tx) => tx.removePhase(1)), /at least one phase/), 'the last phase cannot be removed');
  m4.change('N', (tx) => tx.renamePhase(1, ' Ground floor '));
  ok(m4.state.phases[0].name === 'Ground floor', 'rename trims the name');
}

// ---------------------------------------------------------------------------
section('Material and weight report per phase: CSV and PDF (D14)');
{
  const Rp = await load('report.js');
  const { textWidth } = await load('pdf.js');
  const m = sampleModel();
  m.change('Phase', (tx) => { tx.addPhase('Erection 2'); tx.setPhaseOf([...m.state.members.filter((x) => x.start[1] === 0 && x.end[1] === 0).map((x) => ({ kind: 'member', id: x.id })), ...m.state.footings.filter((f) => f.y === 0).map((f) => ({ kind: 'footing', id: f.id }))], 2); });
  const b = build(m.state), mk = Mk.markParts(b, { perPhase: true }), sch = Rb.bendingSchedule(m.state.footings);
  const rep = Rp.phaseReport(m.state, b, mk, sch);
  ok(rep.phases.length === 2 && near(rep.totals.weight, b.parts.reduce((t, p) => t + p.weight, 0), 1e-6) && rep.totals.parts === 25, 'two phases; all 25 parts and the whole steel weight are in the report');
  ok(near(rep.phases[0].totals.weight + rep.phases[1].totals.weight, rep.totals.weight, 1e-9) && rep.phases[1].totals.parts === 13, 'phase totals add up; phase 2 has 13 parts (6 members, 4 end plates, 3 base plates)');
  ok(rep.phases.every((p) => p.totals.bolts === 44) && near(rep.totals.rebar, sch.rows.reduce((t, r) => t + r.totalWeight, 0), 1e-6), 'bolts and rods: 32 + 12 in each phase; rebar of both phases = the bending schedule\'s total');
  // paint areas against hand formulas (outside perimeter × cut length)
  const W16 = Pr.getProfile('W16x26'), PL = Pr.getProfile('PL20x180'), HS = Pr.getProfile('HSS4x4x1/4');
  const iPerim = (q) => 2 * q.bf + 2 * (q.bf - q.tw) + 2 * (q.d - 2 * q.tf) + 4 * q.tf - 4 * (2 * q.r - Math.PI * q.r / 2);
  const rhsPerim = (q) => 2 * (q.h + q.b) - 8 * q.ro + 2 * Math.PI * q.ro;
  ok(Math.abs(W16.perimeter / iPerim(W16) - 1) < 0.002 && near(PL.perimeter, 2 * (20 + 180), 1e-9) && Math.abs(HS.perimeter / rhsPerim(HS) - 1) < 0.003, 'section perimeters: W16x26 ' + W16.perimeter.toFixed(1) + ' mm (hand ' + iPerim(W16).toFixed(1) + '), PL20x180 400, HSS4x4x1/4 ' + HS.perimeter.toFixed(1) + ' (hand ' + rhsPerim(HS).toFixed(1) + ')');
  const beamRow = rep.phases[0].rows.find((r) => r.mark === '1-b1');
  ok(beamRow && near(beamRow.paint, 2 * W16.perimeter * beamRow.length / 1e6, 1e-9), 'paint of 1-b1 × 2 = 2 × perimeter × ' + Math.round(beamRow.length) + ' mm = ' + beamRow.paint.toFixed(2) + ' m²');
  // CSV read back
  const csv = Rp.reportCsv(rep);
  const rows = Csv.parseCsv(csv);
  const sumRow = rows.findIndex((r) => r[0] === 'Phase' && r[1] === 'Parts');
  ok(sumRow > 0 && rows[sumRow + 1][0] === 'Phase 1' && rows[sumRow + 2][0] === 'Phase 2: Erection 2' && rows[sumRow + 3][0] === 'Total' && rows[sumRow + 3][1] === '25', 'CSV: summary by phase (Phase 1, Phase 2: Erection 2, Total 25 parts)');
  ok(near(Number(rows[sumRow + 3][2]), Math.round(rep.totals.weight * 10) / 10, 1e-9) && rows.some((r) => r[0] === '2-br1' && r[2] === 'HSS4x4x1/4'), 'CSV: total kg as reported; phase 2 lists 2-br1 HSS4x4x1/4');
  // PDF
  const tb = (it) => { const w = textWidth(it.s, it.h, it.bold), dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0; return { x0: it.x + dx, x1: it.x + dx + w, y0: it.y - 0.2 * it.h, y1: it.y + 0.8 * it.h }; };
  const fine = (pg) => pg.items.filter((i) => i.k === 'text').every((i) => { const b2 = tb(i); return b2.x0 >= 10 && b2.x1 <= pg.w - 10 && b2.y0 >= 10 && b2.y1 <= pg.h - 10; }) && (() => { const bs = pg.items.filter((i) => i.k === 'text').map(tb); for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (bs[i].x0 < bs[j].x1 - 0.3 && bs[j].x0 < bs[i].x1 - 0.3 && bs[i].y0 < bs[j].y1 - 0.3 && bs[j].y0 < bs[i].y1 - 0.3) return false; return true; })();
  const pages = Rp.reportSheets(rep, { paper: 'A4', model: m.state.name, date: '2026-10-13' });
  ok(pages.length >= 1 && pages.every(fine), 'PDF pages (A4): every word inside the frame, none overlapping (' + pages.length + ' page(s))');
  const { bytes } = await toPdf(pages, { title: 'Report' });
  const f = path.join(OUT, 'report.pdf');
  fs.writeFileSync(f, bytes);
  const txt = tool('pdftotext', f, ['-layout']);
  if (txt === null) console.log('  (pdftotext not installed: report PDF text not checked)');
  else ok(/Material and weight report/.test(txt) && /Phase 2: Erection 2/.test(txt) && /2-br1/.test(txt) && /Page 1 of/.test(txt), 'pdftotext finds the title, Phase 2: Erection 2, 2-br1 and the page numbers');
  // a big model runs over pages: headings carried over
  const big = sampleModel();
  const all = big.state.members.map((x) => ({ kind: 'member', id: x.id }));
  const Cb = await load('clipboard.js');
  const clip = Cb.readClip(JSON.stringify(Cb.copyClip(big.state, all).clip));
  for (let i = 1; i <= 12; i++) big.change('Paste', (tx) => { const r = Cb.pasteInto(tx, clip, [0, 20000 * i, 0]); tx.setPhaseOf(r.refs.filter((x) => x.kind !== 'conn'), i + 1); });
  const bb = build(big.state), bm = Mk.markParts(bb, { perPhase: true });
  const brep = Rp.phaseReport(big.state, bb, bm, Rb.bendingSchedule(big.state.footings));
  const bp = Rp.reportSheets(brep, { paper: 'A4' });
  const btxt = bp.flatMap((p) => p.items.filter((i) => i.k === 'text').map((i) => i.s));
  ok(bp.length > 2 && bp.every(fine) && btxt.includes('Page ' + bp.length + ' of ' + bp.length), '13 phases on A4: ' + bp.length + ' pages, numbered, nothing outside or overlapping');
}

// ---------------------------------------------------------------------------
section('Clash check, intended connection overlaps left out (D15)');
{
  const Cl = await load('clash.js');
  const Cb = await load('clipboard.js');
  const typeOf = (st, r) => r.kind === 'member' ? st.members.find((x) => x.id === r.id).type : r.kind;
  const m = sampleModel();
  const r = Cl.clashCheck(m.state, build(m.state));
  const pairsOf = (res, st) => res.clashes.map((c) => [typeOf(st, c.a), typeOf(st, c.b)].sort().join('×')).sort();
  ok(r.clashes.length === 6 && r.clashes.every((c) => typeOf(m.state, c.a) === 'brace' || typeOf(m.state, c.b) === 'brace'), 'sample: 6 clashes, every one the brace (it has no gusset: it runs into both columns, a base plate, an end plate, a beam and a footing)', pairsOf(r, m.state).join(' '));
  ok(!r.clashes.some((c) => typeOf(m.state, c.a) !== 'brace' && typeOf(m.state, c.b) !== 'brace'), 'no clash reported between end plates, beams, columns, base plates and footings: the connections mean those to meet');
  const brace = m.state.members.find((x) => x.type === 'brace');
  m.change('Del', (tx) => tx.removeMembers([brace.id]));
  ok(Cl.clashCheck(m.state, build(m.state)).clashes.length === 0, 'without the brace: no clashes');
  // a beam into a column with no connection: a clash; with end plates: none
  const m2 = new Md.Model(Md.starterState('C'));
  const col = m2.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }));
  const col2 = m2.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000] }));
  const beam = m2.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }));
  const r2 = Cl.clashCheck(m2.state, build(m2.state));
  ok(r2.clashes.length === 2 && r2.clashes.every((c) => [c.a.id, c.b.id].includes(beam)) && r2.clashes[0].depth > 5, 'a beam run into two columns with no connection: 2 clashes (overlap up to ' + r2.clashes[0].depth + ' mm)');
  m2.change('EP', (tx) => { tx.addConnection({ type: 'endplate', beam, end: 'start', column: col }); tx.addConnection({ type: 'endplate', beam, end: 'end', column: col2 }); });
  ok(Cl.clashCheck(m2.state, build(m2.state)).clashes.length === 0, 'with end plates at both ends: none (the beam is cut back; plate on flange only touches)');
  // a copy pasted in place sits in its original
  const m3 = new Md.Model(Md.starterState('D'));
  m3.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }));
  const cl = Cb.readClip(JSON.stringify(Cb.copyClip(m3.state, [{ kind: 'member', id: m3.state.members[0].id }]).clip));
  m3.change('P', (tx) => Cb.pasteInto(tx, cl, [0, 0, 0]));
  const r3 = Cl.clashCheck(m3.state, build(m3.state));
  ok(r3.clashes.length === 1 && r3.clashes[0].depth >= Pr.getProfile('W16x26').tf / 2 - 0.1, 'a beam pasted in place on itself: 1 clash');
  m3.undo();
  m3.change('P', (tx) => Cb.pasteInto(tx, cl, [0, 0, -Pr.getProfile('W16x26').d]));
  ok(Cl.clashCheck(m3.state, build(m3.state)).clashes.length === 0, 'the same beam one depth lower: flange on flange only touches — no clash');
  m3.undo();
  m3.change('P', (tx) => Cb.pasteInto(tx, cl, [0, 0, -Pr.getProfile('W16x26').d + 3]));
  ok(Cl.clashCheck(m3.state, build(m3.state)).clashes.length === 1 && Cl.clashCheck(m3.state, build(m3.state), { tol: 5 }).clashes.length === 0, '3 mm into it: a clash at 1 mm tolerance, none at 5 mm');
  // concrete: a column pushed into its footing
  const m4 = new Md.Model(Md.starterState('F'));
  m4.change('C', (tx) => { tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 500 }); });
  ok(Cl.clashCheck(m4.state, build(m4.state)).clashes.length === 0, 'a column standing on its footing: touching, no clash');
  m4.change('Sink', (tx) => tx.updateMember(m4.state.members[0].id, { start: [0, 0, -100] }));
  const r4 = Cl.clashCheck(m4.state, build(m4.state));
  ok(r4.clashes.length === 1 && r4.clashes[0].kind === 'concrete' && r4.clashes[0].depth >= 50, 'sunk 100 mm into it: a concrete clash (' + r4.clashes[0]?.depth + ' mm)');
  // phases: a hidden phase is not checked
  const m5 = sampleModel();
  m5.change('P', (tx) => { tx.addPhase(); tx.setPhaseOf([{ kind: 'member', id: m5.state.members.find((x) => x.type === 'brace').id }], 2); });
  ok(Cl.clashCheck(m5.state, build(m5.state), { phases: new Set([1]) }).clashes.length === 0 && Cl.clashCheck(m5.state, build(m5.state), { phases: new Set([1, 2]) }).clashes.length === 6, 'checking phase 1 only leaves the brace (phase 2) out');
  // the separating-axis test itself
  const box = (c, h, deg = 0) => { const a = deg * Math.PI / 180; return { c, ax: [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], h }; };
  ok(Cl.obbOverlap(box([0, 0, 0], [1, 1, 1]), box([1.9, 0, 0], [1, 1, 1])) && !Cl.obbOverlap(box([0, 0, 0], [1, 1, 1]), box([2.1, 0, 0], [1, 1, 1])) && !Cl.obbOverlap(box([0, 0, 0], [1, 1, 1]), box([2.3, 2.3, 0], [1, 1, 1], 45)) && Cl.obbOverlap(box([0, 0, 0], [1, 1, 1]), box([2.3, 0, 0], [1, 1, 1], 45)), 'oriented boxes: apart, touching and turned 45° told apart correctly');
  // speed: 13 copies of the frame
  const big = sampleModel();
  const clip = Cb.readClip(JSON.stringify(Cb.copyClip(big.state, [...big.state.members.map((x) => ({ kind: 'member', id: x.id })), ...big.state.footings.map((f) => ({ kind: 'footing', id: f.id }))]).clip));
  for (let i = 1; i <= 12; i++) big.change('P', (tx) => Cb.pasteInto(tx, clip, [0, 20000 * i, 0]));
  const rb = Cl.clashCheck(big.state, build(big.state));
  ok(rb.clashes.length === 13 * 6 && rb.ms < 5000, '13 frames (' + rb.checked + ' solids): 78 clashes (6 per brace) in ' + rb.ms + ' ms');
}

// ---------------------------------------------------------------------------
section('KISS export for fabrication software (D16)');
{
  const K = await load('kiss.js');
  const mk = Mk.markParts(built);
  const date = new Date(2026, 9, 13, 9, 5, 7);
  const r = K.kissFile(sample.state, built, mk, { date });
  const { records, problems } = K.readKiss(r.text);
  ok(!problems.length, 'KISS 1.1 read back by a strict reader: every field within the standard\'s lengths, no line over 254, required D fields there', problems.slice(0, 3).join(' | '));
  ok(records[0].join() === 'KISS,1.1,DetailCraft' && records[1].join() === 'H,SAMPLEFR,Sample frame,,10/13/26,09:05:07,F,Final Bill', 'identification line, then the H header: job # (8 DOS characters), name, mm/dd/yy, hh:mm:ss, Metric F (all AISC shapes), Final Bill');
  ok(/\r\n$/.test(r.text) && r.text.split('\r\n').every((l) => !/[^\x20-\x7e]/.test(l)), 'plain ASCII, CRLF lines');
  const D = records.filter((f) => f[0] === 'D'), M = records.filter((f) => f[0] === 'M');
  const steel = D.filter((f) => f[1] !== 'BOLTS');
  // quantities: main parts = assembly count; attached parts = per assembly × assemblies; together = every part
  const qtyByMark = {};
  for (const f of steel) qtyByMark[f[4]] = (qtyByMark[f[4]] || 0) + Number(f[5]);
  ok(Object.entries(qtyByMark).every(([mark, n]) => mk.parts.find((p) => p.mark === mark).count === n) && steel.reduce((t, f) => t + Number(f[5]), 0) === 25, 'part quantities are totals (8 end plates p1 across 4 B1s, 6 base plates p2 across C1 and C2): 25 parts, each mark\'s count as in the BOM');
  ok(M.length === mk.assemblies.length && M.every((f) => mk.assemblies.find((a) => a.mark === f[1]).count === Number(f[2])), 'one M line per assembly mark with its quantity');
  const order = records.map((f) => f[0]).join('');
  ok(/^KISSHDWMS/.test(order.replace('KISS', 'KISS')) && records.findIndex((f) => f[0] === 'M' && f[1] === 'B1') > records.findIndex((f) => f[0] === 'D' && f[3] === 'B1'), 'W and M lines follow the first D line of their drawing / assembly');
  const seqOk = mk.assemblies.every((a) => { const i = records.findIndex((f) => f[0] === 'M' && f[1] === a.mark); let n = 0; for (let k = i + 1; k < records.length && records[k][0] !== 'D'; k++) if (records[k][0] === 'S') n += Number(records[k][2]); return n === a.count; });
  ok(seqOk, 'S lines (the phases) add up to each assembly\'s quantity, as v1.1 requires');
  const b1 = steel.find((f) => f[4] === 'b1'), p1 = steel.find((f) => f[4] === 'p1');
  ok(b1[6] === 'W' && b1[7] === '16X26' && b1[8] === 'A992' && Number(b1[9]) === Math.round(built.parts.find((p) => p.type === 'beam').length * 100) / 100 && near(Number(b1[14]), 218.6 * 2.20462262185, 0.2), 'b1: W 16X26 A992, cut length in mm with two decimals, weight in lb (imperial file)');
  ok(p1[6] === 'PL' && p1[7] === '13/16X7-1/16' && near(Number(p1[16]), 180 * 398.78 / 1e6 * 10.7639, 0.02), 'p1 (PL20x180) under imperial: 13/16 X 7-1/16 in (nearest 1/16), net area in sq ft');
  const br = steel.find((f) => f[4] === 'br1');
  ok(br[6] === 'HSS' && br[7] === '4X4X.250' && br[8] === 'A500-C', 'br1: HSS 4X4X.250 (wall in decimals, as the standard shows), grade A500 Gr C cut to 8 as A500-C');
  const lab = records.filter((f) => f[0] === 'L');
  ok(lab.some((f) => f.join() === 'L,Holes,16,22.00,16.26,Round') && lab.some((f) => f[1] === 'Weld' && f[2] === '2' && f[5] === 'Fillet'), 'labor: the middle column\'s 16 holes Ø22 through its 16.26 flange; B1\'s two end plate welds as Weld × 2');
  const bolts = D.filter((f) => f[1] === 'BOLTS');
  ok(bolts.length === 2 && bolts.some((f) => f[6] === 'AB' && f[5] === '24') && bolts.some((f) => f[6] === 'HS' && f[5] === '64' && f[8] === 'A325'), 'loose fasteners: 24 anchor rods (AB) and 64 bolts (HS, A325) on drawing BOLTS, assembly FIELD');
  // metric: EN shapes, phases as sequences, weights in kg
  const m = sampleModel();
  m.change('EN', (tx) => { for (const x of m.state.members) if (x.type === 'beam') tx.updateMember(x.id, { profile: 'IPE300' }); tx.addPhase(); tx.setPhaseOf([{ kind: 'member', id: m.state.members.find((x) => x.type === 'brace').id }], 2); });
  const b2 = build(m.state), mk2 = Mk.markParts(b2, { perPhase: false });
  const r2 = K.kissFile(m.state, b2, mk2, { date });
  const R2 = K.readKiss(r2.text).records;
  ok(r2.metric && R2[1][6] === 'T' && R2.some((f) => f[0] === 'D' && f[6] === 'W' && f[7] === 'IPE300') && R2.some((f) => f[0] === 'D' && f[7] === '20X180') && R2.some((f) => f[0] === 'S' && f[1] === '2'), 'an EN beam makes the file metric: Metric T, W IPE300, plates 20X180 in mm, the brace in sequence 2');
  ok(near(Number(R2.find((f) => f[0] === 'D' && f[4] === 'br1')[14]), b2.parts.find((p) => p.type === 'brace').weight, 0.006), 'metric weights in kg (br1 ' + b2.parts.find((p) => p.type === 'brace').weight.toFixed(2) + ')');
  ok(K.inchFraction(12.375) === '12-3/8' && K.inchFraction(0.5) === '1/2' && K.inchFraction(3) === '3' && K.inchFraction(0.03) === '0', 'inch fractions to 1/16');
  const evil = sampleModel('Job, "X"\nY');
  ok(!K.readKiss(K.kissFile(evil.state, build(evil.state), Mk.markParts(build(evil.state)), { date }).text).problems.length, 'a model name with commas, quotes and a line break still makes a clean file (commas become spaces)');
  fs.writeFileSync(path.join(OUT, 'sample.kss'), r.text);
}

// ---------------------------------------------------------------------------
section('Drawing issue log: revisions, revision table, needs re-issue (D17)');
{
  const Is = await load('issues.js');
  const K = await load('kiss.js');
  ok(Is.nextRev('') === 'A' && Is.nextRev('A') === 'B' && Is.nextRev('H') === 'J' && Is.nextRev('N') === 'P' && Is.nextRev('Z') === 'AA' && Is.nextRev('AZ') === 'BA', 'revision letters A, B … skipping I and O; after Z: AA; after AZ: BA');
  const m = sampleModel();
  const mkOf = (st) => { const b = build(st); const k = Mk.markParts(b); k.footingMark = Mk.markFootings(st.footings); return [b, k]; };
  const setOf = (date = '2026-10-13') => { const [b, k] = mkOf(m.state); return Dw.drawingSet(m.state, b, k, { date }); };
  const s1 = setOf();
  ok(s1.sheets.every((sh) => /^[0-9A-F]{8}$/.test(sh.hash)) && setOf('2027-01-01').sheets.every((sh, i) => sh.hash === s1.sheets[i].hash), 'every sheet has a content hash; another date (title block only) does not change it');
  const st0 = Is.sheetStatus(s1.sheets, m.state.issues);
  ok([...st0.values()].every((x) => !x.issued && x.changed), 'nothing issued yet: every sheet is to be issued');
  const steps = m.undoStack.length;
  m.change('Issue', (tx) => tx.addIssues(Is.planIssue(s1.sheets, m.state.issues, s1.sheets.map((x) => x.id), { date: '2026-10-13', note: 'Issued for approval' })));
  const s2 = setOf();
  const st1 = Is.sheetStatus(s2.sheets, m.state.issues);
  ok(m.undoStack.length === steps + 1 && m.state.issues.length === 13 && [...st1.values()].every((x) => x.issued && x.rev === 'A' && !x.changed), 'Issue all: 13 sheets at rev A in one undo step, all current');
  ok(s2.sheets.every((sh, i) => sh.hash === s1.sheets[i].hash), 'issuing (title block rev, revision table) does not itself change any content hash');
  const b1 = s2.sheets.find((x) => x.id === 'assembly:B1');
  const words = b1.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(words.includes('A-B1  rev A') && words.includes('Rev') && words.includes('Issued for approval'), 'B1\'s title block says "A-B1  rev A", its revision table lists rev A and the note');
  ok(Is.planIssue(s2.sheets, m.state.issues, ['assembly:B1'], { date: 'x' }).length === 0, 'an unchanged issued sheet is not issued again');
  // a hole in one beam: its assembly sheet (and only drawings that show it) need re-issue
  const beam = m.state.members.find((x) => x.type === 'beam');
  m.change('Hole', (tx) => tx.addHole(beam.id, { face: 'web', x: 900, y: 60, d: 22 }));
  const s3 = setOf();
  const st3 = Is.sheetStatus(s3.sheets, m.state.issues);
  const changed = s3.sheets.filter((sh) => st3.get(sh.id).changed).map((sh) => sh.number);
  ok(changed.length >= 1 && !changed.includes('A-C1') && !changed.includes('A-C2') && s3.sheets.some((sh) => st3.get(sh.id).changed && sh.kind === 'assembly'), 'a hole added to one beam: its new assembly drawing needs issuing; the column drawings stay current (' + changed.join(', ') + ')');
  m.change('Re', (tx) => tx.addIssues(Is.planIssue(s3.sheets, m.state.issues, s3.sheets.filter((sh) => st3.get(sh.id).changed).map((sh) => sh.id), { date: '2026-10-14', note: 'Hole added' })));
  const st4 = Is.sheetStatus(setOf().sheets, m.state.issues);
  ok([...st4.values()].every((x) => !x.changed), 'after "issue changed sheets" everything is current again');
  // file round trip and a tampered log
  const back = Md.readModel(m.toJSON()).state;
  ok(JSON.stringify(back.issues) === JSON.stringify(m.state.issues), 'the issue log survives save → open');
  const t = JSON.parse(m.toJSON());
  t.issues.push({ sheet: 'x', number: 'A-1', rev: 'a1', date: 'yesterday', hash: 'zz' }, { sheet: 'y', number: 'A-2', rev: 'b', date: '2026-01-01', hash: 'ABCDEF01', note: 'ok\u0000' });
  const ti = Md.readModel(JSON.stringify(t)).state.issues;
  ok(ti.length === m.state.issues.length + 1 && ti[ti.length - 1].rev === 'B' && ti[ti.length - 1].note === 'ok', 'a tampered log: a bad record dropped, a lower-case rev made upper case, control characters stripped');
  // the KISS file carries the revisions
  const [bk, kk] = mkOf(m.state);
  const kiss = K.readKiss(K.kissFile(m.state, bk, kk, { revs: Is.revsByNumber(m.state.issues), date: new Date(2026, 9, 14) }).text).records;
  ok(kiss.filter((f) => f[0] === 'D' && f[1] === 'A-C1').every((f) => f[2] === 'A') && kiss.some((f) => f[0] === 'W' && f[2] === 'B'), 'KISS: drawing revision field = the latest issue (A-C1 rev A; the re-issued assembly rev B)');
}

// ---------------------------------------------------------------------------
section('Revision clouds round changed parts (D19)');
{
  const Is = await load('issues.js');
  const m = sampleModel();
  const mkOf = (st) => { const b = build(st); const k = Mk.markParts(b); k.footingMark = Mk.markFootings(st.footings); return [b, k]; };
  const setOf = () => { const [b, k] = mkOf(m.state); return Dw.drawingSet(m.state, b, k, { date: '2026-10-13' }); };
  const issue = (set, ids, note) => m.change('Issue', (tx) => tx.addIssues(Is.planIssue(set.sheets, m.state.issues, ids, { date: '2026-10-13', note })));
  const s1 = setOf();
  ok(s1.sheets.every((sh) => sh.clouds.length === 0) && s1.sheets.filter((sh) => sh.kind !== 'anchor').every((sh) => Object.keys(sh.prints).length > 0), 'every sheet knows the parts it draws; nothing issued: no clouds');
  issue(s1, s1.sheets.map((x) => x.id), 'For approval');
  ok(m.state.issues.every((x) => x.parts && Object.values(x.parts).every((v) => /^[0-9A-F]{8}$/.test(v))), 'an issue stores a print of each part on the sheet');
  ok(setOf().sheets.every((sh) => sh.clouds.length === 0), 'rev A (the first issue): no clouds');
  const beam = m.state.members.find((x) => x.type === 'beam');
  m.change('Hole', (tx) => tx.addHole(beam.id, { face: 'web', x: 900, y: 60, d: 22 }));
  const [b2, k2] = mkOf(m.state);
  const bp = b2.parts.find((p) => p.member === beam.id);
  const s2 = setOf();
  const st2 = Is.sheetStatus(s2.sheets, m.state.issues);
  const clouded = s2.sheets.filter((sh) => sh.clouds.length);
  // the hole makes the beam a new assembly, so the other beams' mark goes B1 → B2: on plans and elevations their labels change
  const relabeled = new Set(b2.parts.filter((p) => p.type === 'beam' && p.id !== bp.id).map((p) => 'part:' + p.id));
  ok(clouded.length >= 2 && clouded.every((sh) => st2.get(sh.id).changed && sh.clouds.every((c) => c.key === 'part:' + bp.id || (sh.kind !== 'assembly' && relabeled.has(c.key)))), 'a hole added to one beam: clouds on the changed sheets only, round that beam, and on plans / elevations round the beams whose mark changed (' + clouded.map((sh) => sh.number).join(', ') + ')');
  ok(clouded.filter((sh) => sh.kind === 'assembly').every((sh) => sh.clouds.every((c) => c.key === 'part:' + bp.id)), '… the assembly drawing clouds the beam only (a hole is drawn there; GA sheets draw no holes)');
  ok(clouded.some((sh) => sh.kind === 'assembly') && clouded.some((sh) => sh.kind !== 'assembly'), '… on its assembly drawing and on the GA sheets that show it');
  ok(s2.sheets.filter((sh) => !st2.get(sh.id).changed).every((sh) => sh.clouds.length === 0), 'sheets that did not change carry no cloud');
  const asm = clouded.find((sh) => sh.kind === 'assembly');
  const tri = asm.items.filter((i) => i.k === 'text' && i.s === 'B');
  ok(tri.length === asm.clouds.length, 'each cloud has a revision triangle with the coming revision, B');
  const reg = asm.clouds[0];
  const cloudItem = asm.items.find((i) => i.k === 'path' && i.closed && i.pts.length > 40 && i.pts.every(([x, y]) => x >= reg.x0 - 1.4 && x <= reg.x1 + 1.4 && y >= reg.y0 - 1.4 && y <= reg.y1 + 1.4));
  ok(!!cloudItem && cloudItem.pts.every(([x, y]) => x <= reg.x0 + 1e-6 || x >= reg.x1 - 1e-6 || y <= reg.y0 + 1e-6 || y >= reg.y1 - 1e-6), 'the cloud is a closed scalloped outline whose arcs bulge outward from the box round the part');
  issue(s2, s2.sheets.filter((sh) => st2.get(sh.id).changed).map((sh) => sh.id), 'Hole added');
  const s3 = setOf();
  const st3 = Is.sheetStatus(s3.sheets, m.state.issues);
  ok([...st3.values()].every((x) => !x.changed) && s3.sheets.filter((sh) => sh.clouds.length).map((sh) => sh.id).join() === clouded.map((sh) => sh.id).join(), 'issued as rev B: the clouds stay on rev B, and do not make the sheets need issuing again');
  ok(s3.sheets.find((sh) => sh.id === asm.id).items.some((i) => i.k === 'text' && i.s === 'B'), '… still marked B');
  // the next change clouds only what changed after rev B
  const col = b2.parts.find((p) => p.type === 'column');
  m.change('Hole 2', (tx) => tx.addHole(col.member, { face: 'web', x: 1500, y: 0, d: 22 }));
  const s4 = setOf();
  const c4 = s4.sheets.filter((sh) => sh.clouds.length);
  const st4 = Is.sheetStatus(s4.sheets, m.state.issues);
  ok(c4.filter((sh) => st4.get(sh.id).changed).every((sh) => sh.clouds.every((c) => c.key !== 'part:' + bp.id)) && c4.some((sh) => sh.clouds.some((c) => c.key === 'part:' + col.id)), 'the next change (a hole in a column): changed sheets cloud what changed since their last issue, not the beam');
  ok(s4.sheets.find((sh) => sh.id === asm.id).clouds.every((c) => c.key === 'part:' + bp.id) && !st4.get(asm.id).changed, '… while the beam\'s rev B sheet, unchanged, keeps its rev B cloud');
  const back = Md.readModel(m.toJSON()).state;
  ok(JSON.stringify(back.issues) === JSON.stringify(m.state.issues), 'the prints survive save → open');
  const tj = JSON.parse(m.toJSON());
  tj.issues[0].parts = { 'part:ok': 'ABCDEF01', 'bad key': 'ABCDEF01', 'part:x': 'nothex!!' };
  ok(JSON.stringify(Md.readModel(JSON.stringify(tj)).state.issues[0].parts) === '{"part:ok":"ABCDEF01"}', 'tampered prints: bad keys and values dropped');
}

// ---------------------------------------------------------------------------
section('Column base details: grout gap, stiffeners, shear lug, plate washers (D20)');
{
  const Cn = await load('connections.js');
  const Cl = await load('clash.js');
  ok(Cn.DG1_TABLE_2_3.length === 8 && Cn.dg1Row(19.05).washer === 2 * 25.4 && near(Cn.dg1Row(19.05).hole, (1 + 5 / 16) * 25.4) && Cn.dg1Row(20).rod === 0.875 * 25.4 && Cn.dg1Row(25.4).washerT === 0.375 * 25.4 && Cn.dg1Row(70) === null,
    'AISC DG1 Table 2.3: 3/4 in. rod → 1-5/16 hole, 2 in. washer; an M20 rod takes the 7/8 in. row; 1 in. → 3/8 thick; none past 2-1/2 in.');
  const holes = [[0.75, 1 + 5 / 16], [0.875, 1 + 9 / 16], [1, 1 + 13 / 16], [1.25, 2 + 1 / 16], [1.5, 2 + 5 / 16], [1.75, 2.75], [2, 3.25], [2.5, 3.75]];
  ok(holes.every(([d, h]) => near(Cn.dg1Row(d * 25.4).hole, h * 25.4)), 'AISC DG1 Table 2.3: the hole for every rod, 3-3/4 in. for a 2-1/2 in. rod');
  const m = sampleModel();
  const bp = m.state.connections.find((c) => c.type === 'baseplate');
  const before = build(m.state);
  const nBefore = before.parts.length;
  ok(Object.entries({ grout: 0, stiffeners: 0, lugD: 0, washers: 0 }).every(([k, v]) => bp.params[k] === v), 'all off by default: a model made before D20 builds the same parts');
  m.change('Base', (tx) => tx.updateConnection(bp.id, { grout: 40, stiffeners: 4, stiffT: 12, stiffH: 150, lugD: 120, lugT: 25, lugW: 150, washers: 1, projection: 25 }));
  const b = build(m.state);
  const mine = b.parts.filter((p) => p.conn === bp.id);
  const st = mine.filter((p) => /\.st\d$/.test(p.id)), lug = mine.find((p) => p.id.endsWith('.lug')), ws = mine.filter((p) => /\.w\d$/.test(p.id));
  ok(st.length === 4 && !!lug && ws.length === 4 && b.parts.length === nBefore + 9, '4 stiffeners, a shear lug and 4 plate washers (' + (b.parts.length - nBefore) + ' new parts)');
  const col = b.byId.get(bp.column), plate = b.byId.get(bp.id + '.plate'), P = bp.params;
  const z0 = Math.min(col.start[2], col.end[2]) - P.tp;          // underside of the base plate (the column is set back by tp)
  const zr = (p) => [Math.min(p.start[2], p.end[2]), p];
  ok(st.every((s) => near(s.start[2], z0 + P.tp + 75) && s.profile.b === 150 && s.profile.t === 12 && near(Math.abs(s.frame.v[2]), 0, 1e-9)), 'stiffeners stand on the plate: vertical (thickness horizontal), 150 high, centered 75 above its top');
  const cp = col.profile;
  const lens = st.map((s) => Math.round(s.length)).sort((a, c) => a - c);
  ok(near(lens[0], P.length / 2 - cp.depth / 2, 0.6) && near(lens[1], lens[0]) && near(lens[2], P.width / 2 - cp.tw / 2, 0.6) && near(lens[3], lens[2]), 'two run from the flanges out to the plate ends (' + lens[0] + '), two from the web, between the flanges, out to the plate sides (' + lens[2] + ')');
  ok(near(lug.start[2], z0 - 60) && lug.profile.b === 120 && near(lug.length, 150), 'the shear lug hangs 120 below the plate (centered 60 under it), 150 wide');
  ok(ws.every((w) => w.loose && near(w.start[2], z0 + P.tp + Cn.dg1Row(P.rodD).washerT / 2, 1e-6) && near(w.profile.b, Cn.dg1Row(P.rodD).washer) && w.holes.length === 1), 'washers: loose, sized by DG1 for the rod, on the plate, one hole each');
  const rods = b.bolts.filter((x) => x.conn === bp.id);
  ok(rods.every((r) => near(r.length, P.embed + 40 + P.tp + P.projection)), 'the grout gap makes each rod 40 longer (' + Math.round(rods[0].length) + ')');
  const pr = b.problems.filter((x) => x.ref === bp.id).map((x) => x.text);
  ok(pr.some((x) => /stick out far enough/.test(x)), 'warns: the rods may not stick out enough for washer and nut', pr.join(' | '));
  ok(b.welds.filter((w) => w.conn === bp.id).length === 1 + 4 + 1, 'welds: column base all round, each stiffener, the lug');
  const list = Cl.clashCheck(m.state, b).clashes;
  const brace = m.state.members.find((x) => x.type === 'brace').id;
  ok(!list.some((c) => c.a.id !== brace && c.b.id !== brace), 'no new clashes: stiffeners and washers meet only what they are welded or set on; the lug in the footing is meant (its grout pocket)', JSON.stringify(list.map((c) => [c.a.id, c.b.id])));
  m.change('Lug', (tx) => tx.updateConnection(bp.id, { lugD: 30 }));
  ok(build(m.state).problems.some((x) => x.ref === bp.id && /grout gap/.test(x.text)), 'a lug no deeper than the grout gap is warned about');
  const marks = Mk.markParts(b);
  ok(marks.asmOf.get(lug.id) === col.id && ws.every((w) => marks.asmOf.get(w.id) === col.id), 'the lug, stiffeners and washers belong to the column\'s assembly');
}

// ---------------------------------------------------------------------------
section('Bolted splices with cover plates, beam and column (D21)');
{
  const Cn = await load('connections.js');
  const Cl = await load('clash.js');
  const Cb = await load('clipboard.js');
  const m = new Md.Model(Md.starterState('Sp'));
  const ids = {};
  m.change('Set up', (tx) => {
    ids.a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [3000, 0, 4000] });
    ids.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [6000, 0, 4000], end: [3000, 0, 4000] });   // runs back toward a
    ids.c1 = tx.addMember({ type: 'column', profile: 'W12x50', start: [10000, 0, 0], end: [10000, 0, 3000] });
    ids.c2 = tx.addMember({ type: 'column', profile: 'W12x50', start: [10000, 0, 3000], end: [10000, 0, 7000] });
    ids.x = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 5000, 4000], end: [3000, 5000, 4000] });
    ids.y = tx.addMember({ type: 'beam', profile: 'W12x50', start: [3000, 5000, 4000], end: [6000, 5000, 4000] });
  });
  const found = Cn.findSplices(m.state);
  ok(found.some((f) => f.a === ids.a && f.aEnd === 'end' && f.b === ids.b && f.bEnd === 'end') && found.some((f) => [f.a, f.b].sort().join() === [ids.c1, ids.c2].sort().join()), 'findSplices: the two beams meeting end to end (one reversed) and the two column lifts', JSON.stringify(found));
  m.change('Splices', (tx) => { ids.s = tx.addConnection({ type: 'splice', a: ids.a, aEnd: 'end', b: ids.b }); ids.sc = tx.addConnection({ type: 'splice', a: ids.c1, aEnd: 'end', b: ids.c2 }); ids.sx = tx.addConnection({ type: 'splice', a: ids.x, aEnd: 'end', b: ids.y }); });
  let threw = false; try { m.change('Again', (tx) => tx.addConnection({ type: 'splice', a: ids.b, aEnd: 'end', b: ids.a })); } catch { threw = true; }
  ok(threw, 'a second splice on the same two pieces is refused');
  const b = build(m.state);
  const P = Cn.SPLICE_DEFAULTS;
  const pl = b.parts.filter((x) => x.conn === ids.s);
  ok(pl.map((x) => x.id.split('.')[1]).sort().join() === 'fb,ft,w1,w2', 'beam splice: top and bottom flange plates, two web plates');
  const A = b.byId.get(ids.a), B = b.byId.get(ids.b), W = Pr.getProfile('W16x26');
  ok(near(A.length, 3000 - P.jointGap / 2) && near(B.length, 3000 - P.jointGap / 2), 'each beam cut back by half the 10 mm gap (' + A.length + ', ' + B.length + ')');
  const bolts = b.bolts.filter((x) => x.conn === ids.s);
  ok(bolts.length === 2 * 2 * 3 * 2 + 2 * 2 * 3, '36 bolts: 3 rows × 2 lines × 2 sides on each flange, 3 × 2 × 2 in the web (' + bolts.length + ')');
  const fl = bolts.filter((x) => Math.abs(x.axis[2]) > 0.99), wb = bolts.filter((x) => Math.abs(x.axis[2]) < 0.01);
  ok(fl.every((x) => near(x.grip, W.tf + P.flangeT)) && wb.every((x) => near(x.grip, W.tw + 2 * P.webT)), 'grips: flange + its plate; web + both web plates');
  const gF = W.bf - 80;
  const ah = A.holes.filter((h) => h.face === 'top'), bh = B.holes.filter((h) => h.face === 'top');
  ok(ah.length === 6 && bh.length === 6 && ah.every((h) => near(Math.abs(h.y), gF / 2, 0.01)) && near(Math.max(...ah.map((h) => h.x)), A.length - P.flangeEdge, 0.01), 'a\'s top flange: 6 holes on the gauge lines, the nearest 40 from its cut end');
  ok(near(Math.min(...bh.map((h) => h.x)), B.length - P.flangeEdge - 2 * P.flangePitch, 0.01) && B.holes.filter((h) => h.face === 'bottom').length === 6 && B.holes.filter((h) => h.face === 'web').length === 6, 'b (reversed): its top flange is still "top"; 6 bottom flange and 6 web holes, at its cut end');
  const ft = pl.find((x) => x.id.endsWith('.ft')), w1 = pl.find((x) => x.id.endsWith('.w1'));
  ok(near(ft.length, P.jointGap + 2 * (2 * P.flangeEdge + 2 * P.flangePitch)) && near(ft.profile.b, W.bf) && near(ft.start[2], 4000 + A.voff + W.d / 2 + P.flangeT / 2, 0.01), 'flange plate: 10 + 2 × (2 × 40 + 2 × 75) = 470 long, flange wide, on top of the top flange (top of steel at the reference line)');
  const clear = W.d - 2 * (W.tf + W.r);
  ok(near(w1.profile.b, Math.floor((clear - 20) / 5) * 5) && near(Math.abs(w1.start[1]), W.tw / 2 + P.webT / 2, 0.01) && Math.abs(w1.frame.u[2]) > 0.999, 'web plates: clear web less 20 (' + w1.profile.b + '), against the web, standing upright');
  ok(pl.every((x) => x.holes.length === (x.id.endsWith('.ft') || x.id.endsWith('.fb') ? 12 : 12)), 'each plate has its 12 holes');
  ok(!b.problems.some((x) => x.ref === ids.s), 'no warnings with the defaults on W16x26', b.problems.filter((x) => x.ref === ids.s).map((x) => x.text).join(' | '));
  const col = b.parts.filter((x) => x.conn === ids.sc);
  ok(col.length === 4 && near(b.byId.get(ids.c1).length + b.byId.get(ids.c2).length, 7000 - P.jointGap, 0.01) && col.every((x) => Math.abs(x.frame.x[2]) > 0.999), 'column splice: 4 vertical plates, the two lifts 10 apart');
  ok(b.problems.some((x) => x.ref === ids.sx && x.hard), 'a splice between different sizes is refused (W16x26 to W12x50)');
  {   // a lighter column over a heavier one of the same series: fillers on the lighter one
    const m2 = new Md.Model(Md.starterState('Sp2')), q = {};
    m2.change('set', (tx) => { q.lo = tx.addMember({ type: 'column', profile: 'W14x132', start: [0, 0, 0], end: [0, 0, 4000] }); q.hi = tx.addMember({ type: 'column', profile: 'W14x90', start: [0, 0, 4000], end: [0, 0, 8000] }); q.s = tx.addConnection({ type: 'splice', a: q.lo, aEnd: 'end', b: q.hi }); });
    const b2 = build(m2.state), H = Pr.getProfile('W14x132'), L = Pr.getProfile('W14x90'), mine = b2.parts.filter((x) => x.conn === q.s), txt = b2.problems.filter((x) => x.ref === q.s).map((x) => x.text).join('|');
    const fillers = mine.filter((x) => x.id.split('.')[1].length === 3), ff = fillers.filter((x) => /^f/.test(x.id.split('.')[1])), wf = fillers.filter((x) => /^w/.test(x.id.split('.')[1]));
    ok(!b2.problems.some((x) => x.ref === q.s && x.hard) && ff.length === 2 && wf.length === 2 && fillers.every((x) => x.attachTo === q.hi), 'W14x90 on W14x132: built, two flange fillers and two web fillers, on the lighter column', mine.map((x) => x.id).join());
    ok(ff.every((x) => near(x.profile.t, (H.d - L.d) / 2, 0.06) && near(x.profile.b, Math.min(H.bf, L.bf), 0.06)) && wf.every((x) => near(x.profile.t, (H.tw - L.tw) / 2, 0.06)), 'fillers as thick as half the difference: ' + ff[0].profile.t + ' at the flanges, ' + wf[0].profile.t + ' at the web');
    const cv = b2.byId.get(q.lo).frame.v, fb = b2.bolts.filter((x) => x.conn === q.s && Math.abs(x.axis[0] * cv[0] + x.axis[1] * cv[1] + x.axis[2] * cv[2]) > 0.99), gr = [...new Set(fb.map((x) => Math.round(x.grip * 100) / 100))].sort((x, y) => x - y);
    const want = [H.tf + P.flangeT, L.tf + P.flangeT + ff[0].profile.t].sort((x, y) => x - y); ok(gr.length === 2 && near(gr[0], want[0], 0.02) && near(gr[1], want[1], 0.02), 'flange bolts: the grip of each side, through its filler', gr.join() + ' / ' + want.join());
    ok(/AISC 360 J5\.2/.test(txt) && !Cl.clashCheck(m2.state, b2).clashes.length, 'a filler over 6 mm is warned of (AISC J5.2); no clash', txt);
    const holes = b2.parts.flatMap((x) => x.holes.map((h) => Dw.holeGeom(x, h).c)); ok(b2.bolts.filter((x) => x.conn === q.s).every((x) => holes.filter((h) => { const d = [0, 1, 2].map((i) => h[i] - x.head[i]), s = d.reduce((t, v, i) => t + v * x.axis[i], 0); return s > 0 && s < x.grip && Math.hypot(...d.map((v, i) => v - s * x.axis[i])) < 0.02; }).length >= 2), 'every bolt goes through its plate, filler and the member');
    const k2 = Mk.markParts(b2); ok(k2.asmOf.get(ff[0].id) === q.hi && k2.partMark.get(ff[0].id) === k2.partMark.get(ff[1].id), 'the flange fillers are one piece, in the lighter column\'s assembly');
  }
  const webPitchX = (v, cols) => {   // the beam splice's pitch warnings with the web bolt columns v apart (the model itself is left as it was)
    const st = structuredClone(m.state);
    Object.assign(st.connections.find((c) => c.id === ids.s).params, { webPitchX: v, webCols: cols, grade: '8.8' });   // the EN 1993-1-8 warnings: 8.8 bolts
    return build(st).problems.filter((x) => x.ref === ids.s && /pitch/i.test(x.text)).map((x) => x.text);
  };
  ok(webPitchX(40, 2).length === 1 && /40 mm.*48\.4 mm/.test(webPitchX(40, 2)[0]), 'web bolt columns 40 apart: under 2.2 x the 22 hole = 48.4, warned', webPitchX(40, 2).join(' | '));
  ok(!webPitchX(50, 2).length && !webPitchX(40, 1).length, 'columns 50 apart, or one column only: no warning');
  const mk = Mk.markParts(b);
  ok(pl.every((x) => mk.asmOf.get(x.id) === ids.a), 'the plates ship with the first piece (its assembly)');
  const cl = Cl.clashCheck(m.state, b).clashes.filter((c) => [c.a.id, c.b.id].some((r) => [ids.s, ids.sc, ids.a, ids.b, ids.c1, ids.c2].includes(r)));
  ok(cl.length === 0, 'no clashes between the plates and the pieces they join', JSON.stringify(cl.map((c) => [c.aPart, c.bPart, c.depth])));
  // copy, paste, save, open, delete
  const clip = Cb.copyClip(m.state, [{ kind: 'member', id: ids.a }, { kind: 'member', id: ids.b }], { connections: true });
  ok(clip && clip.clip.connections.length === 1 && clip.clip.connections[0].type === 'splice', 'copying both beams takes their splice');
  const back = Md.readModel(m.toJSON()).state;
  ok(JSON.stringify(back.connections) === JSON.stringify(m.state.connections), 'splices survive save → open');
  m.change('Del', (tx) => tx.removeMembers([ids.b]));
  ok(!m.state.connections.some((c) => c.id === ids.s), 'deleting a piece deletes its splice');
}

// ---------------------------------------------------------------------------
section('Brace gussets: angles and flats bolted, tubes slotted (D22)');
{
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const Cn = await load('connections.js');
  const Cl = await load('clash.js');
  const Dg = await load('drawings.js');
  const m = sampleModel();
  const brace = m.state.members.find((x) => x.type === 'brace');
  const ends = Cn.freeBraceEnds(m.state);
  const cols = m.state.members.filter((x) => x.type === 'column').map((x) => x.id);
  ok(ends.length === 2 && ends.every((j) => cols.includes(j.support)) && ends.find((j) => j.end === 'end').others.length === 2, 'the sample\'s brace lands on a column base and on a column top where two beams meet');
  const before = Cl.clashCheck(m.state, build(m.state)).clashes.length;
  m.change('G', (tx) => { for (const j of ends) tx.addConnection({ type: 'gusset', brace: j.brace, end: j.end, support: j.support }); });
  const b = build(m.state);
  const gs = m.state.connections.filter((c) => c.type === 'gusset');
  const gp = b.parts.filter((x) => gs.some((g) => g.id === x.conn));
  ok(before === 6 && Cl.clashCheck(m.state, b).clashes.length === 0, 'its 6 clashes (no gusset) are gone with gussets at both ends');
  ok(!b.problems.some((x) => gs.some((g) => g.id === x.ref)) && gp.length === 2 && !b.bolts.some((x) => gs.some((g) => g.id === x.conn)) && b.welds.filter((w) => gs.some((g) => g.id === w.conn)).length === 4, 'a tube: slotted over the gusset and welded (no bolts), each gusset welded to its column; no warnings');
  const P = Cn.GUSSET_DEFAULTS, BP = m.state.connections.find((c) => c.type === 'baseplate' && c.column === ends[0].support).params;
  const g0 = gp.find((x) => x.conn === gs.find((g) => g.end === 'start').id), g1 = gp.find((x) => x.conn === gs.find((g) => g.end === 'end').id);
  ok(near(Math.min(g0.start[2], g0.end[2]), BP.tp, 0.01), 'at the column base the gusset sits on the base plate (from z = ' + BP.tp + ')');
  const W16 = Pr.getProfile('W16x26'), top = Math.max(brace.start[2], brace.end[2]);
  ok(Math.max(g1.start[2], g1.end[2]) <= top - W16.d + 0.01, 'at the column top it stays under the beams (top ' + Math.round(Math.max(g1.start[2], g1.end[2])) + ' ≤ ' + Math.round(top - W16.d) + ')');
  ok(gp.every((x) => near(x.start[1], 0, 0.01) && near(x.end[1], 0, 0.01) && near(Math.abs(x.frame.v[1]), 1, 1e-6)), 'both gussets in the brace\'s plane through the column axes (thickness across it)');
  const br = b.byId.get(brace.id);
  ok(br.length < Math.hypot(6000, 4000) - 600, 'the brace is cut back at both ends to clear the columns, the base plate and the beams (' + Math.round(br.length) + ')');
  // an angle brace and a flat bar, bolted
  const mk = (profile, rotation) => {
    const mm = new Md.Model(Md.starterState('G'));
    const ids = {};
    mm.change('Set', (tx) => {
      ids.c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] });
      ids.b = tx.addMember({ type: 'brace', profile, start: [0, 0, 1000], end: [4000, 0, 4000], rotation });
    });
    mm.change('G', (tx) => { ids.g = tx.addConnection({ type: 'gusset', brace: ids.b, end: 'start', support: ids.c }); });
    return { mm, ids, b: build(mm.state) };
  };
  const A = mk('L4X4X3/8', 0);
  const L4 = Pr.getProfile('L4X4X3/8');
  const ab = A.b.byId.get(A.ids.b), ag = A.b.parts.find((x) => x.conn === A.ids.g);
  ok(ab.holes.length === 3 && ab.holes.every((h) => h.face === 'web' && near(h.y, 0, 0.01)) && A.b.bolts.filter((x) => x.conn === A.ids.g).length === 3, 'angle, rotation 0: the leg along v lies in the gusset plane; 3 bolts on the middle of that leg');
  const bl = A.b.bolts.filter((x) => x.conn === A.ids.g);
  ok(bl.every((x) => near(x.grip, L4.t + P.tp)), 'bolt grip = leg + gusset');
  const nP = [0, 1, 0];
  const plane = Math.abs(dot3(sub3(ag.start, ab.start), nP));
  ok(near(plane, L4.b / 2 + P.tp / 2, 0.01), 'the gusset\'s mid-plane is b/2 + t/2 from the brace axis: against the back of the leg (' + plane.toFixed(2) + ')');
  // each bolt goes through the brace hole and the gusset hole (same line along the bolt axis)
  const hb = ab.holes.map((h) => Dg.holeGeom(ab, h).c), hg = ag.holes.map((h) => Dg.holeGeom(ag, h).c);
  ok(hb.every((c) => hg.some((q) => near(Math.hypot(c[0] - q[0], c[2] - q[2]), 0, 0.01))), 'every brace hole lines up with a gusset hole');
  const first = Math.min(...ab.holes.map((h) => h.x));
  ok(near(first, P.braceEdge, 0.01), 'the first bolt is the end distance (40) from the brace\'s cut end');
  ok(Cl.clashCheck(A.mm.state, A.b).clashes.length === 0, 'no clashes');
  const nc = Nc.readNc1(Nc.writeNc1(ab, { order: 'T', mark: 'a1', count: 1 }));
  const bo = nc.blocks.filter((x) => x.type === 'BO').flatMap((x) => x.rows);
  {   // FX: header lines are positional. A blank line is an empty field (drawing or phase left empty), never dropped.
    const L = Nc.writeNc1(ab, { order: 'T', mark: 'a1', count: 1 }).split('\r\n');
    const at = L.findIndex((l) => l === 'ST') + (L[1].startsWith('**') ? 3 : 2);   // the drawing line
    const blanked = L.slice(); blanked[at] = '';
    const rb = Nc.readNc1(blanked.join('\r\n')).header;
    ok(rb.drawing === '' && rb.piece === nc.header.piece && rb.code === nc.header.code && rb.quantity === nc.header.quantity && near(rb.length, nc.header.length, 1e-9)
      && rb.profile === nc.header.profile && near(rb.kgPerM, nc.header.kgPerM, 1e-9), 'NC read: an empty header line is an empty field; the fields after it keep their places');
    ok(Nc.readNc1('\r\n' + L.join('\r\n')).header.code === nc.header.code && Nc.readNc1(L.join('\n')).blocks.at(-1).type === 'EN', 'NC read: a leading blank line and LF line ends still read');
  }
  ok(bo.length === 3 && bo.every((r) => r.face === 'u' && near(r.nums[1], L4.b / 2, 0.01)), 'NC: the angle\'s holes on DSTV face u (its leg along v), y = 50.8 from the heel');
  const A90 = mk('L4X4X3/8', 90);
  ok(A90.b.byId.get(A90.ids.b).holes.every((h) => h.face === 'bottom') && !A90.b.problems.some((x) => x.hard), 'rotation 90: the other leg (along u) is bolted');
  const A45 = mk('L4X4X3/8', 45);
  ok(A45.b.problems.some((x) => x.ref === A45.ids.g && x.hard && /Turn the brace/.test(x.text)), 'rotation 45: refused, no leg lies in the gusset plane');
  const F = mk('PL10x100', 90);
  const fb = F.b.byId.get(F.ids.b), fg = F.b.parts.find((x) => x.conn === F.ids.g);
  ok(fb.holes.length === 3 && fb.holes.every((h) => h.face === 'plate' && near(h.y, 0, 0.01)) && near(Math.abs(dot3(sub3(fg.start, fb.start), nP)), 5 + P.tp / 2, 0.01), 'flat bar (turned 90° so its face lies in the plane): 3 bolts on its center, the gusset against its face');
  const W = mk('W8X31', 0);
  ok(W.b.problems.some((x) => x.ref === W.ids.g && x.hard), 'an I-shape brace is refused');
  // freeBraceEnds / similar / delete
  ok(Cn.freeBraceEnds(m.state).length === 0, 'both ends taken: no free brace ends left');
  m.change('Del', (tx) => tx.removeMembers([brace.id]));
  ok(!m.state.connections.some((c) => c.type === 'gusset'), 'deleting the brace deletes its gussets');
}

// ---------------------------------------------------------------------------
section('Hidden lines on drawings (D12)');
{
  // the clipper on its own: a line through a square is hidden inside it, visible on its edge
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const r = Dw.runsBehind([[-5, 5], [15, 5]], false, [sq]);
  ok(r.length === 3 && !r[0].hidden && r[1].hidden && !r[2].hidden && near(r[1].pts[0][0], 0) && near(r[1].pts[1][0], 10), 'a line through a square: visible, hidden from x 0 to 10, visible');
  ok(Dw.runsBehind([[0, 0], [10, 0]], false, [sq]).every((q) => !q.hidden), 'a line along the square\'s edge stays visible');
  const L = [[0, 0], [10, 0], [10, 3], [3, 3], [3, 10], [0, 10]];
  const r2 = Dw.runsBehind([[5, -2], [5, 12]], false, [L]);
  ok(r2.filter((q) => q.hidden).length === 1 && near(r2.find((q) => q.hidden).pts[0][1], 0) && near(r2.find((q) => q.hidden).pts[1][1], 3), 'a concave (L-shaped) occluder hides only where the line is inside it');
  // on the sample: plans and elevations draw less where parts are behind others; nothing is drawn twice
  const [b, k] = [built, Object.assign(Mk.markParts(built), { footingMark: Mk.markFootings(sample.state.footings) })];
  const len = (sh) => sh.items.filter((i) => i.k === 'path' && !i.dash).reduce((t, i) => t + i.pts.slice(1).reduce((u, p, j) => u + Math.hypot(p[0] - i.pts[j][0], p[1] - i.pts[j][1]), 0), 0);
  const on = Dw.drawingSet(sample.state, b, k, { date: '2026-10-13' }), off = Dw.drawingSet(sample.state, b, k, { date: '2026-10-13', hiddenLines: false });
  const ga = on.sheets.filter((sh) => sh.kind === 'elevation').map((sh, i) => [sh.number, len(sh), len(off.sheets.find((x) => x.id === sh.id))]);
  ok(ga.some(([, a, c]) => a < c - 5) && ga.every(([, a, c]) => a <= c + 1e-6), 'elevations: the beams seen end-on behind the columns lose their hidden outline (' + ga.map(([n, a, c]) => n + ' ' + Math.round(c - a) + ' mm less').join(', ') + ')');
}
  // assembly drawings: a plate wholly behind the main part's web is drawn dashed where the part covers it
  {
    const mc = new Md.Model(Md.starterState('HLR'));
    let col, bp;
    mc.change('c', (tx) => { col = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); bp = tx.addConnection({ type: 'baseplate', column: col }); });
    mc.change('s', (tx) => tx.updateConnection(bp, { stiffeners: 4 }));
    const bc = build(mc.state), kc = Object.assign(Mk.markParts(bc), { footingMark: new Map() });
    const sheetOf = (hl) => Dw.drawingSet(mc.state, bc, kc, { date: '2026-10-13', hiddenLines: hl }).sheets.find((sh) => sh.kind === 'assembly');
    const dashed = (sh) => sh.items.filter((i) => i.k === 'path' && i.dash && i.dash[0] === 1.5 && i.dash[1] === 1).length;
    const a1 = sheetOf(true), a0 = sheetOf(false);
    ok(dashed(a1) > dashed(a0), 'column base with 4 stiffeners: the one behind the web is dashed in the front view (' + (dashed(a1) - dashed(a0)) + ' dashed runs more)');
  }

// ---------------------------------------------------------------------------
section('Marks on crowded plans: clear of the steel and of each other, with a leader where there is no room');
{
  const { textWidth } = await load('pdf.js');
  const plan = (add) => {
    const m = new Md.Model(Md.starterState('Crowded')); m.change('Add', add);
    const b = build(m.state), k = Mk.markParts(b); k.footingMark = Mk.markFootings(m.state.footings);
    return { b, k, sh: Dw.drawingSet(m.state, b, k, { date: '2026-10-13' }).sheets.find((x) => x.kind === 'plan') };
  };
  const marksOf = (sh) => sh.items.filter((i) => i.k === 'text' && / (W8x13|HSS4x4x1\/4)$/.test(i.s));
  const boxOf = (i) => { const w = textWidth(i.s, i.h), x0 = i.align === 'center' ? i.x - w / 2 : i.align === 'right' ? i.x - w : i.x; return { x0, x1: x0 + w, y0: i.y, y1: i.y + 0.72 * i.h }; };
  const overlaps = (list) => { const q = list.filter((i) => !i.rot).map(boxOf); let n = 0; for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) if (q[i].x0 < q[j].x1 && q[j].x0 < q[i].x1 && q[i].y0 < q[j].y1 && q[j].y0 < q[i].y1) n++; return n; };
  // the edges of beams along x are level lines: one between a level mark's foot and head cuts it
  const cut = (sh) => marksOf(sh).map(boxOf).filter((b) => sh.items.some((i) => i.k === 'path' && i.pts.some((p, j) => { const q = i.pts[(j + 1) % i.pts.length]; return Math.abs(p[1] - q[1]) < 1e-6 && p[1] > b.y0 && p[1] < b.y1 && Math.min(p[0], q[0]) < b.x1 && Math.max(p[0], q[0]) > b.x0; }))).length;
  const dots = (sh) => sh.items.filter((i) => i.k === 'circle' && i.fill);
  const row = (n, step, L) => (tx) => { for (let i = 0; i < n; i++) tx.addMember({ type: 'beam', profile: 'W8x13', start: [500, 600 + i * step, 4000], end: [500 + L + i, 600 + i * step, 4000] }); };
  const a = plan(row(10, 260, 1800)).sh;
  ok(marksOf(a).length === 10 && overlaps(marksOf(a)) === 0 && cut(a) === 0 && dots(a).length === 0, 'beams 260 apart at ' + a.scale + ': each mark fits between its beam and the next, no edge through it, no leader');
  const r = plan(row(14, 120, 1000)), c = r.sh, n = Number(c.scale.slice(2));
  ok(marksOf(c).length === 14 && new Set(marksOf(c).map((i) => i.s)).size === 14 && overlaps(marksOf(c)) === 0 && cut(c) === 0, 'beams 120 apart: 14 marks, none on another or on an edge');
  const lead = dots(c).map((d) => ({ d, line: c.items.find((i) => i.k === 'path' && i.pts.length === 2 && i.pts[0][0] === d.c[0] && i.pts[0][1] === d.c[1]) }));
  const ys = r.b.parts.map((p) => p.start[1]), y0 = Math.min(...dots(c).map((d) => d.c[1])), base = ys.map((y) => y / n);
  ok(lead.length > 0 && lead.every((q) => q.line && Math.hypot(q.line.pts[1][0] - q.d.c[0], q.line.pts[1][1] - q.d.c[1]) <= 40 + 1e-6), lead.length + ' of them stand off with a leader, 40 mm at most');
  ok(lead.every((q) => base.some((y) => base.some((z) => Math.abs((q.d.c[1] - y0) - (y - z)) < 1e-6))) && new Set(lead.map((q) => Math.round(q.d.c[1] * 1000))).size === lead.length, 'each leader starts on a beam of its own');
  // two braces that cross: a leader never starts where it could mean either
  const x = plan((tx) => { row(12, 120, 1000)(tx); tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [500, 600, 4000], end: [1500, 1900, 4000] }); tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [500, 1900, 4000], end: [1500, 600, 4000] }); }).sh;
  ok(marksOf(x).length === 14 && overlaps(marksOf(x)) === 0, 'with two crossing braces on top: every mark still there, none on another');
}

// ---------------------------------------------------------------------------
section('Anchor bolt plan with rod schedule (D18)');
{
  const mkOf = (st) => { const b = build(st); const k = Mk.markParts(b); k.footingMark = Mk.markFootings(st.footings); return [b, k]; };
  const m = sampleModel();
  let [b, k] = mkOf(m.state);
  const sh = Dw.drawingSet(m.state, b, k, { date: '2026-10-13' }).sheets.find((x) => x.kind === 'anchor');
  ok(sh && sh.number === 'GA-08' && sh.title === 'Anchor bolt plan', 'the anchor bolt plan is GA-08, after the plans and elevations');
  const rodsOnSheet = sh.items.filter((i) => i.k === 'circle' && near(i.r, Math.max(0.4, 10 / Number(sh.scale.slice(2))), 1e-6)).length;
  ok(rodsOnSheet === 24, 'all 24 anchor rods drawn in the plan at their diameter (' + rodsOnSheet + ')');
  ok(JSON.stringify(sh.rods.rows) === JSON.stringify([['Mark', 'Qty', 'Dia', 'Length', 'Projection', 'Embedment', 'Grade'], ['R1', '24', '20', '575', '100', '450', 'F1554 Gr 36']]), 'rod schedule: R1, 24 off, Ø20 × 575 (projection 100 + plate 25 + embedment 450), F1554 Gr 36');
  ok(sh.rods.plates.length === 7 && sh.rods.plates.slice(1).map((r) => r[0]).join() === 'A/1,A/2,A/3,B/1,B/2,B/3' && sh.rods.plates.slice(1).every((r) => r[2] === 'BP1' && r[4] === '4 R1' && r[5] === '+25'), 'base plate schedule: six grids, pattern BP1, 4 R1 each, top of plate +25');
  const words = sh.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(words.includes('350') && words.includes('300') && words.includes('BP1  1:10') || words.some((w) => /^BP1  1:\d+$/.test(w)), 'a typical BP1 detail with its rod spacing 350 × 300 dimensioned');
  // diagonals to square the layout
  const xs = m.state.grids.x.map((g) => g.at), ys = m.state.grids.y.map((g) => g.at), dg = Dw.anchorDiagonals(m.state.grids);
  const want = xs.slice(1).flatMap((x, i) => ys.slice(1).map((y, j) => String(Math.round(Math.hypot(x - xs[i], y - ys[j])))));
  const turned = sh.items.filter((i) => i.k === 'text' && i.rot && Math.abs(i.rot - Math.PI / 2) > 0.01);
  ok(dg.bays.length === want.length && JSON.stringify(turned.map((i) => i.s).sort()) === JSON.stringify([...want].sort()), 'each bay has the length of its diagonals on one of them (' + want.join(', ') + ')');
  const n = Number(sh.scale.slice(2)), slanted = sh.items.filter((i) => i.k === 'path' && i.pts.length === 2 && i.dash && Math.abs(i.pts[0][0] - i.pts[1][0]) > 5 && Math.abs(i.pts[0][1] - i.pts[1][1]) > 5);
  ok(slanted.length === 2 * want.length && slanted.every((i) => dg.bays.some((q) => near(Math.hypot(i.pts[1][0] - i.pts[0][0], i.pts[1][1] - i.pts[0][1]) * n, q.d * 0.84, 0.5))), 'two lines per bay, to scale');
  const D = Math.hypot(xs[xs.length - 1] - xs[0], ys[ys.length - 1] - ys[0]);
  ok(dg.overall.from === 'A/1' && dg.overall.to === 'B/3' && near(dg.overall.d, D, 1e-9) && words.some((w) => w.includes('A/1 to B/3: ' + Math.round(D))), 'a note gives the diagonal from corner to corner, A/1 to B/3');
  const shuffled = Dw.anchorDiagonals({ x: [{ label: '2', at: 4000 }, { label: '1', at: 0 }], y: [{ label: 'B', at: 3000 }, { label: 'A', at: 0 }] });
  ok(shuffled.bays.length === 1 && shuffled.bays[0].d === 5000 && shuffled.overall.from === 'A/1' && shuffled.overall.d === 5000, 'grids in any order: a 4000 × 3000 bay measures 5000 across');
  ok(Dw.anchorDiagonals({ x: [{ label: '1', at: 0 }], y: [{ label: 'A', at: 0 }, { label: 'B', at: 3000 }] }) === null, 'no bay without two grids each way');
  const far = sampleModel();
  far.change('Far', (tx) => tx.setGrids({ ...far.state.grids, x: [...far.state.grids.x, { label: '9', at: 400000 }] }));
  const [fb, fk] = mkOf(far.state), fs9 = Dw.drawingSet(far.state, fb, fk, { date: '2026-10-13' }).sheets.find((x) => x.kind === 'anchor');
  ok(!fs9.items.some((i) => i.k === 'text' && i.rot && Math.abs(i.rot - Math.PI / 2) > 0.01 && Math.abs(i.rot) > 0.01 && i.s === want[0]), 'bays too small on the paper leave their diagonals out, and the note stays');
  ok(fs9.items.some((i) => i.k === 'text' && /Corner to corner, A\/1 to B\/9/.test(i.s)), 'the note reaches the last grid');
  // a second pattern, a column off the grid
  const col = m.state.connections.find((c) => c.type === 'baseplate');
  m.change('Rods', (tx) => tx.updateConnection(col.id, { sx: 250, rodD: 24 }));
  m.change('Off', (tx) => { const id = tx.addMember({ type: 'column', profile: 'W12x50', start: [3000, 3500, 0], end: [3000, 3500, 4000] }); tx.addConnection({ type: 'baseplate', column: id }); });
  [b, k] = mkOf(m.state);
  const sh2 = Dw.drawingSet(m.state, b, k, { date: '2026-10-13' }).sheets.find((x) => x.kind === 'anchor');
  ok(sh2.rods.rows.length === 3 && sh2.rods.rows.some((r) => r[2] === '24' && r[1] === '4') && sh2.rods.count === 28 && sh2.rods.plates.some((r) => r[0] === '(3000, 3500)') && new Set(sh2.rods.plates.slice(1).map((r) => r[2])).size === 2, 'a plate with Ø24 rods at 250: R2 and BP2; a column off the grids is located by coordinates');
  const m3 = new Md.Model(Md.starterState('N'));
  m3.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }));
  [b, k] = mkOf(m3.state);
  ok(!Dw.drawingSet(m3.state, b, k, {}).sheets.some((x) => x.kind === 'anchor'), 'no base plates: no anchor bolt plan');
section('Haunched end plates');
{
  const Cl = await load('clash.js'), W16 = Pr.getProfile('W16x36'), W14 = Pr.getProfile('W14x68'), E = Cn.ENDPLATE_DEFAULTS;
  const make = (params = {}, o = {}) => {
    const m = new Md.Model(Md.starterState('Haunch')), id = {};
    m.change('set', (tx) => { id.c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 6000], rotation: o.rot || 0 }); id.b = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [5000, 0, 4000 + (o.rise || 0)] }); id.j = tx.addConnection({ type: 'endplate', beam: id.b, end: 'start', column: id.c, params: { rows: 6, pitch: 110, ...params } }); });
    const b = build(m.state); return { m, id, b, k: Mk.markParts(b), P: (k) => b.byId.get(id.j + '.' + k), text: b.problems.filter((x) => x.ref === id.j).map((x) => x.text).join('|') };
  };
  ok(E.haunchD === 0 && !make().P('hfl'), 'no haunch by default: models made before are unchanged');
  for (const rot of [0, 90]) {
    const q = make({ haunchD: 300, haunchL: 600 }, { rot }), fl = q.P('hfl'), web = q.P('hweb'), pl = q.P('plate'), tag = rot ? 'at the column web' : 'at the column flange', bot = 4000 - W16.d;
    ok(fl && web && !q.text && !Cl.clashCheck(q.m.state, q.b).clashes.length, tag + ': a sloped flange and a web, no warning, no clash', q.text);
    ok(near(pl.length, W16.d + 300, 0.01) && near(Math.min(pl.start[2], pl.end[2]), bot - 300, 0.01), tag + ': the plate reaches down to the haunch\'s foot');
    ok(near(web.length, 600, 1e-6) && web.outline?.pts.length === 3 && near((web.start[2]), bot - 150, 0.01) && near(fl.profile.b, W16.bf, 0.01) && near(Math.max(fl.start[2], fl.end[2]), bot - E.haunchTf / 2 * 600 / Math.hypot(600, 300), 0.5), tag + ': a triangular web 600 long under the bottom flange; the flange as wide as the beam\'s, up to it');
    ok(q.k.asmOf.get(fl.id) === q.id.b && q.b.welds.filter((w) => w.conn === q.id.j && /haunch/i.test(w.where)).length === 5, tag + ': the haunch is the beam\'s, welded to it and to the plate');
  }
  ok(/deeper \(700\) than it is long \(600\)/.test(make({ haunchD: 700, haunchL: 600 }).text) && /level beam/.test(make({ haunchD: 300 }, { rise: 500 }).text), 'warnings: a steep haunch; none on a sloped beam');
  ok(Cn.haunchHides({ haunchD: 0 }, 'haunchL') && !Cn.haunchHides({ haunchD: 0 }, 'haunchD') && !Cn.haunchHides({ haunchD: 300 }, 'haunchTf'), 'the properties show the haunch\'s settings once it has a depth');
}
}

// ---------------------------------------------------------------------------
section('Clip angles');
{
  const CA = Cn.CLIPANGLE_DEFAULTS, Nc = await load('nc1.js'), Ns = await load('nest.js'), Fd = await load('field-details.js'), An = await load('clash.js');
  const make = (o = {}) => {
    const m = new Md.Model(Md.starterState('Clips')), id = {};
    m.change('set', (tx) => {
      id.c1 = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000], rotation: o.rot || 0 }); id.c2 = tx.addMember({ type: 'column', profile: 'W12x50', start: [5000, 0, 0], end: [5000, 0, 6000], rotation: o.rot || 0 });
      id.b = tx.addMember({ type: 'beam', profile: o.beam || 'W16x26', start: [0, 0, 4000], end: [5000, o.skew || 0, 4000 + (o.rise || 0)], position: 'top' });
      if (o.plumb) for (const end of ['start', 'end']) tx.addCut(id.b, { kind: 'plumb', end, back: 0 });
      id.j1 = tx.addConnection({ type: 'clipangle', beam: id.b, end: 'start', column: id.c1, params: o.p || {} }); id.j2 = tx.addConnection({ type: 'clipangle', beam: id.b, end: 'end', column: id.c2, params: o.p || {} });
    });
    const b = build(m.state); return { m, id, b, k: Mk.markParts(b), part: (s) => b.byId.get(s), ang: b.parts.filter((x) => x.type === 'angle') };
  };
  const W12 = Pr.getProfile('W12x50'), W16 = Pr.getProfile('W16x26'), L4 = Pr.getProfile('L4x4x3/8');
  for (const rot of [0, 90]) {
    const q = make({ rot }), beam = q.part(q.id.b), col = q.part(q.id.c1);
    const flat = q.b.infos.get(q.id.j1).face;
    ok(q.ang.length === 4 && new Set(q.ang.map((x) => q.k.partMark.get(x.id))).size === 1 && q.k.partMark.get(q.ang[0].id) === 'a1' && q.ang.every((x) => q.k.asmOf.get(x.id) === q.id.b), 'rotation ' + rot + ': two angles at each end, all one mark, shipped with the beam', q.ang.map((x) => q.k.partMark.get(x.id)).join());
    const f = flat === 'flange' ? W12.d / 2 : W12.tw / 2, tc = flat === 'flange' ? W12.tf : W12.tw;
    ok(near(beam.length, 5000 - 2 * (f + CA.gap), 0.01) && beam.holes.length === 6 && beam.holes.every((h) => h.face === 'web') && near(beam.holes[0].x, CA.gWeb - CA.gap, 0.01), flat + ': the beam stops at the gap, three holes in its web at each end');
    ok(col.holes.length === 6 && col.holes.every((h) => (flat === 'flange' ? h.face !== 'web' : h.face === 'web')), flat + ': six holes in the column');
    // every bolt goes through steel with a hole there, and its grip is what it clamps
    const at = (p, h) => Dw.holeGeom(p, h).c, all = q.b.parts.flatMap((p) => p.holes.map((h) => at(p, h)));
    ok(q.b.bolts.length === 18 && q.b.bolts.every((x) => { const on = all.filter((c) => { const d = [0, 1, 2].map((i) => c[i] - x.head[i]), s = d[0] * x.axis[0] + d[1] * x.axis[1] + d[2] * x.axis[2]; return Math.hypot(...d.map((v, i) => v - s * x.axis[i])) < 0.02 && s > 0 && s < x.grip; }); return on.length === (x.shop ? 3 : 2); }), flat + ': each bolt passes the holes it should, two at the column, three at the web');
    ok(q.b.bolts.filter((x) => x.shop).every((x) => near(x.grip, W16.tw + 2 * L4.t, 0.01)) && q.b.bolts.filter((x) => !x.shop).every((x) => near(x.grip, L4.t + tc, 0.01)), flat + ': grips');
    ok(!An.clashCheck(q.m.state, q.b).clashes.length, flat + ': no clash');
  }
  const one = make({ p: { sides: 1, webWeld: 1 } });
  ok(one.ang.length === 2 && one.part(one.id.b).holes.length === 0 && one.b.welds.length === 2 && one.b.bolts.length === 6 && !one.b.bolts.some((x) => x.shop), 'one angle, welded: no holes in the beam, a weld at each end, three site bolts');
  for (const legs of [0, 1]) {
    const u = make({ beam: 'W24x76', p: { angle: 'L6x4x1/2', legs, gCol: legs ? 90 : 62, gWeb: legs ? 62 : 90 } }), a = u.ang[0], far = (d) => { const w = a.profile.loops[0].flatMap(([p, q]) => [0, a.length].map((x) => [0, 1, 2].map((i) => a.frame.o[i] + a.frame.x[i] * x + a.frame.u[i] * p + a.frame.v[i] * q))).map((p) => p[d]); return Math.max(...w) - Math.min(...w); };
    ok(near(far(0), legs ? 101.6 : 152.4, 0.1) && near(far(1), legs ? 152.4 : 101.6, 0.1) && u.ang.every((x) => u.k.partMark.get(x.id) === 'a1'), 'L6x4: the long leg on the ' + (legs ? 'column' : 'beam'), far(0) + ' ' + far(1));
  }
  const bad = [[{ skew: 1500 }, /square/], [{ p: { angle: 'L9x9x9' } }, /not an angle/], [{ p: { angle: 'W16x26' } }, /not an angle/]].map(([o, re]) => { const q = make(o); return !q.ang.length && q.b.problems.some((x) => x.hard && re.test(x.text)); });
  ok(bad.every(Boolean), 'a beam at an angle in plan, an unknown name and a section that is no angle are refused with the reason', bad.join());
  // a sloped beam: the angles stand plumb on the columns, the bolt rows are plumb, the beam's end clears the face
  for (const rot of [0, 90]) {
    const q = make({ rot, rise: 600, plumb: true }), text = q.b.problems.map((x) => x.text).join('|'), beam = q.part(q.id.b), tag = 'sloped, rotation ' + rot;
    ok(q.ang.length === 4 && !text && !An.clashCheck(q.m.state, q.b).clashes.length, tag + ': two angles at each end, no warning, no clash', text);
    ok(q.ang.every((x) => near(x.start[0], x.end[0], 1e-6) && near(x.start[1], x.end[1], 1e-6) && near(Math.abs(x.start[2] - x.end[2]), 2 * CA.edge + 2 * CA.pitch, 1e-6)), tag + ': the angles are plumb, as long as on a level beam');
    const at = (p, h) => Dw.holeGeom(p, h).c, all = q.b.parts.flatMap((p) => p.holes.map((h) => at(p, h)));
    ok(q.b.bolts.length === 18 && q.b.bolts.every((x) => all.filter((c) => { const d = [0, 1, 2].map((i) => c[i] - x.head[i]), s = d[0] * x.axis[0] + d[1] * x.axis[1] + d[2] * x.axis[2]; return Math.hypot(...d.map((v, i) => v - s * x.axis[i])) < 0.05 && s > 0 && s < x.grip; }).length === (x.shop ? 3 : 2)) && q.b.bolts.every((x) => Math.abs(x.axis[2]) < 1e-9), tag + ': every bolt is level and passes the holes it should');
    ok(beam.holes.length === 6 && new Set(beam.holes.map((h) => Math.round(h.x))).size > 2 && near(q.b.infos.get(q.id.j1).slope, Math.atan2(600, 5000) * 180 / Math.PI, 1e-6), tag + ': the web holes step along the beam with the slope');
  }
  ok(/cut square/.test(make({ rise: 600 }).b.problems.map((x) => x.text).join('|')) && !make({ rise: 600, p: { webWeld: 1 } }).b.problems.length, 'a sloped beam cut square: its web bolts are too near the end and it says so; welded angles have none');
  ok(make({ p: { gCol: 95 } }).b.problems.some((x) => /^Column: a bolt is 4\.4 mm from an edge, under the minimum 26 mm \(AISC 360-22 J3\.5/.test(x.text)) && make({ p: { gWeb: 30 } }).b.problems.some((x) => /heel/.test(x.text)) && make({ p: { rows: 5 } }).b.problems.some((x) => /between the beam/.test(x.text)) && !make().b.problems.length, 'warnings for edges, the heel and the depth; none to start');
  // its files and drawings
  const q = make(), a1 = q.ang[0], nc = Nc.readNc1(Nc.writeNc1(a1, { mark: 'a1', count: 4 })), bo = nc.blocks.find((x) => x.type === 'BO').rows;
  ok(bo.filter((x) => x.face === 'u').every((x) => near(x.nums[1], CA.gWeb, 0.01)) && bo.filter((x) => x.face === 'v').every((x) => near(x.nums[1], CA.gCol, 0.01)) && bo.length === 6, 'NC: three holes in each leg, measured from the heel', JSON.stringify(bo.map((x) => [x.face, ...x.nums])));
  ok(Ns.piecesFromMarks(q.k).some((x) => x.mark === 'a1' && x.count === 4), 'cut from bars with the rest');
  const set = Dw.drawingSet(q.m.state, q.b, q.k, {}), tx = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join('|'), asm = tx(set.sheets.find((s) => s.id === 'assembly:B1')), fld = set.sheets.filter((s) => s.kind === 'field').map(tx).join('|');
  ok(/6 x bolt [^|]*\(fitted in the shop\)/.test(asm) && /a1\|4\|L4x4x3\/8/.test(asm) && /Clip angles/.test(fld) && /\|6 x bolt/.test(fld) && !/9 x bolt/.test(fld), 'the assembly says which bolts go in at the shop; the site detail has only the others', fld.slice(0, 400));
  ok(/Ø22 in the other leg/.test(tx(shopDrawing(a1, { mark: 'a1', count: 4 }))), 'the angle has its own drawing');
  ok(Cn.similarJoints({ ...q.m.state, connections: q.m.state.connections.slice(0, 1) }, q.m.state.connections[0]).length === 1 && Md.readModel(JSON.stringify(q.m.state)).state.connections[0].params.angle === 'L4x4x3/8', 'copied to similar joints, kept in the file');
}

section('Seated connections: a seat angle and a top angle');
{
  const Cl = await load('clash.js'), Pt = await load('plate.js'), W16 = Pr.getProfile('W16x26'), CA = Cn.CLIPANGLE_DEFAULTS;
  const make = (rot = 0, params = {}) => {
    const m = new Md.Model(Md.starterState('Seat')), id = {};
    m.change('set', (tx) => { id.c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 6000], rotation: rot }); id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000] }); id.j = tx.addConnection({ type: 'clipangle', beam: id.b, end: 'start', column: id.c, params: { seat: 1, ...params } }); });
    const b = build(m.state); return { m, id, b, k: Mk.markParts(b), mine: b.parts.filter((p) => p.conn === id.j), text: b.problems.map((x) => x.text).join('|') };
  };
  ok(CA.seat === 0, 'web angles by default: models made before are unchanged');
  for (const rot of [0, 90]) {
    const q = make(rot), seat = q.mine.find((p) => p.id.endsWith('.seat')), top = q.mine.find((p) => p.id.endsWith('.top')), tag = rot ? 'at the column web' : 'at the column flange';
    ok(q.mine.length === 2 && seat.profileName === 'L6x4x3/8' && top.profileName === 'L4x4x1/4' && !q.text && !Cl.clashCheck(q.m.state, q.b).clashes.length, tag + ': a seat and a top angle, no web angles, no warning, no clash', q.text);
    const bot = 4000 - W16.d, mid = (p) => (p.start[2] + p.end[2]) / 2;   // a leg the wrong way would run into the beam or the column: the clash check above
    ok(near(mid(seat), bot - 152.4 / 2, 0.01) && near(mid(top), 4000 + 101.6 / 2, 0.01), tag + ': the seat under the bottom flange, its long leg down; the top angle on the top flange, its leg up', [mid(seat), mid(top)].join());
    const bs = q.b.bolts.filter((x) => x.conn === q.id.j), holes = q.b.parts.flatMap((p) => p.holes.map((h) => Dw.holeGeom(p, h).c));
    ok(bs.length === 8 && bs.every((x) => holes.filter((h) => { const d = [0, 1, 2].map((i) => h[i] - x.head[i]), s = d.reduce((t, v, i) => t + v * x.axis[i], 0); return s > 0 && s < x.grip && Math.hypot(...d.map((v, i) => v - s * x.axis[i])) < 0.02; }).length === 2), tag + ': eight bolts, each through its angle and the column or the beam\'s flange');
    ok(q.k.asmOf.get(seat.id) === q.id.c && q.b.byId.get(q.id.b).holes.filter((h) => h.face === 'top').length === 2 && q.b.byId.get(q.id.b).holes.filter((h) => h.face === 'bottom').length === 2, tag + ': the angles ship with the column; the beam has two holes in each flange');
  }
  const two = make(0, { seatRows: 2 }); ok(two.b.bolts.filter((x) => x.conn === two.id.j).length === 10, 'two rows in the seat\'s column leg: ten bolts');
  ok(/edge distance/.test(make(0, { seatG: 140 }).text) && /does not fit the column/.test(make(0, { seatGauge: 280 }).text), 'warnings: bolts too far from the heel, a gauge too wide for the column');
  ok(Cn.seatHides({ seat: 1 }, 'gWeb') && !Cn.seatHides({ seat: 1 }, 'seatAngle') && Cn.seatHides({ seat: 0 }, 'topAngle') && !Cn.seatHides({ seat: 0 }, 'angle') && !Cn.seatHides({ seat: 1, seatRows: 2 }, 'pitch'), 'the properties show the seat\'s settings only for a seat');
  const q = make(), set = Dw.drawingSet(q.m.state, q.b, q.k, {}).sheets, say = set.flatMap((s) => s.items.filter((i) => i.k === 'text').map((i) => i.s));
  ok(say.some((x) => /^Seated connections/.test(x)) && Cn.connKind(q.m.state.connections[0]) === 'seat', 'the site detail is called a seated connection');
  // a stiffened seat: a plate fitted inside the seat angle, under the beam's web
  ok(CA.seatStiff === 0 && Cn.seatHides({ seat: 1 }, 'seatStT') && !Cn.seatHides({ seat: 1, seatStiff: 1 }, 'seatStT') && !Cn.seatHides({ seat: 1 }, 'seatStiff') && Cn.seatHides({ seat: 0, seatStiff: 1 }, 'seatStiff'), 'unstiffened by default; the stiffener\'s thickness and weld show once it has one');
  for (const rot of [0, 90]) {
    const s = make(rot, { seatStiff: 1 }), st = s.mine.find((p) => p.id.endsWith('.sst')), seat = s.mine.find((p) => p.id.endsWith('.seat')), tag = rot ? 'at the column web' : 'at the column flange';
    const sa = Pr.getProfile('L6x4x3/8'), bot = 4000 - W16.d, z = (st.start[2] + st.end[2]) / 2;
    ok(st && s.mine.length === 3 && !s.text && !Cl.clashCheck(s.m.state, s.b).clashes.length, tag + ': a stiffener with the seat and the top angle, no warning, no clash', s.text);
    const H = Math.floor(sa.h - sa.t);
    ok(near(st.length, Math.floor(sa.b - sa.t), 1e-6) && st.profileName === 'PL10x' + H && near(z, bot - sa.t - H / 2, 0.01) && near(st.start[1], 0, 1e-6) && st.outline?.pts.length === 6, tag + ': fitted between the seat\'s legs, in the beam web\'s plane, its heel corner clipped');
    ok(s.k.asmOf.get(st.id) === s.id.c && s.b.welds.some((w) => w.conn === s.id.j && w.between.includes(seat.id) && w.between.includes(st.id)), tag + ': it ships with the column, welded to the seat angle');
  }
  ok(/room for the nuts/.test(make(0, { seatStiff: 1, seatStT: 40 }).text), 'warning: a stiffener too thick for the nuts beside it');
  ok(!make(0).mine.some((p) => p.id.endsWith('.sst')), 'no stiffener unless asked for');
}
section('Beam to beam: shear tabs and clip angles at a girder\'s web');
{
  const Cl = await load('clash.js'), Sv = await load('solidview.js'), Nc = await load('nc1.js'), G = Pr.getProfile('W16x36'), W12 = Pr.getProfile('W12x14');
  const make = (type, params = {}, o = {}) => {
    const m = new Md.Model(Md.starterState('Girder')), id = {};
    m.change('set', (tx) => {
      id.g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [8000, 0, 4000], position: 'top' });
      const z = 4000 - (o.down || 0), y = 3000 * (o.side || 1), pts = [[4000, 0, z], [4000 + (o.skew || 0), y, z + (o.rise || 0)]];
      id.b = tx.addMember({ type: 'beam', profile: o.beam || 'W12x14', start: o.flip ? pts[1] : pts[0], end: o.flip ? pts[0] : pts[1], position: 'top' });
      if (o.cut) tx.addCut(id.b, o.cut);
      id.j = tx.addConnection({ type, beam: id.b, end: o.flip ? 'end' : 'start', column: id.g, params });
    });
    const b = build(m.state); return { m, id, b, beam: b.byId.get(id.b), plate: b.byId.get(id.j + '.plate'), girder: b.byId.get(id.g), k: Mk.markParts(b), text: b.problems.map((x) => x.text).join('|') };
  };
  const S = { boltD: 16, hole: 17.5, edge: 38, rows: 3, tp: 8, width: 115, eh: 65 };
  // where beams frame in
  const f = new Md.Model(Md.starterState('Find')), n = {};
  f.change('set', (tx) => {
    const bm = (k, a, b, p = 'W12x14', position = 'top') => { n[k] = tx.addMember({ type: 'beam', profile: p, start: a, end: b, position }); };
    tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 5000] });
    bm('g', [0, 0, 4000], [8000, 0, 4000], 'W16x36'); bm('mid', [4000, 0, 4000], [4000, 3000, 4000]); bm('corner', [8000, 0, 4000], [8000, 3000, 4000]); bm('atcol', [0, 0, 4000], [0, 3000, 4000]);
    bm('above', [2000, 0, 5000], [2000, 3000, 5000]); bm('along', [5000, 0, 4000], [7000, 300, 4000]); bm('tube', [6000, 3000, 4000], [6000, 0, 4000]); bm('skew', [3000, 0, 4000], [4500, 3000, 4000]);
  });
  const js = Cn.findGirderJoints(f.state).filter((j) => j.column === n.g).map((j) => Object.keys(n).find((k) => n[k] === j.beam) + ' ' + j.end + ' ' + j.face).sort();
  ok(js.join() === 'mid start web,skew start skew,tube end web', 'a beam end on a girder, between its ends and near its height; not at a column, a corner, over it, or along it', js.join());
  ok(Cn.findJoints(f.state).length === 2 && Cn.findBeamEnds(f.state, [n.mid]).length === 1, 'the column joints are found as before');
  // the plate reaches past the flange: the beam is not coped
  for (const o of [{}, { flip: 1 }, { side: -1 }, { side: -1, flip: 1 }]) {
    const a = make('sheartab', S, o), stop = G.bf / 2 + 13, tag = JSON.stringify(o);
    ok(near(a.beam.length, 3000 - stop, 0.01) && !a.beam.cuts.length && near(a.plate.profile.b, 115 + (G.bf - G.tw) / 2, 0.06) && a.k.asmOf.get(a.plate.id) === a.id.g, 'longer plate ' + tag + ': the beam stops clear of the flange, the plate is the girder\'s', a.beam.length + ' ' + a.plate.profile.b);
    ok(!Cl.clashCheck(a.m.state, a.b).clashes.length && !a.text, 'no clash, no warning ' + tag, a.text);
    const full = make('sheartab', { ...S, full: 1 }, o), w = full.plate, out = w.outline;
    ok(out && near(w.length, G.d - 2 * G.tf, 0.1) && out.pts.length === 12 && !Cl.clashCheck(full.m.state, full.b).clashes.length && !full.text, 'full depth ' + tag + ': from flange to flange', w.length + ' ' + full.text);
    const { outlineArea } = await load('plate.js'), B1 = (G.bf - G.tw) / 2, clip = Math.ceil((G.r || 10) + 5), neck = 2 * 75 + 2 * 38, want = B1 * w.length - clip * clip + neck * 115 + 2 * (1 - Math.PI / 4) * 100;
    ok(near(outlineArea(out), want, 40), 'its area: the part in the girder, two clips off, the neck, two round inside corners ' + tag, outlineArea(out).toFixed(0) + ' ' + want.toFixed(0));
    // the bolts are in the neck, and the clips are at the girder's web
    const { toWorld } = await load('geom.js'), far = (p) => Math.abs(toWorld(w.frame, p[0], p[1], 0, 0)[1]), ys = out.pts.map(far);
    ok(out.pts.filter((p) => near(far(p), G.tw / 2, 0.1)).length === 2 && out.pts.filter((p) => near(far(p), Math.max(...ys), 0.01)).length === 2 && w.holes.every((h) => near(far([h.x, h.y]), G.bf / 2 + 65, 0.1)), 'clipped side at the web, holes out in the neck ' + tag);
  }
  ok(new Set([{}, { flip: 1 }, { side: -1 }].map((o) => make('sheartab', { ...S, full: 1 }, o)).map((a) => JSON.stringify([a.k.partMark.get(a.plate.id), a.plate.holes.length]))).size === 1, 'one mark whichever side it is on');
  // coped
  for (const type of ['sheartab', 'clipangle']) {
    const a = make(type, type === 'sheartab' ? { ...S, girder: 1 } : { boltD: 16, hole: 17.5, edge: 30, pitch: 70 }), c = a.beam.cuts;
    const under = 4000 - G.tf, left = 4000 - c[0].depth, flangeEdge = G.bf / 2;
    ok(c.length === 1 && c[0].side === 'top' && c[0].end === 'start' && near(a.beam.length, 3000 - G.tw / 2 - 13, 0.01) && left < under - 5 && c[0].length + G.tw / 2 + 13 >= flangeEdge + 13 && c[0].length % 5 === 0, type + ': coped at the top, clear of the girder\'s flange', JSON.stringify(c));
    ok(!Cl.clashCheck(a.m.state, a.b).clashes.length && !a.text, type + ': no clash, no warning', a.text);
    const ys = a.beam.holes.map((h) => h.y), mid = (Math.min(...ys) + Math.max(...ys)) / 2; ok(mid < -3, type + ': the bolts are centered on the web that is left', String(mid));
  }
  const both = make('clipangle', {}, { beam: 'W16x36' }); ok(both.beam.cuts.length === 2 && near(both.beam.cuts[0].depth, both.beam.cuts[1].depth) && !Cl.clashCheck(both.m.state, both.b).clashes.length, 'as deep as the girder: coped top and bottom');
  const low = make('sheartab', S, { beam: 'W8x13', down: 60 }); ok(!low.beam.cuts.length && near(low.beam.length, 3000 - G.tw / 2 - 13, 0.01) && low.b.infos.get(low.id.j).girder === 'clear', 'a small beam between the flanges goes up to the web, not coped');
  const typed = make('sheartab', { ...S, girder: 1 }, { cut: { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40 } }); ok(typed.beam.cuts.length === 1 && typed.beam.cuts[0].length === 120, 'a cope typed there stays as typed');
  const sk = make('sheartab', S, { skew: 1200 }), sl = make('sheartab', S, { rise: 300 });
  ok(!sk.text && !Cl.clashCheck(sk.m.state, sk.b).clashes.length && !sl.b.problems.some((x) => x.hard) && sl.plate, 'skewed and sloped beams: with the longer plate', sk.text + ' ' + sl.text);
  ok(/level, upright/.test(make('sheartab', { ...S, girder: 1 }, { rise: 300 }).text) && /over or under/.test(make('sheartab', S, { down: 900 }).text) && /square and level|square to the column|square/.test(make('clipangle', {}, { skew: 1200 }).text) && /does not fit the girder/.test(make('sheartab', { ...S, rows: 5 }).text), 'what cannot be built says why');
  // moved with the girder, an edit keeps the cope right, and the cache agrees with a fresh build
  const mv = make('sheartab', { ...S, girder: 1 }), cache = {}; build(mv.m.state, { cache }); mv.m.change('p', (tx) => tx.updateMember(mv.id.g, { profile: 'W16x57' })); const b1 = build(mv.m.state, { cache }), b2 = build(mv.m.state);
  ok(JSON.stringify(b1.byId.get(mv.id.b).cuts) === JSON.stringify(b2.byId.get(mv.id.b).cuts) && b1.byId.get(mv.id.b).cuts[0].depth > mv.beam.cuts[0].depth, 'a heavier girder: a deeper cope, in the kept build too');
  mv.m.change('u', (tx) => tx.removeConnections([mv.id.j])); ok(!build(mv.m.state, { cache }).byId.get(mv.id.b).cuts.length && !mv.m.member(mv.id.b).cuts.length, 'the connection gone, the cope is gone');
  // files and drawings
  const a = make('sheartab', { ...S, girder: 1 }), nc = Nc.readNc1(Nc.writeNc1(a.beam, { mark: 'b1' })).blocks.filter((x) => x.type === 'AK' && x.rows[0].face === 'v')[0].rows;
  ok(nc.length === 7, 'NC: the web\'s contour has the notch', String(nc.length));
  const sheet = Dw.drawingSet(a.m.state, a.b, a.k, {}).sheets, txt = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join('|'), own = sheet.find((s) => s.id === 'assembly:' + a.k.asmMark.get(a.id.b));
  ok(new RegExp('cope ' + a.beam.cuts[0].length + ' x ' + a.beam.cuts[0].depth + ', top at the start').test(txt(own)) && sheet.some((s) => s.kind === 'field'), 'the sheet gives the cope\'s size', txt(own).slice(-200));
  // the solid with its cope: as much steel as it should have, seen from the side
  const so = Sv.partSolid(a.beam), vol = so.faces.reduce((t, q) => t + q.d * q.loops.reduce((s, l, i) => { let x = [0, 0, 0]; for (let j = 1; j + 1 < l.length; j++) { const u = [0, 1, 2].map((m) => l[j][m] - l[0][m]), v = [0, 1, 2].map((m) => l[j + 1][m] - l[0][m]); x = [x[0] + u[1] * v[2] - u[2] * v[1], x[1] + u[2] * v[0] - u[0] * v[2], x[2] + u[0] * v[1] - u[1] * v[0]]; } return s + Math.hypot(...x) / 2; }, 0) / 3, 0);
  ok(so.faces.length > 40 && so.ends.length === 4, 'the coped beam as a solid: two steps', so.faces.length + ' ' + vol);
  const side = Sv.viewOf([so], { o: [4000, 0, 4000 - W12.d / 2], R: [0, 1, 0], U: [0, 0, 1], N: [1, 0, 0], win: [-50, 400, -200, 200] }), c0 = a.beam.cuts[0], x0 = G.tw / 2 + 13, at = (x, y) => side.lines.some(([p, q]) => Math.min(p[0], q[0]) - 0.1 < x && Math.max(p[0], q[0]) + 0.1 > x && Math.min(p[1], q[1]) - 0.1 < y && Math.max(p[1], q[1]) + 0.1 > y && Math.abs((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) < 0.2 * Math.hypot(q[0] - p[0], q[1] - p[1]));
  ok(at(x0 + c0.length / 2, W12.d / 2 - c0.depth) && !at(x0 + c0.length / 2, W12.d / 2) && at(x0 + c0.length + 50, W12.d / 2) && !at(x0 + c0.length, 0), 'drawn with its notch, and no line down the web where the steps meet');
  // a beam on each side of the web: one bolt through both
  const two = (p2 = {}, type = 'clipangle') => { const m = new Md.Model(Md.starterState('Two')), j = []; m.change('s', (tx) => { const g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [8000, 0, 4000], position: 'top' }); for (const s of [1, -1]) { const b = tx.addMember({ type: 'beam', profile: 'W12x14', start: [4000, 0, 4000], end: [4000, 3000 * s, 4000], position: 'top' }); j.push(tx.addConnection({ type, beam: b, end: 'start', column: g, params: { boltD: 16, hole: 17.5, edge: 30, pitch: 70, ...(s < 0 ? p2 : {}) } })); } j.g = g; }); return { m, j, b: build(m.state), kept: (c) => build(m.state, { cache: c }) }; };
  const t2 = two(), L4 = Pr.getProfile('L4x4x3/8'), site = t2.b.bolts.filter((x) => !x.shop);
  ok(site.length === 6 && site.every((x) => near(x.grip, G.tw + 2 * L4.t, 0.01) && x.length >= x.grip + 25 && x.also === t2.j[1]) && t2.b.byId.get(t2.j.g).holes.length === 6 && !t2.b.problems.length, 'six shared bolts, six holes in the web, the grip through both pairs of angles', site.length + ' ' + site[0].grip);
  const c2 = {}; t2.kept(c2); ok(JSON.stringify(t2.kept(c2).bolts) === JSON.stringify(t2.b.bolts) && t2.kept(c2).byId.get(t2.j.g).holes.length === 6, 'the kept build says the same');
  ok(Dw.drawingSet(t2.m.state, t2.b, Mk.markParts(t2.b), {}).sheets.filter((s) => s.kind === 'field').flatMap((s) => s.items).filter((i) => i.k === 'text' && /^6 x bolt/.test(i.s)).length >= 1, 'the site detail has them');
  const t3 = two({ gCol: 75 }); ok(t3.b.problems.some((x) => /10 mm apart/.test(x.text)) && t3.b.bolts.filter((x) => !x.shop).length === 12, 'bolt lines 10 mm apart: said, not merged', t3.b.problems.map((x) => x.text).join('|'));
  const sim = make('sheartab', S); sim.m.change('more', (tx) => { tx.addMember({ type: 'beam', profile: 'W12x14', start: [2000, 0, 4000], end: [2000, 3000, 4000], position: 'top' }); tx.addMember({ type: 'beam', profile: 'W12x14', start: [3000, 0, 3900], end: [3000, 3000, 3900], position: 'top' }); });
  ok(Cn.similarJoints(sim.m.state, sim.m.state.connections[0]).length === 1, 'copied to beams at the same height on the same girder size, not to the one set lower');
}

section('Purlin cleats (purlin.js)');
{
  const Pu = await load('purlin.js'), Cl = await load('clash.js'), Nc = await load('nc1.js'), { toWorld, dot: dt } = await load('geom.js'), W = Pr.getProfile('W12x26'), H = Pr.getProfile('HSS6x4x1/4'), C6 = Pr.getProfile('C6x8.2'), DEF = Cn.PURLIN_DEFAULTS;
  // rafters on a slope (deg, the way they fall), purlins square on them; `lift` mm over the flange, `turn` off the slope
  const roof = (o = {}) => {
    const m = new Md.Model(Md.starterState('Roof')), a = (o.deg ?? 8) * Math.PI / 180, id = {}, p = o.purlin || 'HSS6x4x1/4', dp = Pr.getProfile(p).depth;
    m.change('set', (tx) => {
      for (const x of [0, 5000]) { const e = [[x, 0, 4000], [x, 6000 * Math.cos(a), 4000 + 6000 * Math.sin(a)]]; id['r' + x] = tx.addMember({ type: 'beam', profile: o.rafter || 'W12x26', start: e[o.flip ? 1 : 0], end: e[o.flip ? 0 : 1], position: 'middle' }); }
      const h = Pr.getProfile(o.rafter || 'W12x26').depth / 2 + dp / 2 + (o.lift || 0), s = 2000, y = s * Math.cos(a) - h * Math.sin(a), z = 4000 + s * Math.sin(a) + h * Math.cos(a), e = [[o.x0 ?? -600, y, z], [5600, y + (o.skew || 0), z]];
      id.p = tx.addMember({ type: 'beam', profile: p, start: e[o.back ? 1 : 0], end: e[o.back ? 0 : 1], position: 'middle', rotation: (o.back ? -1 : 1) * (o.deg ?? 8) + (o.turn || 0) });
    });
    const js = Pu.freeCrossings(m.state, o.ids && [id[o.ids]]);
    m.change('cleats', (tx) => { id.j = js.map((j) => tx.addConnection({ type: 'purlin', purlin: j.purlin, support: j.support, params: o.params || {} })); });
    const b = build(m.state); return { m, id, js, b, plates: id.j.map((j) => b.byId.get(j + '.plate')).filter(Boolean), k: Mk.markParts(b), text: b.problems.map((x) => x.text).join('|') };
  };
  const a8 = 8 * Math.PI / 180, up = [0, -Math.sin(a8), Math.cos(a8)], down = [0, -Math.cos(a8), -Math.sin(a8)];
  {   // slotted along the purlin: in the cleat only
    const q = roof({ params: { slotPu: 20 } }), sl = await load('slot.js'), pl = q.plates[0], h = pl.holes[0], d = sl.slotDir(h), w = [0, 1, 2].map((i) => pl.frame.x[i] * d[0] + pl.frame.u[i] * d[1]);
    ok(pl.holes.length === 4 && pl.holes.every((x) => x.slot && x.slot.run === 6) && near(Math.abs(w[0]), 1, 1e-6) && q.b.byId.get(q.id.p).holes.every((x) => !x.slot) && !q.text && !Cl.clashCheck(q.m.state, q.b).clashes.length, 'slotted cleat: its four holes run along the purlin, the purlin\'s stay round', w.join() + q.text);
    ok(/pitch/i.test(roof({ params: { slotPu: 40, grade: '8.8' } }).text) && /stay round/.test(roof({ params: { slotPu: 14 } }).text), 'slots that nearly meet, and one no longer than the hole, are said');
  }
  for (const o of [{}, { flip: 1 }, { back: 1 }, { flip: 1, back: 1 }]) {
    const q = roof(o), tag = JSON.stringify(o), ax = q.b.byId.get(q.id.p).frame;
    ok(q.plates.length === 2 && !q.text && !Cl.clashCheck(q.m.state, q.b).clashes.length && q.plates.every((x) => q.k.partMark.get(x.id) === 'p1'), 'a cleat on each rafter, one mark, no clash ' + tag, q.text);
    ok(q.plates.every((x) => { const foot = x.start, d = dt(foot, up) - dt([0, 0, 4000], up); return near(d, W.depth / 2, 0.01) && near(Math.abs(dt(x.frame.x, up)), 1, 1e-6) && q.k.asmOf.get(x.id).startsWith('m'); }), 'stands on the flange, square to the slope ' + tag);
    const c = toWorld(ax, 0, 0, 0, 0), out = (x) => dt(x, down) - dt(c, down);
    ok(q.plates.every((x) => near(out(x.start), H.width / 2 + DEF.tp / 2, 0.01)), 'on the downhill side, against the purlin ' + tag, q.plates.map((x) => out(x.start).toFixed(1)).join());
    ok(q.b.bolts.length === 8 && q.b.bolts.every((x) => near(x.grip, DEF.tp + H.b, 0.01) && near(dt(x.axis, down), -1, 1e-6)) && q.b.byId.get(q.id.p).holes.length === 8 && q.b.byId.get(q.id.p).holes.every((h) => h.face === 'web' && !h.wall), 'bolts through both walls ' + tag);
    // each bolt passes a hole of the plate and one of the purlin
    const holes = q.b.parts.flatMap((p) => p.holes.map((h) => Dw.holeGeom(p, h).c));
    ok(q.b.bolts.every((x) => holes.filter((h) => { const d = [0, 1, 2].map((i) => h[i] - x.head[i]), s = dt(d, x.axis); return s > 0 && s < x.grip && Math.hypot(...d.map((v, i) => v - s * x.axis[i])) < 0.02; }).length === 2), 'the holes line up ' + tag);
  }
  const hill = roof({ params: { side: 1 } }); ok(hill.plates.every((x) => dt(x.start, down) < dt(toWorld(hill.b.byId.get(hill.id.p).frame, 0, 0, 0, 0), down)) && !hill.text, 'uphill when asked');
  // one wall: only the wall the plate is on is drilled, in the model, the marks and the files
  const one = roof({ params: { walls: 0 } }), two = roof({ params: { walls: 0, side: 1 } }), pu = one.b.byId.get(one.id.p), nc = (p) => Nc.readNc1(Nc.writeNc1(p, { mark: 'x' })).blocks.find((x) => x.type === 'BO').rows;
  ok(one.b.bolts.every((x) => near(x.grip, DEF.tp + H.t, 0.01)) && pu.holes.length === 8 && new Set(pu.holes.map((h) => h.wall)).size === 1 && two.b.byId.get(two.id.p).holes[0].wall === -pu.holes[0].wall, 'the near wall only: short bolts, the wall the plate is on');
  ok(nc(pu).length === 8 && nc(pu).every((r) => r.face === (pu.holes[0].wall < 0 ? 'v' : 'h')) && nc(roof().b.byId.get(roof().id.p)).length === 16, 'NC: that wall\'s face only, both for bolts through the tube');
  ok(one.b.bolts.every((x) => pu.holes.some((h) => { const c = Dw.holeGeom(pu, h).c, d = [0, 1, 2].map((i) => c[i] - x.head[i]); return near(dt(d, x.axis), DEF.tp + H.t / 2, 0.01); })), 'the hole is in the wall the bolt clamps');
  const turn = new Md.Model(Md.starterState('Turn')), tid = []; turn.change('s', (tx) => { for (const [i, w, x] of [[0, -1, 500], [1, 1, 500], [2, 1, 2500], [3, 0, 500]]) { const id = tx.addMember({ type: 'beam', profile: 'HSS6x4x1/4', start: [0, i * 1000, 0], end: [3000, i * 1000, 0], position: 'middle' }); tx.addHole(id, { face: 'web', x, y: 20, d: 14, ...(w ? { wall: w } : {}) }); tid.push(id); } });
  const tb = build(turn.state), tm = tid.map((i) => Mk.markParts(tb).partMark.get(i));
  ok(tm[0] === tm[2] && tm[0] !== tm[1] && tm[3] !== tm[0] && tm[3] !== tm[1], 'turned end for end the near wall is the far one: one mark; drilled in the other wall it is another piece', tm.join());
  ok(/8 x Ø14 only in the|8 x Ø14 in the (near|far) wall only/.test(shopDrawing(pu, { mark: 'b1', count: 1 }).items.map((i) => i.s || '').join('|')), 'the drawing says which wall');
  // channels, other supports, and what cannot be
  const ch = roof({ purlin: 'C6x8.2' }), cb = ch.b.byId.get(ch.id.p); ok(ch.plates.length === 2 && !Cl.clashCheck(ch.m.state, ch.b).clashes.length && !ch.text && near(dt(ch.plates[0].start, cb.frame.u) - dt(toWorld(cb.frame, 0, 0, 0, 0), cb.frame.u), -(C6.width / 2 + DEF.tp / 2), 0.01), 'a channel has it on its back', ch.text);
  ok(roof({ rafter: 'HSS8x4x1/4' }).plates.length === 2 && roof({ deg: 0 }).plates.length === 2 && roof({ deg: 0, skew: 900 }).plates.length === 2, 'on a tube, on a level beam, and at an angle in plan');
  const plumb = roof({ turn: -8 }), rot = plumb.text.match(/rotation (-?[\d.]+)°/)?.[1]; ok(plumb.js.length === 2 && !plumb.plates.length && near(Number(rot), 8, 0.05), 'a purlin not turned to the slope is refused, with the rotation it needs', plumb.text);
  ok(roof({ lift: 30 }).js.length === 0 && roof({ lift: 6 }).text.includes('packer') && roof({ ids: 'r0' }).js.length === 1 && roof({ purlin: 'W8x13' }).js.length === 0, 'held high it is no purlin; a little high it needs a packer; only the members asked for');
  ok(/too near/.test(roof({ x0: -20 }).text) && /wider than/.test(roof({ params: { width: 200, gauge: 100 } }).text) && /flat of the purlin/.test(roof({ params: { edge: 100, height: 200 } }).text), 'warnings: the purlin\'s end, the flange\'s width, the corner of the tube');
  // moves with its members, copies, kept in the file, once per crossing
  const mv = roof(), z0 = mv.plates[0].start[2]; mv.m.change('up', (tx) => { for (const k of ['r0', 'r5000', 'p']) { const x = mv.m.member(mv.id[k]); tx.updateMember(mv.id[k], { start: [x.start[0], x.start[1], x.start[2] + 500], end: [x.end[0], x.end[1], x.end[2] + 500] }); } });
  ok(near(build(mv.m.state).byId.get(mv.id.j[0] + '.plate').start[2], z0 + 500, 0.01) && JSON.stringify(Md.readModel(JSON.stringify(mv.m.state)).state.connections) === JSON.stringify(mv.m.state.connections), 'moves with the roof, kept in the file');
  ok(throws(() => mv.m.change('again', (tx) => tx.addConnection({ type: 'purlin', purlin: mv.id.p, support: mv.id.r0 })), /already has a cleat/), 'one cleat at a crossing');
  mv.m.change('less', (tx) => tx.removeConnections([mv.id.j[1]])); ok(Pu.similarCrossings(mv.m.state, mv.m.state.connections[0]).length === 1, 'Similar finds the other crossing');
  const det = Dw.drawingSet(one.m.state, one.b, one.k, {}).sheets.filter((s) => s.kind === 'field').flatMap((s) => s.items).filter((i) => i.k === 'text').map((i) => i.s);
  ok(det.some((s) => /^Purlin cleat/.test(s)) && det.some((s) => /HSS6x4x1\/4/.test(s)) && det.some((s) => /W12x26/.test(s)) && det.includes('4 x bolt Ø12 x 35 A325'), 'one site detail with both members named', det.join('|').slice(0, 300));
}

section('Clip angles welded to the column on site');
{
  const CA = Cn.CLIPANGLE_DEFAULTS, Fd = await load('field-details.js'), An = await load('clash.js'), Ks = await load('kiss.js'), Wl = await load('weld-list.js'), Cs = await load('constructability.js');
  const make = (o = {}) => {
    const m = new Md.Model(Md.starterState('Site welds')), id = {};
    m.change('set', (tx) => {
      const col = o.col || 'W14x90', top = o.top || 6000;
      id.c1 = tx.addMember({ type: 'column', profile: col, start: [0, 0, 0], end: [0, 0, top], rotation: o.rot || 0 }); id.c2 = tx.addMember({ type: 'column', profile: col, start: [5000, 0, 0], end: [5000, 0, top], rotation: o.rot || 0 });
      id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000], position: o.position || 'top' });
      id.j1 = tx.addConnection({ type: 'clipangle', beam: id.b, end: 'start', column: id.c1, params: { colWeld: 1, ...o.p } }); id.j2 = tx.addConnection({ type: 'clipangle', beam: id.b, end: 'end', column: id.c2, params: { colWeld: 1, ...o.p } });
    });
    const b = build(m.state); return { m, id, b, k: Mk.markParts(b), part: (s) => b.byId.get(s), ang: b.parts.filter((x) => x.type === 'angle') };
  };
  const W14 = Pr.getProfile('W14x90'), W16 = Pr.getProfile('W16x26'), L4 = Pr.getProfile('L4x4x3/8');
  const L = (CA.rows - 1) * CA.pitch + 2 * CA.edge, site = (q) => q.b.welds.filter((w) => w.site);
  const sheetText = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join('|');
  const field = (q) => Dw.drawingSet(q.m.state, q.b, q.k, {}).sheets.filter((s) => s.kind === 'field');
  for (const rot of [0, 90]) {
    const q = make({ rot }), face = q.b.infos.get(q.id.j1).face, col = q.part(q.id.c1), beam = q.part(q.id.b);
    const f = face === 'flange' ? W14.d / 2 : W14.tw / 2;
    ok(col.holes.length === 0 && beam.holes.length === 6 && q.ang.length === 4 && q.ang.every((a) => a.holes.length === 3), face + ': no holes in the column, the angles drilled on the beam leg only', col.holes.length + ' ' + q.ang.map((a) => a.holes.length).join());
    ok(q.b.bolts.length === 6 && q.b.bolts.every((x) => x.shop), face + ': only the shop bolts through the web', String(q.b.bolts.length));
    ok(site(q).length === 4 && site(q).every((w) => w.size === CA.weld && near(w.length, L) && q.k.asmOf.get(w.between[0]) !== q.k.asmOf.get(w.between[1]) && q.k.asmOf.get(w.between[1]) === q.id.b), face + ': a site fillet at each angle, as long as the angle, between the two assemblies');
    // the toe the symbol points at is on the column's face, the leg's length out from the web
    ok(site(q).every((w) => near(Math.min(Math.abs(w.toe[0]), Math.abs(w.toe[0] - 5000)), f, 0.01) && near(Math.abs(w.toe[1]), W16.tw / 2 + L4.b, 0.01)), face + ': the weld is at the outer edge of the leg on the column', JSON.stringify(site(q)[0]?.toe));
    ok(!q.b.problems.length && !An.clashCheck(q.m.state, q.b).clashes.length, face + ': no problem, no clash', JSON.stringify(q.b.problems.map((p) => p.text)));
    const types = Fd.fieldTypes(q.m.state, q.b, q.k), sheets = field(q), text = sheets.map(sheetText).join('|');
    ok(types.length === 2 && types.every((g) => g.type === 'clipangle' && g.count === 1 && g.fieldWelds.length === 2), face + ': a site detail at each end (handed, as when bolted), with its site welds', types.map((g) => g.type + ' ' + g.count + ' ' + g.fieldWelds.length).join());
    ok(/Site weld: 6 mm fillet along the outer edge of each angle/.test(text) && !/both sides of the plate/.test(text) && !/x bolt/.test(text) && !/NaN|Infinity/.test(text + JSON.stringify(sheets.map((s) => s.items))), face + ': the sheet says the site weld and asks for no site bolts', text.slice(0, 300));
  }
  // welded at both: no bolts and no holes at all
  const both = make({ p: { webWeld: 1 } });
  ok(both.b.bolts.length === 0 && both.b.parts.every((x) => !x.holes.length) && both.b.welds.length === 8 && site(both).length === 4 && !both.b.problems.length, 'welded to the beam and to the column: no holes, no bolts, two welds an angle', both.b.problems.map((p) => p.text).join());
  const bt = field(both).map(sheetText).join('|');
  ok(/Clip angles/.test(bt) && /Site weld: 6 mm/.test(bt) && !/NaN|Infinity/.test(bt + JSON.stringify(field(both).map((s) => s.items))), 'and the site detail is still drawn');
  ok(site(make({ p: { sides: 1 } })).length === 2 && make({ p: { colWeld: 0 } }).b.bolts.length === 18, 'one angle: one site weld an end; bolted stays as it was');
  // no room for the fillet, or no column under it
  const says = (o, re) => make(o).b.problems.some((x) => !x.hard && re.test(x.text));
  ok(says({ col: 'W12x50' }, /more than the column flange's/) && !says({ col: 'W12x50', p: { colWeld: 0 } }, /more than the column flange's/), 'L4 angles hang over a W12x50 flange: no room for the fillet');
  ok(says({ col: 'W8x31', rot: 90, p: { angle: 'L3x3x3/8' } }, /site welds take .* between the column's flanges/) && !says({ col: 'W8x31', rot: 90, p: { angle: 'L3x3x3/8', colWeld: 0 } }, /between the column's flanges/), 'at a column web the welds need their room too');
  ok(says({ position: 'middle', top: 4000 }, /past the end of the column/) && !says({ position: 'middle' }, /past the end/), 'angles past the top of the column are said');
  ok(says({ p: { webWeld: 1, rows: 1, edge: 0 } }, /needs at least 24 mm/) && says({ p: { webWeld: 1, rows: 1, edge: 5 } }, /only 10 mm long/) && !says({ p: { webWeld: 1 } }, /needs at least/), 'welded at both, angles shorter than four times the fillet are said (AISC 360-16 J2.2b)');
  ok(!make({ p: { gCol: 500 } }).b.problems.length, 'the bolt line on the column says nothing for a weld');
  // the site weld is in the weld list, under the beam's assembly, and in no assembly's shop labor in the KISS file
  const q = make(), shop = make({ p: { webWeld: 1 } });
  const rows = Wl.weldRows(q.m.state, q.b, q.k);
  ok(rows.length === 4 && rows.every((r) => r.mark === 'B1' && r.kind === 'fillet' && near(r.length, L)), 'the weld list has the four site welds', JSON.stringify(rows.map((r) => r.mark + ' ' + r.length)));
  const welded = (x) => Ks.kissFile(x.m.state, x.b, x.k, { metric: true }).lines.filter((l) => /^L,Weld,/.test(l));
  ok(welded(q).length === 0 && welded(shop).length === 1 && /^L,Weld,4,/.test(welded(shop)[0]), 'KISS: the four shop welds to the beam web, and no site weld', welded(q).concat(welded(shop)).join(' / '));
  // AISC 360-16 J2.2b and Table J2.4: the biggest by the edge of the angle's leg (3/8 in.: 7.9 mm), not by the thinner web of the column it is welded onto
  const sizes = (o) => { const x = make(o); return Cs.constructability(x.m.state, x.b, { rules: ['weld'] }).map((pr) => pr.msg.vars.which + ' ' + pr.msg.vars.limit + ' ' + pr.msg.vars.t).join(); };
  ok(sizes() === '' && sizes({ col: 'W8x31' }) === '', '6 mm on a 3/8 in. angle is inside the limits, also on a W8x31 whose web is 7.2 mm', sizes({ col: 'W8x31' }));
  ok(sizes({ col: 'W8x31', p: { weld: 9 } }) === 'max 7.9 9.5', 'a 9 mm fillet is over the limit of the angle\'s edge', sizes({ col: 'W8x31', p: { weld: 9 } }));
  ok(sizes({ p: { weld: 4 } }) === 'min 5 9.5' && sizes({ col: 'W8x31', p: { weld: 4, angle: 'L4x4x1/2' } }) === 'min 5 11', 'the smallest goes by the thinner of the leg and the flange', sizes({ p: { weld: 4 } }) + ' / ' + sizes({ col: 'W8x31', p: { weld: 4, angle: 'L4x4x1/2' } }));
  ok(Md.readModel(JSON.stringify(q.m.state)).state.connections[0].params.colWeld === 1, 'kept in the file');
  const old = JSON.parse(JSON.stringify(q.m.state)); delete old.connections[0].params.colWeld;
  ok(Md.readModel(JSON.stringify(old)).state.connections[0].params.colWeld === 0, 'a file from before has them bolted');
}

section('Cut-list nesting into stock lengths with kerf (D24)');
{
  const N = await load('nest.js');
  const one = (pieces, o) => N.nestBars(pieces, o).groups[0];
  const a = one([{ mark: 'b1', profile: 'W16x26', material: 'A992', length: 1700, count: 7 }], { stock: [6000], kerf: 3 });
  ok(a.bars.length === 3 && a.bars.map((b) => b.cuts.length).join() === '3,3,1' && a.bars[0].drop === 6000 - 5100 - 9, '7 × 1700 from 6 m bars, 3 mm kerf: 3 bars (3 + 3 + 1), drop 891 on a full bar');
  const b = one([{ mark: 'x', profile: 'C', material: 'A36', length: 2998.5, count: 2 }], { stock: [6000], kerf: 3 });
  ok(b.bars.length === 1 && b.bars[0].drop === 0, 'two cuts of 2998.5 + 2 kerfs fill a 6 m bar exactly (no kerf after the last cut)');
  const c = one([{ mark: 'y', profile: 'C', material: 'A36', length: 3000, count: 2 }], { stock: [6000, 12000], kerf: 3 });
  ok(c.bars.length === 1 && c.bars[0].stock === 12000, 'two 3000 cuts with kerfs do not fit 6 m: one 12 m bar (shrunk only as far as it fits)');
  const d = one([{ mark: 'z', profile: 'L', material: 'A36', length: 2500, count: 4 }, { mark: 'w', profile: 'L', material: 'A36', length: 7000, count: 1 }], { stock: [6000, 9000, 12000], kerf: 3 });
  const total = d.bars.reduce((t, x) => t + x.used + 3 * x.cuts.length + x.drop, 0);
  ok(d.bars.length === 2 && d.bars[0].cuts[0].length === 7000 && near(total, d.bought, 3 * 2 + 1e-6), 'longest first: 7000 + 2500 on one bar, 3 × 2500 on another; used + kerfs + drop = bought (' + d.bars.map((x) => x.stock).join(' + ') + ')');
  ok(d.bars.every((x) => [6000, 9000, 12000].includes(x.stock)) && d.bars.some((x) => x.stock === 9000 || x.stock === 12000), 'bars shrunk to the shortest stock length that still takes their cuts');
  const e = one([{ mark: 'long', profile: 'W', material: 'A992', length: 13000, count: 1 }], { stock: [6000, 12000] });
  ok(e.tooLong.join() === 'long' && e.bars.length === 0, 'a piece longer than every stock length is listed, not nested');
  const f = one([{ mark: 'k', profile: 'W', material: 'A992', length: 1000, count: 3 }], { stock: [6000], kerf: 3, trim: 20, keep: 500 });
  ok(f.bars[0].drop === 6000 - 20 - 3000 - 9 && !f.bars[0].scrap, 'end trim 20 taken once; a 2971 drop is kept (≥ 500), not scrap');
  const mk = Mk.markParts(built);
  const r = N.nestBars(N.piecesFromMarks(mk), { stock: [12000], kerf: 3 });
  ok(r.groups.length === 3 && r.groups.every((g) => g.bars.every((x) => x.used + 3 * x.cuts.length <= 12000 + 3)) && near(r.totals.used, mk.parts.filter((p) => p.type !== 'plate').reduce((t, p) => t + Math.round(p.length * 10) / 10 * p.count, 0), 1e-6), 'the sample\'s beams, columns and brace (3 profiles) nested into 12 m bars; plates left to sheet cutting');
  const T = N.cutListTables(r);
  ok(T.summary.length === 1 + 3 + 1 && T.summary[0][0] === 'Profile' && T.summary[T.summary.length - 1][0] === 'Total' && T.summary[T.summary.length - 1][3] === String(r.totals.bars), 'cut list tables: a summary row per profile and a total (bars to buy ' + r.totals.bars + ')');
  ok(T.bars.length === 1 + r.totals.bars && T.bars.slice(1).every((row) => /^(\S+ \d+)( \+ \S+ \d+)*$/.test(row[3])), 'one row per bar, its cuts as "mark length + …"');
}

// ---------------------------------------------------------------------------
section('Cut list: stock lengths by profile');
{
  const N = await load('nest.js');
  const { by, bad } = N.readStockBy('W* c*: 12000; W16x26: 9000 ;HSS6x6x1/4: 6000, 9000');
  ok(!bad.length && JSON.stringify(by) === JSON.stringify({ 'W*': [12000], 'C*': [12000], W16X26: [9000], 'HSS6X6X1/4': [6000, 9000] }), 'rules read: several profiles to a rule, commas or spaces', JSON.stringify(by));
  ok(N.readStockBy('W* 12000; L*: 50; : 6000; HSS*: 6000: 9000; C*: six').bad.length === 5 && !N.readStockBy('').bad.length, 'a rule without a colon, names or a length in range is reported, not guessed');
  const stock = { ...by, '*': [6000] }, of = (p) => N.stockFor(stock, p).join();
  ok(of('W16x26') === '9000' && of('W 12 x 50') === '12000' && of('HSS6x6x1/4') === '6000,9000' && of('L3x3x1/4') === '6000', 'the exact name first, then the longest name with *, then every other profile');
  const pc = (profile) => ({ mark: profile, profile, material: 'A992', length: 5000, count: 1 }), r = N.nestBars([pc('W12x50'), pc('L3x3x1/4')], { stock, kerf: 3 });
  ok(r.groups.map((g) => g.profile + ':' + g.bars[0].stock).join() === 'L3x3x1/4:6000,W12x50:12000', 'each profile is cut from its own bars', JSON.stringify(r.groups.map((g) => g.bars)));
}

// ---------------------------------------------------------------------------
section('Cut list with shop splices (nest-splice.js)');
{
  const N = await load('nest.js'), Sp = await load('nest-splice.js');
  const pc = (length, count, o = {}) => ({ mark: 'a' + length, profile: 'W8x13', material: 'A992', length, count, ...o });
  const cut = (pieces, o = {}) => N.nestBars(pieces, { stock: [6000], kerf: 5, splice: { min: 1000 }, ...o });
  const all = (r) => r.groups.flatMap((g) => g.bars.flatMap((b) => b.cuts));
  // every piece is there in full, nothing shorter than the least, no bar overfilled
  const sound = (r, pieces, min = 1000) => {
    const want = pieces.reduce((t, p) => t + p.length * p.count, 0), got = all(r).reduce((t, c) => t + c.length, 0);
    const by = new Map(); for (const c of all(r)) if (c.of) by.set(c.of, [...(by.get(c.of) || []), c]);
    return near(want, got, 0.5) && all(r).every((c) => !c.of || c.length >= min) && r.groups.every((g) => g.bars.every((b) => b.cuts.reduce((t, c) => t + c.length, 0) + 5 * (b.cuts.length - 1) <= b.stock + 1e-6))
      && [...by.values()].every((l) => { l.sort((p, q) => p.seg - q.seg); return l.length === l[0].segs && l.every((c, i) => c.seg === i + 1 && near(c.at, i ? l[i - 1].at + l[i - 1].length : 0)); });
  };
  const P5 = [pc(3900, 6)], plain = N.nestBars(P5, { stock: [6000], kerf: 5 }), sp = cut(P5);
  ok(plain.totals.bars === 6 && plain.totals.splices === 0 && sp.totals.bars === 4 && sp.totals.splices === 2 && sound(sp, P5), 'six 3.9 m pieces: 6 bars of 6 m whole, 4 with two splices (' + sp.totals.bars + ', ' + sp.totals.splices + ')');
  const long = [pc(8000, 1), pc(13000, 1)], l = cut(long), L = N.spliceList(l);
  ok(l.groups[0].tooLong.length === 0 && L.find((r) => r.length === 8000).at.length === 1 && L.find((r) => r.length === 13000).at.length === 2 && sound(l, long), 'longer than a bar: 8 m in two, 13 m in three');
  ok(cut([pc(18500, 1)]).groups[0].tooLong.join() === 'a18500', 'what does not fit in three bars is still listed as too long');
  ok(cut([pc(8000, 1, { whole: true }), pc(4000, 6, { whole: true })]).totals.splices === 0 && cut([pc(8000, 1, { whole: true })]).groups[0].tooLong.length === 1, 'a piece to keep whole is never spliced');
  const z = cut([pc(8000, 2, { zones: [[2500, 3000]] })]), zs = N.spliceList(z);
  ok(zs.length === 1 && zs[0].count === 2 && zs[0].at[0] >= 2500 && zs[0].at[0] <= 3000, 'the splice stands where the piece allows it: ' + zs[0].at.join());
  ok(cut([pc(8000, 1, { zones: [[500, 900]] })]).groups[0].tooLong.length === 1, 'and with no place for it, the piece is not cut');
  const mix = [pc(5200, 7), pc(3100, 9), pc(2300, 11), pc(7400, 3), pc(1500, 4)], mx = cut(mix), whole = cut(mix.map((p) => (p.length > 6000 ? p : { ...p, whole: true })));
  ok(sound(mx, mix) && mx.totals.bars <= whole.totals.bars, 'a mixed list: complete, and no more bars than with whole pieces (' + mx.totals.bars + ' against ' + whole.totals.bars + ')');
  const T = N.cutListTables(l);
  ok(T.splices.length === L.length + 2 && T.splices.at(-1)[3] === '3' && T.bars.some((r) => /a8000 \(1\/2\) /.test(r[3])) && N.cutListTables(plain).splices.length === 0, 'the tables: each piece says which it is, and the splices have their own');
  // from a model: away from holes, copes and welded plates, of every part with the mark
  const m = new Md.Model(Md.starterState('Splices'));
  let b1;
  m.change('set', (tx) => {
    b1 = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 4000], end: [8000, 0, 4000] });
    tx.addHole(b1, { face: 'web', x: 3000, y: 0, d: 20 });
    tx.setAttach([tx.addMember({ type: 'plate', profile: 'PL10x80', start: [5000, 50, 3850], end: [5000, 50, 4150], position: 'middle', rotation: 90 })], b1, 5);
  });
  const b = build(m.state), mk = Mk.markParts(b), zn = Sp.spliceZones(b, [b1], 150);
  ok(zn.length === 3 && near(zn[0][1], 2840) && near(zn[1][0], 3160) && zn[1][1] < 4850 && zn[1][1] > 4700 && zn[2][0] > 5150 && zn[2][0] < 5300, 'zones of a beam with a hole at 3000 and a plate at 5000', JSON.stringify(zn));
  const from = N.piecesFromMarks(mk, b, { keep: 'w12* xx' }), no = N.piecesFromMarks(mk, b, { keep: 'W12' });
  ok(from.length === 1 && from[0].whole === true && no[0].whole === false && !('zones' in N.piecesFromMarks(mk)[0]), 'never splice: by mark or profile, * for all that start so');
}

// ---------------------------------------------------------------------------
section('Straight steel stair from rise, going and width (D23, geometry)');
{
  const St = await load('stair.js');
  const pr = (nm) => Pr.getProfile(nm);
  const cs = St.cleanStair({ x: 1000, y: 2000, z: 0, dir: 90, rise: 3000, going: 280, width: 1000, stringer: 'C10x15.3' });
  ok(cs.ok && cs.stair.maxRiser === 178 && cs.stair.tread.t === 6, 'cleanStair fills the defaults (max riser 178, 6 mm treads)');
  ok(!St.cleanStair({ rise: 'x' }).ok && !St.cleanStair({ rise: 20000 }).ok && !St.cleanStair({ going: 50 }).ok, 'bad rise, going refused');
  const g = St.stairGeometry(cs.stair, pr);
  ok(g.n === 17 && near(g.riser, 3000 / 17, 1e-9) && g.treads === 16 && g.run === 16 * 280, '3000 rise at ≤ 178: 17 risers of 176.5, 16 treads, run 4480');
  ok(g.parts.length === 2 + 16 && g.parts.filter((p) => p.type === 'stringer').length === 2 && g.parts.filter((p) => p.type === 'plate').every((p) => p.profileName === 'PL6x305' && p.attachTo === 'stringerL'), 'two stringers and 16 tread plates PL6x305 (going + 25 nosing), all welded to the left stringer');
  const t1 = g.parts.find((p) => p.key === 'tread1'), t16 = g.parts.find((p) => p.key === 'tread16');
  ok(near(t1.start[2] + 3, g.riser, 1e-9) && near(t16.start[2] + 3, 16 * g.riser, 1e-9), 'tread tops at 1 × and 16 × the riser');
  ok(near(Math.hypot(t1.end[0] - t1.start[0], t1.end[1] - t1.start[1]), 1000, 1e-9) && near((t1.start[0] + t1.end[0]) / 2, 1000, 1e-9), 'treads span the 1000 clear width, across the climb (dir 90°: along x)');
  // the nosing of tread i sits (i − 1)·going along the climb, in front by 25: tread center along = (i − 1)·280 − 25 + 305/2
  ok(near(t1.start[1] - 2000, -25 + 152.5, 1e-9) && near(t16.start[1] - 2000, 15 * 280 - 25 + 152.5, 1e-9), 'treads step 280 along the climb, nosings 25 in front of each riser');
  const sL = g.parts.find((p) => p.key === 'stringerL');
  const C = pr('C10x15.3'), slope = (sL.end[2] - sL.start[2]) / Math.hypot(sL.end[0] - sL.start[0], sL.end[1] - sL.start[1]);
  ok(near(slope, g.riser / 280, 1e-9) && near(sL.start[2], 0, 1e-9) && near(sL.end[2], 3000, 1e-9) && near(Math.abs(sL.start[0] - 1000), 500 + C.width / 2, 1e-9), 'stringers at the stair\'s pitch (' + g.pitch.toFixed(1) + '°), from floor to floor, outside the clear width');
  // top edge 50 above the nosing line: the axis is (d/2 − 50) below it square to the slope
  const along = (p) => p[1] - 2000, nose = (a) => g.riser * (a + 280) / 280;
  const mid = sL.start.map((v, i) => (v + sL.end[i]) / 2);
  ok(near(nose(along(mid)) - mid[2], (C.depth / 2 - 50) / Math.cos(Math.atan(g.riser / 280)), 1e-6), 'the stringer\'s top edge runs 50 mm above the nosings');
  ok(!g.problems.length && near(g.blondel, 2 * 3000 / 17 + 280, 1e-9), 'a good stair: no warnings (2r + g = ' + g.blondel.toFixed(0) + ')');
  const steep = St.stairGeometry(St.cleanStair({ rise: 3000, going: 220, maxRiser: 220, stringer: 'C10x15.3' }).stair, pr);
  ok(['riser', 'going'].every((c) => steep.problems.some((p) => p.code === c)) && steep.problems.every((p) => typeof p.text === 'string'), 'a steep one: riser and going warnings (IBC 1011.5.2)');
  ok(St.stairGeometry(St.cleanStair({ stringer: 'NOPE' }).stair, pr).problems.some((p) => p.code === 'stringer'), 'an unknown stringer says so');
  ok(g.welds.length === 32 && g.welds.every((w) => w.size === 6), 'each tread welded to both stringers (32 welds, 6 mm)');
}

// ---------------------------------------------------------------------------
section('Stairs in the model: build, marks, clash, move, copy, files (D23)');
{
  const St = await load('stair.js');
  const Tf = await load('transform.js');
  const Cb = await load('clipboard.js');
  const Cl = await load('clash.js');
  const m = new Md.Model(Md.starterState('Stairs'));
  let id;
  m.change('Stair', (tx) => { id = tx.addStair({ x: 1000, y: 2000, z: 0, dir: 90, rise: 3000, phase: 1 }); });
  ok(/^s\d+$/.test(id) && m.stair(id).stringer === 'C10x15.3' && m.stair(id).going === 280, 'addStair fills the defaults (C10x15.3 stringers, going 280)');
  const b = build(m.state);
  const parts = b.parts.filter((p) => p.stair === id);
  ok(parts.length === 18 && parts.filter((p) => p.type === 'stringer').length === 2 && parts.every((p) => p.id.startsWith(id + '.')), 'build: 2 stringers + 16 treads, ids under the stair');
  ok(parts.filter((p) => p.type === 'stringer').every((p) => p.ifc === 'IfcMember') && parts.filter((p) => p.type === 'plate').every((p) => p.ifc === 'IfcPlate' && p.attachTo === id + '.stringerL'), 'stringers are IfcMember, treads IfcPlate welded to the left stringer');
  ok(b.welds.filter((w) => w.stair === id).length === 32 && b.problems.filter((x) => x.ref === id).length === 0, '32 tread welds, no warnings');
  const mk = Mk.markParts(b);
  const asm = mk.asmMark.get(id + '.stringerL');
  ok(asm === 'ST1' && parts.every((p) => mk.asmOf.get(p.id) === id + '.stringerL') && /^st\d$/.test(mk.partMark.get(id + '.stringerL')), 'one assembly ST1 (part marks st…, treads p…)');
  ok(Cl.clashCheck(m.state, b).clashes.length === 0, 'its treads and stringers do not clash with each other');
  // a stair whose rise is out of range is warned about, an unknown stringer refused (hard)
  m.change('Steep', (tx) => tx.updateStair(id, { going: 220, maxRiser: 220 }));
  ok(build(m.state).problems.some((x) => x.ref === id && /IBC 2021/.test(x.text)), 'a steep stair: the IBC warning shows in the problems');
  m.change('Back', (tx) => tx.updateStair(id, { going: 280, maxRiser: 178 }));
  let threw = false; try { m.change('Bad', (tx) => tx.updateStair(id, { rise: 'x' })); } catch { threw = true; }
  ok(threw && m.stair(id).rise === 3000, 'a bad rise is refused and nothing changes');
  // a flat-bar stringer stands on edge
  m.change('PL', (tx) => tx.updateStair(id, { stringer: 'PL12x250' }));
  const pl = build(m.state).byId.get(id + '.stringerL');
  ok(pl && Math.abs(pl.frame.u[2]) > 0.5 && pl.profile.kind === 'PL', 'a PL12x250 stringer stands on edge (its width up the slope)');
  m.change('C', (tx) => tx.updateStair(id, { stringer: 'C10x15.3' }));
  // rotate 90° about (0, 0): the foot moves, the climb turns
  m.change('Rot', (tx) => Tf.transformRefs(tx, m.state, [{ kind: 'stair', id }], Tf.rotateXf([0, 0], 90)));
  ok(near(m.stair(id).x, -2000, 1e-6) && near(m.stair(id).y, 1000, 1e-6) && near(m.stair(id).dir, 180, 1e-9), 'rotate 90°: foot (1000, 2000) → (−2000, 1000), climb 90° → 180°');
  m.change('Mir', (tx) => Tf.transformRefs(tx, m.state, [{ kind: 'stair', id }], Tf.mirrorXf([0, 0], [1, 0])));
  ok(near(m.stair(id).y, -1000, 1e-6) && near(m.stair(id).dir, 180, 1e-9), 'mirror in y = 0: the foot flips, a climb along −x stays −x');
  ok(Tf.ghostLines(m.state, [{ kind: 'stair', id }], [0, 0, 0]).length === 5, 'its ghost while moving: plan outline and climb line');
  // copy and paste
  const cp = Cb.copyClip(m.state, [{ kind: 'stair', id }]);
  ok(cp && cp.counts.stairs === 1, 'a stair copies');
  const rc = Cb.readClip(JSON.parse(JSON.stringify(cp.clip)));
  let pasted;
  m.change('Paste', (tx) => { pasted = Cb.pasteInto(tx, rc, [0, 5000, 0]); });
  ok(pasted.refs.length === 1 && pasted.refs[0].kind === 'stair' && near(m.state.stairs[1].y, m.stair(id).y + 5000, 1e-6), 'pasted 5000 along y');
  const b2 = build(m.state);
  const mk2 = Mk.markParts(b2);
  ok(mk2.asmMark.get(m.state.stairs[1].id + '.stringerL') === mk2.asmMark.get(id + '.stringerL'), 'the copy is the same assembly mark');
  // phases, delete, save and open
  m.change('Ph', (tx) => tx.setPhaseOf([{ kind: 'stair', id }], 2));
  ok(m.stair(id).phase === 2 && build(m.state).byId.get(id + '.tread1').phase === 2, 'a stair goes to phase 2 with its parts');
  const back = Md.readModel(m.toJSON());
  ok(JSON.stringify(back.state.stairs) === JSON.stringify(m.state.stairs) && back.warnings.length === 0, 'stairs survive save → open');
  const tj = JSON.parse(m.toJSON()); tj.stairs.push({ rise: -5 }); delete tj.stairs[0].going;
  const rb = Md.readModel(JSON.stringify(tj));
  ok(rb.state.stairs.length === 2 && rb.state.stairs[0].going === 280 && rb.warnings.length === 1, 'a broken stair in a file is left out with a warning; a missing field takes its default');
  const old = JSON.parse(m.toJSON()); delete old.stairs;
  ok(Md.readModel(JSON.stringify(old)).state.stairs.length === 0, 'a file from before stairs opens with none');
  // IFC and NC
  const ifc = writeIfc(m.state, b2, Object.assign(mk2, { footingMark: new Map() }), Rb.bendingSchedule([]), {});
  ok((ifc.match(/IFCMEMBER\(/g) || []).length === 4 && (ifc.match(/IFCPLATE\(/g) || []).length === 32, 'IFC: 4 stringers as IfcMember, 32 treads as IfcPlate');
  const sl = b2.byId.get(id + '.stringerL');
  ok(Nc.readNc1(Nc.writeNc1(sl, { order: 'S', mark: 'st1', count: 2 })).header.code === 'U', 'NC: a channel stringer goes out as a U profile');
  // drawings: the stair has its assembly sheet; plans show it
  const mkD = Object.assign(Mk.markParts(b2), { footingMark: new Map() });
  let set = null, err = '';
  try { set = Dw.drawingSet(m.state, b2, mkD, { date: '2026-10-13' }); } catch (e) { err = e.message; }
  const stSheet = set?.sheets.find((sh) => sh.id === 'assembly:' + mkD.asmMark.get(id + '.stringerL'));
  ok(!!stSheet && stSheet.items.length > 50 && set.sheets.some((sh) => sh.kind === 'plan' && sh.prints && Object.keys(sh.prints).some((k) => k.startsWith('part:' + id + '.'))), 'drawings: an assembly sheet for the stair, and the plans draw it', err);
  m.change('Del', (tx) => tx.removeStairs([id]));
  ok(m.state.stairs.length === 1 && !build(m.state).parts.some((p) => p.stair === id), 'delete removes the stair and all its parts');
}

// ---------------------------------------------------------------------------
section('Shear tabs: square, on a web, skewed and sloped (D5, D6, D7)');
{
  const Cl = await load('clash.js');
  const W12 = Pr.getProfile('W12x50'), W16 = Pr.getProfile('W16x26'), STD = Cn.SHEARTAB_DEFAULTS;
  /** One column at the origin (turned `rot`) and one beam from it toward (dx, dy, dz). */
  const joint = (dx, dy, dz = 0, rot = 0) => {
    const m = new Md.Model(Md.starterState('T'));
    const c = m.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000], rotation: rot }));
    const b = m.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [dx, dy, 4000 + dz] }));
    const j = m.change('ST', (tx) => tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: c }));
    return { m, c, b, j, built: build(m.state) };
  };
  const coaxial = (bt, j) => {
    const plate = bt.parts.find((p) => p.conn === j), beam = bt.parts.find((p) => p.type === 'beam');
    const bolts = bt.bolts.filter((x) => x.conn === j);
    const ph = plate.holes.map((h) => Dw.holeGeom(plate, h).c), bh = beam.holes.map((h) => Dw.holeGeom(beam, h).c);
    const onAxis = (b, q) => { const d = G.sub(q, b.head), along = G.dot(d, b.axis); return G.len(G.sub(d, G.mul(b.axis, along))) < 1e-6 && along > 0 && along < b.length; };
    return bolts.length === 3 && bolts.every((b) => ph.some((q) => onAxis(b, q)) && bh.some((q) => onAxis(b, q)));
  };
  const sq = joint(6000, 0);
  ok(!sq.built.problems.length, 'square shear tab on a flange: builds with no problems', JSON.stringify(sq.built.problems));
  const beamPart = sq.built.byId.get(sq.b);
  ok(near(beamPart.setback.start, W12.d / 2 + STD.gap, 1e-6), 'the beam is cut back to the flange face + the 13 mm gap (' + beamPart.setback.start.toFixed(2) + ')');
  ok(beamPart.holes.filter((h) => h.face === 'web').length === 3 && sq.built.parts.find((p) => p.conn === sq.j).holes.length === 3, '3 holes in the beam web, 3 in the tab');
  ok(coaxial(sq.built, sq.j), 'each of the 3 bolts runs through a tab hole and a web hole');
  const tabPart = sq.built.parts.find((p) => p.conn === sq.j);
  ok(tabPart.attachTo === sq.c && tabPart.profileName === 'PL10x115' && near(tabPart.length, 2 * 75 + 2 * 38, 1e-6), 'the tab PL10x115 × 226 is shop-welded to the column (part of its assembly)');
  ok(sq.built.bolts.filter((x) => x.conn === sq.j).every((x) => near(x.grip, 10 + W16.tw, 1e-9) && x.length === Math.ceil((10 + W16.tw + 30) / 5) * 5), 'bolt grip = tab + beam web; length rounded up to 5');
  ok(Cl.clashCheck(sq.m.state, sq.built).clashes.length === 0, 'clash check: beam, tab and column do not run into each other');
  const web = joint(6000, 0, 0, 90);
  ok(!web.built.problems.length && near(web.built.byId.get(web.b).setback.start, W12.tw / 2 + STD.gap, 1e-6) && Cl.clashCheck(web.m.state, web.built).clashes.length === 0, 'on a column web: cut back to tw/2 + gap, no clash, no problems');
  for (const [label, dx, dy, dz] of [['skewed 30° in plan', 6000 * Math.cos(Math.PI / 6), 6000 * Math.sin(Math.PI / 6), 0], ['skewed 45°', 4243, 4243, 0], ['sloped 1 in 10', 6000, 0, 600], ['skewed 20° and sloped down', 5638, 2052, -400]]) {
    const k = joint(dx, dy, dz);
    const hard = k.built.problems.filter((p) => p.hard);
    ok(!hard.length && coaxial(k.built, k.j) && Cl.clashCheck(k.m.state, k.built).clashes.length === 0, label + ': builds, bolts through both holes, no clash (cut back ' + k.built.byId.get(k.b).setback.start.toFixed(1) + ' mm)', JSON.stringify(hard));
  }
  const far = joint(2000, 0, 6000);
  ok(far.built.problems.some((p) => p.hard), 'a beam rising at 72° (more than 60° off the face): refused with a reason');
  // end plate on a web, and the similar joints keep the connection's type
  const ew = (() => { const m = new Md.Model(Md.starterState('E')); const c = m.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 6000], rotation: 90 })); const b = m.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] })); m.change('EP', (tx) => tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c })); return { m, b, built: build(m.state) }; })();
  ok(!ew.built.problems.some((p) => p.hard) && Cl.clashCheck(ew.m.state, ew.built).clashes.length === 0, 'end plate on a column web: builds, no clash');
  ok(throws(() => sq.m.change('dup', (tx) => tx.addConnection({ type: 'endplate', beam: sq.b, end: 'start', column: sq.c })), /already/), 'an end plate where a shear tab is: refused (one connection per beam end)');
  const back = Md.readModel(sq.m.toJSON()).state;
  ok(back.connections.length === 1 && back.connections[0].type === 'sheartab' && back.connections[0].params.eh === 65, 'a shear tab survives save → open');
}

// ---------------------------------------------------------------------------
section('Weld symbols on assembly drawings (D8)');
{
  const mkOf = (st) => { const b = build(st); const k = Mk.markParts(b); k.footingMark = Mk.markFootings(st.footings); return [b, k]; };
  const [b0, k0] = mkOf(sample.state);
  const set = Dw.drawingSet(sample.state, b0, k0, { date: '2026-10-13' });
  const B1 = set.sheets.find((x) => x.number === 'A-B1'), C1 = set.sheets.find((x) => x.number === 'A-C1');
  ok(B1.welds.length === 2 && B1.welds.every((w) => w.size === 8 && w.allAround), 'A-B1: two fillet symbols, 8 mm, all around (one per end plate)');
  ok(C1.welds.length === 1 && C1.welds[0].allAround, 'A-C1: one all-around symbol at the base plate');
  const tris = B1.items.filter((i) => i.k === 'path' && i.closed && !i.fill && i.pts.length === 3);
  ok(tris.length === 2 && tris.every((q) => near(q.pts[0][0], q.pts[1][0], 1e-9) && q.pts[1][1] < q.pts[0][1]), 'each a fillet triangle below its reference line, upright leg on the left (AWS A2.4 arrow side)');
  ok(B1.items.filter((i) => i.k === 'circle' && near(i.r, 1.2, 1e-9)).length === 2 && B1.items.filter((i) => i.k === 'path' && i.fill && i.pts.length === 3).length === 2, '… with the all-around circle and a filled arrowhead');
  const xs = B1.welds.map((w) => w.x).sort((a, b) => a - b);
  ok(xs[1] - xs[0] > 100, 'the two arrows point at the two ends of the beam');
  // a shear tab on a column: one symbol, both sides (not all around)
  const m = new Md.Model(Md.starterState('W'));
  const c = m.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }));
  const bm = m.change('B', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3500], end: [6000, 0, 3500] }));
  m.change('ST', (tx) => tx.addConnection({ type: 'sheartab', beam: bm, end: 'start', column: c }));
  const [b1, k1] = mkOf(m.state);
  const colSheet = Dw.drawingSet(m.state, b1, k1, {}).sheets.find((x) => x.kind === 'assembly' && x.number.startsWith('A-C'));
  ok(colSheet.welds.length === 1 && colSheet.welds[0].size === 6 && !colSheet.welds[0].allAround, 'a shear tab on a column: one 6 mm fillet symbol, not all around');
}

// ---------------------------------------------------------------------------
section('Metric bars (BS 4449 / BS 8666) and shape codes (ACI 315, BS 8666) (D9)');
{
  ok(Rb.BAR_SETS.bs.join() === 'H8,H10,H12,H16,H20,H25,H32,H40', 'BS 4449 bars H8–H40');
  const h16 = Rb.BARS.get('H16'), h25 = Rb.BARS.get('H25');
  ok(Rb.BAR_SETS.bs.every((n) => { const b = Rb.BARS.get(n); return near(b.mass, Math.PI * b.db * b.db / 4 * 7850e-6, 1e-12); }) && near(h16.mass, 1.578, 0.0005), 'nominal mass = nominal section × 7850 kg/m³ (H16 ' + h16.mass.toFixed(3) + ' kg/m)');
  ok(h16.r === 32 && h16.bendD === 64 && h16.P === 130 && h25.r === 87 && h25.P === 240 && Rb.hookLeg(h25) === 240, 'BS 8666:2020 minimums: H16 r 32 (former 64), P 130; H25 r 87, P 240; a hook leg = P');
  ok(near(Rb.cutLength('L', { A: 1500, B: 240 }, h25), 1500 + 240 - 0.5 * 87 - 25, 1e-9) && near(Rb.cutLength('U', { A: 1850, B: 130, C: 130 }, h16), 1850 + 130 + 130 - 32 - 32, 1e-9), 'cut lengths by BS 8666 shape 11 (A + B − 0.5r − d) and 21 (A + B + C − r − 2d)');
  ok(Rb.shapeCode('S', 'bs8666') === '00' && Rb.shapeCode('L', 'bs8666') === '11' && Rb.shapeCode('U', 'bs8666') === '21' && Rb.shapeCode('U', 'aci') === '2' && Rb.shapeCode('L', 'aci') === '' && Rb.shapeCode('L') === 'L', 'shape codes: BS 8666 00 / 11 / 21, ACI 315 Type 2 for a bar hooked both ends, DetailCraft S / L / U');
  ok(Rb.barLabel('#5', 'metric') === '#16' && Rb.barLabel('#11', 'metric') === '#36' && Rb.barLabel('#3', 'metric') === '#10' && Rb.barLabel('H16', 'metric') === 'H16', 'soft-metric names (ACI 315 Table 1): #3 = #10, #5 = #16, #11 = #36');
  // a footing in BS bars: marks, schedule in BS 8666 codes, hook legs P, BS cut lengths
  const m = new Md.Model(Md.starterState('BS'));
  m.change('F', (tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 600, concrete: 'C30/37', mat: { barX: 'H16', sX: 200, barY: 'H16', sY: 200, cover: 75, hooks: true }, starters: { on: true, bar: 'H20', nx: 2, ny: 2, sx: 250, sy: 250, projection: 600, hook: true } }));
  const sch = Rb.bendingSchedule(m.state.footings);
  ok(sch.rows.length === 2 && sch.rows.every((r) => /^H(16|20)F1$/.test(r.mark)), 'marks H16F1, H20F1 (no clash with ASTM #… marks)', sch.rows.map((r) => r.mark).join());
  const mat = sch.rows.find((r) => r.bar === 'H16'), st = sch.rows.find((r) => r.bar === 'H20');
  ok(mat.shape === 'U' && mat.dims.B === 130 && near(mat.length, (2000 - 150) + 130 + 130 - 32 - 32, 1e-9), 'mat bars: U with 130 hook legs (P), cut 2046 by BS 8666 21');
  ok(st.shape === 'L' && st.dims.B === 190 && near(st.length, st.dims.A + 190 - 35 - 20, 1e-9), 'starters: L with a 190 leg (P for H20), cut by shape 11');
  const tb = Rb.scheduleTable(sch.rows, { codes: 'bs8666' });
  const row = tb.find((r) => r[0] === 'H16F1');
  ok(row[2] === '21' && row[3] === '130' && row[4] === '1850' && row[5] === '130', 'schedule in BS 8666: shape 21 with A, B (the middle), C = 130, 1850, 130');
  ok(Rb.footingProblems(m.state.footings[0]).length === 0, 'no warnings for a sound BS footing (spacing to EN 1992-1-1 8.2: ≥ max(20, d))');
  const us = Rb.scheduleTable(Rb.bendingSchedule(sample.state.footings).rows, { codes: 'aci', naming: 'metric' });
  const usBars = us.slice(1).filter((r) => !r.isTotal);   // MW.1795: the size totals and the total follow the bars
  ok(usBars.every((r) => /^#(1[0369]|2[25]|29|3[26])$/.test(r[1])) && usBars.some((r) => r[2] === '2'), 'the sample\'s schedule with soft-metric names and ACI types (#16, Type 2 …)');
}

// ---------------------------------------------------------------------------
section('Rebar');
const schedule = Rb.bendingSchedule(sample.state.footings);
{
  const b5 = Rb.BARS.get('#5'), b9 = Rb.BARS.get('#9');
  ok(Rb.BAR_SETS.astm.length === 9 && near(b5.db, 15.875) && near(b5.mass, 1.043 * 1.48816394) && near(b5.area, 0.31 * 645.16), '#3–#11 (ASTM A615 Table 1); #5 = 15.875 mm, 1.552 kg/m, 200 mm²');
  ok(near(b5.bendD, 6 * b5.db) && near(b9.bendD, 8 * b9.db), 'bend diameters 6·db (#3–#8), 8·db (#9–#11) (ACI 318-19 Table 25.3.1)');
  ok(near(Rb.hookLeg(b5), 3 * b5.db + b5.db + 12 * b5.db), '90° hook leg = D/2 + db + 12·db = 16·db for #5');
  // cut length two ways: the formula and the drawn centerline
  for (const [shape, dims] of [['S', { A: 1850 }], ['L', { A: 1243, B: 305 }], ['U', { A: 1850, B: 254, C: 254 }], ['U', { A: 3000, B: 400, C: 250 }]]) {
    for (const bar of ['#4', '#5', '#9']) {
      const b = Rb.BARS.get(bar);
      const f = Rb.cutLength(shape, dims, b), c = Rb.centerlineLength(Rb.centerline2d(shape, dims, b));
      ok(near(f, c, 1e-9), shape + ' ' + bar + ': cut length formula = centerline length (' + f.toFixed(1) + ')');
    }
  }
  const u = Rb.centerline2d('U', { A: 1850, B: 254, C: 254 }, b5);
  const xs = u.flatMap((s) => [s.a[0], s.b[0]]), ys = u.flatMap((s) => [s.a[1], s.b[1]]);
  ok(near(Math.min(...xs) - b5.db / 2, 0, 1e-9) && near(Math.max(...xs) + b5.db / 2, 1850, 1e-9) && near(Math.max(...ys), 254, 1e-9), 'U bar centerline spans exactly A out-to-out and B tall');
  const lay = Rb.layout(2000 - 150 - b5.db, 250);
  ok(lay.n === 9 && lay.spacing <= 250, '2000 footing, 75 cover, #5 at 250 max → 9 bars at ' + lay.spacing.toFixed(1));
  const rows = schedule.rows;
  ok(rows.map((r) => r.mark).join(' ') === '5F1 5F2 5F3 6F1', 'bar marks 5F1 5F2 5F3 6F1 (identical bars share a mark across footings)');
  ok(rows[0].count === 6 * 18 && rows[0].shape === 'U' && near(rows[0].dims.A, 1850) && near(rows[0].dims.B, Rb.hookLeg(b5)), '5F1: 108 U-bars, A 1850, hooks ' + Rb.hookLeg(b5).toFixed(0));
  const pier = sample.state.footings[6];
  const st = rows.find((r) => r.mark === '6F1');
  const b6 = Rb.BARS.get('#6');
  const z0 = -600 + 75 + 2 * b5.db;
  ok(st.count === 6 && near(st.dims.A, 750 - z0, 1e-9) && near(st.dims.B, Rb.hookLeg(b6), 1e-9), 'starters: 6 L-bars sitting on the mat, projecting 750 (A = ' + st.dims.A.toFixed(1) + ')');
  ok(near(st.unitWeight, b6.mass * st.length / 1000, 1e-9) && near(st.totalWeight, st.unitWeight * 6, 1e-9), 'weights = kg/m × cut length × count');
  const pierBars = Rb.footingBars(pier);
  const longBars = pierBars[0];
  const poly = Rb.barPolyline(longBars, longBars.sets[0]);
  const plen = poly.slice(1).reduce((s, p, i) => s + G.dist(p, poly[i]), 0);
  ok(Math.abs(plen - longBars.length) / longBars.length < 0.001, 'placed bar polyline length ≈ cut length (tessellated bends)');
  const zMin = Math.min(...poly.map((p) => p[2])), xMin = Math.min(...poly.map((p) => p[0]));
  ok(near(zMin - b5.db / 2, -600 + 75, 1e-6) && near(xMin - b5.db / 2, 16000 - 1200 + 75, 1e-6), 'bottom bar: 75 mm cover below and at the end');
  const tight = Rb.footingProblems({ ...pier, mat: { ...pier.mat, sX: 30 } });
  ok(tight.some((p) => /less than .* clear/.test(p.text)), 'bars too close: clear spacing warning (ACI 318-19 25.2.1)');
  const shallow = Rb.footingProblems({ ...pier, H: 300 });
  ok(shallow.some((p) => /hooks need/.test(p.text)), 'hooks that do not fit the depth are reported');
  ok(!Rb.cleanFooting({ ...pier, mat: { ...pier.mat, cover: 290 }, L: 600, B: 600 }).ok, 'cover leaving no room: refused');
  ok(!Rb.cleanFooting({ ...pier, starters: { ...pier.starters, sx: 2000 } }).ok, 'starters outside the footing: refused');
  const table = Rb.scheduleTable(rows);
  const back = Csv.parseCsv(Csv.toCsv(table));
  ok(back.length === rows.length + 2 + new Set(rows.map((r) => r.bar)).size && back[0][0] === 'Bar mark' && back[back.length - 1][0] === 'Total', 'bending schedule CSV: header, one row per mark, a total per size, total');
  ok(near(Number(back[back.length - 1][Rb.SCHEDULE_COLUMNS.findIndex((c) => c.key === 'total-weight')]), rows.reduce((s, r) => s + r.totalWeight, 0), 0.06), 'schedule total weight');
}

// ---------------------------------------------------------------------------
section('IFC4 out, read back by cc-ifc (and the vendored web-ifc when it is still here)');
{
  marks.footingMark = Mk.markFootings(sample.state.footings);
  const txt = writeIfc(sample.state, built, marks, schedule, { now: new Date('2026-10-10T12:00:00Z') });
  const again = writeIfc(sample.state, built, marks, schedule, { now: new Date('2026-10-10T12:00:00Z') });
  fs.writeFileSync(path.join(OUT, 'sample.ifc'), txt);
  ok(txt === again, 'same model → byte-identical IFC (GlobalIds derived, not random)');
  ok(/^ISO-10303-21;\nHEADER;[\s\S]*FILE_SCHEMA\(\('IFC4'\)\);[\s\S]*END-ISO-10303-21;\n$/.test(txt), 'STEP envelope, IFC4 schema');
  const guids = [...txt.matchAll(/=IFC[A-Z]+\('([0-9A-Za-z_$]{22})'/g)].map((m) => m[1]);
  ok(guids.length > 500 && new Set(guids).size === guids.length && guids.every((g) => '0123'.includes(g[0])), 'every GlobalId is 22 chars, unique, first char 0–3 (' + guids.length + ')');
  ok(guidFor('a') !== guidFor('b') && guidFor('a') === guidFor('a'), 'guidFor is deterministic and spreads');
  ok(stepString("O'Brien \\ Ø") === "'O''Brien \\\\ \\X2\\00D8\\X0\\'", 'STEP strings: quotes doubled, backslash, \\X2\\ for non-ASCII');
  const WN = await import(pathToFileURL(path.join(ROOT, 'tools/detailcraft-test/webifc-node.mjs')).href);
  const { W, api } = await WN.loadCcIfc(APP);
  console.log('  (cc-ifc from ' + BUILD + '/ifc/, the engine DetailCraft imports with)');
  const mid = api.OpenModel(new TextEncoder().encode(txt));
  const ids = (t) => { const v = api.GetLineIDsWithType(mid, t), o = []; for (let i = 0; i < v.size(); i++) o.push(v.get(i)); return o; };
  const counts = { IFCBEAM: 4, IFCCOLUMN: 6, IFCMEMBER: 1, IFCPLATE: 14, IFCMECHANICALFASTENER: 88, IFCFOOTING: 7, IFCREINFORCINGBAR: 132, IFCELEMENTASSEMBLY: 10, IFCBUILDINGSTOREY: 2, IFCGRID: 1 };
  for (const [k, n] of Object.entries(counts)) ok(ids(W[k]).length === n, k + ': ' + n, String(ids(W[k]).length));
  if (WN.hasWebIfc(ROOT)) {   // web-ifc is a test-only oracle now (I.11): same classes, same counts
    const O = await WN.loadWebIfc(ROOT);
    const om = O.api.OpenModel(new TextEncoder().encode(txt));
    const oc = (t) => O.api.GetLineIDsWithType(om, t).size();
    ok(Object.entries(counts).every(([k, n]) => oc(O.W[k]) === n), 'the vendored web-ifc ' + O.version + ' (oracle only) reads the same class counts');
    O.api.CloseModel(om);
  } else console.log('  (web-ifc no longer vendored: oracle check skipped)');
  const nHoles = built.parts.reduce((s, p) => s + p.holes.length + p.cuts.length, 0);
  ok(ids(W.IFCOPENINGELEMENT).length === nHoles && ids(W.IFCRELVOIDSELEMENT).length === nHoles, 'one opening + void relation per hole (' + nHoles + ')');
  const proj = api.GetLine(mid, ids(W.IFCPROJECT)[0]);
  ok(proj.Name.value === 'Sample frame', 'project name read back');
  // beams: profile, depth, tag
  const val = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
  const solidOf = (el) => {
    const pds = api.GetLine(mid, el.Representation.value);
    const rep = api.GetLine(mid, pds.Representations[0].value);
    return api.GetLine(mid, rep.Items[0].value);
  };
  let okBeams = 0;
  for (const id of ids(W.IFCBEAM)) {
    const el = api.GetLine(mid, id);
    const s = solidOf(el), prof = api.GetLine(mid, s.SweptArea.value);
    if (prof.type === W.IFCISHAPEPROFILEDEF && near(val(prof.OverallDepth), W16.d, 1e-6) && near(val(prof.OverallWidth), W16.bf, 1e-6) && near(val(prof.WebThickness), W16.tw, 1e-6) && near(val(s.Depth), 6000 - 2 * (W12.d / 2 + 20), 1e-6) && val(el.Tag) === 'b1' && val(el.ObjectType) === 'W16x26') okBeams++;
  }
  ok(okBeams === 4, 'IfcBeam ×4: IfcIShapeProfileDef 398.78 × 139.7, web 6.35, extruded 5650.12, Tag b1', String(okBeams));
  const colEl = api.GetLine(mid, ids(W.IFCCOLUMN)[0]);
  ok(near(val(solidOf(colEl).Depth), 3975, 1e-6) && /^c[12]$/.test(val(colEl.Tag)), 'IfcColumn extruded 3975, Tag c1/c2');
  const brace = api.GetLine(mid, ids(W.IFCMEMBER)[0]);
  const bprof = api.GetLine(mid, solidOf(brace).SweptArea.value);
  ok(bprof.type === W.IFCRECTANGLEHOLLOWPROFILEDEF && near(val(bprof.WallThickness), 0.233 * 25.4, 1e-6) && near(val(solidOf(brace).Depth), Math.hypot(6000, 4000), 1e-6) && val(brace.PredefinedType) === 'BRACE', 'IfcMember .BRACE.: HSS4x4x1/4 hollow profile, 7211.1 long');
  const bolts = ids(W.IFCMECHANICALFASTENER).map((i) => api.GetLine(mid, i));
  ok(bolts.filter((b) => val(b.PredefinedType) === 'BOLT' && near(val(b.NominalDiameter), 20) && near(val(b.NominalLength), 70)).length === 64, '64 IfcMechanicalFastener .BOLT. 20 × 70');
  ok(bolts.filter((b) => val(b.PredefinedType) === 'ANCHORBOLT' && near(val(b.NominalLength), 575)).length === 24, '24 .ANCHORBOLT. 575 long');
  const bars = ids(W.IFCREINFORCINGBAR).map((i) => api.GetLine(mid, i));
  const sum = bars.reduce((s, b) => s + val(b.BarLength), 0);
  ok(near(sum, schedule.rows.reduce((s, r) => s + r.totalLength, 0), 0.01), 'sum of IfcReinforcingBar.BarLength = schedule total length (' + (sum / 1000).toFixed(2) + ' m)');
  ok(bars.every((b) => val(b.PredefinedType) === 'MAIN' && /^\d+F\d+$/.test(val(b.Tag)) && val(b.NominalDiameter) > 9), 'bars: .MAIN., tagged with their bar marks, nominal diameter');
  const footings = ids(W.IFCFOOTING).map((i) => api.GetLine(mid, i));
  ok(footings.every((f) => val(f.PredefinedType) === 'PAD_FOOTING') && footings.filter((f) => val(f.Tag) === 'F1').length === 6 && footings.filter((f) => val(f.Tag) === 'F2').length === 1, 'IfcFooting .PAD_FOOTING.: F1 ×6, F2 ×1');
  // geometry: extents along each member from web-ifc's own meshes (meters or millimeters: scale found from a footing)
  const meshes = new Map();
  api.StreamAllMeshes(mid, (mesh) => {
    const pts = [];
    for (let i = 0; i < mesh.geometries.size(); i++) {
      const pg = mesh.geometries.get(i), geo = api.GetGeometry(mid, pg.geometryExpressID);
      const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize()), m = pg.flatTransformation;
      for (let k = 0; k < v.length; k += 6) { const x = v[k], y = v[k + 1], z = v[k + 2]; pts.push([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]); }
      geo.delete?.();
    }
    meshes.set(mesh.expressID, pts);
  });
  ok(meshes.size === 4 + 6 + 1 + 14 + 88 + 7 + 132, 'web-ifc made geometry for every element (' + meshes.size + ')');
  // web-ifc returns y-up meshes in meters; find the scale from a footing (2000 × 2000 × 600 mm)
  const fpts = meshes.get(footings.find((f) => val(f.Tag) === 'F1').expressID);
  const ext = (pts, a) => Math.max(...pts.map((p) => p[a])) - Math.min(...pts.map((p) => p[a]));
  const scale = ext(fpts, 0) / 2000;
  ok(near(scale, 0.001, 1e-6) || near(scale, 1, 1e-6), 'mesh units found from a footing (' + scale + ' per mm)');
  const fe = [0, 1, 2].map((a) => ext(fpts, a) / scale).sort((a, b) => a - b);
  ok(near(fe[0], 600, 0.01) && near(fe[1], 2000, 0.01) && near(fe[2], 2000, 0.01), 'footing mesh 2000 × 2000 × 600');
  let lenOk = 0;
  for (const id of ids(W.IFCBEAM)) { const e = Math.max(...[0, 1, 2].map((a) => ext(meshes.get(id), a))) / scale; if (near(e, 6000 - 2 * (W12.d / 2 + 20), 0.01)) lenOk++; }
  ok(lenOk === 4, 'beam meshes are 5650.12 long', String(lenOk));
  const colExt = ids(W.IFCCOLUMN).map((id) => [0, 1, 2].map((a) => ext(meshes.get(id), a) / scale).sort((a, b) => a - b));
  ok(colExt.every((e) => near(e[2], 3975, 0.01) && near(e[1], W12.d, 0.01) && near(e[0], W12.bf, 0.01)), 'column meshes 3975 tall, 309.9 × 205.2 section');
  const barExt = meshes.get(bars.find((b) => val(b.Tag) === '6F1').expressID);
  ok(barExt && barExt.length > 50, 'swept-disk bars meshed (' + (barExt?.length || 0) + ' vertices)');
  const holeyBeam = meshes.get(ids(W.IFCCOLUMN).find((id) => val(api.GetLine(mid, id).Tag) === 'c1'));
  ok(holeyBeam.length > 300, 'column with 16 flange holes meshed with its openings cut (' + holeyBeam.length + ' vertices)');
  api.CloseModel(mid);
}

// ---------------------------------------------------------------------------
section('DSTV NC1');
{
  const files = [];
  const refused = [];
  for (const row of marks.parts) {
    const part = built.byId.get(row.ids[0]);
    const why = Nc.ncRefusal(part);
    if (why) { refused.push(row.mark); continue; }
    files.push({ name: row.mark + '.nc1', data: Nc.writeNc1(part, { order: 'Sample frame', mark: row.mark, count: row.count }), part, row });
  }
  ok(files.length === 6 && refused.length === 0, 'NC files for every part mark, the HSS brace too (D10)');
  for (const f of files) {
    const r = Nc.readNc1(f.data);
    const p = f.part, isPl = p.profile.kind === 'PL';
    const CODE = { I: 'I', PL: 'B', RHS: 'M', C: 'U', L: 'L', CHS: 'RO' };
    ok(r.header.piece === f.row.mark && r.header.quantity === f.row.count && r.header.code === CODE[p.profile.kind] && near(r.header.length, Math.round(p.length * 100) / 100, 0.005), f.name + ': ST header (mark, quantity ' + f.row.count + ', code, length ' + r.header.length + ')');
    if (p.profile.kind !== 'I' && !isPl) continue;   // other profiles: below
    ok(near(r.header.height, isPl ? p.profile.b : p.profile.d, 0.005) && near(r.header.kgPerM, isPl ? p.profile.t * 7.85 : p.profile.mass, 0.005), f.name + ': height and weight (' + (isPl ? 'kg/m² for a plate' : 'kg/m') + ')');
    if (isPl) ok(r.header.flangeWidth === 0 && r.header.flangeThickness === 0 && near(r.header.webThickness, p.profile.t) && r.header.paintPerM === 2, f.name + ': plate header as the standard\'s "for the sheets" column (0, 0, thickness, m²/m² = 2)');
    const bo = r.blocks.filter((b) => b.type === 'BO').flatMap((b) => b.rows);
    ok(bo.length === p.holes.length, f.name + ': BO has every hole (' + bo.length + ')');
    // holes back to part coordinates
    const back = bo.map((h) => {
      if (isPl) return { face: 'plate', x: h.nums[0], y: h.nums[1] - p.profile.b / 2, d: h.nums[2] };
      if (h.face === 'v') return { face: 'web', x: h.nums[0], y: h.nums[1] - p.profile.d / 2, d: h.nums[2] };
      return { face: h.face === 'o' ? 'top' : 'bottom', x: h.nums[0], y: p.profile.bf / 2 - h.nums[1], d: h.nums[2] };   // from the behind (+u) edge
    });
    const allMatch = p.holes.every((h) => back.some((b) => b.face === h.face && near(b.x, h.x, 0.006) && near(b.y, h.y, 0.006) && b.d === h.d));
    ok(allMatch, f.name + ': every hole read back at its place (face, x, y, Ø)');
    const ak = r.blocks.filter((b) => b.type === 'AK');
    ok(ak.length === (isPl ? 1 : 3) && ak.every((b) => b.rows.length >= 5 && near(b.rows[0].nums[0], b.rows[b.rows.length - 1].nums[0]) && near(b.rows[0].nums[1], b.rows[b.rows.length - 1].nums[1])), f.name + ': closed AK contours (' + ak.map((b) => b.face || b.rows[0].face).join('') + ')');
  }
  // copes in the contour
  const m = new Md.Model(Md.starterState('C'));
  let id;
  m.change('cope', (tx) => { id = tx.addMember({ type: 'beam', start: [0, 0, 0], end: [3000, 0, 0] }); tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 50 }); tx.addHole(id, { face: 'web', x: 60, y: 0, d: 22 }); });
  const cb = build(m.state).byId.get(id);
  const r = Nc.readNc1(Nc.writeNc1(cb, { order: 'C', mark: 'b9', count: 1 }));
  const web = r.blocks.find((b) => b.type === 'AK' && b.rows[0].face === 'v').rows.map((x) => x.nums.slice(0, 2));
  ok(web.length === 7 && web.some(([x, y]) => near(x, 120) && near(y, W16.d - 50, 0.006)) && web.some(([x, y]) => near(x, 0) && near(y, W16.d - 50, 0.006)), 'top cope 120 × 50 notched into the web contour');
  const top = r.blocks.find((b) => b.type === 'AK' && b.rows[0].face === 'o').rows;
  ok(near(top[0].nums[0], 120), '… and the top flange starts after the cope');
  const z = zip(files.map((f) => ({ name: f.name, data: f.data })), new Date('2026-10-10T12:00:00'));
  const zf = path.join(OUT, 'nc-files.zip');
  fs.writeFileSync(zf, z);
  const t = tool('unzip', zf, ['-t']);
  if (t === null) console.log('  (unzip not installed: zip check skipped)');
  else ok(/No errors detected/.test(t) && (t.match(/OK/g) || []).length === 6, 'zip: unzip -t finds 6 files, no errors');
  ok(crc32(new TextEncoder().encode('123456789')) === 0xcbf43926, 'CRC-32 check value');
}

// ---------------------------------------------------------------------------
section('DSTV NC1 read by two independent readers');
{
  // DSTV.Net 1.3.0 (C#, MIT, github.com/Baseflow/DSTV.Net) and the Rust crate dstv 0.8.0 (MIT,
  // github.com/tluijken/dstv), each wrapped by a small runner in tools/detailcraft-test/dstv/ (built by
  // tools/detailcraft-test/dstv/build.sh; binaries git-ignored). Expected values are worked out here from
  // the standard's rules (DSTV 7th ed. 1998: p. 7 zero point and axes, p. 9 header, p. 10 holes), not from nc1.js.
  const BIN = path.join(ROOT, 'tools/detailcraft-test/dstv/bin');
  const net = path.join(BIN, 'dstvnet/dstvnet-runner'), rs = path.join(BIN, 'dstv-rs');
  const dir = path.join(OUT, 'nc');
  fs.mkdirSync(dir, { recursive: true });
  // the sample's parts + a beam with off-center flange holes, a raised web hole and a bottom cope
  const m = new Md.Model(Md.starterState('N'));
  let id;
  m.change('nc', (tx) => {
    id = tx.addMember({ type: 'beam', profile: 'IPE300', start: [0, 0, 0], end: [4000, 0, 0] });
    tx.addHole(id, { face: 'top', x: 500, y: 40, d: 18 });
    tx.addHole(id, { face: 'bottom', x: 700, y: -30, d: 18 });
    tx.addHole(id, { face: 'web', x: 900, y: 60, d: 22 });
    tx.addCut(id, { kind: 'cope', end: 'end', side: 'bottom', length: 150, depth: 40 });
  });
  const odd = build(m.state).byId.get(id);
  const cases = [];
  for (const row of marks.parts) {
    const part = built.byId.get(row.ids[0]);
    if (!Nc.ncRefusal(part)) cases.push({ name: row.mark, part, count: row.count });
  }
  cases.push({ name: 'b9', part: odd, count: 1 });
  // D10: a channel (holes in the web and both flanges, a top cope at the start), an angle, a rectangular HSS (web,
  // top and bottom holes, a bottom cope at the end), a round HSS
  const m2 = new Md.Model(Md.starterState('N2'));
  const ids = {};
  m2.change('nc2', (tx) => {
    ids.ch = tx.addMember({ type: 'beam', profile: 'C10X15.3', start: [0, 0, 0], end: [3000, 0, 0] });
    tx.addHole(ids.ch, { face: 'web', x: 300, y: 50, d: 22 });
    tx.addHole(ids.ch, { face: 'top', x: 600, y: 10, d: 18 });
    tx.addHole(ids.ch, { face: 'bottom', x: 800, y: -5, d: 18 });
    tx.addCut(ids.ch, { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40 });
    ids.an = tx.addMember({ type: 'brace', profile: 'L4X4X3/8', start: [0, 3000, 0], end: [2500, 3000, 1500] });
    ids.rh = tx.addMember({ type: 'beam', profile: 'HSS6X4X1/4', start: [0, 6000, 0], end: [3500, 6000, 0] });
    tx.addHole(ids.rh, { face: 'web', x: 400, y: 30, d: 22 });
    tx.addHole(ids.rh, { face: 'top', x: 700, y: 20, d: 18 });
    tx.addHole(ids.rh, { face: 'bottom', x: 900, y: -20, d: 18 });
    tx.addCut(ids.rh, { kind: 'cope', end: 'end', side: 'bottom', length: 120, depth: 60 });
    ids.ro = tx.addMember({ type: 'brace', profile: 'HSS4.500X0.237', start: [0, 9000, 0], end: [3000, 9000, 2000] });
  });
  const b2 = build(m2.state);
  for (const [k, n] of [['ch', 'ch'], ['an', 'an'], ['rh', 'rh'], ['ro', 'ro']]) cases.push({ name: n, part: b2.byId.get(ids[k]), count: 1 });
  ok(cases.slice(-4).every((c) => c.part && !Nc.ncRefusal(c.part)), 'D10: a channel, an angle, a rectangular and a round HSS are written', cases.slice(-4).map((c) => c.part?.profileName).join());
  for (const c of cases) { c.file = path.join(dir, c.name + '.nc1'); fs.writeFileSync(c.file, Nc.writeNc1(c.part, { order: 'T', mark: c.name, count: c.count })); }
  /** A hole where the standard puts it: face letter, x from the cut start, y per face. */
  const expectHole = (p, h) => {
    const pr = p.profile;
    if (pr.kind === 'PL') return ['v', h.x, h.y + pr.b / 2, h.d];
    if (pr.kind === 'C') {   // lying on its back, toes up (Z = u + bf/2, right-handed): Y = d/2 − v, so the top flange is DSTV u
      if (h.face === 'web') return ['v', h.x, pr.d / 2 - h.y, h.d];
      return [h.face === 'top' ? 'u' : 'o', h.x, h.y + pr.bf / 2, h.d];
    }
    if (pr.kind === 'RHS') {   // like an I: o = top wall; a web hole goes through both side walls (v and h)
      if (h.face === 'web') return [['v', h.x, h.y + pr.h / 2, h.d], ['h', h.x, h.y + pr.h / 2, h.d]];
      return [h.face === 'top' ? 'o' : 'u', h.x, pr.b / 2 - h.y, h.d];
    }
    if (h.face === 'web') return ['v', h.x, h.y + pr.d / 2, h.d];                    // web: from the underside
    return [h.face === 'top' ? 'o' : 'u', h.x, pr.bf / 2 - h.y, h.d];               // flange: from the behind (h) edge; front = −u
  };
  const same = (got, exp) => got.length === exp.length && exp.every((e) => got.some((g) => g[0] === e[0] && near(g[1], e[1], 0.006) && near(g[2], e[2], 0.006) && near(g[3], e[3], 1e-9)));
  const odds = odd.holes.map((h) => expectHole(odd, h));
  ok(odds.some((e) => e[0] === 'o' && near(e[2], 75 - 40)) && odds.some((e) => e[0] === 'u' && near(e[2], 75 + 30)), 'expected: off-center flange holes at y 35 (top) and 105 (bottom) from the behind edge of a 150 flange');
  if (!fs.existsSync(net)) console.log('  (DSTV.Net runner not built: run tools/detailcraft-test/dstv/build.sh — skipped)');
  else {
    let out = '', code = 0;
    try { out = execFileSync(net, cases.map((c) => c.file), { encoding: 'utf8' }); } catch (e) { out = e.stdout || ''; code = e.status; }
    const res = out.trim().split('\n').map((l) => JSON.parse(l));
    ok(code === 0 && res.length === cases.length && res.every((r) => r.result.ok && !r.libraryLog), 'DSTV.Net reads all ' + cases.length + ' files with no error or warning (exit ' + code + ')');
    for (const c of cases) {
      const r = res.find((x) => x.result.file === c.file)?.result;
      if (!r) { ok(false, c.name + ': DSTV.Net result'); continue; }
      const h = r.header, pr = c.part.profile, isPl = pr.kind === 'PL';
      // p. 9 columns: length, height, flange width, flange thickness, web thickness, radius, kg/m, m²/m (per profile, see nc1.js)
      const L0 = c.part.length, per = pr.perimeter / 1000;
      const hdr = isPl ? [L0, pr.b, 0, 0, pr.t, 0, pr.t * 7.85, 2] : pr.kind === 'L' ? [L0, pr.b, pr.b, pr.t, pr.t, 0, pr.mass, per]
        : pr.kind === 'RHS' ? [L0, pr.h, pr.b, pr.t, pr.t, pr.ro, pr.mass, per] : pr.kind === 'CHS' ? [L0, pr.D, pr.D, pr.t, pr.t, 0, pr.mass, per]
          : [L0, pr.d, pr.bf, pr.tf, pr.tw, pr.r, pr.mass, per];
      const CODE = { I: 'I', PL: 'B', C: 'U', L: 'L', RHS: 'M', CHS: 'RO' }, NAK = { I: 3, PL: 1, C: 3, L: 2, RHS: 4, CHS: 1 };
      const got = [h.Length, h.ProfileHeight, h.FlangeWidth, h.FlangeThickness, h.WebThickness, h.Radius, h.WeightByMeter, h.PaintingSurfaceByMeter];
      ok(h.PieceIdentification === c.name && h.QuantityOfPieces === c.count && h.CodeProfile === CODE[pr.kind] && hdr.every((v, i) => near(got[i], v, 0.006)), c.name + ': DSTV.Net header = the standard\'s fields (' + got.join(' ') + ')');
      ok(same(r.holes.map((x) => [x.face, x.x, x.y, x.d]), c.part.holes.flatMap((hh) => { const e = expectHole(c.part, hh); return Array.isArray(e[0]) ? e : [e]; })) && r.holes.every((x) => x.depth === 0), c.name + ': DSTV.Net holes at the standard\'s places (' + r.holes.length + ')');
      ok(r.contours.length === NAK[pr.kind] && r.contours.every((k) => k.type === 'AK' && k.closed), c.name + ': DSTV.Net sees ' + r.contours.length + ' closed outer contours (' + r.contours.map((k) => k.face).join('') + ')');
      const area = (pts) => pts.reduce((s2, p, i) => { const q = pts[(i + 1) % pts.length]; return s2 + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
      ok(r.contours.every((k) => area(k.points) > 0), c.name + ': contours counter-clockwise ("mathematic orientation")');
    }
    const web = res.find((x) => x.result.file.endsWith('b9.nc1')).result.contours.find((k) => k.face === 'v').points;
    ok(web.length === 7 && web.some(([x, y]) => near(x, 4000 - 150) && near(y, 40)) && web.some(([x, y]) => near(x, 4000) && near(y, 40)), 'DSTV.Net: bottom cope 150 × 40 in the web contour at the end');
    const conts = (n) => res.find((x) => x.result.file.endsWith('/' + n + '.nc1')).result.contours;
    const chWeb = conts('ch').find((k) => k.face === 'v').points, chU = conts('ch').find((k) => k.face === 'u').points;
    ok(chWeb.length === 7 && chWeb.some(([x, y]) => near(x, 100) && near(y, 40)) && chWeb.some(([x, y]) => near(x, 0) && near(y, 40)) && near(Math.min(...chU.map((p) => p[0])), 100),
      'DSTV.Net: the channel\'s top cope 100 × 40 at Y = 0..40 (the top flange is DSTV u), and the u flange starts at 100');
    const rhV = conts('rh').find((k) => k.face === 'v').points, rhH = conts('rh').find((k) => k.face === 'h').points;
    ok([rhV, rhH].every((w) => w.length === 7 && w.some(([x, y]) => near(x, 3500 - 120) && near(y, 60))), 'DSTV.Net: the RHS bottom cope 120 × 60 on both side walls (v and h)');
    // the reader must actually object to a bad file
    const bad = path.join(dir, 'bad.nc1');
    fs.writeFileSync(bad, Nc.writeNc1(odd, { order: 'T', mark: 'bad', count: 1 }).replace(/\r\n  o( +500\.00)/, '\r\n  x$1'));
    let badCode = 0;
    try { execFileSync(net, [bad], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { badCode = e.status; }
    ok(badCode === 1, 'DSTV.Net refuses a file with an unknown face letter (exit ' + badCode + ')');
  }
  if (!fs.existsSync(rs)) console.log('  (dstv (Rust) runner not built: run tools/detailcraft-test/dstv/build.sh — skipped)');
  else {
    let out = '', code = 0;
    try { out = execFileSync(rs, cases.map((c) => c.file), { encoding: 'utf8' }); } catch (e) { out = e.stdout || ''; code = e.status; }
    ok(code === 0 && (out.match(/rows parsed == rows in file/g) || []).length === cases.length, 'dstv (Rust) parses every row of all ' + cases.length + ' files (exit ' + code + ')');
    const FACE = { Front: 'v', Top: 'o', Bottom: 'u', Behind: 'h' };
    for (const c of cases) {
      const blockText = out.split(c.file)[1]?.split(dir)[0] || '';
      const holes = [...blockText.matchAll(/BO face=(\w+) x=([\d.-]+) y=([\d.-]+) d=([\d.]+)/g)].map((x) => [FACE[x[1]], Number(x[2]), Number(x[3]), Number(x[4])]);
      ok(same(holes, c.part.holes.flatMap((hh) => { const e = expectHole(c.part, hh); return Array.isArray(e[0]) ? e : [e]; })), c.name + ': dstv (Rust) holes at the standard\'s places (' + holes.length + ')');
    }
  }
}

// ---------------------------------------------------------------------------
section('Shop drawings');
{
  const beam = built.parts.find((p) => p.type === 'beam');
  const row = marks.parts.find((p) => p.mark === 'b1');
  const d = shopDrawing(beam, { mark: 'b1', asmMark: 'B1', count: row.count, model: 'Sample frame', date: '2026-10-10' });
  ok(!d.refused && d.w === 420 && d.h === 297, 'A3 landscape sheet');
  const overall = d.dims.filter((x) => x.dir === 'h' && x.value === Math.round(beam.length));
  ok(overall.length === 1, 'overall length dimension ' + Math.round(beam.length));
  const m = new Md.Model(Md.starterState('S'));
  let id;
  m.change('beam', (tx) => {
    id = tx.addMember({ type: 'beam', start: [0, 0, 0], end: [4000, 0, 0] });
    tx.addCut(id, { kind: 'cope', end: 'end', side: 'top', length: 150, depth: 60 });
    for (const x of [80, 160]) for (const y of [-60, 60]) tx.addHole(id, { face: 'web', x, y, d: 22 });
    tx.addHole(id, { face: 'top', x: 2000, y: 45, d: 18 }); tx.addHole(id, { face: 'top', x: 2000, y: -45, d: 18 });
  });
  const part = build(m.state).byId.get(id);
  const sd = shopDrawing(part, { mark: 'b7', count: 2, model: 'S', date: '2026-10-10' });
  const chain = sd.dims.filter((x) => x.dir === 'h').map((x) => x.value);
  ok(chain.slice(0, 6).join() === '80,80,3840,4000,2000,2000', 'stations from the left end: the web\'s 80 80 3840 and the overall 4000, then the flange\'s own 2000 2000 under the flange plan', chain.join(' '));
  ok(['0', '80', '160', '4000'].every((v) => sd.items.some((i) => i.k === 'text' && i.s === v && i.rot)), 'running positions from the left end under the web\'s row');
  const vert = sd.dims.filter((x) => x.dir === 'v').map((x) => x.value);
  ok(vert.includes(Math.round(W16.d / 2 - 60)) && vert.includes(120) && vert.includes(Math.round(W16.d)), 'web hole heights from the underside: ' + vert.slice(0, 4).join(' '));
  ok(vert.includes(45) || vert.includes(90), 'flange gauge dimensioned in the flange plan');
  const pdf = await toPdf(sd, { title: 'b7' });
  const pf = path.join(OUT, 'b7.pdf');
  fs.writeFileSync(pf, pdf.bytes);
  ok(pdf.missing === 0, 'every character printable in WinAnsi');
  const info = tool('pdfinfo', pf);
  if (info === null) console.log('  (poppler not installed: PDF checks skipped)');
  else {
    ok(/Pages:\s+1/.test(info) && /Page size:\s+1190\.55 x 841\.89 pts/.test(info) && /Producer:\s+DetailCraft/.test(info), 'pdfinfo: one A3 landscape page, producer DetailCraft', (info.match(/Page size:.*/) || [''])[0]);
    const text = tool('pdftotext', pf, ['-layout']);
    for (const w of ['b7', 'W16x26', '4000', 'Cope 150 x 60', '4 x Ø22 in the web', '2 x Ø18 in the top flange', 'Section', 'A992']) ok(text.includes(w), 'pdftotext finds "' + w + '"');
  }
  const ep = built.parts.find((p) => p.role === 'End plate');
  const pd = shopDrawing(ep, { mark: 'p1', count: 8 });
  ok(!pd.refused && pd.dims.some((x) => x.value === Math.round(ep.length)) && pd.dims.some((x) => x.value === 75), 'plate drawing: length and 75 pitch dimensioned');
  const pdfP = await toPdf(pd, { title: 'p1' });
  fs.writeFileSync(path.join(OUT, 'p1.pdf'), pdfP.bytes);
  const tp = tool('pdftotext', path.join(OUT, 'p1.pdf'));
  if (tp !== null) ok(tp.includes('PL20x180') && tp.includes('8 x Ø22 in the plate'), 'plate PDF text: PL20x180, 8 × Ø22');
  const bd = shopDrawing(built.parts.find((p) => p.type === 'brace'), { mark: 'br1' });
  ok(!bd.refused && bd.dims.some((x) => x.dir === 'h'), 'a hollow section brace gets a shop drawing (0.9 SU.1193)');
  ok(shopDrawing(null, {}).refused, 'nothing selected: refused with a reason');
}

// ---------------------------------------------------------------------------
section('UK sections and unequal angles (0.9 SU.1192)');
{
  const P = Pr.getProfile;
  ok(P('305x165x40 UB')?.name === 'UB305x165x40' && P('L150x90x10')?.name === 'UEA150x90x10.0' && P('SHS100x5')?.name === 'SHS100x100x5.0', 'the ways UK sizes are written on drawings resolve to the catalog');
  const labels = Pr.catalogGroups().map((g) => g.label);
  ok(['UB', 'UC', 'PFC', 'EA', 'UEA', 'SHS', 'RHS', 'CHS', 'CFSHS', 'CFRHS', 'CFCHS'].every((l) => labels.includes(l)), 'every UK family is in the profile picker', labels.join());
  ok(Pr.catalogGroups().find((g) => g.label === 'UB').source === 'Steel for Life Blue Book (UK)' && P('UB305x165x40').massFrom === 'Steel for Life Blue Book (UK)', 'the picker and the properties panel cite the table');
  const ua = P('UEA150x90x10');
  ok(ua.depth === 150 && ua.width === 90 && near(Pr.exactArea(ua), 10 * (150 + 90 - 10)), 'UEA150x90x10: 150 deep, 90 wide, area from both legs');
  ok(Pr.describe(ua).some((r) => /150 mm × 90 mm/.test(r[1])), 'the properties panel says both legs');

  // one model of every kind of UK section
  const m = new Md.Model(Md.starterState('UK'));
  const names = ['UB305x165x40', 'UC203x203x46', 'PFC200x90x30', 'EA100x100x10.0', 'UEA150x90x10.0', 'SHS100x100x5.0', 'RHS200x100x8.0', 'CHS88.9x5.0', 'CFSHS100x100x5.0', 'CFRHS200x100x8.0', 'CFCHS88.9x5.0'];
  const ids = new Map();
  m.change('Add', (tx) => names.forEach((profile, i) => ids.set(profile, tx.addMember({ type: 'beam', profile, start: [0, i * 1000, 3000], end: [4000 + i * 100, i * 1000, 3000] }))));
  m.change('Holes', (tx) => {
    for (const n of ['UB305x165x40', 'PFC200x90x30', 'RHS200x100x8.0']) { tx.addHole(ids.get(n), { face: 'web', x: 500, y: 40, d: 22 }); tx.addHole(ids.get(n), { face: 'top', x: 900, y: 20, d: 18 }); }
  });
  const b = build(m.state), mk = Mk.markParts(b);
  ok(names.every((n) => b.parts.some((p) => p.profile.name === n)), 'all eleven kinds build into parts');

  // the whole shop set at once (0.9 SU.1193): one sheet per mark, nothing to select
  const set = shopSet(b, mk, { model: 'UK', date: '2026-11-04', paper: 'A3', weld: () => '' });
  ok(set.sheets.length === mk.parts.length && !set.refused.length && mk.parts.length === names.length, 'one sheet per part mark, none refused', set.sheets.length + ' / ' + mk.parts.length);
  ok(set.sheets.every((s, i) => s.mark === mk.parts[i].mark && s.items.some((x) => x.k === 'text' && x.s.includes('Sheet ' + (i + 1) + ' of ' + set.sheets.length))), 'each sheet is numbered in the marks\' order');
  const inSheet = (s, text) => s.items.some((x) => x.k === 'text' && x.s.includes(text));
  ok(names.every((n) => set.sheets.some((s) => s.profileName === n && inSheet(s, n))), 'each sheet names its section');
  const outOfSheet = set.sheets.filter((s) => s.items.some((x) => (x.k === 'path' ? x.pts : x.k === 'circle' ? [x.c] : [[x.x, x.y]]).some(([u, v]) => !(u >= 0 && u <= s.w && v >= 0 && v <= s.h))));
  ok(!outOfSheet.length, 'every line stays on the paper', outOfSheet.map((s) => s.profileName).join());
  const sOf = (n) => set.sheets.find((s) => s.profileName === n);
  ok(sOf('UB305x165x40').dims.some((d) => d.dir === 'v' && Math.abs(d.value - 303) <= 1) && sOf('UEA150x90x10.0').dims.some((d) => d.dir === 'v' && d.value === 150) && sOf('UEA150x90x10.0').dims.some((d) => d.dir === 'h' && d.value === 90), 'depths and widths are dimensioned from the section');
  ok(inSheet(sOf('RHS200x100x8.0'), '2 x Ø') || inSheet(sOf('RHS200x100x8.0'), 'Ø22'), 'a hollow section\'s holes reach the schedule');
  const a4 = shopSet(b, mk, { paper: 'A4' });
  ok(a4.sheets.every((s) => s.w === 297 && s.h === 210), 'the set follows the sheet size');
  const { bytes } = await toPdf(set.sheets, { title: 'Set' });
  fs.writeFileSync(path.join(OUT, 'shop-set.pdf'), bytes);
  const info = tool('pdfinfo', path.join(OUT, 'shop-set.pdf'));
  if (info !== null) ok(new RegExp('Pages:\\s+' + set.sheets.length + '\\b').test(info), 'the PDF has one page per sheet', info);
  const big = new Md.Model(Md.starterState('Same'));
  big.change('Add', (tx) => { for (let i = 0; i < 40; i++) tx.addMember({ type: 'beam', profile: 'UB305x165x40', start: [0, i * 1000, 3000], end: [6000, i * 1000, 3000] }); });
  const bb = build(big.state), bm = Mk.markParts(bb), bs = shopSet(bb, bm, {});
  ok(bs.sheets.length === 1 && bs.sheets[0].count === 40 && inSheet(bs.sheets[0], '40'), '40 identical beams share one sheet, 40 off');

  // an unequal angle's real legs, in the NC file and IFC
  const part = b.parts.find((p) => p.profile.name === 'UEA150x90x10.0');
  const nc = Nc.readNc1(Nc.writeNc1(part, { order: 'T', mark: 'u1', count: 1 }));
  ok(nc.header.code === 'L' && nc.header.height === 90 && nc.header.flangeWidth === 150, 'NC: the leg on the v face and the leg on the u face', JSON.stringify(nc.header));
  const ifcText = writeIfc(m.state, b, Object.assign(mk, { footingMark: new Map() }), Rb.bendingSchedule([]), {});
  ok(/IFCLSHAPEPROFILEDEF\(\.AREA\.,'UEA150x90x10\.0',#\d+,150\.?,90\.?,10\.?/.test(ifcText), 'IFC: Depth 150, Width 90, Thickness 10', (ifcText.match(/IFCLSHAPE[^\n]*/g) || []).join(' | '));

  // a mirrored unequal angle with a gusset keeps the gusset on the same physical end
  const Tf = await load('transform.js');
  const g = new Md.Model(Md.starterState('G'));
  let bid; g.change('A', (tx) => { bid = tx.addMember({ type: 'brace', profile: 'UEA150x90x10.0', start: [0, 0, 0], end: [3000, 0, 3000] }); tx.addHole(bid, { face: 'web', x: 200, y: 10, d: 18 }); });
  const conn = { id: 'j1', type: 'gusset', brace: bid, end: 'start', support: 'x', params: {} };
  let swapped = null;
  const fake = { updateMember: (id, p) => Object.assign(g.state.members.find((x) => x.id === id) === undefined ? {} : (swapped = p), p), updateFooting() {}, updateStair() {}, swapConnectionEnd: (id) => { conn.end = 'end'; } };
  Tf.transformRefs(fake, { members: g.state.members, footings: [], stairs: [], connections: [conn], profiles: [] }, [{ kind: 'member', id: bid }], Tf.mirrorXf([1000, 0], [1000, 1000]));
  ok(conn.end === 'end' && near(swapped.holes[0].x, Math.hypot(3000, 3000) - 200, 1e-3), 'mirror: an unequal angle turns end for end, its gusset and holes go with it');
}

// ---------------------------------------------------------------------------
section('Field connection details (field-details.js, solidview.js)');
{
  const Sv = await load('solidview.js'), Fd = await load('field-details.js');
  // a 100 cube with a 40 cube in front of it and one behind, seen from the front
  const cube = (c, h) => { const r = (z) => [[c[0] - h, c[1] - h, z], [c[0] + h, c[1] - h, z], [c[0] + h, c[1] + h, z], [c[0] - h, c[1] + h, z]]; return Sv.extrude([r(c[2] - h)], [r(c[2] + h)]); };
  const front = { o: [0, 0, 0], R: [1, 0, 0], U: [0, 1, 0], N: [0, 0, 1], win: [-200, 200, -200, 200] };
  const total = (l) => l.reduce((t, [a, b]) => t + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
  const big = cube([0, 0, 0], 50), per = (solids, o = {}) => Sv.viewOf(solids, { ...front, ...o });
  ok(near(total(per([big]).lines), 400, 0.5), 'a cube seen square on: its four front edges, not the ones behind');
  ok(near(total(per([big, cube([0, 0, 80], 20)]).lines), 560, 0.5) && near(total(per([big, cube([0, 0, -80], 20)]).lines), 400, 0.5), 'a small one in front adds its edges, one behind adds nothing');
  ok(near(total(per([big, cube([50, 0, 80], 20)]).lines), 400 + 160 - 40, 1), 'and one over the edge hides the 40 mm it covers');
  const sec = per([big, cube([0, 0, 80], 20)], { near: 0 });
  ok(near(total(sec.cut), 400, 0.5) && sec.lines.flat().every((p) => Math.abs(p[0]) > 49 || Math.abs(p[1]) > 49), 'cut through the middle: the section, and nothing of what stood in front');
  // every kind of connection, in one model
  const m = new Md.Model(Md.starterState('Field'));
  m.change('set', (tx) => {
    const col = (x, y) => tx.addMember({ type: 'column', profile: 'W12x50', start: [x, y, 0], end: [x, y, 8000] });
    const c = [col(0, 0), col(6000, 0), col(12000, 0), col(0, 6000), col(6000, 6000)];
    const bm = (a, b, z, p = 'W16x26') => tx.addMember({ type: 'beam', profile: p, start: [...a, z], end: [...b, z], position: 'top' });
    const b1 = bm([0, 0], [6000, 0], 4000), b2 = bm([6000, 0], [12000, 0], 4000), b3 = bm([0, 0], [0, 6000], 4000, 'W12x26'), b4 = bm([0, 6000], [6000, 6000], 4000);
    for (const [b, e, cc] of [[b1, 'start', c[0]], [b1, 'end', c[1]], [b2, 'start', c[1]], [b2, 'end', c[2]]]) tx.addConnection({ type: 'sheartab', beam: b, end: e, column: cc });
    for (const [b, e, cc] of [[b3, 'start', c[0]], [b3, 'end', c[3]], [b4, 'start', c[3]], [b4, 'end', c[4]]]) tx.addConnection({ type: 'endplate', beam: b, end: e, column: cc });
    const s1 = bm([0, 9000], [4000, 9000], 4000), s2 = bm([4000, 9000], [9000, 9000], 4000); tx.addConnection({ type: 'splice', a: s1, aEnd: 'end', b: s2 });
    const h = tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [6000, 0, 0], end: [12000, 0, 4000] }), l = tx.addMember({ type: 'brace', profile: 'L4x4x1/4', start: [6000, 0, 4000], end: [12000, 0, 8000] });
    tx.addConnection({ type: 'gusset', brace: h, end: 'start', support: c[1] }); tx.addConnection({ type: 'gusset', brace: h, end: 'end', support: c[2] }); tx.addConnection({ type: 'gusset', brace: l, end: 'start', support: c[1] });
    const r1 = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 12000, 5000], end: [5000, 12000, 6500], position: 'middle' }), r2 = tx.addMember({ type: 'beam', profile: 'W16x26', start: [5000, 12000, 6500], end: [10000, 12000, 5000], position: 'middle' });
    tx.addConnection({ type: 'mitre', a: r1, aEnd: 'end', b: r2, bEnd: 'start' });
  });
  const b = build(m.state), mk = Mk.markParts(b), types = Fd.fieldTypes(m.state, b, mk);
  ok(types.map((g) => g.type + g.count).join() === 'endplate2,endplate2,sheartab2,sheartab2,splice1,mitre1,gusset1,gusset1,gusset1' || types.reduce((n, g) => n + g.count, 0) === m.state.connections.length, 'each connection is in one type: ' + types.map((g) => g.type + ' ' + g.count).join(', '));
  ok(types.filter((g) => g.type === 'endplate').length === 2, 'the same end plate on a column flange and on a web are two details');
  ok(types.filter((g) => g.fieldWelds.length).length === 2 && types.filter((g) => g.fieldWelds.length).every((g) => g.type === 'gusset'), 'only the tubes slotted over a gusset are welded on site');
  ok(types.every((g) => [g.main, g.side].filter(Boolean).every((v) => { const x = [v.R[1] * v.U[2] - v.R[2] * v.U[1], v.R[2] * v.U[0] - v.R[0] * v.U[2], v.R[0] * v.U[1] - v.R[1] * v.U[0]]; return x.every((q, i) => near(q, v.N[i], 1e-6)); })), 'every view is right-handed: no detail is drawn mirrored');
  // the same frame turned in plan gives the same details
  const turned = (a) => { const q = new Md.Model(Md.starterState('Turn')), c = Math.cos(a), s = Math.sin(a), P = (x, y, z) => [c * x - s * y, s * x + c * y, z]; q.change('set', (tx) => { const rot = a * 180 / Math.PI, k1 = tx.addMember({ type: 'column', profile: 'W12x50', start: P(0, 0, 0), end: P(0, 0, 6000), rotation: rot }), k2 = tx.addMember({ type: 'column', profile: 'W12x50', start: P(6000, 0, 0), end: P(6000, 0, 6000), rotation: rot }), e = tx.addMember({ type: 'beam', profile: 'W16x26', start: P(0, 0, 4000), end: P(6000, 0, 4000), position: 'top' }); tx.addConnection({ type: 'endplate', beam: e, end: 'start', column: k1 }); tx.addConnection({ type: 'endplate', beam: e, end: 'end', column: k2 }); }); return Fd.fieldTypes(q.state, build(q.state), Mk.markParts(build(q.state))); };
  ok([0, Math.PI / 2, 0.5].every((a) => { const g = turned(a); return g.length === 1 && g[0].count === 2; }), 'the two ends of a beam share a detail, whichever way the frame faces');
  const sets = Object.fromEntries(['A4', 'A3', 'A1'].map((paper) => [paper, Dw.drawingSet(m.state, b, mk, { date: '2026-12-17', paper }).sheets.filter((x) => x.kind === 'field')]));
  ok(sets.A4.length === 9 && sets.A3.length === 3 && sets.A1.length === 1 && sets.A3.every((x) => x.number.startsWith('GA-')), 'nine details: nine A4 sheets, three A3, one A1', Object.values(sets).map((x) => x.length).join());
  const txt = sets.A1[0].items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(['D1', 'D9', 'Section', '8 x bolt Ø20 x 60 A325', '36 x bolt Ø20 x 55 A325'].every((q) => txt.includes(q)) && txt.filter((q) => q.startsWith('Site weld: 6 mm')).length === 2, 'numbers, sections, bolts and site welds are written');
  ok(sets.A1[0].dims.filter((d) => d.view === 'field' && d.value === 75).length >= 10, 'the bolts\' pitch is dimensioned');
  // the plans say which detail shows each joint at their level
  const refs = (sets.A1.length, Dw.drawingSet(m.state, b, mk, { date: '2026-12-17', paper: 'A1' }).sheets.filter((x) => x.kind === 'plan').flatMap((x) => x.items.filter((i) => i.k === 'text' && /^D\d+$/.test(i.s))));
  ok(refs.length >= 8 && refs.every((i) => i.ref), 'detail numbers on the plans, left out of the content hash', refs.length);
  // bolts put in one by one: two beams on a column, each on a plate welded to it, the second one 3 mm higher and facing the other way
  {
    const Lj = await load('loose-joints.js'), q = new Md.Model(Md.starterState('Loose'));
    const put = (higher, kind = 'BOLT') => q.change('set', (tx) => {
      const col = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 8000] });
      for (const [sg, z] of [[1, 4000], [-1, 4000 + higher]]) {
        tx.addMember({ type: 'beam', profile: 'W16x26', start: [sg * 170, 0, z], end: [sg * 5000, 0, z], position: 'middle' });
        const p = tx.addMember({ type: 'plate', profile: 'PL10x225', start: [sg * 155, 8.2, z], end: [sg * 265, 8.2, z], position: 'middle', rotation: 90 });
        tx.setAttach([p], col, 6);
        for (const dz of [-75, 0, 75]) tx.addBolt({ kind, d: 20, length: 55, grade: 'A325', head: [sg * 220, -3.2, z + dz], axis: [0, 1, 0] });
      }
      tx.addBolt({ kind, d: 20, length: 55, grade: 'A325', head: [0, 160, 1000], axis: [0, -1, 0] });   // through the column alone
    });
    put(3);
    const bl = build(q.state), km = Mk.markParts(bl), js = Lj.looseJoints(bl, km);
    ok(js.length === 2 && js.every((j) => j.bolts.length === 3 && j.parts.map((p) => p.type).join() === 'column,beam' && j.plates.length === 1), 'loose bolts: each beam\'s three make a joint with the plate, the column carries it, the bolt in the column alone is left out', JSON.stringify(js.map((j) => [j.parts.map((p) => p.type), j.plates.length, j.bolts.length])));
    ok(js.every((j) => j.bolts.every((x) => x.grip > 10 && x.grip < 30)), 'the grip is what the bolt goes through', js.map((j) => j.bolts[0].grip).join());
    const ty = Fd.fieldTypes(q.state, bl, km), sh = Dw.drawingSet(q.state, bl, km, { paper: 'A3' }).sheets.filter((x) => x.kind === 'field');
    ok(ty.length === 1 && ty[0].count === 2 && ty[0].type === 'bolted', '3 mm apart and facing the other way: one detail for the two');
    ok(sh.length === 1 && sh[0].dims.filter((d) => d.view === 'field' && d.value === 75).length >= 2 && sh[0].items.some((i) => i.k === 'text' && i.s === '3 x bolt Ø20 x 55 A325'), 'drawn with its pitch and its bolts');
    q.undo(); put(0, 'ANCHORBOLT'); const b5 = build(q.state);
    ok(!Lj.looseJoints(b5, Mk.markParts(b5)).length, 'anchor rods are on the anchor bolt plan, not here');
  }
  const none = new Md.Model(Md.starterState('None')); none.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }));
  ok(Dw.drawingSet(none.state, build(none.state), Mk.markParts(build(none.state)), {}).sheets.every((x) => x.kind !== 'field'), 'no connections, no sheet');
}

section('Assembly drawings: the 3D view goes in the room that is left (freeroom.js), and dimensions only where the plates go');
{
  const { freeRoom } = await load('freeroom.js'), area = { x0: 0, y0: 0, x1: 300, y1: 150 }, size = (w, h) => w * h;
  const r = freeRoom([{ x0: 0, y0: 0, x1: 100, y1: 150 }, { x0: 101, y0: 0, x1: 300, y1: 60 }], area, size);
  ok(r.x0 >= 100 && r.x0 <= 106 && r.x1 === 300 && r.y0 >= 60 && r.y0 <= 66 && r.y1 === 150, 'the largest empty rectangle', JSON.stringify(r));
  ok(JSON.stringify(freeRoom([], area, size)) === JSON.stringify(area) && freeRoom([area], area, size) === null && freeRoom([], area, () => 0) === null, 'an empty sheet, a full one, and no room good enough');
  const m = new Md.Model(Md.starterState('View')); let a;
  m.change('set', (tx) => {
    a = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] });
    tx.setAttach([1000, 3000, 5000].map((x) => tx.addMember({ type: 'plate', profile: 'PL10x60', start: [x, 40, 3640], end: [x, 40, 3960], position: 'middle' })), a, 5);
    tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 3000, 4000], end: [6000, 3000, 4000] });
  });
  const b = build(m.state), mk = Mk.markParts(b), name = '3D view (not to scale)', has = (s) => s.items.some((i) => i.k === 'text' && i.s === name);
  for (const paper of ['A3', 'A1']) {
    const of = (o) => Dw.drawingSet(m.state, b, mk, { paper, ...o }).sheets.filter((s) => s.kind === 'assembly');
    const on = of({}), off = of({ asm3d: false }), i = on.findIndex((s) => s.asm.subs.length);
    ok(has(on[i]) && !off.some(has) && on.filter(has).length === 1 && on[i].hash === off[i].hash, paper + ': on the assembly with welded plates, not on a plain beam, and it does not show an issued sheet as changed');
    const P = (it) => (it.k === 'text' ? [[it.x, it.y]] : it.k === 'circle' ? [it.c] : it.pts), extra = on[i].items.filter((it) => !off[i].items.some((o) => JSON.stringify({ ...o, ref: true }) === JSON.stringify(it)));
    const q = extra.filter((it) => it.ref && it.k === 'path').flatMap(P), box = [Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))];
    const inside = off[i].items.filter((it) => P(it).some((p) => p[0] > box[0] && p[0] < box[1] && p[1] > box[2] && p[1] < box[3]));
    ok(q.length > 60 && !inside.length && box[0] > 10 && box[1] < on[i].w - 10, paper + ': drawn clear of everything else', JSON.stringify(box) + ' ' + inside.length);
  }
  const one = (o) => Dw.drawingSet(m.state, b, mk, o).sheets.find((x) => x.kind === 'assembly' && x.asm.subs.length);
  let bolted; m.change('h', (tx) => { bolted = tx.addMember({ type: 'column', profile: 'W12x50', start: [9000, 0, 0], end: [9000, 0, 5000] }); const br = tx.addMember({ type: 'beam', profile: 'W16x26', start: [9000, 0, 4000], end: [14000, 0, 4000] }); tx.addConnection({ type: 'sheartab', beam: br, end: 'start', column: bolted }); });
  const b2 = build(m.state), k2 = Mk.markParts(b2), col = (o) => Dw.drawingSet(m.state, b2, k2, o).sheets.find((x) => x.id === 'assembly:' + k2.asmMark.get(k2.asmOf.get(bolted)));
  const all = col({}), only = col({ asmDims: 'plates' }), said = (s) => s.items.some((i) => i.k === 'text' && /each part's own drawing/.test(i.s));
  ok(all && only && only.dims.length < all.dims.length, 'asmDims plates: fewer dimensions', all?.dims.length + ' ' + only?.dims.length);
  ok(only.items.filter((i) => i.k === 'circle' && !i.ref).length === all.items.filter((i) => i.k === 'circle' && !i.ref).length && said(only) && !said(all), 'the holes are still drawn, and a note says where they are dimensioned');
  ok(one({}) && col({}).hash === all.hash, 'the choice does not stay on for the next set');
}

// ---------------------------------------------------------------------------
section('General-arrangement and assembly drawings');
{
  const set = Dw.drawingSet(sample.state, built, marks, { date: '2026-10-10' });
  const sh = (t) => set.sheets.find((x) => x.title === t);
  ok(set.sheets.length === 13 && set.sheets.every((x) => x.w === 420 && x.h === 297), '13 A3 sheets: 2 plans, 5 elevations, the anchor bolt plan, the field connections, 4 assemblies (' + set.sheets.map((x) => x.number).join(' ') + ')');
  ok(set.sheets.map((x) => x.title).join('|') === 'Plan at Level 1|Plan at Level 2|Elevation on grid A|Elevation on grid B|Elevation on grid 1|Elevation on grid 2|Elevation on grid 3|Anchor bolt plan|Field connections|' + marks.assemblies.map((a) => 'Assembly ' + a.mark).join('|'), 'sheet order: plans by level, elevations on lettered then numbered grids, the anchor bolt plan, the field connections, then one per assembly mark');
  ok(Dw.SCALES.includes(sh('Plan at Level 2').scale.replace('1:', '') * 1) && sh('Plan at Level 2').scale === '1:50' && sh('Plan at Level 1').scale === '1:100', 'plan scales from the standard list: Level 2 1:50, Level 1 (with the pier footing at x 16 m) 1:100');
  const p2 = sh('Plan at Level 2');
  const lab = (x, t) => x.labels.filter((l) => l === t).length;
  ok(lab(p2, 'B1 W16x26') === 4 && lab(p2, 'C1 W12x50') === 2 && lab(p2, 'C2 W12x50') === 4 && lab(p2, 'BR1 HSS4x4x1/4') === 1, 'Level 2 plan labels every member once with its mark and profile (4 B1, 2 C1, 4 C2, BR1)');
  const dv = (x, view) => x.dims.filter((d) => d.view === view).map((d) => d.value);
  ok(JSON.stringify(dv(p2, 'grids').sort((a, b) => a - b)) === JSON.stringify([6000, 6000, 7000, 12000]), 'plan grid dimensions: 6000 + 6000 = 12000 across, 7000 up');
  const pi = (x) => x.items.filter((i) => i.k === 'circle' && Math.abs(i.r - 4) < 1e-9).length;
  ok(pi(p2) === 10, 'plan: grid bubbles at both ends of 5 grid lines (' + pi(p2) + ')');
  // columns in plan are their real section outline: the loop spans bf × d at 1:50
  const W12 = Pr.getProfile('W12x50');
  const loops = p2.items.filter((i) => i.k === 'path' && i.closed && i.pts.length === W12.loops[0].length);
  const span = (l, a) => Math.max(...l.pts.map((q) => q[a])) - Math.min(...l.pts.map((q) => q[a]));
  ok(loops.length === 6 && loops.every((l) => near(span(l, 0), W12.d / 50, 1e-6) && near(span(l, 1), W12.bf / 50, 1e-6)), 'plan: 6 column sections drawn as the W12x50 outline at 1:50 (' + (W12.d / 50).toFixed(2) + ' × ' + (W12.bf / 50).toFixed(2) + ' mm)');
  const eA = sh('Elevation on grid A');
  ok(JSON.stringify(dv(eA, 'levels')) === '[4000]' && JSON.stringify(dv(eA, 'grids').sort((a, b) => a - b)) === JSON.stringify([6000, 6000, 12000]) && lab(eA, 'BR1 HSS4x4x1/4') === 1 && lab(eA, 'Level 2') === 1, 'elevation A: level height 4000, grid dimensions 6000 6000 12000, the brace and the level markers');
  ok(lab(sh('Elevation on grid 1'), 'BR1 HSS4x4x1/4') === 0, 'elevation 1 leaves out the brace that only slants through its band');
  ok(lab(sh('Elevation on grid 2'), 'B1 W16x26') === 4, 'elevation 2: the four beam ends framing in, drawn as sections');
  // assembly B1: beam + two flush end plates. Expected values from the connection parameters, not from the drawing code
  const ep = Cn.ENDPLATE_DEFAULTS, beamL = 6000 - 2 * (W12.d / 2 + ep.tp);
  const B1 = sh('Assembly B1');
  ok(dv(B1, 'front').includes(Math.round(beamL + 2 * ep.tp)) && dv(B1, 'front').includes(ep.tp) && dv(B1, 'front').includes(Math.round(beamL)), 'B1 front view: overall ' + Math.round(beamL + 2 * ep.tp) + ' = beam ' + Math.round(beamL) + ' + two ' + ep.tp + ' mm end plates');
  const endD = dv(B1, 'end');
  ok(endD.filter((v) => v === ep.pitch).length === 2 * (ep.rows - 1) && endD.filter((v) => v === ep.gauge).length === 2 && endD.filter((v) => v === ep.width).length === 2 && endD.filter((v) => v === Math.round(W16.d)).length === 2, 'B1 end views (both ends): pitch ' + ep.pitch + ' ×' + (ep.rows - 1) + ', gauge ' + ep.gauge + ', plate ' + ep.width + ' × ' + Math.round(W16.d));
  const e1 = Math.round((W16.d - (ep.rows - 1) * ep.pitch) / 2), e2 = (ep.width - ep.gauge) / 2;
  ok(endD.filter((v) => v === e1).length === 4 && endD.filter((v) => v === e2).length === 4, 'B1 end views: edge distances ' + e1 + ' (top and bottom) and ' + e2 + ' (sides)');
  const holesB1 = B1.items.filter((i) => i.k === 'circle' && Math.abs(i.r - ep.hole / 2 / 10) < 1e-6).length;
  ok(holesB1 === 2 * ep.rows * 2, 'B1: ' + 2 * ep.rows * 2 + ' plate holes drawn as Ø' + ep.hole + ' circles in the two end views at 1:10 (' + holesB1 + ')');
  ok(B1.asm.subs.length === 2 && B1.asm.bolts.length === 2 * ep.rows * 2, 'B1 assembly: 2 end plates, ' + 2 * ep.rows * 2 + ' loose bolts');
  const Rp = await load('report.js'), area = [B1.asm.main, ...B1.asm.subs].reduce((q, x) => q + Rp.paintArea(x), 0), words = B1.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(words.includes('Paint m²') && words.includes(area.toFixed(2)) && area > 5 && area < 15, 'B1 part list: the surface to paint, ' + area.toFixed(2) + ' m² in all');
  const bp = Cn.BASEPLATE_DEFAULTS, C1 = sh('Assembly ' + marks.assemblies.find((a) => a.main === 'c1').mark);
  const cf = C1.dims.filter((d) => d.view === 'front' && d.dir === 'h').map((d) => d.value);
  ok(cf[cf.length - 1] === 4000 && cf[0] === bp.tp && cf[1] === 3975 && cf.slice(2, -1).reduce((a, b) => a + b, 0) === 4000 && cf.filter((v) => v === ep.pitch).length === ep.rows - 1, 'column assembly: base plate ' + bp.tp + ', its flange holes in a row of their own that adds up to 4000, overall 4000 = column 3975 + plate (' + cf.join(' ') + ')');
  ok(dv(C1, 'end').includes(bp.sx) && dv(C1, 'end').includes(bp.sy) && dv(C1, 'end').includes(bp.length) && dv(C1, 'end').includes(bp.width), 'column assembly end view: rods ' + bp.sx + ' × ' + bp.sy + ' on a ' + bp.length + ' × ' + bp.width + ' plate');
  ok(dv(C1, 'front').filter((v) => v === ep.pitch).length >= 3, 'column assembly: flange hole rows chained at ' + ep.pitch);
  // made again from the model: change the end plate pitch and the model ref and the dimensions follow
  const m2 = sampleModel();
  m2.change('pitch', (tx) => { for (const c of tx.s.connections) if (c.type === 'endplate') tx.updateConnection(c.id, { pitch: 80 }); });
  const b2 = build(m2.state), k2 = Mk.markParts(b2); k2.footingMark = Mk.markFootings(m2.state.footings);
  const set2 = Dw.drawingSet(m2.state, b2, k2, { date: '2026-10-10' });
  ok(set2.ref !== set.ref && /^[0-9A-F]{8}$/.test(set2.ref), 'model ref changes with the model (' + set.ref + ' → ' + set2.ref + ')');
  ok(set2.sheets.find((x) => x.title === 'Assembly B1').dims.filter((d) => d.view === 'end' && d.run === '3 @ 80 = 240').length === 2 * (ep.rows - 1), 'drawings made again: B1 end views now dimension pitch 80');
  // PDF: all sheets, read back by poppler
  const pdf = await toPdf(set.sheets, { title: 'Sample frame drawings' });
  const pf = path.join(OUT, 'drawings.pdf');
  fs.writeFileSync(pf, pdf.bytes);
  ok(pdf.missing === 0, 'every drawing character printable in WinAnsi');
  const info = tool('pdfinfo', pf);
  if (info === null) console.log('  (poppler not installed: drawing PDF checks skipped)');
  else {
    ok(/Pages:\s+13/.test(info) && /Page size:\s+1190\.55 x 841\.89 pts/.test(info), 'pdfinfo: 13 A3 landscape pages');
    const page = (n) => tool('pdftotext', pf, ['-layout', '-f', String(n), '-l', String(n)]);
    const t2 = page(2), t3 = page(3), t10 = page(set.sheets.findIndex((x) => x.title === 'Assembly B1') + 1);
    for (const w of ['Plan at Level 2', '1:50', 'B1 W16x26', 'C2 W12x50', '12000', '7000', 'GA-02', '2 of 13', set.ref]) ok(t2.includes(w), 'page 2 text has "' + w + '"');
    for (const w of ['Elevation on grid A', 'Level 2', '+4000', 'B1 W16x26']) ok(t3.includes(w), 'page 3 text has "' + w + '"');
    for (const w of ['Assembly B1', 'Part list', 'PL20x180', 'W16x26', '5690', '16 x bolt Ø20 x 70 A325', 'fillet weld', '4 off']) ok(t10.includes(w), 'assembly page text has "' + w + '"');
    // poppler renders every page with ink on it
    const ppm = path.join(OUT, 'pg');
    try { execFileSync('pdftoppm', ['-gray', '-r', '20', pf, ppm]); } catch { /* checked below */ }
    const pgms = fs.readdirSync(OUT).filter((f) => f.startsWith('pg') && f.endsWith('.pgm'));
    const inked = pgms.filter((f) => { const b = fs.readFileSync(path.join(OUT, f)); let dark = 0; for (let i = b.length - 230 * 165; i < b.length; i++) if (b[i] < 128) dark++; return dark > 300; });
    ok(pgms.length === 13 && inked.length === 13, 'pdftoppm renders 13 pages, each with drawing on it (' + inked.length + ')');
  }
}

// ---------------------------------------------------------------------------
section('Dimension rows that stay readable (dimrows.js)');
{
  const R = await load('dimrows.js');
  const { textWidth } = await load('pdf.js');
  const lab = (v) => R.spacings(v).map((x) => x.label).join(' | ');
  ok(lab([0, 50, 125, 200, 275, 400]) === '50 | 3 @ 75 = 225 | 125' && lab([0, 75, 150, 400]) === '75 | 75 | 250', 'three equal spaces or more are grouped, two whole ones are not');
  ok(lab([0, 50.8, 114.3, 177.8, 241.3, 400]) === '51 | 3 @ 63.5 = 190.5 | 159' && lab([0, 100, 163.5, 227, 400]) === '100 | 2 @ 63.5 = 127 | 173', 'a space of 63.5 keeps its decimal, so n x space is the total');
  const odd = [0, 10.4, 30.8, 61.2, 101.6, 152];
  ok(R.spacings(odd).reduce((t, x) => t + Number(x.label), 0) === 152, 'single figures add up to the overall length: ' + lab(odd));
  const sp = R.spread([10, 10.5, 11, 40], 2.7);
  ok(sp.every((v, i) => !i || v - sp[i - 1] >= 2.7 - 1e-9) && near(sp[1], 10.5) && sp[3] === 40, 'crowded places are pushed apart about their middle, the others stay');
  const edge = R.spread([0, 0.5, 1], 2.7, 0, 20), full = R.spread([0, 1, 2, 3], 2.7, 0, 6);
  ok(edge[0] === 0 && near(edge[2], 5.4) && near(full[3], 6) && near(full[1], 2), 'kept between the limits, closer together when there is no other way');
  // a beam as a real job has it: web holes that follow a slope (10 mm steps) and flange holes, at both ends; many welded plates on a column
  const m = new Md.Model(Md.starterState('Rows'));
  let beam, col;
  m.change('set', (tx) => {
    beam = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 4000], end: [5425, 0, 4000] });
    for (const o of [0, 5303]) for (const i of [0, 1, 2]) tx.addHole(beam, { face: 'web', x: 50.8 + 10 * i + o, y: 80 - 80 * i, d: 17.5 });
    for (const o of [0, 5100]) for (const i of [0, 1, 2, 3]) for (const y of [-41, 41]) for (const face of ['top', 'bottom']) tx.addHole(beam, { face, x: 50 + 63.5 * i + o, y, d: 20.6 });
    col = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 9000, 0], end: [0, 9000, 8946] });
    const ids = [];
    for (let i = 0; i < 14; i++) { const z = (i < 7 ? 3200 : 8000) + (i % 7) * 60; ids.push(tx.addMember({ type: 'plate', profile: 'PL' + (8 + i) + 'x100', start: [60, 9000, z], end: [160 + i, 9000, z], position: 'middle' })); }
    tx.setAttach(ids, col, 5);
  });
  const b = build(m.state), mk = Mk.markParts(b);
  const box = (it) => { const w = textWidth(it.s, it.h, it.bold), dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0; return it.rot ? [it.x - 0.75 * it.h, it.y + dx, it.x, it.y + dx + w] : [it.x + dx, it.y, it.x + dx + w, it.y + 0.75 * it.h]; };
  const figures = (sh) => sh.items.filter((i) => i.k === 'text' && /^\d+( @ [\d.]+ = [\d.]+)?$/.test(i.s)).map((i) => [box(i), i.s]);
  const onEach = (list) => list.flatMap(([p, s], i) => list.slice(i + 1).filter(([q]) => Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.2).map(([, s2]) => s + ' / ' + s2));
  const sd = shopDrawing(b.byId.get(beam), { mark: 'b1', count: 1 }), texts = sd.items.filter((i) => i.k === 'text').map((i) => i.s);
  ok(onEach(figures(sd)).length === 0, 'the beam\'s drawing: no figure printed over another', onEach(figures(sd)).join('; '));
  ok(texts.filter((s) => s === '3 @ 63.5 = 190.5').length === 2 && ['51', '61', '71', '114', '241'].every((v) => texts.includes(v)), 'both flange groups as 3 @ 63.5, and every station as a running position');
  const r0 = sd.items.filter((i) => i.k === 'circle').map((i) => i.r);
  ok(Math.max(...r0) * 2 * sd.scale.length < 63.5 || Math.max(...r0.slice(6)) * 2 * sd.scale.length < 63.5, 'flange holes 63.5 apart are not drawn into each other');
  const set = Dw.drawingSet(m.state, b, mk, { date: '2026-12-17' }), as = set.sheets.find((x) => x.id === 'assembly:' + mk.asmMark.get(col));
  ok(onEach(figures(as)).length === 0, 'a column with 14 plates: no figure printed over another', onEach(figures(as)).join('; '));
  // a gusset with many rows of holes on a beam: its hole heights do not run past the view
  let host;
  m.change('gusset', (tx) => {
    host = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 20000, 4000], end: [5400, 20000, 4000] });
    const g = tx.addMember({ type: 'plate', profile: 'PL10x450', start: [2200, 20000, 4420], end: [3200, 20000, 4420], position: 'middle', rotation: 90 });
    for (let i = 0; i < 24; i++) tx.addHole(g, { face: 'plate', x: 60 + 37 * i, y: -200 + 17 * i, d: 17.5 });
    tx.setAttach([g], host, 6);
  });
  const b3 = build(m.state), mk3 = Mk.markParts(b3), gs = Dw.drawingSet(m.state, b3, mk3, { date: '2026-12-17' }).sheets.find((x) => x.id === 'assembly:' + mk3.asmMark.get(host));
  const seenAs = gs.asm.holes.filter((h) => h.part !== gs.asm.main && Math.abs(h.a[1]) > 0.99).length;
  ok(seenAs === 24 && gs.dims.filter((x) => x.view === 'front' && x.dir === 'v').length < 8 && onEach(figures(gs)).length === 0, 'a gusset with 24 hole heights: they stay on its own drawing', seenAs + ' holes, ' + gs.dims.filter((x) => x.view === 'front' && x.dir === 'v').length + ' heights');
}

// ---------------------------------------------------------------------------
section('Numbering: countersunk holes have their own mark; part drawings are issued (marks.js, shop.js, issues.js)');
{
  const Is = await load('issues.js'), K = await load('kept-marks.js');
  // five plates alike, a hole in the middle of each: plain, countersunk on the near face, on the far face (the same piece turned over), another cone, a plain one
  const m = new Md.Model(Md.starterState('Cones')), id = [];
  m.change('set', (tx) => { for (let i = 0; i < 5; i++) { id.push(tx.addMember({ type: 'plate', profile: 'PL20x200', start: [0, i * 500, 0], end: [400, i * 500, 0] })); tx.addHole(id[i], { face: 'plate', x: 200, y: 0, d: 22 }); } });
  const hid = (i) => m.state.members.find((x) => x.id === id[i]).holes[0].id;
  m.change('cones', (tx) => { tx.setHoleCone(id[1], hid(1), { D: 40, angle: 90, side: 'near' }); tx.setHoleCone(id[2], hid(2), { D: 40, angle: 90, side: 'far' }); tx.setHoleCone(id[3], hid(3), { D: 36, angle: 90, side: 'near' }); });
  ok(m.state.members.filter((x) => x.holes[0].cone).length === 3, 'three holes countersunk');
  const k = Mk.markParts(build(m.state)), mk = id.map((i) => k.partMark.get(i));
  ok(mk[0] === mk[4] && mk[1] !== mk[0] && mk[1] === mk[2] && mk[3] !== mk[1] && mk[3] !== mk[0], 'a countersunk hole is not a plain one; the same cone turned over is the same piece; another cone, another mark', mk.join());
  const plain = Mk.markParts(build(sampleModel().state)), again = Mk.markParts(build(sampleModel().state));
  ok(JSON.stringify([...plain.partMark]) === JSON.stringify([...again.partMark]), 'a model with no cones is numbered as before');
  // a part drawing: issued like a sheet of the set, its revision in the title block, changed when its part changes
  const sm = new Md.Model(sampleModel().state), date = '2026-12-19';
  const setOf = (d = date) => { const b = build(sm.state), kk = Mk.markParts(b, { kept: sm.state.keptMarks || [] }); return { b, kk, sheets: shopSet(b, kk, { date: d, issues: sm.state.issues }).sheets }; };
  const s0 = setOf(), sh = s0.sheets.find((x) => x.count === 1 && s0.b.byId.get(x.partId)?.member) || s0.sheets.find((x) => s0.b.byId.get(x.partId)?.member);
  ok(s0.sheets.every((x) => /^[0-9A-F]{8}$/.test(x.hash) && x.number === x.mark && x.id === 'shop:' + x.mark), 'every part drawing has a content hash, its mark as its number');
  ok(setOf('2027-01-05').sheets.find((x) => x.id === sh.id).hash === sh.hash, 'the date in the title block is not a change');
  const st0 = Is.sheetStatus(s0.sheets, sm.state.issues).get(sh.id); ok(!st0.issued && st0.changed, 'not issued yet');
  const list = Is.planIssue(s0.sheets, sm.state.issues, [sh.id], { date });
  sm.change('issue', (tx) => { tx.addIssues(list); tx.keepMarks(K.keptFrom(s0.kk, sm.state.footings, [sh])); });
  const s1 = setOf(), sh1 = s1.sheets.find((x) => x.id === sh.id), st1 = Is.sheetStatus(s1.sheets, sm.state.issues).get(sh.id);
  ok(list.length === 1 && list[0].rev === 'A' && list[0].number === sh.mark && st1.issued && !st1.changed && sh1.rev === 'A', 'issued as rev A, unchanged since');
  ok(sh1.items.some((i) => i.k === 'text' && i.s === sh.mark + '  rev A') && sh1.hash === sh.hash, 'its title block says the mark and rev A; the hash is the same');
  ok((sm.state.keptMarks || []).some((x) => x.id === 'part:' + sh.mark) && !(sm.state.keptMarks || []).some((x) => x.id.startsWith('asm:')), 'issuing it keeps its part mark, and no assembly mark');
  const part = s1.b.byId.get(sh.partId), mem = part.member ? sm.state.members.find((x) => x.id === part.member) : null;
  if (mem) {
    sm.change('hole', (tx) => tx.addHole(mem.id, { face: mem.type === 'plate' ? 'plate' : 'web', x: part.length / 3, y: 0, d: 14 }));
    const s2 = setOf(), sh2 = s2.sheets.find((x) => x.id === sh.id), st2 = Is.sheetStatus(s2.sheets, sm.state.issues).get(sh.id);
    ok(sh2 && st2.changed && sh2.hash !== sh.hash, 'a hole added to the part: its drawing keeps its mark (kept) and shows as needing re-issue', JSON.stringify(st2));
    const l2 = Is.planIssue(s2.sheets, sm.state.issues, [sh.id], { date }); ok(l2[0].rev === 'B', 'and its next issue is rev B');
  } else ok(false, 'the sample has a member part drawing to change');
}

// ---------------------------------------------------------------------------
section('Drawings and lists in feet and inches, weights in pounds (sheet-units.js)');
{
  const U = await load('sheet-units.js'), Ns = await load('nest.js');
  U.setSheetUnits('ftin');
  ok(U.lenText(127) === '5"' && U.lenText(4500) === `14'-9 3/16"` && U.lenText(306) === `1'-0 1/16"` && U.sizeText(20) === '13/16"' && U.plateText('PL10x150') === 'PL3/8"x5 7/8"', 'to the nearest 1/16 in.: inches under a foot, feet and inches from one', [U.lenText(127), U.lenText(4500), U.lenText(306), U.sizeText(20), U.plateText('PL10x150')].join(' '));
  const m = new Md.Model(Md.starterState('Lists')), id = {};
  m.change('set', (tx) => { id.c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 6000] }); id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000] }); tx.addConnection({ type: 'endplate', beam: id.b, end: 'start', column: id.c }); });
  const b = build(m.state), mk = Mk.markParts(b);
  const fi = Mk.bomTables(mk, b.bolts), pf = Ns.plateCutTable(b, mk), cut = Ns.cutListTables(Ns.nestBars(Ns.piecesFromMarks(mk), { stock: [12192] }));
  const sheets = () => [...Dw.drawingSet(m.state, b, mk, { date: '2026-12-25' }).sheets, ...shopSet(b, mk, { date: '2026-12-25' }).sheets];
  const texts = (list) => list.flatMap((x) => x.items.filter((i) => i.k === 'text').map((i) => i.s));
  const ft = texts(sheets()), ftDims = Dw.drawingSet(m.state, b, mk, { date: '2026-12-25' }).sheets.flatMap((x) => x.dims.map((d) => d.value));
  U.setSheetUnits('mm');
  const mm = Mk.bomTables(mk, b.bolts), pm = Ns.plateCutTable(b, mk), metric = texts(sheets());
  const col = fi.parts.find((r) => r[2] === 'W12x65'), colMm = mm.parts.find((r) => r[2] === 'W12x65');
  ok(mm.parts[0].includes('Length (mm)') && mm.parts.some((r) => r[4] === '6000'), 'in millimeters the material list is as before');
  ok(fi.parts[0].includes('Length (ft-in)') && fi.parts[0].includes('Unit weight (lb)') && col[4] === `19'-8 1/4"` && near(Number(col[6]), Number(colMm[6]) * 2.20462, 0.2), 'the material list in feet and inches and pounds', fi.parts[0].join('|') + ' ' + col.join('|'));
  ok(fi.bolts.some((r) => r[1] === '13/16"') && mm.bolts.some((r) => r[1] === '20') && near(fi.totalWeight, mm.totalWeight, 1e-9), 'a 20 mm bolt reads 13/16"; the total stays in kilograms for its callers');
  ok(pf[1][3].endsWith('"') && !pm[1][3].endsWith('"') && near(Number(pf[1][8]), Number(pm[1][8]) * 2.20462, 0.02), 'the plate list follows');
  ok(cut.bars.flat().includes(`40'-0"`) && cut.bars[0].join().includes('ft-in'), 'the cut list follows', JSON.stringify(cut.bars.slice(0, 2)));
  const stray = ft.filter((s) => /"\s*mm\b|\bkg\b|^\d{3,6}$|PL\d+x\d/.test(s));
  ok(ft.includes('lb each') && ft.some((s) => /^\d+'-.*"$/.test(s)) && !stray.length, 'the assembly, plan, elevation and part sheets are in feet and inches', stray.slice(0, 12).join(' | '));
  ok(ftDims.includes(6000) || ftDims.some((v) => v > 1000), 'a dimension keeps its measured value in millimeters (DWG / DXF)');
  ok(metric.includes('kg each') && !metric.some((s) => /\d"/.test(s)), 'back in millimeters the sheets are as before');
}

// ---------------------------------------------------------------------------
section('How a set is dimensioned: chained, from one end, figure height, which groups (dim-style.js)');
{
  const Ds = await load('dim-style.js'), R = await load('dimrows.js');
  const { textWidth } = await load('pdf.js');
  const c0 = Ds.cleanDims({ style: 'sideways', h: 9, holes: 'no', group: false, extra: 1 });
  ok(JSON.stringify(c0) === JSON.stringify({ ...Ds.DIM_DEFAULTS, group: false }) && JSON.stringify(Ds.cleanDims(null)) === JSON.stringify(Ds.DIM_DEFAULTS), 'a stored style is cleaned: unknown values fall back, other keys are dropped');
  ok(R.spacings([0, 50, 125, 200, 275, 400], false).every((x) => x.n === 1) && R.spacings([0, 50, 125, 200, 275, 400]).some((x) => x.n === 3), 'equal spaces are grouped only while the set groups them');
  const m = new Md.Model(Md.starterState('Dims'));
  let beam;
  m.change('set', (tx) => {
    beam = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 4000], end: [5425, 0, 4000] });
    for (const o of [0, 5303]) for (const i of [0, 1, 2]) tx.addHole(beam, { face: 'web', x: 50.8 + 10 * i + o, y: 80 - 80 * i, d: 17.5 });
    for (const o of [0, 5100]) for (const i of [0, 1, 2, 3]) for (const y of [-41, 41]) for (const face of ['top', 'bottom']) tx.addHole(beam, { face, x: 50 + 63.5 * i + o, y, d: 20.6 });
    const p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [2000, 0, 4155], end: [2000, 0, 4400], position: 'middle' }); tx.setAttach([p], beam, 5);
  });
  const b = build(m.state), mk = Mk.markParts(b), part = b.byId.get(beam);
  const asm = (d) => Dw.drawingSet(m.state, b, mk, { date: '2026-12-19', ...(d ? { dims: d } : {}) }).sheets.find((x) => x.id === 'assembly:' + mk.asmMark.get(beam));
  const shop = (d) => shopDrawing(part, { mark: 'b1', count: 1, ...(d ? { dims: d } : {}) });
  const texts = (sh) => sh.items.filter((i) => i.k === 'text').map((i) => i.s);
  const box = (it) => { const w = textWidth(it.s, it.h, it.bold), dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0; return it.rot ? [it.x - 0.75 * it.h, it.y + dx, it.x, it.y + dx + w] : [it.x + dx, it.y, it.x + dx + w, it.y + 0.75 * it.h]; };
  const figures = (sh) => sh.items.filter((i) => i.k === 'text' && /^\d+( @ [\d.]+ = [\d.]+)?$/.test(i.s)).map((i) => [box(i), i.s, i.h]);
  const onEach = (list) => list.flatMap(([p, s], i) => list.slice(i + 1).filter(([q]) => Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0.2).map(([, s2]) => s + ' / ' + s2));
  ok(asm(Ds.DIM_DEFAULTS).hash === asm().hash && JSON.stringify(shop(Ds.DIM_DEFAULTS).items) === JSON.stringify(shop().items), 'the default style draws exactly what was drawn before');
  const styles = [{ style: 'chain' }, { style: 'running' }, { style: 'both', group: false }, { h: 3.5 }, { style: 'running', h: 3 }];
  for (const d of styles) {
    const a = asm(d), s = shop(d), bad = [...onEach(figures(a)), ...onEach(figures(s))];
    ok(bad.length === 0, 'no figure printed over another: ' + JSON.stringify(d), bad.slice(0, 4).join('; '));
  }
  const run = shop({ style: 'running' }), runT = texts(run);
  ok(!runT.some((s) => / @ /.test(s)) && ['50', '114', '241', '5150', '5341'].every((v) => runT.includes(v)) && runT.includes('5425'), 'from one end: positions from the end, no chain figure, the overall still there');
  const ch = texts(shop({ style: 'chain' }));
  ok(ch.includes('3 @ 63.5 = 190.5') && !ch.includes('5341'), 'chained: the spaces, without the positions when every figure has room');
  const big = shop({ h: 3.5 });
  const hs = (sh, h) => figures(sh).filter(([, , x]) => x === h).length;   // the title block's figures are 3 mm and stay
  ok(hs(big, 2.2) === 0 && hs(big, 3.5) === hs(shop(), 2.2) && hs(shop(), 3.5) === 0, 'the figure height is the one chosen, for every dimension');
  const noHoles = shop({ holes: false }), nh = texts(noHoles);
  ok(!nh.includes('114') && !nh.some((s) => / @ /.test(s)) && nh.includes('5425') && nh.some((s) => /not dimensioned on this drawing/.test(s)), 'holes left out: no hole figure, the length stays, and a note says where to take them from');
  ok(noHoles.items.filter((i) => i.k === 'circle').length === shop().items.filter((i) => i.k === 'circle').length, 'the holes are still drawn');
  const na = asm({ holes: false, overall: false }), nat = texts(na);
  ok(!na.dims.some((d) => d.value === 5425) && asm().dims.some((d) => d.value === 5425) && !nat.some((s) => /63\.5/.test(s)) && nat.includes('1995') && nat.some((s) => /Overall dimensions are not shown/.test(s)), 'assembly, holes and overall left out: the plate keeps its place, a note says what is missing');
  const nhts = texts(shop({ heights: false }));
  ok(!nhts.includes('80') && nhts.some((s) => /Heights across the member are not dimensioned/.test(s)), 'heights left out: no hole height, and a note');
  ok(asm().hash === asm(Ds.DIM_DEFAULTS).hash && Ds.dimStyle() === Ds.DIM_DEFAULTS, 'a set made with a style does not leave it on for the next');
  const sample2 = build(sample.state), mk2 = Mk.markParts(sample2);
  const plates = sample2.parts.filter((p) => p.outline);
  for (const d of [{ style: 'running' }, { style: 'both' }]) {
    const sh = shopSet(sample2, mk2, { dims: d }).sheets, bad = sh.flatMap((x) => onEach(figures(x)));
    ok(sh.length > 0 && bad.length === 0, 'the sample\'s part drawings, ' + d.style + ': no figure printed over another' + (plates.length ? ' (shaped plates too)' : ''), bad.slice(0, 3).join('; '));
  }
}

// ---------------------------------------------------------------------------
section('Dimensions moved or hidden on the sheet, kept in the model (dim-adjust.js)');
{
  const Da = await load('dim-adjust.js');
  ok(Da.cleanDimEdit({ sheet: 'assembly:C1', key: 'front|h|d4000', shift: 3.3, hide: 'yes' })?.shift === 3.5 && Da.cleanDimEdit({ sheet: 'assembly:C1', key: 'k', shift: 999 }).shift === Da.MAX_SHIFT && Da.cleanDimEdit({ sheet: 'x', key: 'k' }) === null && Da.cleanDimEdit({ key: 'k', hide: true }) === null, 'an edit is cleaned: half millimetres, at most MAX_SHIFT, nothing to do or no sheet = none');
  const m = new Md.Model(sampleModel().state), b = build(m.state), mk = Mk.markParts(b);
  const asmOf = (st = m.state) => Dw.drawingSet(st, b, mk, { date: '2026-12-19' }).sheets.find((x) => x.id === 'assembly:C1');
  const a0 = asmOf(), keys = a0.adjust.groups.map((g) => g.key);
  ok(keys.length >= 8 && new Set(keys).size === keys.length, 'every dimension, chain and row of the sheet has its own key (' + keys.length + ')');
  ok(asmOf().hash === a0.hash && JSON.stringify(asmOf().items) === JSON.stringify(a0.items), 'with no edit the sheet is the same, every time');
  const row = a0.adjust.groups.find((g) => /^front\|h\|r/.test(g.key) && / @ /.test(g.label)), tot = a0.adjust.groups.find((g) => g.key === 'front|h|d4000'), top = a0.adjust.groups.find((g) => /^top\|v\|r/.test(g.key));
  ok(row && tot && top, 'the hole row, the overall length and the top view row are found by what they measure');
  m.change('adj', (tx) => {
    tx.setDimEdit({ sheet: 'assembly:C1', key: row.key, shift: -12 });
    tx.setDimEdit({ sheet: 'assembly:C1', key: tot.key, hide: true });
    tx.setDimEdit({ sheet: 'assembly:C1', key: top.key, shift: 15 });
    tx.setDimEdit({ sheet: 'assembly:C1', key: 'front|h|d9999', hide: true });
  });
  const a1 = asmOf(), txt = (sh) => sh.items.filter((i) => i.k === 'text');
  ok(a1.hash !== a0.hash && !a1.dims.some((d) => d.value === 4000 && d.view === 'front') && a0.dims.some((d) => d.value === 4000 && d.view === 'front'), 'a hidden dimension is gone from the sheet and its list of dimensions; the sheet shows as changed');
  const y0 = txt(a0).find((i) => i.s === '3 @ 75 = 225').y, y1 = txt(a1).find((i) => i.s === '3 @ 75 = 225').y;
  const figs = (sh) => txt(sh).filter((i) => /^\d+$|@/.test(i.s)).map((i) => i.s).sort().join();
  ok(Math.abs(y1 - y0 + 12) < 1e-9 && figs(a1) === figs({ items: a0.items.filter((i) => !(i.k === 'text' && i.s === '4000' && Math.abs(i.y - txt(a0).filter((q) => q.s === '4000').sort((p, q) => p.y - q.y)[0].y) < 1e-9)) }), 'a moved row keeps its figures, 12 mm lower; only the hidden 4000 is gone');
  const gRow = a1.adjust.groups.find((g) => g.key === row.key);
  const ext = a1.items.slice(0).filter((i) => i.k === 'path' && i.pts.length === 2 && Math.abs(i.pts[0][0] - i.pts[1][0]) < 1e-9 && i.pts.some((p) => Math.abs(p[1] - gRow.box.y1) < 0.6));
  ok(gRow.shift === -12 && ext.length > 0, 'its extension lines still start where they did, at the steel or the row above, and reach its new place');
  const label = (sh) => txt(sh).find((i) => /^Holes$/.test(i.s));
  ok(label(a1) && Math.abs(label(a1).y - label(a0).y + 12) < 1e-9, 'the row\'s name moves with it');
  ok(JSON.stringify(a1.adjust.lost) === JSON.stringify(['front|h|d9999']), 'an edit with nothing to apply to is listed as lost, not put on another dimension');
  const back = Md.readModel(JSON.stringify(m.state)), st2 = (back.model || back).state;
  ok(JSON.stringify(st2.dimEdits) === JSON.stringify(m.state.dimEdits) && asmOf(st2).hash === a1.hash, 'the edits are saved in the file and come back with it');
  const bad = Md.readModel(JSON.stringify({ ...m.state, dimEdits: [null, { sheet: 'a', key: 'k' }, { sheet: 'a', key: 'k', shift: 1e9 }, 5] })), bs = (bad.model || bad).state;
  ok(bs.dimEdits.length === 1 && bs.dimEdits[0].shift === Da.MAX_SHIFT, 'a tampered list is cleaned on reading');
  m.change('back', (tx) => tx.setDimEdit({ sheet: 'assembly:C1', key: tot.key }));
  ok(asmOf().dims.some((d) => d.value === 4000 && d.view === 'front'), 'put back: the dimension is drawn again');
  m.undo(); ok(!asmOf().dims.some((d) => d.value === 4000 && d.view === 'front'), 'and undo hides it again');
  m.change('clear', (tx) => tx.clearDimEdits('assembly:C1', ['front|h|d9999']));
  ok(m.state.dimEdits.length === 3 && !asmOf().adjust.lost.length, 'the lost edits can be dropped on their own');
  m.change('all', (tx) => tx.clearDimEdits('assembly:C1'));
  ok(!m.state.dimEdits && asmOf().hash === a0.hash, 'every edit of the sheet dropped: the sheet is as made');
  // the model changes what a row measured: its edit is lost, the new row is drawn as made
  m.change('move', (tx) => tx.setDimEdit({ sheet: 'assembly:C1', key: row.key, shift: -12 }));
  const c1 = m.state.members.find((x) => mk.asmMark.get(x.id) === 'C1') || m.state.members.find((x) => x.type === 'column');
  m.change('hole', (tx) => tx.addHole(c1.id, { face: 'web', x: 1500, y: 0, d: 17.5 }));
  const b2 = build(m.state), mk2 = Mk.markParts(b2), a2 = Dw.drawingSet(m.state, b2, mk2, { date: '2026-12-19' }).sheets.find((x) => x.id === 'assembly:' + mk2.asmMark.get(c1.id));
  ok(a2.id === 'assembly:C1' && a2.adjust.lost.includes(row.key) && !a2.adjust.groups.some((g) => g.shift), 'a hole added to the row: the moved row is drawn as made and its edit is lost');
  // part drawings: the same, keyed by part mark
  const sh0 = shopSet(b, mk, {}).sheets[0], g0 = sh0.adjust.groups.find((g) => g.dir === 'h');
  const sh1 = shopSet(b, mk, { edits: [{ sheet: sh0.id, key: g0.key, hide: true }, { sheet: 'shop:zz', key: g0.key, hide: true }] }).sheets;
  ok(sh0.id === 'shop:' + sh0.mark && sh1[0].items.length < sh0.items.length && sh1.slice(1).every((s, i) => JSON.stringify(s.items) === JSON.stringify(shopSet(b, mk, {}).sheets[i + 1].items)), 'a part drawing\'s edit applies to its own sheet only');
}

// ---------------------------------------------------------------------------
section('Dimensions added on the sheet between two points of the steel (dim-adjust.js)');
{
  const Da = await load('dim-adjust.js'), Da2 = () => Da;
  const m = new Md.Model(sampleModel().state);
  const sheetOf = (st = m.state) => { const b = build(st), k = Mk.markParts(b); return Dw.drawingSet(st, b, k, { date: '2026-12-19' }).sheets.find((x) => x.id === 'assembly:C1'); };
  const a0 = sheetOf(), sn = a0.adjust.snaps.filter((s) => s.view === 'top');
  const holes = sn.filter((s) => s.kind === 'hole').sort((p, q) => p.m[0] - q.m[0]), corners = sn.filter((s) => s.kind === 'corner');
  ok(holes.length >= 4 && corners.length >= 4 && ['front', 'end:start'].every((v) => a0.adjust.snaps.some((s) => s.view === v)), 'the sheet offers its holes and corners, view by view, as points to join');
  const h1 = holes[0], h2 = holes[holes.length - 1], c0 = corners.sort((p, q) => p.m[0] - q.m[0] || p.m[1] - q.m[1])[0];
  const want = Math.round(Math.abs(h2.m[0] - h1.m[0]));
  m.change('add', (tx) => {
    tx.setDimEdit({ sheet: 'assembly:C1', key: '+top|h|x', add: { view: 'top', dir: 'h', a: c0.m, b: h1.m, off: -12 } });
    tx.setDimEdit({ sheet: 'assembly:C1', key: '+top|h|y', add: { view: 'top', dir: 'h', a: h1.m, b: h2.m, off: 15 } });
  });
  const a1 = sheetOf(), added = a1.dims.filter((d) => d.added).map((d) => d.value);
  ok(added.length === 2 && added.includes(want) && added.includes(Math.round(h1.m[0] - c0.m[0])), 'each added dimension gives the model\'s distance between its two points (' + added.join(', ') + ')');
  ok(a1.items.some((i) => i.k === 'text' && i.s === String(want)) && a1.hash !== a0.hash && !a1.adjust.lost.length, 'its figure is on the sheet, and the sheet shows as changed');
  const g = a1.adjust.groups.find((x) => x.key === '+top|h|y');
  ok(g && g.add && g.box.y1 > Math.max(h1.p[1], h2.p[1]) + 14 && a1.items.some((i) => i.k === 'text' && i.s === String(want) && i.y > Math.max(h1.p[1], h2.p[1]) + 14), 'it is drawn where asked (above, 15 mm off) and can be picked, moved or removed like any dimension');
  m.change('move', (tx) => tx.setDimEdit({ sheet: 'assembly:C1', key: '+top|h|y', add: g.add, shift: 5 }));
  ok(Math.abs(sheetOf().adjust.groups.find((x) => x.key === '+top|h|y').box.y1 - g.box.y1 - 5) < 1e-9, 'moved 5 mm, it keeps its two points');
  const back = Md.readModel(JSON.stringify(m.state)), s2 = (back.model || back).state;
  ok(sheetOf(s2).hash === sheetOf().hash, 'saved in the file and drawn the same from it');
  ok(Da2().cleanDimEdit({ sheet: 'a', key: 'k', add: { view: 'front', dir: 'h', a: [0, 0], b: [0.2, 50], off: -10 } }) === null && Da2().cleanDimEdit({ sheet: 'a', key: 'k', add: { view: 'front', dir: 'q', a: [0, 0], b: [10, 0], off: -10 } }) === null, 'an added dimension with no length along its direction, or no direction, is refused');
  // the hole the dimension ended at goes away: the dimension is not drawn, and is listed as lost
  const c1 = m.state.members.find((x) => x.type === 'column');
  const hid = m.state.members.find((x) => x.id === c1.id).holes?.slice(-1)[0];
  m.change('remove', (tx) => tx.setDimEdit({ sheet: 'assembly:C1', key: '+top|h|x' }));
  ok(sheetOf().dims.filter((d) => d.added).length === 1, 'removed: it is gone');
  m.undo(); ok(sheetOf().dims.filter((d) => d.added).length === 2, 'and undo brings it back');
  const moved = JSON.parse(JSON.stringify(m.state));
  for (const e of moved.dimEdits) if (e.add) e.add.b = [e.add.b[0] + 37, e.add.b[1]];   // as if the model had moved those points
  ok(sheetOf(moved).adjust.lost.length === 2 && !sheetOf(moved).dims.some((d) => d.added), 'a point no longer drawn there: the added dimension is not drawn and is listed as lost', String(hid));
  // on a part drawing too
  const b = build(m.state), k = Mk.markParts(b), sh = shopSet(b, k, {}).sheets.find((s) => s.adjust.snaps.filter((x) => x.kind === 'hole').length >= 2);
  const ph = sh.adjust.snaps.filter((x) => x.kind === 'hole').sort((p, q) => p.m[0] - q.m[0] || p.m[1] - q.m[1]), pa = ph[0], pb = ph.find((x) => Math.abs(x.m[0] - pa.m[0]) > 1 && x.view === pa.view);
  const sh1 = shopSet(b, k, { edits: [{ sheet: sh.id, key: '+p', add: { view: pa.view, dir: 'h', a: pa.m, b: pb.m, off: -10 } }] }).sheets.find((s) => s.id === sh.id);
  ok(sh1.dims.some((d) => d.added && d.value === Math.round(Math.abs(pb.m[0] - pa.m[0]))), 'a part drawing takes an added dimension between two of its holes');
}

// ---------------------------------------------------------------------------
section('From a dimension to the connection it measures (dim-adjust.js using, paramsFor)');
{
  const Da = await load('dim-adjust.js');
  const m = new Md.Model(sampleModel().state), b = build(m.state), k = Mk.markParts(b);
  const a = Dw.drawingSet(m.state, b, k, { date: '2026-12-19' }).sheets.find((x) => x.id === 'assembly:C1');
  const gs = a.adjust.groups, holes = gs.find((g) => /^front\|h\|r/.test(g.key) && g.conns.length === 2), top = gs.find((g) => /^top\|v\|r/.test(g.key)), end = gs.find((g) => /^end\|v\|r/.test(g.key));
  const ends = m.state.connections.filter((c) => c.type === 'endplate' && holes?.conns.includes(c.id)), base = m.state.connections.find((c) => c.type === 'baseplate' && end?.conns.includes(c.id));
  ok(holes && ends.length === 2 && base && end.conns.length === 1, 'the column\'s hole row measures the two beams\' end plates; its end view, the base plate (' + holes?.conns.join(', ') + ' / ' + end?.conns.join(', ') + ')');
  ok(gs.filter((g) => /\|d\d+$/.test(g.key)).every((g) => !g.conns.length), 'an overall dimension measures the steel, not a connection');
  const skip = new Set(['rows', 'hole', 'boltD', 'weld']);
  ok(Da.paramsFor(ends[0].params, holes.figs, skip).includes('pitch') && Da.paramsFor(ends[0].params, top.figs, skip).includes('gauge'), 'the row\'s 75 is the end plates\' pitch; the top view\'s 100 between the holes, their gauge (a running row too)');
  ok(Da.paramsFor(base.params, end.figs, new Set(['hole', 'rodD'])).includes('sx') && !Da.paramsFor(ends[0].params, [75], new Set(['pitch'])).length, 'the end view\'s 350 is the base plate\'s rod spacing; a skipped key is never offered');
  ok(Da.paramsFor({ a: 75, b: 'x', c: 0 }, [75.4]).join() === 'a' && !Da.paramsFor({ a: 75 }, [76]).length, 'within half a millimetre, numbers only');
  const sh = shopSet(b, k, {}).sheets.find((x) => b.byId.get(x.part)?.conn) || shopSet(b, k, {}).sheets.find((x) => x.adjust.groups.some((g) => g.conns.length));
  ok(sh && sh.adjust.groups.some((g) => g.conns.length), 'a part drawing knows the connections its dimensions measure');
  const at = (g, s) => g.at[g.stations.findIndex((v) => Math.abs(v - s) < 0.01)], st = holes.stations, i75 = st.findIndex((v, i) => i && Math.abs(v - st[i - 1] - 75) < 0.6);
  const sp = Da.spaceAt(holes, (at(holes, st[i75 - 1]) + at(holes, st[i75])) / 2);
  ok(sp && sp.len === 75 && sp.conns.slice().sort().join() === holes.conns.slice().sort().join(), 'a click on one space of the row: its 75, and the end plates whose holes it lies between (one each side of the column: ' + sp?.conns + ')');
  const first = gs.find((g) => /^front\|h\|r/.test(g.key) && g.conns.length === 1 && g.at), fs = first && Da.spaceAt(first, (first.at[0] + first.at[1]) / 2);
  ok(fs && fs.conns.length === 1 && m.state.connections.find((c) => c.id === fs.conns[0])?.type === 'baseplate' && Da.spaceAt(holes, -999) === null, 'the space at the column\'s foot: the base plate; outside the row, none');
  const run = Dw.drawingSet(m.state, b, k, { date: '2026-12-19', dims: { style: 'running' } }).sheets.find((x) => x.id === 'assembly:C1');
  ok(run.adjust.groups.find((g) => /^top\|v\|r/.test(g.key)).figs.includes(100), 'running dimensions: the spacings still come from the row\'s stations');
}

// ---------------------------------------------------------------------------
section('Sheet sizes: A4–A0, ANSI B–E, landscape and upright (D3)');
{
  const Pa = await load('paper.js');
  const { textWidth } = await load('pdf.js');
  const mk = Mk.markParts(built); mk.footingMark = Mk.markFootings(sample.state.footings);
  const tbox = (it) => { const w = textWidth(it.s, it.h, it.bold), a = it.rot || 0, c = Math.cos(a), s = Math.sin(a); const dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0; const pts = [[dx, -0.2 * it.h], [dx + w, -0.2 * it.h], [dx + w, 0.8 * it.h], [dx, 0.8 * it.h]].map(([u, v]) => [it.x + u * c - v * s, it.y + u * s + v * c]); return { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) }; };
  const inside = (sh) => sh.items.every((it) => { const pts = it.k === 'path' ? it.pts : it.k === 'circle' ? [[it.c[0] - it.r, it.c[1] - it.r], [it.c[0] + it.r, it.c[1] + it.r]] : (({ x0, y0, x1, y1 }) => [[x0, y0], [x1, y1]])(tbox(it)); return pts.every(([x, y]) => x >= 9.9 && y >= 9.9 && x <= sh.w - 9.9 && y <= sh.h - 9.9); });
  const clashes = (sh) => { const b = sh.items.filter((i) => i.k === 'text').map(tbox); let n = 0; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (b[i].x0 < b[j].x1 - 0.3 && b[j].x0 < b[i].x1 - 0.3 && b[i].y0 < b[j].y1 - 0.3 && b[j].y0 < b[i].y1 - 0.3) n++; return n; };
  const den = (sc) => Number(String(sc).split(' / ')[0].replace('1:', ''));
  const beam = built.parts.find((p) => p.type === 'beam'), plate = built.parts.find((p) => p.type === 'plate');
  const sets = {};
  ok(Pa.PAPER_KEYS.join() === 'A4,A3,A2,A1,A0,ANSI-B,ANSI-C,ANSI-D,ANSI-E,A3-P,A2-P,A1-P,A0-P,ANSI-C-P,ANSI-D-P,ANSI-E-P' && near(Pa.paperOf('ANSI-D').w, 863.6, 1e-9) && Pa.paperOf('nope').key === 'A3', 'sheet sizes: A4 to A0, ANSI B to E (D is 34 × 22 in = 863.6 mm), upright from A3 and ANSI C; unknown → A3');
  for (const key of Pa.PAPER_KEYS) {
    const p = Pa.paperOf(key);
    const set = Dw.drawingSet(sample.state, built, mk, { date: '2026-10-13', paper: key });
    sets[key] = set;
    ok(set.paper === key && set.sheets.length === 13 && set.sheets.every((sh) => sh.w === p.w && sh.h === p.h && sh.paper === key), key + ': 13 sheets, each ' + Math.round(p.w * 10) / 10 + ' × ' + Math.round(p.h * 10) / 10 + ' mm');
    ok(set.sheets.every(inside), key + ': every line, circle and word inside the sheet frame');
    ok(set.sheets.every((sh) => clashes(sh) === 0), key + ': no two words overlap on any sheet', set.sheets.map(clashes).join(','));
    ok(set.sheets.every((sh) => sh.scale.split(' / ').every((x) => Dw.SCALES.includes(Number(x.replace('1:', ''))))), key + ': every scale from the standard list');
    const shops = [shopDrawing(beam, { mark: 'b1', paper: key }), shopDrawing(plate, { mark: 'p1', paper: key })];
    ok(shops.every((sh) => sh.w === p.w && sh.paper === key && inside(sh) && clashes(sh) === 0), key + ': shop drawings of a beam and a plate fit the sheet, no words overlap');
  }
  ok(Dw.SHEET.key === 'A3' && Dw.SHEET.w === 420, 'after a set on another size, the module is back on A3');
  ok(sets.A1.sheets.every((sh, i) => den(sh.scale) <= den(sets.A3.sheets[i].scale)) && sets.A1.sheets.some((sh, i) => den(sh.scale) < den(sets.A3.sheets[i].scale)), 'A1 draws every sheet at the same or a larger scale than A3 (' + sets.A1.sheets.map((s) => s.scale).join(' ') + ')');
  ok(sets.A4.sheets.every((sh, i) => den(sh.scale) >= den(sets.A3.sheets[i].scale)), 'A4 at the same or a smaller scale than A3');
  const s3 = JSON.stringify(Dw.drawingSet(sample.state, built, mk, { date: '2026-10-13' }).sheets.map((x) => x.items.filter((i) => i.k !== 'text' || !/ of 12/.test(i.s))));
  ok(s3 === JSON.stringify(sets.A3.sheets.map((x) => x.items.filter((i) => i.k !== 'text' || !/ of 12/.test(i.s)))), 'no paper given = A3, the same drawings');
  for (const key of ['A4', 'ANSI-D']) {
    const { bytes } = await toPdf([...sets[key].sheets, shopDrawing(beam, { mark: 'b1', paper: key })], { title: key });
    const f = path.join(OUT, 'drawings-' + key + '.pdf');
    fs.writeFileSync(f, bytes);
    const info = tool('pdfinfo', f);
    if (info === null) { console.log('  (pdfinfo not installed: page size check skipped)'); continue; }
    const want = key === 'A4' ? '841.89 x 595.276' : '2448 x 1584';
    ok(/Pages:\s+14/.test(info) && new RegExp('Page size:\\s+' + want.replace(/\./g, '\\.')).test(info), key + ' PDF: 14 pages of ' + want + ' pt (pdfinfo)', (info.match(/Page size:.*$/m) || [''])[0]);
  }
}

// ---------------------------------------------------------------------------
section('Assembly drawings: the notes stay clear of the title block');
{
  const { textWidth } = await load('pdf.js');
  const m = new Md.Model(Md.starterState('Notes'));
  let col;
  m.change('set', (tx) => {
    col = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 9000, 0], end: [0, 9000, 8946] });
    const ids = [];
    for (let i = 0; i < 14; i++) { const z = (i < 7 ? 3200 : 8000) + (i % 7) * 60; ids.push(tx.addMember({ type: 'plate', profile: 'PL' + (8 + i) + 'x100', start: [60, 9000, z], end: [160 + i, 9000, z], position: 'middle' })); }
    tx.setAttach(ids, col, 5);
  });
  const b = build(m.state), mk = Mk.markParts(b), sheet = (paper) => Dw.drawingSet(m.state, b, mk, { date: '2026-12-17', paper }).sheets.find((x) => x.id === 'assembly:' + mk.asmMark.get(col));
  for (const paper of ['A3', 'A1']) {
    const as = sheet(paper), notes = as.items.filter((i) => i.k === 'text' && i.h === 2.1), W = as.w;
    ok(notes.length >= 15 && notes.every((i) => i.y >= 52.5 || i.x + textWidth(i.s, i.h) < W - 170), paper + ': the ' + notes.length + ' notes of a column with 14 plates stay clear of the title block');
    const xs = [...new Set(notes.map((i) => i.x))].sort((p, q) => p - q);
    ok(xs.every((x, i) => i === xs.length - 1 || notes.filter((n) => n.x === x).every((n) => x + textWidth(n.s, n.h) < xs[i + 1])), paper + ': ' + xs.length + ' column(s), none printed over the next');
    const parts = as.items.filter((i) => i.k === 'text' && i.h === 2.2 && i.y < Math.max(...notes.map((n) => n.y)) + 2 && i.x < xs[0]);
    ok(parts.every((i) => i.align === 'right' ? i.x < xs[0] : i.x + textWidth(i.s, i.h, i.bold) < xs[0]), paper + ': and none over the part list');
  }
}

// ---------------------------------------------------------------------------
section('Drawings as DWG and DXF (D4)');
{
  const O = await load('dwgout.js');
  const appWriter = path.join(APP, 'dwg/write.js');
  const W = await import(pathToFileURL(fs.existsSync(appWriter) ? appWriter : path.join(ROOT, 'lib/dwg/write.js')).href);
  if (fs.existsSync(appWriter)) {
    let out = '', code = 0;
    try { out = execFileSync('node', [path.join(ROOT, 'tools/dwg-test/writer-sync.mjs'), '--check', 'detailcraft'], { encoding: 'utf8' }); } catch (e) { out = (e.stdout || '') + (e.stderr || ''); code = e.status; }
    ok(code === 0 && /identical/.test(out), 'dev/dwg is cad-files\' writer, byte-identical to lib/dwg (writer-sync --check)', out.trim().split('\n').pop());
  }
  const { readDwg } = await import(pathToFileURL(path.join(ROOT, 'lib/dwg/read.js')).href);
  if (!fs.existsSync(appWriter)) console.log('  (no dev/dwg/ copy yet: the writer comes from lib/dwg — asked of cad-files)');
  const mk = Mk.markParts(built); mk.footingMark = Mk.markFootings(sample.state.footings);
  const set = Dw.drawingSet(sample.state, built, mk, { date: '2026-10-13' });
  const shop = shopDrawing(built.parts.find((p) => p.type === 'beam'), { mark: 'b1', model: 'Ünïcode ★ Ø22' });
  const sheets = [...set.sheets, { ...shop, number: 'S-b1', title: 'Shop drawing b1' }];
  // what goes on the sheet as lines and words: all but the dimensions, which are DIMENSIONs with their pieces in blocks (DIM)
  const kindCount = (sh) => { const { loose, dims } = O.dimsOf(sh), c = { LINE: 0, POLY: 0, CIRCLE: 0, TEXT: 0, DIM: dims.length }; for (const it of loose) { if (it.k === 'text') { if (String(it.s).trim()) c.TEXT++; } else if (it.k === 'circle') c.CIRCLE++; else if (it.pts.length >= 2) c[it.pts.length === 2 && !it.closed ? 'LINE' : 'POLY']++; } return c; };
  const texts = (sh) => sh.items.filter((i) => i.k === 'text' && String(i.s).trim()).map((i) => String(i.s)).sort();
  const PY = path.join(ROOT, 'tools/detailcraft-test/venv/bin/python'), CHK = path.join(ROOT, 'tools/detailcraft-test/dxf_check.py');
  const hasPy = fs.existsSync(PY) && (() => { try { execFileSync(PY, ['-c', 'import ezdxf']); return true; } catch { return false; } })();
  if (!hasPy) console.log('  (ezdxf not in tools/detailcraft-test/venv: DXF read-back by ezdxf skipped — pip install -r tools/detailcraft-test/requirements.txt)');
  const dump = (f, extra = []) => JSON.parse(execFileSync(PY, [CHK, f, ...extra], { encoding: 'utf8', maxBuffer: 1 << 28 }));
  // pens → layers
  const pens = O.layersOf(set.sheets.find((x) => x.kind === 'assembly')).map((l) => l.name + ':' + l.w + ':' + l.lt).sort().join(' ');
  ok(/DC-CENTER:13:DC_CENTER/.test(pens) && /DC-HIDDEN:18:DC_HIDDEN/.test(pens) && /DC-OUTLINE:35:CONTINUOUS/.test(pens) && /DC-THICK:50:CONTINUOUS/.test(pens) && /DC-TEXT/.test(pens), 'each pen is a layer with its lineweight and linetype (' + pens + ')');
  // the other set of layer names: the same file but for the names
  const allPens = new Map(sheets.flatMap((sh) => O.layersOf(sh)).map((l) => [l.name, l])), ncs = [...allPens.keys()].map((p) => O.layerName(p, 'ncs'));
  ok(O.LAYER_SETS.join() === 'dc,ncs' && new Set(ncs).size === allPens.size && ncs.every((n) => /^S-[A-Z]{4}(-[A-Z0-9-]+)?$/.test(n)), 'NCS names: one layer per pen, discipline S and four-letter groups (' + ncs.sort().join(' ') + ')');
  ok(O.layerName('DC-DASH-3-1P5', 'ncs') === 'S-ANNO-DASH-3-1P5' && O.layerName('DC-TEXT') === 'DC-TEXT', 'a pen without a name of its own keeps its dashes in it; no set given = the pens\' names');
  const bare = (m) => JSON.stringify(m).replace(/"layer":"[^"]*"/g, '"layer":""'), names = (m) => new Set(m.blocks.flatMap((b) => b.entities.map((e) => e.layer)));
  ok(sheets.every((sh) => {
    const a = O.sheetModel(sh, { title: 't' }), b = O.sheetModel(sh, { title: 't', layers: 'ncs' }), have = new Set(b.tables.layers.map((l) => l.name));
    return bare(a.blocks) === bare(b.blocks) && [...names(b)].every((n) => have.has(n) && n.startsWith('S-'))
      && JSON.stringify(a.tables.layers.map((l) => [l.linetype, l.lineweight])) === JSON.stringify(b.tables.layers.map((l) => [l.linetype, l.lineweight]));
  }), 'DWG: every sheet has the same lines, weights and linetypes under the NCS names, and every layer used is in the table');
  ok(sheets.every((sh) => {
    const a = O.sheetDxf(sh).text.split('\r\n'), b = O.sheetDxf(sh, { layers: 'ncs' }).text.split('\r\n');
    const to = new Map(O.layersOf(sh).map((l) => [l.name, O.layerName(l.name, 'ncs')]));
    return a.length === b.length && a.every((v, i) => v === b[i] || to.get(v) === b[i] || a[i - 1].trim() === '3') && !b.some((v, i) => b[i - 1]?.trim() === '8' && v.startsWith('DC-'));
  }), 'DXF: only the layer names differ');
  // DXF R12, every sheet, read by ezdxf
  let dxfOk = 0, txtOk = 0, ltOk = 0, extOk = 0, audit = 0;
  for (const sh of sheets) {
    const r = O.sheetDxf(sh, { title: sh.title });
    const f = path.join(OUT, 'sheet-' + sh.number + '.dxf');
    fs.writeFileSync(f, r.text, 'latin1');
    const c = kindCount(sh);
    if (r.counts.LINE === c.LINE && (r.counts.POLYLINE || 0) === c.POLY && (r.counts.CIRCLE || 0) === c.CIRCLE && r.counts.TEXT === c.TEXT && (r.counts.DIMENSION || 0) === c.DIM) dxfOk++;
    if (!hasPy) continue;
    const d = dump(f, ['--encoding', 'cp1252']);
    audit += d.audit_errors;
    if (d.version === 'AC1009' && d.counts.LINE === c.LINE && (d.counts.POLYLINE || 0) === c.POLY && (d.counts.CIRCLE || 0) === c.CIRCLE && d.counts.TEXT === c.TEXT && (d.counts.DIMENSION || 0) === c.DIM) dxfOk++;
    const want = texts(sh).map((t) => t.replace(/[^\x20-\x7e\u00a0-\u00ff]/g, (ch) => '\\U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')));
    if (JSON.stringify([...d.texts.map((t) => t[0]), ...d.dim_texts].sort()) === JSON.stringify(want.sort())) txtOk++;
    if (O.layersOf(sh).every((l) => !l.dash || JSON.stringify(d.linetypes[l.lt]) === JSON.stringify(l.dash.map((v) => Math.round(v * 1e4) / 1e4)))) ltOk++;
    if (d.extents[0] >= 9.9 && d.extents[1] >= 9.9 && d.extents[2] <= sh.w - 9.9 && d.extents[3] <= sh.h - 9.9) extOk++;
  }
  const n = sheets.length;
  ok(dxfOk === (hasPy ? 2 : 1) * n, 'DXF R12 of all ' + n + ' sheets (11 drawings + a shop drawing): one DIMENSION per dimension, one LINE / POLYLINE / CIRCLE / TEXT per other line, outline, circle and word' + (hasPy ? ', read back so by ezdxf' : ''), dxfOk + '/' + (hasPy ? 2 : 1) * n);
  if (hasPy) {
    ok(audit === 0, 'ezdxf audits every DXF with no errors');
    ok(txtOk === n, 'every word on every sheet comes back from the DXF (characters outside Windows-1252 as \\U+XXXX)', txtOk + '/' + n);
    ok(ltOk === n, 'linetypes: hidden, center, grid … patterns read back as written (mm on paper)', ltOk + '/' + n);
    ok(extOk === n, 'everything inside the sheet frame at full size (1 unit = 1 mm on the paper)', extOk + '/' + n);
  }
  // DWG: cc-dwg's writer, read back by cc-dwg's reader and by LibreDWG, libdxfrw and the ODA File Converter
  const dwgFiles = [];
  for (const [version, sh] of [['AC1015', set.sheets[0]], ['AC1032', set.sheets[8]], ['AC1018', sheets[sheets.length - 1]]]) {
    const { bytes, report } = W.writeDwg(O.sheetModel(sh, { title: sh.title }), { version });
    const f = path.join(OUT, 'sheet-' + sh.number + '-' + version + '.dwg');
    fs.writeFileSync(f, bytes);
    dwgFiles.push({ f, sh, version });
    const back = readDwg(bytes);
    const ms = back.blocks.find((b) => b.name === '*Model_Space');
    const c = {}; for (const e of ms.entities) c[e.type] = (c[e.type] || 0) + 1;
    const k = kindCount(sh);
    ok(!report.notes.length && back.version === version && c.LINE === k.LINE && (c.LWPOLYLINE || 0) === k.POLY && (c.CIRCLE || 0) === k.CIRCLE && c.TEXT === k.TEXT && (c.DIMENSION_LINEAR || 0) === k.DIM, sh.number + ' as DWG ' + version + ': written without notes, read back by cc-dwg with the same ' + (k.LINE + k.POLY + k.CIRCLE + k.TEXT + k.DIM) + ' objects', JSON.stringify({ notes: report.notes, c }));
    const lw = Object.fromEntries(back.tables.layers.map((l) => [l.name, l.lineweight]));
    const tv = [...ms.entities, ...back.blocks.filter((b) => /^\*D/.test(b.name)).flatMap((b) => b.entities)].filter((e) => e.type === 'TEXT').map((e) => e.value).sort();
    ok(lw['DC-OUTLINE'] === 35 && lw['DC-THIN'] === 18 && back.header.INSUNITS === 4 && JSON.stringify(tv) === JSON.stringify(texts(sh)), sh.number + ' ' + version + ': layer lineweights, millimeters, every word (Unicode too)');
  }
  const Rd = await import(pathToFileURL(path.join(ROOT, 'tools/civilcraft-test/dwg-readers.mjs')).href);
  const readers = Rd.availableReaders(path.join(ROOT, 'tools/civilcraft-test'));
  if (!readers.length) console.log('  (no DWG readers in tools/civilcraft-test/venv/dwg-readers: run setup-dwg-readers.sh — skipped)');
  for (const rd of readers) {
    const res = rd.run(dwgFiles.map((x) => x.f), OUT);
    let good = 0;
    const why = [];
    for (const { f, sh, version } of dwgFiles) {
      const r = res.get(f);
      // LibreDWG warns "Skip HATCH common handles" on every HATCH, AutoCAD's own sample files included (cadcraft-test notes the same)
      const probs = r.problems.filter((x) => !/Skip HATCH common handles/.test(x));
      if (probs.length) { why.push(path.basename(f) + ': ' + probs[0]); continue; }
      if (!hasPy) { good++; continue; }
      const d = dump(r.dxf, r.encoding ? ['--encoding', r.encoding] : []);
      const k = kindCount(sh), lines = (d.counts.LINE || 0), polys = (d.counts.LWPOLYLINE || 0) + (d.counts.POLYLINE || 0);
      if (lines + polys >= k.LINE + k.POLY && (d.counts.CIRCLE || 0) === k.CIRCLE && (d.counts.TEXT || 0) + (d.counts.MTEXT || 0) === k.TEXT) good++;
      else why.push(path.basename(f) + ' ' + version + ': ' + JSON.stringify(d.counts));
    }
    ok(good === dwgFiles.length, rd.name + ' reads all three DWG sheets (R2000, R2004, R2018) with no problem, every line, circle and word there', why.slice(0, 2).join(' | '));
  }
}

// ---------------------------------------------------------------------------
section('IFC import (cc-ifc)');
{
  const { W, api } = await (await import(pathToFileURL(path.join(ROOT, 'tools/detailcraft-test/webifc-node.mjs')).href)).loadCcIfc(APP);
  // 1. DetailCraft's own export, back in
  const txt = writeIfc(sample.state, built, marks, schedule, { now: new Date('2026-10-10T12:00:00Z') });
  const { state: st, report: rp } = await importIfc(W, api, new TextEncoder().encode(txt));
  const nHoles = built.parts.reduce((s2, p) => s2 + p.holes.length + p.cuts.length, 0);
  // 0.9 RC.1: the footings' bars come back too, as loose bars (rc-detail.js; tools/rc/test.mjs checks them bar by bar)
  ok(JSON.stringify(rp.converted) === JSON.stringify({ IfcReinforcingBar: 132, IfcBeam: 4, IfcColumn: 6, IfcMember: 1, IfcPlate: 14, IfcElementAssembly: 10, IfcOpeningElement: nHoles, IfcMechanicalFastener: 88 }), 'own export: 132 bars (as loose bars, 0.9 RC.1), 4 beams, 6 columns, 1 member, 14 plates, 10 assemblies (FX.852: kept together), ' + nHoles + ' openings (holes) and 88 fasteners (bolts) brought in (D11)', JSON.stringify(rp.converted));
  const nc = Object.fromEntries(rp.notConverted.map((r) => [r.cls, r.n]));
  ok(!nc.IfcReinforcingBar && nc.IfcFooting === 7 && rp.notConverted.length === 1 && st.rc?.loose.length === 132, 'own export: the rest counted by class with a reason (7 footings); the 132 bars kept as loose bars (0.9 RC.1)');
  ok(JSON.stringify(st.levels) === JSON.stringify(sample.state.levels) && JSON.stringify(st.grids) === JSON.stringify(sample.state.grids), 'own export: levels and grids identical');
  const b2 = build(st);
  let same = 0;
  for (const p of built.parts) {
    const q = b2.parts.find((x) => x.profileName === p.profileName && G.dist(G.toWorld(x.frame, 0, 0, 0, x.voff), G.toWorld(p.frame, 0, 0, 0, p.voff)) < 0.01 && Math.abs(x.length - p.length) < 0.01);
    if (q && G.dist(q.frame.x, p.frame.x) < 1e-6 && (G.dist(q.frame.v, p.frame.v) < 1e-6 || (p.profile.kind === 'PL' && G.dist(q.frame.v, G.mul(p.frame.v, -1)) < 1e-6))) same++;
  }
  ok(same === built.parts.length, 'own export: every part comes back as a member with the same profile, section center line, length and orientation (' + same + '/' + built.parts.length + ')');
  // D11: holes, copes and bolts come back where they were
  let holesSame = 0, holesAll = 0;
  for (const p of built.parts) {
    const q = b2.parts.find((x) => x.profileName === p.profileName && G.dist(G.toWorld(x.frame, 0, 0, 0, x.voff), G.toWorld(p.frame, 0, 0, 0, p.voff)) < 0.01 && Math.abs(x.length - p.length) < 0.01);
    const flip = q && p.profile.kind === 'PL' && G.dist(q.frame.v, G.mul(p.frame.v, -1)) < 1e-6 ? -1 : 1;
    for (const h of p.holes) { holesAll++; if (q && q.holes.some((g) => g.face === h.face && near(g.x, h.x, 0.01) && near(g.y, flip * h.y, 0.01) && near(g.d, h.d, 0.05))) holesSame++; }
  }
  ok(holesAll > 100 && holesSame === holesAll, 'own export: every hole back on its face at its x, y and diameter (' + holesSame + '/' + holesAll + ')');
  const bk = b2.bolts.filter((x) => x.loose);
  const boltKey = (b) => [b.d, b.length, b.grade, b.kind, ...b.head.map((v) => Math.round(v)), ...b.axis.map((v) => Math.round(v * 1000))].join('|');
  const want = new Map(); for (const b of built.bolts) want.set(boltKey(b), (want.get(boltKey(b)) || 0) + 1);
  for (const b of bk) want.set(boltKey(b), (want.get(boltKey(b)) || 0) - 1);
  ok(bk.length === 88 && [...want.values()].every((v) => v === 0) && st.bolts.length === 88, 'own export: 88 bolts and anchor rods back as loose bolts, same diameter, length, grade, kind, head and axis');
  // a cope survives the trip: a beam with a top cope at its start and a bottom one at its end
  {
    const mc = new Md.Model(Md.starterState('Cope'));
    let cid;
    mc.change('c', (tx) => { cid = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [5000, 0, 3000] }); tx.addCut(cid, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40 }); tx.addCut(cid, { kind: 'cope', end: 'end', side: 'bottom', length: 95.5, depth: 30 }); tx.addHole(cid, { face: 'web', x: 60, y: 50, d: 22 }); });
    const bc = build(mc.state), mkc = Mk.markParts(bc);
    {   // slots, out and back in
      const ms = new Md.Model(Md.starterState('Slots')); let bm;
      ms.change('x', (tx) => { bm = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 2000, 4000], position: 'top' }); tx.addHole(bm, { face: 'web', x: 100, y: 50, d: 22, slot: { run: 30, a: 30 } }); tx.addHole(bm, { face: 'top', x: 300, y: 35, d: 18, slot: { run: 12, a: 90 } }); tx.addHole(bm, { face: 'web', x: 500, y: 0, d: 22 }); });
      const bs = build(ms.state), ks = Mk.markParts(bs), got = await importIfc(W, api, new TextEncoder().encode(writeIfc(ms.state, bs, Object.assign(ks, { footingMark: new Map() }), Rb.bendingSchedule([]), {})));
      const hs = got.state.members[0].holes.map((h) => [h.face, Math.round(h.x), Math.round(h.y), h.d, h.slot ? h.slot.run + '@' + Math.round(h.slot.a) : '-'].join(' ')).sort();
      ok(hs.join('|') === 'top 300 35 18 12@90|web 100 50 22 30@30|web 500 0 22 -', 'IFC: slotted holes go out and come back as they were', hs.join('|'));
      const mt = new Md.Model(Md.starterState('Tube')); mt.change('x', (tx) => { const id = tx.addMember({ type: 'beam', profile: 'HSS6x4x1/4', start: [0, 0, 4000], end: [6000, 2000, 4000], position: 'top' }); tx.addHole(id, { face: 'web', x: 100, y: 20, d: 14, wall: -1 }); tx.addHole(id, { face: 'web', x: 300, y: 20, d: 14, wall: 1 }); tx.addHole(id, { face: 'web', x: 500, y: 20, d: 14 }); });
      const bt = build(mt.state), gt = await importIfc(W, api, new TextEncoder().encode(writeIfc(mt.state, bt, Object.assign(Mk.markParts(bt), { footingMark: new Map() }), Rb.bendingSchedule([]), {})));
      ok(gt.state.members[0].holes.map((h) => Math.round(h.x) + ':' + (h.wall || 0)).sort().join() === '100:-1,300:1,500:0', 'IFC: a hole in one wall of a tube stays in that wall', JSON.stringify(gt.state.members[0].holes));
    }
    const { state: sc } = await importIfc(W, api, new TextEncoder().encode(writeIfc(mc.state, bc, Object.assign(mkc, { footingMark: new Map() }), Rb.bendingSchedule([]), {})));
    const cm = sc.members[0];
    ok(JSON.stringify(cm.cuts.map(({ id, ...c }) => c)) === JSON.stringify([{ kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40 }, { kind: 'cope', end: 'end', side: 'bottom', length: 95.5, depth: 30 }]) && cm.holes.length === 1, 'copes come back as copes (top at the start 120 × 40, bottom at the end 95.5 × 30), the hole as a hole', JSON.stringify(cm.cuts));
  }
  ok(st.members.filter((m) => m.type === 'beam').every((m) => m.position === 'top'), 'own export: beams come back with top of steel on their line (profile offset read as position top)');
  ok(near(b2.parts.reduce((s2, p) => s2 + p.weight, 0), built.parts.reduce((s2, p) => s2 + p.weight, 0), 1e-6), 'own export: total steel weight unchanged');
  // 2. IfcOpenShell-made files (tools/detailcraft-test/make_ifc.py): IFC2X3 in mm, IFC4 in feet
  const FX = path.join(ROOT, 'tools/detailcraft-test/fixtures');
  for (const f of ['ios-steel-ifc2x3.ifc', 'ios-steel-ifc4-feet.ifc']) {
    const { state: s2, report: r2 } = await importIfc(W, api, fs.readFileSync(path.join(FX, f)));
    const tag = f + ': ';
    ok(r2.schema === (f.includes('2x3') ? 'IFC2X3' : 'IFC4') && near(r2.toMm, f.includes('feet') ? 304.8 : 1, 1e-9), tag + r2.schema + ', ' + r2.unit + ' (× ' + r2.toMm + ' to mm)');
    ok(JSON.stringify(r2.converted) === JSON.stringify({ IfcBeam: 4, IfcColumn: 2, IfcMember: 2, IfcPlate: 1, IfcOpeningElement: 2, IfcMechanicalFastener: 1 }), tag + 'brought in 4 beams, 2 columns, 2 members, a plate, 2 holes and a bolt', JSON.stringify(r2.converted));
    const why = (cls) => r2.notConverted.filter((r) => r.cls === cls).map((r) => r.n + ' ' + r.why).join('; ');
    ok(/1 its profile is an IfcCircleProfileDef/.test(why('IfcBeam')) && why('IfcWall').startsWith('1 ') && why('IfcSlab').startsWith('1 ') && r2.notConverted.length === 3, tag + 'reported, not dropped: round bar, wall, slab');
    ok(s2.members.some((x) => x.profile === 'UEA150x90x10.0') && !s2.profiles.some((p) => p.name === 'L150x90x10'), tag + 'the 150 × 90 × 10 angle is now the catalog UEA (0.9 SU.1192)');
    ok(r2.warnings.some((w) => /1 member had clipped ends/.test(w)), tag + 'the clipped beam is said in the report');
    ok(JSON.stringify(s2.levels) === JSON.stringify([{ name: 'Ground', z: 0 }, { name: 'First', z: 3600 }]), tag + 'storeys → levels Ground 0, First 3600');
    ok(JSON.stringify(s2.grids) === JSON.stringify({ x: [{ label: '1', at: 1000 }, { label: '2', at: 7000 }], y: [{ label: 'A', at: 2000 }, { label: 'B', at: 7000 }] }), tag + 'grid axes → grids 1, 2 at x 1000, 7000; A, B at y 2000, 7000 (building placed at 1000, 2000)');
    const m = (nm) => s2.members.find((x) => x.name === nm);
    const vEq = (a, b) => a.every((v, i) => near(v, b[i], 0.01));
    ok(m('B-A') && m('B-A').profile === 'IPE300' && m('B-A').position === 'top' && vEq(m('B-A').start, [1000, 2000, 3600]) && vEq(m('B-A').end, [7000, 2000, 3600]) && m('B-A').material === 'S355', tag + 'B-A: IPE300 from the catalog, top of steel on its line 1000,2000,3600 → 7000,2000,3600, S355');
    const pw = s2.profiles.find((p) => p.name === 'WELDED 500x250');
    ok(m('B-B')?.profile === 'WELDED 500x250' && pw && near(pw.d, 500, 1e-6) && near(pw.bf, 250, 1e-6) && near(pw.tw, 10, 1e-6) && near(pw.tf, 20, 1e-6), tag + 'B-B: not in the catalog → custom I profile 500 × 250, web 10, flanges 20');
    ok(m('B-1')?.profile === 'IPE300' && vEq(m('B-1').start, [1000, 2000, 3450]) && vEq(m('B-1').end, [1000, 7000, 3450]), tag + 'B-1 through an IfcMappedItem: IPE300 along Y, 5000 long');
    ok(m('B-2')?.profile === 'IPE300' && vEq(m('B-2').end, [7000, 7000, 3450]), tag + 'B-2 (boolean clipping): its extrusion');
    const fc = (mm) => G.frame(mm.start, mm.end, mm.rotation);
    const cA1 = m('C-A1'), cA2 = m('C-A2');
    ok(cA1?.profile === 'HEA200' && vEq(cA1.start, [1000, 2000, 0]) && vEq(cA1.end, [1000, 2000, 3600]) && G.dist(fc(cA1).v, [0, 1, 0]) < 1e-6, tag + 'C-A1: HEA200, depth along world Y as placed (rotation ' + cA1?.rotation + ')');
    ok(cA2?.profile === 'HEA200' && G.dist(fc(cA2).v, [-1, 0, 0]) < 1e-6, tag + 'C-A2: turned 90° in the file → depth along world X (rotation ' + cA2?.rotation + ')');
    const br = m('BR-1');
    ok(br?.type === 'brace' && br.profile === 'EA100x100x10.0' && !s2.profiles.some((p) => p.name === 'L100x100x10') && vEq(br.start, [1000, 2000, 0]) && vEq(br.end, [7000, 2000, 3600]) && near(br.rotation, 0, 1e-6), tag + 'BR-1: IfcMember → brace, the catalog\'s equal angle 100 × 10, 1000,2000,0 → 7000,2000,3600, legs as placed');
    const bp1 = m('BP-1'), bpp = bp1 && G.frame(bp1.start, bp1.end, bp1.rotation);
    // D11: the holes (made by IfcOpenShell: one placed relative to the plate, one in the storey) and the bolt
    const hb = bp1?.holes[0], ha = m('B-A')?.holes[0];
    const bpw = bp1 && G.toWorld(bpp, hb.x, hb.y, 0, 0);
    ok(bp1?.holes.length === 1 && hb.face === 'plate' && near(hb.d, 22, 0.05) && vEq(bpw, [1100, 2150, -10]), tag + 'BP-1: a Ø22 plate hole at (100, 150) from its center → world 1100, 2150', JSON.stringify(hb));
    ok(m('B-A')?.holes.length === 1 && ha.face === 'top' && near(ha.x, 500, 0.01) && near(ha.y, 40, 0.01) && near(ha.d, 18, 0.05), tag + 'B-A: a Ø18 top-flange hole 500 along it, 40 toward +y (u)', JSON.stringify(ha));
    const bl = s2.bolts[0];
    ok(s2.bolts.length === 1 && near(bl.d, 20, 0.05) && near(bl.length, 80, 0.05) && bl.grade === 'A325' && bl.kind === 'BOLT' && vEq(bl.head, [1100, 2150, 40]) && vEq(bl.axis, [0, 0, -1]), tag + 'a loose bolt Ø20 × 80 A325, head at 1100, 2150, 40 pointing down', JSON.stringify(bl));
    ok(bp1?.type === 'plate' && bp1.profile === 'PL20x300' && near(G.dist(bp1.start, bp1.end), 400, 0.01) && vEq(G.lerp(bp1.start, bp1.end, 0.5), [1000, 2000, -10]) && Math.abs(bpp.v[2]) > 0.999999, tag + 'BP-1: arbitrary rectangle 300 × 400 extruded 20 → PL20x300 × 400, flat, centered under A/1');
  }
  // 3. nothing dropped silently: per class, converted + reported = what IfcOpenShell counts in the file
  const PY = path.join(ROOT, 'tools/detailcraft-test/venv/bin/python');
  const samples = ['/var/www/CADCRAFT/testfiles/samples/AC20-FZK-Haus.ifc', '/var/www/CADCRAFT/testfiles/samples/Ifc2x3_Duplex_Architecture.ifc', '/var/www/CADCRAFT/testfiles/samples/Ifc4_SampleHouse.ifc'].filter((f) => fs.existsSync(f));
  if (!fs.existsSync(PY)) console.log('  (IfcOpenShell venv missing: python3 -m venv tools/detailcraft-test/venv && …/pip install ifcopenshell — class counts skipped)');
  else {
    for (const f of [path.join(FX, 'ios-steel-ifc2x3.ifc'), path.join(FX, 'ios-steel-ifc4-feet.ifc'), ...samples]) {
      const counts = JSON.parse(execFileSync(PY, ['-I', '-c', 'import sys, json, collections, ifcopenshell\nf = ifcopenshell.open(sys.argv[1])\nprint(json.dumps(collections.Counter(e.is_a() for e in f.by_type("IfcProduct") if e.is_a() not in ("IfcSite", "IfcBuilding", "IfcBuildingStorey", "IfcGrid"))))', f], { encoding: 'utf8' }));
      const { report: r3 } = await importIfc(W, api, fs.readFileSync(f));
      const ours = {};
      for (const [k, v] of Object.entries(r3.converted)) ours[k] = (ours[k] || 0) + v;
      for (const r of r3.notConverted) if (r.cls !== 'IfcGridAxis') ours[r.cls] = (ours[r.cls] || 0) + r.n;
      const keys = new Set([...Object.keys(counts), ...Object.keys(ours)]);
      const diff = [...keys].filter((k) => counts[k] !== ours[k]).map((k) => k + ' ' + counts[k] + '≠' + ours[k]);
      ok(!diff.length, path.basename(f) + ': every product IfcOpenShell finds (but site, building, storeys, grids) is brought in or reported (' + Object.values(counts).reduce((a, b) => a + b, 0) + ' in ' + keys.size + ' classes)', diff.join(', '));
    }
  }
  if (samples.length) {
    const { report: r4 } = await importIfc(W, api, fs.readFileSync(samples[0]));
    ok(r4.schema === 'IFC4' && r4.unit === 'metre' && r4.levels === 2 && (r4.converted.IfcBeam || 0) >= 1, 'AC20-FZK-Haus (another tool, metres): its extruded beam comes in; Brep beams and members are reported');
  }
}

// ---------------------------------------------------------------------------
section('Assembly drawings: plate marks and weld symbols that stay readable');
{
  const { textWidth } = await load('pdf.js');
  const m = new Md.Model(Md.starterState('Marks'));
  let beam;
  m.change('set', (tx) => {
    beam = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [6000, 0, 4000] });
    const ids = [];
    // a wide and a narrow stiffener on the two sides of the web at each place, the last two places close together
    for (const x of [1500, 3000, 4500, 4580]) for (const [y, w] of [[-50, 85], [60, 110]]) ids.push(tx.addMember({ type: 'plate', profile: 'PL10x' + w, start: [x, y, 3820], end: [x, y, 4180], position: 'middle', rotation: 90 }));
    tx.setAttach(ids, beam, 5);
  });
  const b = build(m.state), mk = Mk.markParts(b);
  const box = (it) => { const w = textWidth(it.s, it.h, it.bold), dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0; return [it.x + dx, it.y, it.x + dx + w, it.y + 0.75 * it.h]; };
  for (const paper of ['A4', 'A3', 'A1']) {
    const sh = Dw.drawingSet(m.state, b, mk, { date: '2026-12-17', paper }).sheets.find((x) => x.id === 'assembly:' + mk.asmMark.get(beam));
    const main = mk.partMark.get(beam), subs = [...new Set(sh.asm.subs.map((q) => mk.partMark.get(q.id)))];
    const marks = sh.items.filter((i) => i.k === 'text' && i.h === 2.2 && i.s.split(', ').every((q) => subs.includes(q)) && i.align === 'center');
    ok(subs.length === 2 && marks.length === 4 && marks.every((i) => i.s.split(', ').length === 2), paper + ': one label for the two plates at each place', marks.map((i) => i.s).join(' | '));
    const front = sh.items.filter((i) => i.k === 'text' && !i.rot && (marks.includes(i) || (i.s === main && i.bold) || i.s === '5' || (i.bold && i.h === 2.8)));
    const hit = front.flatMap((p, i) => front.slice(i + 1).filter((q) => { const [a, c] = [box(p), box(q)]; return Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > 0.1 && Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > 0.1; }).map((q) => p.s + ' / ' + q.s));
    ok(front.length >= 8 && hit.length === 0, paper + ': marks, weld sizes and the view title clear of each other', hit.join('; '));
    ok(sh.welds.length === 4, paper + ': one weld symbol for the two sides of the web');
    const segs = sh.items.filter((i) => i.k === 'path' && i.w === 0.5).flatMap((i) => i.pts.map((p, j) => [p, i.pts[(j + 1) % i.pts.length]]));   // the member's own lines
    ok(marks.every((i) => { const [x0, y0, x1, y1] = box(i); return !segs.some(([p, q]) => Math.abs(p[1] - q[1]) < 1e-6 && p[1] > y0 && p[1] < y1 && Math.max(p[0], q[0]) > x0 && Math.min(p[0], q[0]) < x1); }), paper + ': no mark on the flange lines');
  }
}

// ---------------------------------------------------------------------------
section('Assistants and scripts: DetailCraft\'s live tools (X.12)');
{
  const AG = await load('agents.js');
  const { createDispatcher } = await load('host.js');
  let model = sampleModel(), sel = [], saved = 0, exported = [];
  const cache = { v: -1 };
  const cur = () => { if (cache.v !== model.version || cache.m !== model) { cache.b = build(model.state); cache.k = Object.assign(Mk.markParts(cache.b), { footingMark: Mk.markFootings(model.state.footings) }); cache.v = model.version; cache.m = model; } return cache; };
  const app = {
    model: () => model, built: () => cur().b, marks: () => cur().k, selected: () => sel, select: (r) => { sel = r; return sel.length; }, busy: () => null,
    save: async () => { saved++; model.markSaved(); }, exports: Object.fromEntries(['ifc', 'nc', 'bom', 'bending', 'kiss', 'cutlist'].map((f) => [f, async () => { exported.push(f); }])),
  };
  let allowed = ['read'];
  const d = createDispatcher({ server: { name: 'detailcraft', title: 'DetailCraft', version: 'test' }, allowed: () => allowed });
  for (const def of AG.detailTools(app)) d.tool(def);
  const call = async (name, a = {}) => { const r = await d.call(name, a); return { r, v: r.structuredContent, text: r.content?.[0]?.text || '' }; };
  ok(d.list().map((t) => t.name).sort().join() === 'app_info,batch,clash_check,connection_get,constructability_check,erection_describe,footing_check,footing_congestion,frame_break,framing_panels,model_describe,parts_list,pile_group_check,problems_list,retaining_wall_check,selection_get', 'read: the 16 read tools (the shared dispatcher adds batch, MW.1721; 0.8 round 2 added erection_describe, footing_check, footing_congestion, pile_group_check, retaining_wall_check, framing_panels, constructability_check; round 3 added frame_break; then connection_get)');
  allowed = ['read', 'edit', 'save', 'export'];
  ok(d.list().length === 33, 'with edit, save and export: 33 tools');
  allowed = ['read'];
  let x = await call('member_add', { type: 'beam', start: [0, 0, 0], end: [1000, 0, 0] });
  ok(x.r.isError && /edit permission/.test(x.text) && model.undoStack.length === 0, 'member_add refused without edit; nothing changes');
  x = await call('app_info');
  ok(x.v.app === 'detailcraft' && x.v.members === 11 && x.v.connections === 14 && x.v.footings === 7 && x.v.parts === 25 && x.v.problems === 0 && x.v.steelKg > 3000, 'app_info: the sample (11 members, 14 connections, 7 footings, 25 parts, ' + x.v.steelKg + ' kg)');
  x = await call('model_describe');
  ok(x.v.units === 'mm' && x.v.grids.numbered.length === 3 && x.v.levels.length === 2 && x.v.members.find((m) => m.type === 'column').count === 6 && x.v.connections.find((c) => c.type === 'baseplate').count === 6, 'model_describe: 3 numbered grids, 2 levels, 6 columns, 6 base plates');
  x = await call('parts_list', { type: 'column' });
  ok(x.v.total >= 1 && x.v.parts.every((p) => p.type === 'column' && p.profile === 'W12x50' && p.assemblies.length) && x.v.parts.reduce((t, p) => t + p.count, 0) === 6, 'parts_list type column: W12x50 marks counting 6, with their assembly marks');
  x = await call('parts_list', { limit: 5000 });
  ok(x.r.isError && /Invalid arguments/.test(x.text), 'a limit over 1000 is refused by the schema');
  x = await call('clash_check');
  ok(x.v.total === 6 && x.v.clashes.every((c) => c.a.part && c.b.part), 'clash_check: the sample brace\'s 6 clashes, with part marks');
  allowed = ['read', 'edit'];
  x = await call('selection_set', { marks: [cur().k.parts.find((p) => p.type === 'beam').mark] });
  ok(!x.r.isError && x.v.selected >= 1 && sel.every((r) => r.kind === 'member'), 'selection_set by part mark selects its members (' + x.v.selected + ')');
  x = await call('selection_get');
  ok(x.v.selected.length === sel.length && x.v.selected[0].type === 'beam' && x.v.selected[0].profile === 'W16x26', 'selection_get describes them');
  x = await call('selection_set', { refs: [{ kind: 'member', id: 'nope' }] });
  ok(x.r.isError && /Unknown/.test(x.text), 'an unknown ref is refused');
  const steps = model.undoStack.length;
  x = await call('member_add', { type: 'beam', profile: 'W16x26', start: [0, 7000, 4000], end: [6000, 7000, 4000] });
  ok(!x.r.isError && /^m\d+$/.test(x.v.id) && model.undoStack.length === steps + 1 && model.undoStack.at(-1).label === 'Assistant: add beam', 'member_add: one undo step "Assistant: add beam"');
  x = await call('member_add', { type: 'beam', profile: 'NOPE', start: [0, 0, 0], end: [1, 0, 0] });
  ok(x.r.isError && /Unknown profile/.test(x.text) && model.undoStack.length === steps + 1, 'an unknown profile is refused by the model; nothing changes');
  const brace = model.state.members.find((m) => m.type === 'brace').id;
  x = await call('connection_add', { type: 'gusset', members: [brace] });
  ok(!x.r.isError && x.v.added.length === 2 && model.undoStack.at(-1).label === 'Assistant: add gussets', 'connection_add gusset on the brace: 2 gussets, one step');
  x = await call('clash_check');
  ok(!x.v.clashes.some((c) => c.a.id === brace || c.b.id === brace), '… and the brace\'s clashes are gone');
  x = await call('connection_add', { type: 'gusset', members: [brace] });
  ok(x.r.isError && /Nowhere/.test(x.text), 'again: nowhere to add one');
  model.change('Person', (tx) => tx.renameModel ? tx.renameModel('X') : tx.addHole(brace, { face: 'web', x: 500, y: 0, d: 18 }));
  x = await call('undo');
  ok(x.r.isError && /person/.test(x.text), 'undo will not take back the person\'s step');
  model.undo();
  x = await call('undo', { steps: 2 });
  ok(x.v.undone.join('|') === 'Assistant: add gussets|Assistant: add beam' && model.undoStack.length === steps, 'undo × 2: the gussets, then the beam (the assistant\'s steps only)');
  // the edits the Details panel and the Place commands make: connection_get / _set / _delete, member_set / _delete, footing_add / _set, bolt_add
  allowed = ['read', 'edit'];
  const base = model.state.connections.find((c) => c.type === 'baseplate'), tp0 = base.params.tp;
  x = await call('connection_get', { id: base.id });
  ok(!x.r.isError && x.v.type === 'baseplate' && x.v.members.join() === base.column && x.v.params.tp === base.params.tp && 'sx' in x.v.params, 'connection_get: the base plate, its column and its parameters');
  const s0 = model.undoStack.length;
  x = await call('connection_set', { ids: [base.id], params: { tp: 16, length: 320, width: 250, rodD: 19, sx: 236, sy: 166, bogus: 3 } });
  let bp = model.state.connections.find((c) => c.id === base.id).params;
  ok(!x.r.isError && bp.tp === 16 && bp.length === 320 && bp.width === 250 && bp.sx === 236 && !('bogus' in bp) && x.v.ignored.join() === 'bogus' && model.undoStack.length === s0 + 1 && model.undoStack.at(-1).label === 'Assistant: change 1 connection', 'connection_set: the base plate\'s new sizes in one step; a name it does not have is reported and not kept');
  x = await call('connection_set', { ids: [base.id], params: { tp: -5 } });
  ok(x.r.isError && model.state.connections.find((c) => c.id === base.id).params.tp === 16 && model.undoStack.length === s0 + 1, 'connection_set: a negative thickness is refused by the model; nothing changes');
  x = await call('connection_set', { ids: [base.id], params: { constructor: 'x', toString: 'y', tp: 16 } });
  bp = model.state.connections.find((c) => c.id === base.id).params;
  ok(!x.r.isError && !Object.hasOwn(bp, 'constructor') && !Object.hasOwn(bp, 'toString') && x.v.ignored.sort().join() === 'constructor,toString', 'connection_set: inherited names (constructor, toString) are not parameters: reported, not kept');
  model.undo();
  x = await call('connection_set', { ids: ['nope'], params: { tp: 10 } });
  ok(x.r.isError && /Unknown connections/.test(x.text), 'connection_set: an unknown connection is refused');
  const col = base.column;
  x = await call('member_set', { id: col, profile: 'W12x40', name: 'P1' });
  ok(!x.r.isError && x.v.profile === 'W12x40' && model.state.members.find((m) => m.id === col).name === 'P1', 'member_set: a new profile and name');
  x = await call('member_set', { id: col, profile: 'NOPE' });
  ok(x.r.isError && model.state.members.find((m) => m.id === col).profile === 'W12x40', 'member_set: an unknown profile is refused; nothing changes');
  const nf = model.state.footings.length;
  x = await call('footing_add', { x: 30000, y: 0, top: 0, L: 1000, B: 1000, H: 600, concrete: 'C20', starters: { on: false } });
  ok(!x.r.isError && x.v.kind === 'footing' && x.v.size.join() === '1000,1000,600' && model.state.footings.length === nf + 1, 'footing_add: a 1000 × 1000 × 600 footing');
  x = await call('footing_set', { id: x.v.id, H: 700 });
  ok(!x.r.isError && x.v.size[2] === 700, 'footing_set: 700 deep');
  x = await call('footing_add', { x: 0, y: 0, top: 0, L: 300, B: 300, H: 150 });
  ok(x.r.isError && model.state.footings.length === nf + 1, 'footing_add: a footing its bars cannot fit is refused by the model');
  x = await call('bolt_add', { bolts: [{ d: 19, length: 600, grade: 'F1554 Gr 36', kind: 'ANCHORBOLT', head: [30000, 0, 100], axis: [0, 0, -1] }] });
  ok(!x.r.isError && x.v.added.length === 1 && model.state.bolts.some((b) => b.id === x.v.added[0] && b.kind === 'ANCHORBOLT' && b.d === 19), 'bolt_add: a loose anchor rod');
  x = await call('connection_delete', { ids: [base.id] });
  ok(!x.r.isError && !model.state.connections.some((c) => c.id === base.id), 'connection_delete: the base plate goes');
  x = await call('member_delete', { ids: [col] });
  ok(!x.r.isError && !model.state.members.some((m) => m.id === col), 'member_delete: the column goes');
  x = await call('undo', { steps: 7 });
  bp = model.state.connections.find((c) => c.id === base.id)?.params;
  ok(!x.r.isError && model.undoStack.length === s0 && model.state.footings.length === nf && bp && bp.tp === tp0 && model.state.members.find((m) => m.id === col).profile === 'W12x50', 'undo × 7: each of those edits was one step, and the sample is back');
  allowed = ['read', 'edit', 'save', 'export'];
  x = await call('model_export', { format: 'nc' });
  ok(!x.r.isError && exported.join() === 'nc', 'model_export nc: the app\'s own export');
  x = await call('model_save');
  ok(!x.r.isError && saved === 1 && x.v.unsaved === false, 'model_save: the app\'s own Save');
  const all = [];
  for (const t of d.list()) { try { all.push(await d.call(t.name, { bogus: 1 })); } catch (e) { all.push(null); } }
  ok(all.every((r) => r && (r.isError || r.structuredContent)), 'no tool ever throws (bad arguments come back as error results)');
}

// view cube (docs/apps/viewcube.md): byte-identical copies of ModelCraft's modules, and the Corner indicator setting
section('Rotate about any line: tip a frame up or lay it down (transform.js)');
{
  const Tf = await load('transform.js');
  const bad = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
  ok(bad(() => Tf.rotateAxisXf([0, 0, 0], [0, 0, 0], 90)) === 'bad-axis' && bad(() => Tf.rotateAxisXf([0, 0, 0], [1000, 0, 0], 'x')) === 'bad-angle', 'a line needs two different points, the angle a number');
  const z = Tf.rotateAxisXf([1000, 2000, 0], [1000, 2000, 500], 30), pl = Tf.rotateXf([1000, 2000], 30), p0 = [4000, 500, 700];
  ok(Tf.applyPt(z, p0).every((v, i) => near(v, Tf.applyPt(pl, p0)[i], 1e-9)) && near(Tf.applyPt(z, [1000, 2000, 300])[2], 300, 1e-9), 'about a plumb line it is the rotation in plan; points on the line stay');
  const m = new Md.Model(Md.starterState('Tip')), id = {};
  m.change('set', (tx) => { id.c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 5000] }); id.c2 = tx.addMember({ type: 'column', profile: 'W12x65', start: [6000, 0, 0], end: [6000, 0, 5000] }); id.b = tx.addMember({ type: 'beam', profile: 'C10x15.3', start: [0, 0, 5000], end: [6000, 0, 5000] }); tx.addHole(id.b, { face: 'web', x: 300, y: 40, d: 22 }); id.f = tx.addFooting({ x: 0, y: 0, top: 0 }); });
  const refs = [id.c, id.c2, id.b].map((i) => ({ kind: 'member', id: i })).concat({ kind: 'footing', id: id.f }), hole0 = Dw.holeGeom(build(m.state).byId.get(id.b), build(m.state).byId.get(id.b).holes[0]).c;
  const xf = Tf.rotateAxisXf([0, 0, 0], [1000, 0, 0], -90), r = m.change('lay', (tx) => Tf.transformRefs(tx, tx.s, refs, xf));
  const b = build(m.state), beam = b.byId.get(id.b), hole1 = Dw.holeGeom(beam, beam.holes[0]).c, want = Tf.applyPt(xf, hole0);
  ok(m.member(id.c).end.join() === '0,5000,0' && m.member(id.c2).end.join() === '6000,5000,0' && m.member(id.b).start.join() === '0,5000,0', 'a standing frame turned -90° about x lies flat: tops out along +y');
  ok(near(beam.frame.v[1], 1, 1e-6) && hole1.every((v, i) => near(v, want[i], 0.01)), 'sections turn with their members: the channel\'s web and its hole land where the rotation sends them', hole1.join());
  ok(r.members === 3 && r.footings === 0 && r.notes.some((n) => n.key === 'xf.note.upright' && n.n === 1) && m.state.footings[0].top === 0 && m.state.footings[0].x === 0, 'the footing cannot lean: it stays, and the note counts it');
  m.change('back', (tx) => Tf.transformRefs(tx, tx.s, refs, Tf.rotateAxisXf([0, 0, 0], [1000, 0, 0], 90)));
  ok(m.member(id.c).end.join() === '0,0,5000' && m.member(id.b).rotation === 0 && near(Dw.holeGeom(build(m.state).byId.get(id.b), build(m.state).byId.get(id.b).holes[0]).c[2], hole0[2], 0.01), 'turned back, everything is where it was');
}
section('Locked members: nothing changes them (lock.js)');
{
  const Lk = await load('lock.js');
  const m = new Md.Model(Md.starterState('Lock')), id = {};
  m.change('set', (tx) => { id.c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 6000] }); id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000] }); id.p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [0, 0, 100], end: [0, 0, 300] }); tx.setAttach([id.p], id.c); });
  const refused = (fn) => { const v = m.version, before = JSON.stringify(m.state); try { m.change('x', fn); return false; } catch (e) { return /locked|model\.err\.locked|bloque/i.test(e.message) && m.version === v && JSON.stringify(m.state) === before; } };
  ok(Lk.lockGuard(m.state) === null, 'nothing locked: no guard, edits run as before');
  ok(m.change('lock', (tx) => tx.setLocked([id.c], true)) === 1 && m.member(id.c).locked === true && Lk.lockedIds(m.state).has(id.p) && !Lk.lockedIds(m.state).has(id.b), 'a member locks with the parts welded to it, and nothing else');
  ok(refused((tx) => tx.updateMember(id.c, { start: [10, 0, 0] })) && refused((tx) => tx.updateMember(id.c, { name: 'X' })) && refused((tx) => tx.addHole(id.c, { face: 'web', x: 100, y: 0, d: 22 })) && refused((tx) => tx.addCut(id.c, { kind: 'cope', end: 'end', side: 'top', length: 100, depth: 30 })), 'a locked member: no move, rename, hole or cut');
  ok(refused((tx) => tx.removeMembers([id.c])) && refused((tx) => tx.removeMembers([id.b, id.c])) && refused((tx) => tx.setPhaseOf([{ kind: 'member', id: id.c }], 2)), 'nor delete it, alone or with others, nor move it to another phase: the whole edit is refused');
  ok(refused((tx) => tx.updateMember(id.p, { start: [0, 0, 120] })) && refused((tx) => { const q = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [0, 0, 500], end: [0, 0, 600] }); tx.setAttach([q], id.c); }), 'its welded parts are locked with it, and nothing can be welded on');
  ok(refused((tx) => tx.addConnection({ type: 'sheartab', beam: id.b, end: 'start', column: id.c })), 'no connection to it: its plates and holes would land on the locked member');
  ok(refused((tx) => { tx.s.members.find((x) => x.id === id.c).rotation = 90; }), 'an edit of the raw state is caught too');
  ok(refused((tx) => { tx.setLocked([id.c], false); tx.updateMember(id.c, { start: [10, 0, 0] }); }), 'unlocking and changing in one edit is refused');
  m.change('beam', (tx) => tx.updateMember(id.b, { end: [5000, 0, 4100] }));
  ok(m.member(id.b).end[2] === 4100, 'the members around it still change');
  const n = new Md.Model(); n.load(m.toJSON());
  ok(n.member(id.c).locked === true, 'the lock is kept in the file');
  m.change('add', (tx) => tx.addMember({ ...m.member(id.c), start: [6000, 0, 0], end: [6000, 0, 6000] }));
  ok(m.state.members.filter((x) => x.locked).length === 1, 'a copy made from a locked member is not locked');
  m.change('unlock', (tx) => tx.setLocked([id.c], false));
  m.change('conn', (tx) => tx.addConnection({ type: 'sheartab', beam: id.b, end: 'start', column: id.c }));
  ok(!m.member(id.c).locked && m.state.connections.length === 1, 'unlocked, it changes again');
  m.change('relock', (tx) => tx.setLocked([id.b], true));
  ok(refused((tx) => tx.updateConnection(m.state.connections[0].id, { rows: 2 })) && refused((tx) => tx.removeConnections([m.state.connections[0].id])), 'a connection to a locked member is locked: no change, no delete');
  m.undo();
  ok(!m.member(id.b).locked, 'undo takes the lock off, as any edit');
}
section('Array a selection: copies at equal steps (array.js)');
{
  const Ar = await load('array.js'), Cb = await load('clipboard.js');
  ok(throws(() => Ar.arrayXfs(0, { d: [1000, 0, 0] })) && throws(() => Ar.arrayXfs(2.5, { d: [1000, 0, 0] })) && throws(() => Ar.arrayXfs(101, { d: [1000, 0, 0] }))
    && throws(() => Ar.arrayXfs(3, { d: [0, 0, 0] })) && throws(() => Ar.arrayXfs(4, { center: [0, 0], deg: 90 })) && !throws(() => Ar.arrayXfs(3, { center: [0, 0], deg: 90 })),
    'a count that is not 1–100, a step of no length, or copies turning a full circle are refused');
  const m = sampleModel(), s0 = m.state;
  const nm = s0.members.length, nc = s0.connections.length, nf = s0.footings.length, steps = m.undoStack.length;
  const marks0 = Mk.markParts(build(s0)).parts, probs0 = build(s0).problems.length, col0 = s0.members.find((q) => q.type === 'column').start[1];
  const refs = [...s0.members.map((x) => ({ kind: 'member', id: x.id })), ...s0.footings.map((f) => ({ kind: 'footing', id: f.id }))];
  const clip = Cb.readClip(Cb.copyClip(s0, refs, { connections: true }).clip);
  const r = m.change('Array', (tx) => Ar.arrayInto(tx, clip, Ar.arrayXfs(3, { d: [0, 20000, 0] })));
  ok(m.state.members.length === 4 * nm && m.state.connections.length === 4 * nc && m.state.footings.length === 4 * nf && m.undoStack.length === steps + 1 && r.copies === 3,
    'the sample frame arrayed 3 times 20 m apart: four of everything, connections too, in one undo step');
  ok(build(m.state).problems.length === 4 * probs0, '… and the copies build with no new kinds of problem (each copy has the original\'s)');
  const ys = [...new Set(m.state.members.filter((x) => x.type === 'column').map((x) => Math.round(x.start[1] - col0)))].filter((y) => y >= 0 && y % 20000 === 0);
  ok([0, 20000, 40000, 60000].every((y) => ys.includes(y)), 'copy k sits k steps from the original', ys.join());
  const marks = Mk.markParts(build(m.state)).parts;
  ok(marks.length === marks0.length && marks.every((p) => p.count === 4 * marks0.find((q) => q.mark === p.mark).count), 'the copies are the same parts: same marks, four times as many', marks0.map((p) => p.mark + '×' + p.count).join() + ' / ' + marks.map((p) => p.mark + '×' + p.count).join());
  m.undo();
  ok(m.state.members.length === nm, 'Ctrl+Z takes the whole array back');
  const m2 = new Md.Model(Md.starterState('Ring'));
  const id = m2.change('C', (tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000], rotation: 0 }));
  const c2 = Cb.readClip(Cb.copyClip(m2.state, [{ kind: 'member', id }]).clip);
  m2.change('Ring', (tx) => Ar.arrayInto(tx, c2, Ar.arrayXfs(3, { center: [0, 0], deg: 90 })));
  const at = m2.state.members.map((x) => x.start.slice(0, 2).map((v) => Math.round(v)).join(',') + '@' + x.rotation).sort();
  ok(at.join(' ') === ['-6000,0@180', '0,-6000@270', '0,6000@90', '6000,0@0'].sort().join(' '), 'a column turned 3 times by 90° about the origin: four columns round a ring, each turned with its place', at.join(' '));
}

section('Copes on channels and rectangular tubes');
{
  const Nc = await load('nc1.js'), { shopDrawing } = await load('shop.js'), src = fs.readFileSync(path.join(APP, 'member-props-ui.js'), 'utf8');
  ok(/COPE_KINDS = Object\.freeze\(\['I', 'C', 'RHS'\]\)/.test(src) && /COPE_KINDS\.includes\(prof\.kind\)/.test(src), 'the Copes box is shown for an I-shape, a channel and a rectangular tube; not for an angle or a round tube');
  for (const [prof, kind] of [['C10x15.3', 'C'], ['HSS8x4x1/4', 'RHS']]) {
    const make = (cuts) => { const m = new Md.Model(Md.starterState('Cope')); let a; m.change('set', (tx) => { a = tx.addMember({ type: 'beam', profile: prof, start: [0, 0, 4000], end: [3000, 0, 4000] }); for (const c of cuts) tx.addCut(a, c); }); const b = build(m.state); return { m, b, p: b.byId.get(a) }; };
    const q = make([{ kind: 'cope', end: 'start', side: 'top', length: 150, depth: 40 }, { kind: 'cope', end: 'end', side: 'bottom', length: 100, depth: 30 }]), plain = make([]);
    const sh = shopDrawing(q.p, { mark: 'b1', count: 1 }), words = sh.items.filter((i) => i.k === 'text').map((i) => i.s);
    ok(q.p.profile.kind === kind && !q.b.problems.length && !sh.refused && words.filter((x) => /^Cope /.test(x)).length === 2, prof + ': its part drawing notes both copes', words.filter((x) => /Cope/.test(x)).join(' | '));
    const nc = (x) => { const r = Nc.writeNc1(x.p, { mark: 'b1', count: 1 }); return typeof r === 'string' ? r : r.text; }, rows = (t) => t.split('\n').filter((l) => /^  [vuoh] /.test(l)).map((l) => l.trim().split(/\s+/));
    const w = rows(nc(q)), n = rows(nc(plain));
    ok(Nc.ncRefusal(q.p) === null && w.length > n.length && w.some((r) => r[0] === 'v' && Number(r[1]) === 150) && w.filter((r) => (r[0] === 'o' || r[0] === 'u') && (Number(r[1]) === 150 || Number(r[1]) === 2900)).length >= 4, prof + ': the NC file has the notches in the web contour and both flanges cut short');
    const two = new Md.Model(Md.starterState('Two')); two.change('set', (tx) => { for (const y of [0, 2000]) { const a = tx.addMember({ type: 'beam', profile: prof, start: [0, y, 4000], end: [3000, y, 4000] }); if (y) tx.addCut(a, { kind: 'cope', end: 'start', side: 'top', length: 150, depth: 40 }); } });
    ok(new Set(Mk.markParts(build(two.state)).partMark.values()).size === 2, prof + ': a coped piece gets a mark of its own');
  }
}
section('Copes with a radius at the inside corner (cope.js)');
{
  const Co = await load('cope.js'), Pl = await load('plate.js');
  const sq = [[0, 0], [100, 0], [100, 40], [0, 40]], f = Co.filletLoop(sq, [0, 0, 10, 0]);
  ok(f.length === 5 && near(f[2][0], 100) && near(f[2][1], 30) && near(f[2][2], Math.tan(Math.PI / 8)) && near(f[3][0], 90) && near(f[3][1], 40), 'a 90° corner: two points 10 apart from it, joined by a quarter circle', JSON.stringify(f));
  ok(near(Pl.loopArea(f), 4000 - 100 + Math.PI * 25), 'the rounded loop loses the corner, less the quarter circle');
  ok(JSON.stringify(Co.filletLoop(sq, [0, 0, 0, 0])) === JSON.stringify(sq), 'no radius: the same loop');
  const m = new Md.Model(Md.starterState('Copes')), id = {};
  m.change('set', (tx) => {
    const bm = (y) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 4000], end: [5000, y, 4000] });
    id.a = bm(0); id.b = bm(3000); id.c = bm(6000); id.d = bm(9000);
    tx.addCut(id.a, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40, r: 13 });
    tx.addCut(id.b, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40, r: 13 });
    tx.addCut(id.c, { kind: 'cope', end: 'start', side: 'top', length: 120, depth: 40 });
    tx.addCut(id.d, { kind: 'cope', end: 'end', side: 'bottom', length: 80, depth: 30, r: 99 });
  });
  const cut = (k) => m.member(id[k]).cuts[0];
  ok(cut('a').r === 13 && !('r' in cut('c')) && cut('d').r === 30, 'kept on the cope; none when square; no more than its depth', JSON.stringify(cut('d')));
  const b = build(m.state), mk = Mk.markParts(b), pm = (k) => mk.partMark.get(id[k]);
  ok(pm('a') === pm('b') && pm('a') !== pm('c'), 'the radius counts in the mark');
  const sd = shopDrawing(b.byId.get(id.a), { mark: pm('a'), count: 2 }), outl = { pts: { length: Math.max(...sd.items.filter((i) => i.k === 'path' && i.closed).map((i) => i.pts.length)) } };
  const sdc = shopDrawing(b.byId.get(id.c), { mark: pm('c'), count: 1 }), outc = { pts: { length: Math.max(...sdc.items.filter((i) => i.k === 'path' && i.closed).map((i) => i.pts.length)) } };
  const thick = (d) => d.items.filter((i) => i.k === 'path' && i.closed && i.w === 0.5).map((i) => i.pts.length).join();
  ok(thick(sd) !== thick(sdc) && thick(sd).split(',').some((n) => Number(n) > 12), 'the shop drawing draws the arc', thick(sd) + ' / ' + thick(sdc));
  const set = Dw.drawingSet(m.state, b, mk, {}), asm = set.sheets.find((x) => x.id === 'assembly:' + mk.asmMark.get(id.a)), words = asm.items.filter((i) => i.k === 'text').map((i) => i.s).join('|');
  ok(/cope 120 x 40, inside corner R13, top at the start/.test(words), 'the assembly sheet says the radius', words.slice(0, 300));
  const asc = set.sheets.find((x) => x.id === 'assembly:' + mk.asmMark.get(id.c)), wc = asc.items.filter((i) => i.k === 'text').map((i) => i.s).join('|');
  const ak = (k) => Nc.readNc1(Nc.writeNc1(b.byId.get(id[k]), { mark: 'x' })).blocks.find((q) => q.type === 'AK' && q.rows[0].face === 'v').rows;
  const ra = ak('a').map((q) => q.nums[2]), rd = ak('d').map((q) => q.nums[2]), rc = ak('c').map((q) => q.nums[2]);
  ok(ra.filter((v) => near(Math.abs(v), 13, 0.01)).length === 1 && rd.filter((v) => near(Math.abs(v), 30, 0.01)).length === 1 && rc.every((v) => v === 0), 'NC: the web contour has the arc as a row radius', ra.join() + ' / ' + rd.join());
  // the arc turns the right way: rebuilt from the rows, the contour has the area of the web less the cope, plus the corner back
  const loop = ak('a').slice(0, -1).map((q, i, all) => { const a = [q.nums[0], q.nums[1]], nx = all[(i + 1) % all.length], bb = [nx.nums[0], nx.nums[1]]; return [...a, q.nums[2] ? Pl.bulgeFromRadius(a, bb, q.nums[2]) : 0]; });
  const P0 = b.byId.get(id.a).profile;
  ok(near(Math.abs(Pl.loopArea(loop)), 5000 * P0.d - 120 * 40 + (169 - Math.PI * 169 / 4), 1), 'NC: the contour rebuilt from its rows has the right area', Math.abs(Pl.loopArea(loop)) + ' vs ' + (5000 * P0.d - 4800 + 169 - Math.PI * 169 / 4));
  const back = Md.readModel(JSON.stringify(m.state)).state;
  ok(back.members.find((x) => x.id === id.a).cuts[0].r === 13, 'kept in the file');
}

section('Ends cut plumb and at an angle both ways');
{
  const Gm = await load('geom.js'), Tr = await load('transform.js'), Nc = await load('nc1.js'), Sh = await load('shop.js'), W12 = Pr.getProfile('W12x26');
  const make = (o, cuts) => { const m = new Md.Model(Md.starterState('Ends')); let id; m.change('set', (tx) => { id = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 3000], end: [3000, 0, 3000], position: 'top', ...o }); for (const c of cuts) tx.addCut(id, c); }); const b = build(m.state); return { m, id, b, p: b.byId.get(id) }; };
  const corners = (p, end, w = p.profile.width / 2, h = p.profile.depth / 2) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => Gm.toWorld(p.frame, Gm.endX(p, end, u, v), u, v, p.voff));
  const inset = (p, end) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => Math.abs(Gm.endX(p, end, u * p.profile.width / 2, v * p.profile.depth / 2) - (end === 'start' ? 0 : p.length)));
  for (const rise of [416, -416]) {
    const q = make({ end: [3000, 0, 3000 + rise] }, ['start', 'end'].map((end) => ({ kind: 'plumb', end }))), sq = make({ end: [3000, 0, 3000 + rise] }, []);
    ok(['start', 'end'].every((e) => { const x = corners(q.p, e).map((c) => c[0]); return Math.max(...x) - Math.min(...x) < 1e-6; }), 'plumb, rise ' + rise + ': each end is one vertical plane');
    ok(near(q.p.length, sq.p.length, 1e-6) && ['start', 'end'].every((e) => near(Math.min(...inset(q.p, e)), 0, 1e-6) && near(Math.max(...inset(q.p, e)), W12.d * Math.abs(rise) / 3000, 1e-6)), 'its longest point stays where it was, the other corner comes in by the depth times the slope');
    ok(make({ end: [3000, 0, 3000 + rise] }, [{ kind: 'plumb', end: 'end', back: 25 }]).p.length === sq.p.length - 25, 'back: that much shorter');
  }
  ok(!make({}, [{ kind: 'plumb', end: 'start' }]).p.endCuts, 'a level beam: plumb is square already');
  const c = { kind: 'skew', end: 'start', web: 20, flange: 30, back: 0 }, q = make({}, [c]), tw = Math.tan(20 * Math.PI / 180) * W12.d, tf = Math.tan(30 * Math.PI / 180) * W12.bf;
  ok([0, tf, tf + tw, tw].every((v, i) => near(inset(q.p, 'start')[i], v, 1e-6)), 'an angle both ways: top short by one, back by the other, the corner of both by the sum', inset(q.p, 'start').join());
  ok([[c, q.p.frame], [{ kind: 'skew', end: 'end', web: -15, flange: 40, back: 12 }, q.p.frame]].every(([x, f]) => { const at = x.end === 'start' ? 0 : 3000, F = Gm.cutFace(x, f, 100, 300, at), r = Gm.faceCut(F, x.end, f, 100, 300, at); return r.kind === 'skew' && near(r.web, x.web, 1e-3) && near(r.flange, x.flange, 1e-3) && near(r.back, x.back, 0.01); }), 'a face read back is the cut it came from');
  const st = q.m.state, again = Md.readModel(JSON.stringify(st)), m2 = (again.model || again).state.members[0]; ok(m2.cuts.length === 1 && m2.cuts[0].web === 20 && m2.cuts[0].flange === 30, 'kept in the file');
  q.m.change('x', (tx) => tx.addCut(q.id, { kind: 'plumb', end: 'start' })); ok(q.m.state.members[0].cuts.length === 1 && q.m.state.members[0].cuts[0].kind === 'plumb', 'one to an end: the new one takes its place');
  let bad = 0; for (const x of [{ kind: 'skew', end: 'start', web: 80, flange: 0 }, { kind: 'skew', end: 'start', web: 0, flange: 0 }, { kind: 'plumb', end: 'middle' }]) { try { q.m.change('b', (tx) => tx.addCut(q.id, x)); } catch { bad++; } } ok(bad === 3, 'over 75°, no angle, no such end: refused');
  for (const profile of ['W12x26', 'C10X15.3', 'HSS6x4x1/4', 'L4X4X3/8', 'L6X4X3/8']) {   // a mirror takes the cuts along
    const a = make({ profile, position: 'middle', rotation: 25, end: [2800, 900, 3300] }, [c, { kind: 'skew', end: 'end', web: -10, flange: 25 }]), x0 = a.p; a.m.change('mirror', (tx) => Tr.transformRefs(tx, tx.s, [{ kind: 'member', id: a.id }], Tr.mirrorXf([0, 0], [0, 1])));
    const y = build(a.m.state).byId.get(a.id), key = (l) => l.map((w) => w.map((v) => Math.round(v) + 0).join()).sort().join(';'), img = (w) => [-w[0], w[1], w[2]], L = (p) => p.profile.loops[0].flatMap(([u, v]) => ['start', 'end'].map((e) => Gm.toWorld(p.frame, Gm.endX(p, e, u, v), u, v, p.voff)));
    ok(key(L(x0).map(img)) === key(L(y)), profile + ': mirrored, the same steel seen in the mirror');
  }
  const mk = Mk.markParts(build((() => { const m = new Md.Model(Md.starterState('Marks')); m.change('s', (tx) => { const add = (y, cut) => { const i = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 0], end: [3000, y, 0] }); for (const x of cut) tx.addCut(i, x); }; add(0, []); add(1000, [c]); add(2000, [{ ...c, end: 'end' }]); add(3000, [{ ...c, web: -20 }]); }); return m; })().state)); ok(new Set([...mk.partMark.values()]).size >= 2 && mk.parts.some((g) => g.count === 1), 'a cut end has its own mark');
  const d = Sh.shopDrawing(make({}, [c]).p, { mark: 'b1', count: 1, model: 'x' }), say = d.items.filter((i) => i.k === 'text').map((i) => i.s); ok(say.some((s) => /At the start: cut 20\.0° from square in the web, 30\.0° across the flanges\. Short of the end: top front 113, top back 208, bottom front 0, bottom back 95 mm/.test(s)) && d.dims.some((x) => x.value === 208) && d.dims.some((x) => x.value === 113) && say.some((s) => /^Top flange/.test(s)), 'the shop drawing: the four corners, dimensioned, and a view from above', say.join('|').slice(0, 600));
  const nc = Nc.writeNc1(make({ end: [3000, 0, 3416] }, [{ kind: 'plumb', end: 'start' }]).p, { mark: 'b1' }); ok(/-7\.89467/.test(nc), 'NC: the saw angle');
}

section('Loose joints made into connections (recognize.js, detailcraft#38)');
{
  const R = await load('recognize.js'), Cl = await load('clash.js');
  const IN = { boltD: 15.875, hole: 17.5, grade: 'A325-N', boltL: 38, weld: 4.8 };
  // a frame with every kind it knows, made here; then taken apart into loose plates, holes and bolts, as an IFC file brings it in
  const frameOf = () => {
    const m = new Md.Model(Md.starterState('Joints'));
    m.change('set', (tx) => {
      const col = (x, y, rotation = 0) => tx.addMember({ type: 'column', profile: 'W14x68', start: [x, y, 0], end: [x, y, 6000], rotation }), bm = (a, b, p = 'W16x36', position = 'top') => tx.addMember({ type: 'beam', profile: p, start: a, end: b, position });
      const c1 = col(0, 0, 90), c2 = col(8000, 0, 90), c3 = col(0, 6000), g = bm([0, 0, 5000], [8000, 0, 5000]), g2 = bm([0, 0, 5000], [0, 6000, 5000]);
      for (const [end, column] of [['start', c1], ['end', c2]]) tx.addConnection({ type: 'endplate', beam: g, end, column, params: { tp: 25.4, width: 209.55, extTop: 88.6, extBottom: 88.6, boltD: 25.4, hole: 28.6, grade: 'A325-SC', rows: 4, pitch: 85.725, mid: 307.975, gauge: 133.35, boltL: 89, weld: 4.8 } });
      tx.addConnection({ type: 'endplate', beam: g2, end: 'start', column: c1, params: { rows: 3 } }); tx.addConnection({ type: 'sheartab', beam: g2, end: 'end', column: c3, params: { ...IN, tp: 9.525, rows: 3 } });
      const tab = (b, end, o) => tx.addConnection({ type: 'sheartab', beam: b, end, column: g, params: { ...IN, tp: 6.35, width: 114.3, eh: 63.5, gap: 12.7, edge: 38.1, ...o } });
      tab(bm([1500, 0, 5000], [1500, 3000, 5000], 'W12x14'), 'start', { rows: 3, pitch: 63.5, full: 1 }); tab(bm([3000, -3000, 5000], [3000, 0, 5000], 'W12x14'), 'end', { rows: 3, pitch: 63.5, flip: 1 });
      tab(bm([4500, 0, 5000], [4500, 3000, 5000], 'W8x13'), 'start', { rows: 2, pitch: 50.8, edge: 50.8, ev: -13.5, lift: 6.35, full: 1 }); tab(bm([6000, 0, 5000], [6000, 3000, 5000], 'W12x14'), 'start', { rows: 2, pitch: 76.2, girder: 1 });
    });
    return m;
  };
  const takeApart = (src) => {
    const b = build(src.state), m = new Md.Model(Md.starterState('Loose')), id = new Map();
    m.change('loose', (tx) => {
      const own = b.parts.filter((p) => p.member), plates = b.parts.filter((p) => !p.member);
      const line = (p, q) => { const E = (x) => { const d = [0, 1, 2].map((i) => p.frame.o[i] + p.frame.x[i] * x); return d; }; return { start: E(0), end: E(p.length), ...q }; };
      for (const p of own) { const s = src.member(p.member); id.set(p.id, tx.addMember({ type: p.type, profile: p.profileName, material: p.material, position: s.position, rotation: s.rotation, ...line(p) })); }
      for (const p of plates) { const i = tx.addMember({ type: 'plate', profile: p.profileName, material: p.material, position: 'middle', rotation: p.rotation, start: p.start, end: p.end, ...(p.outline ? { outline: p.outline } : {}) }); id.set(p.id, i); const w = b.welds.find((x) => x.between.includes(p.id)); tx.setAttach([i], id.get(p.attachTo), w.size); }
      for (const p of b.parts) { for (const h of p.holes) tx.addHole(id.get(p.id), { face: h.face, x: h.x, y: h.y, d: h.d }); for (const c of p.cuts) tx.addCut(id.get(p.id), { kind: c.kind, end: c.end, side: c.side, length: c.length, depth: c.depth }); }
      for (const x of b.bolts) tx.addBolt({ d: x.d, length: x.length, grade: x.grade, kind: x.kind, head: x.head, axis: x.axis });
    });
    return m;
  };
  const steel = (b) => b.parts.map((p) => [p.profileName, p.material, p.length.toFixed(1), p.holes.length, p.cuts.length, p.weight.toFixed(1), ...[p.start, p.end].map((e) => e.map((v) => Math.round(v)).join()).sort()].join(' ')).sort(), bolts = (b) => b.bolts.map((x) => [x.d, x.length, x.grade, ...x.head.map((v) => Math.round(v))].join(' ')).sort();
  const src = frameOf(), loose = takeApart(src), bs = build(src.state), bl = build(loose.state);
  ok(!bs.problems.some((x) => x.hard) && !loose.state.connections.length && loose.state.bolts.length === bs.bolts.length && steel(bs).join() === steel(bl).join(), 'taken apart: the same steel, no connections');
  const r = R.recognizeJoints(loose.state, bl, Mk.markParts(bl));
  ok(r.found.length === src.state.connections.length && !r.left.length, 'every joint is recognized', JSON.stringify([r.found.map((s) => s.conn.type), r.left]));
  loose.change('make', (tx) => R.applyJoints(tx, r)); const b2 = build(loose.state);
  ok(steel(b2).join() === steel(bs).join() && bolts(b2).join() === bolts(bs).join() && !loose.state.bolts.length, 'the steel and the bolts are what they were', steel(b2).filter((x) => !steel(bs).includes(x)).slice(0, 3).join(' | '));
  ok(Mk.markParts(b2).parts.length === Mk.markParts(bs).parts.length && Cl.clashCheck(loose.state, b2).clashes.length === Cl.clashCheck(src.state, bs).clashes.length, 'as many marks and clashes as the model it came from');
  const want = src.state.connections.map((c) => [c.type, c.params]), got = loose.state.connections.map((c) => [c.type, c.params]), keys = ['tp', 'boltD', 'hole', 'rows', 'pitch', 'edge', 'full', 'clipA', 'neckR', 'mid', 'boltL'];
  ok(got.every(([k, p]) => want.some(([k2, q]) => k === k2 && keys.every((x) => p[x] === undefined || (x === 'boltL' && !q.boltL) || (x === 'pitch' && q.rows < 2) || Math.abs(p[x] - q[x]) < 0.011))), 'with the sizes it was made with', JSON.stringify(got.map(([k, p]) => [k, ...keys.map((x) => p[x])])));
  loose.undo(); ok(steel(build(loose.state)).join() === steel(bl).join() && !loose.state.connections.length, 'one undo step');
  { const m = frameOf(), c = m.state.connections.find((x) => x.params.lift); m.change('ev', (tx) => tx.updateConnection(c.id, { ev: -20, lift: -3 })); const back = Md.readModel(JSON.stringify(m.state)).state.connections.find((x) => x.id === c.id).params; ok(back.ev === -20 && back.lift === -3 && throws(() => m.change('p', (tx) => tx.updateConnection(c.id, { pitch: -5 })), /./), 'a bolt group or a plate can be set lower; a pitch cannot be under 0'); }
  // a joint that is not exactly one stays as it is
  const odd = (f) => { const m = takeApart(src); m.change('odd', f); const b = build(m.state), q = R.recognizeJoints(m.state, b, Mk.markParts(b)); return [src.state.connections.length - q.found.length, q.left.map((l) => l.why).join(), m, q]; };
  const ep = (tx) => tx.s.members.find((x) => x.profile === 'PL25.4x209.55');
  ok(odd((tx) => { const b = tx.s.bolts.find((x) => x.d === 25.4); b.head = [b.head[0], b.head[1], b.head[2] + 4]; })[0] === 1, 'a bolt 4 mm off: left loose');
  ok(odd((tx) => { tx.addHole(ep(tx).id, { face: 'plate', x: 290, y: 0, d: 20 }); })[0] === 1, 'a plate with one hole more: left loose');
  ok(odd((tx) => { const b = tx.s.bolts.find((x) => x.d === 25.4); b.grade = 'A490'; })[0] === 1, 'a bolt of another grade: left loose');
  const carry = odd((tx) => { const p = ep(tx), i = tx.addMember({ type: 'plate', profile: 'PL6x50', start: p.start, end: [p.start[0], p.start[1], p.start[2] + 80], position: 'middle' }); tx.setAttach([i], p.id, 5); }); ok(carry[0] === 1 && carry[1] === 'plates', 'a plate that carries another: left loose, with the reason', carry.slice(0, 2).join());
  const none = new Md.Model(Md.starterState('None')); ok(!R.recognizeJoints(none.state, build(none.state), Mk.markParts(build(none.state))).found.length, 'an empty model has none');
}


section('view cube copies');
{
  const canon = path.join(APP, '../../modelcraft/dev');
  if (fs.existsSync(canon)) for (const f of ['viewcube.js', 'viewcube-three.js']) {   // a one-app clone has no ModelCraft (0.8)
    const mine = path.join(APP, f);
    ok(fs.existsSync(mine) && fs.readFileSync(mine).equals(fs.readFileSync(path.join(canon, f))), `detailcraft ${f} is byte-identical to modelcraft/dev/${f}`);
  }
  const inc = fs.readFileSync(path.join(APP, 'settings.inc'), 'utf8');
  const en = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
  ok(['cube', 'axes', 'none'].every((v) => inc.includes(`value="${v}"`)) && /Lang::e\('settings\.corner\.legend'\)/.test(inc) && en['settings.corner.legend'] === 'Corner indicator', 'settings.inc offers Corner indicator (from the language file): View cube | Axis icon | None');
}

console.log('\n' + pass + ' passed, ' + fail + ' failed' + (KEEP ? ' (files in ' + OUT + ')' : ''));
if (!KEEP) fs.rmSync(OUT, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
section('Slotted holes in clip angles and seats (slot.js slotCheck)');
{
  const Sl = await load('slot.js'), Nc = await load('nc1.js'), Cl = await load('clash.js'), n = (v) => String(v);
  ok(Sl.slotCheck(0, 22, 20, 40, 40, n).run === 0 && Sl.slotCheck(20, 22, 20, 40, 40, n).warn[0][0] === 'conn.warn.slot-short' && Sl.slotCheck(28, 22, 20, 40, 40, n).run === 6 && !Sl.slotCheck(28, 22, 20, 40, 40, n).warn.length && Sl.slotCheck(28, 22, 20, 35, 40, n).warn[0][1].e === '32' && Sl.slotCheck(60, 22, 20, 90, 40, n).warn[0][0] === 'conn.warn.slot-long', 'slotCheck: round, too short, fits, too near an edge, too long');
  const make = (params, rot = 0) => { const m = new Md.Model(Md.starterState('Slots')), id = {}; m.change('s', (tx) => { id.c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 5000], rotation: rot }); id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [5000, 0, 4000] }); id.j = tx.addConnection({ type: 'clipangle', beam: id.b, end: 'start', column: id.c, params }); }); const b = build(m.state); return { m, id, b, k: Mk.markParts(b), mine: b.parts.filter((p) => p.conn === id.j), text: b.problems.map((x) => x.text).join('|') }; };
  // which way a slot runs, in the model
  const way = (p, h) => { const d = Sl.slotDir(h), c = h.face === 'web' ? p.frame.v : p.frame.u; return [0, 1, 2].map((i) => Math.abs(p.frame.x[i] * d[0] + c[i] * d[1])); };
  for (const rot of [0, 90]) for (const legs of [0, 1]) {
    const q = make({ slotCol: 28, legs, edge: 38 }, rot), sl = q.mine.flatMap((p) => p.holes.filter((h) => h.slot).map((h) => way(p, h))), tag = 'rotation ' + rot + ', legs ' + legs;
    ok(sl.length === 6 && sl.every((w) => near(w[1], 1, 1e-6)) && q.mine.every((p) => p.holes.filter((h) => !h.slot).length === 3) && [q.id.c, q.id.b].every((i) => q.b.byId.get(i).holes.every((h) => !h.slot)), tag + ': the holes on the column are slotted level, across it; the web\'s and the members\' stay round');
    ok(!/slot/i.test(q.text) && !Cl.clashCheck(q.m.state, q.b).clashes.length && new Set(q.mine.map((p) => q.k.partMark.get(p.id))).size === 1, tag + ': no clash, both angles still one mark', q.text);
  }
  const s = make({ seat: 1, slotSeat: 28 }), ss = s.mine.flatMap((p) => p.holes.filter((h) => h.slot).map((h) => way(p, h)));
  ok(ss.length === 4 && ss.every((w) => near(w[0], 1, 1e-6)) && s.mine.length === 2 && !s.text && s.b.byId.get(s.id.b).holes.every((h) => !h.slot), 'a seat: two slots in each angle, along the beam; the beam\'s holes stay round', s.text);
  const nc = Nc.writeNc1(s.mine[0], { mark: 'a1' }), rows = Nc.readNc1(typeof nc === 'string' ? nc : nc.text).blocks.find((x) => x.type === 'BO').rows;
  ok(rows.filter((r) => Nc.slotOf(r)).length === 2, 'the NC file of the angle has them');
  ok(/1\.5 d0/.test(make({ slotCol: 28 }).text) && !make({}).mine.some((p) => p.holes.some((h) => h.slot)), 'the edges are checked for slots; round holes unless asked for');
  ok(Cn.seatHides({ seat: 1 }, 'slotCol') && !Cn.seatHides({ seat: 1 }, 'slotSeat') && Cn.seatHides({ seat: 0 }, 'slotSeat') && !Cn.seatHides({ seat: 0 }, 'slotCol'), 'the properties show the slot that goes with the kind chosen');
}
