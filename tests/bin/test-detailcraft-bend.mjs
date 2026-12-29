#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bend.mjs — plates bent on a press brake (bend.js): made flat, drawn bent. Invented examples only.
 *   node bin/test-detailcraft-bend.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Bd = await load('bend.js'), Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js');
const { shopDrawing } = await load('shop.js'), { writeNc1, readNc1 } = await load('nc1.js'), { plateDxf } = await load('cutfile.js'), { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js');
const { steelUsd } = await load('usd-detailcraft.js'), Xf = await load('transform.js'), Cb = await load('clipboard.js'), { bendingSchedule } = await load('rebar.js'), W = await load('ifc/api.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const refused = (fn, re, m) => { let why = ''; try { fn(); } catch (e) { why = e.message; } ok(re.test(why), m, why || 'accepted'); };

const model = (fn) => { const m = new Md.Model(Md.emptyState('Bent')); m.change('set', fn); return m; };
const look = (m) => { const b = build(m.state), k = markParts(b); return { b, k: Object.assign(k, { footingMark: new Map() }) }; };
const plate = (tx, o = {}) => tx.addMember({ type: 'plate', profile: 'PL10x200', material: 'A36', position: 'middle', start: [0, 0, 0], end: [500, 0, 0], ...o });
const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const ifcOf = (m) => { const { b, k } = look(m); return writeIfc(m.state, b, k, bendingSchedule([]), { now: new Date('2026-12-21T00:00:00Z') }); };
const setOf = (m, o = {}) => { const { b, k } = look(m); return Dw.drawingSet(m.state, b, k, { date: '2026-12-21', ...o }); };

console.log('Where the bends put the plate');
{
  // 90° at 200, R10, 10 thick: the neutral radius is 15, the bend takes 15·π/2 = 23.562 of flat, 188.219 to 211.781.
  // The neutral line turns through a corner 15 from the bend's start: x = 203.219, and the far end is 15 + (500 − 211.781) = 303.219 up.
  const L = Bd.layout(Bd.cleanBends([{ at: 200, angle: 90, r: 10 }]), 10), at = (v, x) => Bd.formed(L, v, x);
  near(at(0, 500)[1], 203.219, 0.001, 'the end of a leg turned up, along'); near(at(0, 500)[0], 303.219, 0.001, 'and how high');
  near(at(5, 400)[1], 198.219, 0.001, 'its inside face'); near(at(-5, 400)[1], 208.219, 0.001, 'its outside face');
  near(at(0, 100)[1], 100, 1e-9, 'the first leg stays'); near(at(0, 200)[1], 188.219 + 15 * Math.SQRT1_2, 0.001, 'the middle of the bend, 45° round');
  // a channel: −90° at 100 and 300, R left out = the thickness; legs 88.219 + 15, web 200 − 23.562 + 30 = 206.438, the last leg turned back
  const U = Bd.layout(Bd.cleanBends([{ at: 300, angle: -90 }, { at: 100, angle: -90 }]), 10), e = Bd.formed(U, 0, 500);
  near(e[0], -206.438, 0.001, 'two bends of 90 down: the last leg is a web lower'); near(e[1], 103.219 - 15 - (500 - 311.781), 0.001, 'and runs back');
  near(Bd.turnAt(U, 500), -Math.PI, 1e-9, 'turned half round');
  // the side view's area is the flat plate's: length × thickness (the neutral line at mid-thickness), less what 10° chords cut off
  const loop = Bd.sideLoop(L, 10, 500), area = Math.abs(loop.reduce((s, [x, y], i) => { const [p, q] = loop[(i + 1) % loop.length]; return s + x * q - p * y; }, 0) / 2);
  near(area, 5000, 5, 'the side of the bent plate is as large as the flat one');
  // an inside radius of 0: the inside is one corner, 5 above and 5 before the turned line, and no point is given twice
  const sharp = Bd.sideLoop(Bd.layout(Bd.cleanBends([{ at: 200, angle: 90, r: 0 }]), 10), 10, 500), x0 = 200 - 5 * Math.PI / 4;
  ok(sharp.every((p, i) => Math.hypot(...p.map((c, k) => c - sharp[(i + 1) % sharp.length][k])) > 0.1) && sharp.some(([x, v]) => Math.abs(x - x0) < 0.001 && Math.abs(v - 5) < 0.001), 'bent with no inside radius', JSON.stringify(sharp));
}

console.log('What fits');
{
  const chk = (list, L = 500) => Bd.check(Bd.cleanBends(list), L, 10);
  ok(chk([{ at: 12, angle: 90 }]) === null && chk([{ at: 11, angle: 90 }]) === 'room', 'a bend of 90° needs 11.78 to the end');
  ok(chk([{ at: 100, angle: 90 }, { at: 124, angle: 90 }]) === null && chk([{ at: 100, angle: 90 }, { at: 123, angle: 90 }]) === 'room', 'and 23.56 between two');
  ok(chk([{ at: 250, angle: 5, r: 501 }]) === 'radius', 'a radius over 50 thicknesses is a rolled plate');
  let id;
  const m = model((tx) => { id = plate(tx); });
  const upd = (patch) => () => m.change('x', (tx) => tx.updateMember(id, patch));
  refused(upd({ bends: [{ at: 490, angle: 90 }] }), /do not fit/, 'no room for it');
  refused(upd({ bends: [{ at: 250, angle: 0 }] }), /1 to 179/, 'no angle'); refused(upd({ bends: [{ at: 250, angle: 90, r: -3 }] }), /1 to 179/, 'a radius under 0');
  refused(upd({ bends: Array.from({ length: 9 }, (_, i) => ({ at: 50 + 45 * i, angle: 30 })) }), /up to 8/, 'nine bends');
  ok(!m.member(id).bends, 'nothing was kept of them');
  upd({ bends: [{ at: 200, angle: 90, r: 10 }] })(); ok(m.member(id).bends.length === 1, 'one that fits is kept');
  refused(upd({ end: [205, 0, 0] }), /do not fit/, 'a plate made too short for its bend'); refused(upd({ outline: { pts: [[0, -100], [500, -100], [400, 100], [0, 100]] } }), /outline/, 'a bent plate given an outline');
  upd({ bends: [] })(); ok(!('bends' in m.member(id)), 'taken off'); m.undo(); ok(m.member(id).bends[0].at === 200, 'and undone');
}

console.log('Marks');
{
  const id = {};
  const m = model((tx) => {
    const one = (k, o, holes = []) => { const y = Object.keys(id).length * 1000; id[k] = plate(tx, { start: [0, y, 0], end: [500, y, 0], ...o }); for (const x of holes) tx.addHole(id[k], { face: 'plate', x, y: 0, d: 22 }); };
    one('flat', {}); one('up', { bends: [{ at: 200, angle: 90, r: 10 }] }, [400]); one('end', { bends: [{ at: 300, angle: 90, r: 10 }] }, [100]); one('down', { bends: [{ at: 200, angle: -90, r: 10 }] }, [400]);
    one('hole', { bends: [{ at: 200, angle: 90, r: 10 }] }, [100]); one('r', { bends: [{ at: 200, angle: 90, r: 12 }] }, [400]); one('a', { bends: [{ at: 200, angle: 85, r: 10 }] }, [400]);
  });
  const { b, k } = look(m), mk = (q) => k.partMark.get(id[q]);
  ok(mk('up') === mk('end') && mk('up') === mk('down'), 'the same piece turned end for end, or over', [mk('up'), mk('end'), mk('down')].join());
  ok(new Set(['flat', 'up', 'hole', 'r', 'a'].map(mk)).size === 5, 'flat, its hole on the other leg, another radius, another angle: other pieces', ['flat', 'up', 'hole', 'r', 'a'].map(mk).join());
  near(b.byId.get(id.up).weight, b.byId.get(id.flat).weight, 1e-9, 'it weighs what the flat plate does'); near(b.byId.get(id.up).length, 500, 1e-9, 'and is cut to its flat length');
  // two bends up are not one up and one down
  let z, u; const t = look(model((tx) => { z = plate(tx, { bends: [{ at: 100, angle: 90 }, { at: 400, angle: -90 }] }); u = plate(tx, { start: [0, 900, 0], end: [500, 900, 0], bends: [{ at: 100, angle: 90 }, { at: 400, angle: 90 }] }); })).k;
  ok(t.partMark.get(z) !== t.partMark.get(u), 'a Z is not a channel');
}
{
  // A bent plate welded on a beam: the same steel drawn from its one end or from the other is one assembly; the bend on the other side is not.
  // From x = 1000: 200 along, then 300 up. Drawn from the top of its leg: that end is at x = 1203.219 up 303.219, and it runs down.
  const of = (fn) => { const ids = []; const m = model((tx) => { for (let i = 0; i < 2; i++) { const y = i * 3000, b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, y, 0], end: [6000, y, 0] }); const p = fn(tx, y, i); tx.setAttach([p], b, 6); ids.push(b); } }); const { k } = look(m); return ids.map((i) => k.asmMark.get(i)); };
  const legs = (tx, y) => plate(tx, { start: [1000, y, 5], end: [1500, y, 5], bends: [{ at: 200, angle: 90, r: 10 }] });
  const top = (tx, y, rotation, angle) => plate(tx, { start: [1203.219, y, 308.219], end: [1203.219, y, -191.781], rotation, bends: [{ at: 300, angle, r: 10 }] });
  const same = [0, 180].flatMap((rot) => [90, -90].map((a) => of((tx, y, i) => (i ? top(tx, y, rot, a) : legs(tx, y))))).filter(([p, q]) => p === q).length;
  ok(same === 2, 'drawn from its other end it is the same assembly, for the two ways of saying the same bend, and only those', same);
  const [p, q] = of((tx, y, i) => (i ? plate(tx, { start: [1500, y, 5], end: [1000, y, 5], bends: [{ at: 300, angle: 90, r: 10 }] }) : legs(tx, y)));
  ok(p !== q, 'the same piece standing at another place, on the same flat line, is another assembly');
}

{
  // the weld list places a fillet at the middle of the welded part: of a bent plate, on its steel. Flat 250 is 38.219 up the turned leg: 15 + 38.219 = 53.219 high at x 1203.219
  const { weldRows } = await load('weld-list.js'), m = model((tx) => { const b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 0], end: [6000, 0, 0] }), p = plate(tx, { start: [1000, 0, 5], end: [1500, 0, 5], bends: [{ at: 200, angle: 90, r: 10 }] }); tx.setAttach([p], b, 6); }), { b, k } = look(m), w = weldRows(m.state, b, k)[0];
  near(w.x, 1203.219, 0.001, 'the weld list, along'); near(w.z, 58.219, 0.001, 'and up');
}

console.log('Shop drawing, assembly drawing, NC, DXF');
{
  let id;
  const m = model((tx) => { id = plate(tx, { bends: [{ at: 200, angle: 90, r: 2.5 }, { at: 350, angle: -22.5, r: 10 }] }); tx.addHole(id, { face: 'plate', x: 450, y: 0, d: 22 }); }), { b } = look(m), part = b.byId.get(id);
  const sh = shopDrawing(part, { mark: 'p1', count: 1 }), w = texts(sh);
  ok(w.includes('BEND B1 AT 200: UP 90°, INSIDE R 2.5') && w.includes('BEND B2 AT 350: DOWN 22.5°, INSIDE R 10') && w.includes('B1') && w.includes('B2'), 'each bend named and said', w.filter((s) => /BEND/.test(s)).join('|'));
  const h = sh.dims.filter((d) => d.dir === 'h').map((d) => d.value);
  ok([200, 150].every((v) => h.includes(v)) && h.filter((v) => v === 150).length === 2, 'places along the flat: 200, 150, 150', h.join());
  // its sides: 90° up (t/2 + R = 7.5), then 22.5° back toward the start's direction. Out to out, worked along the leg by hand:
  const z1 = 7.5 * Math.PI / 2, z2 = 15 * Math.PI / 8, x1 = 200 - z1 / 2 + 7.5, a = Math.PI / 8, up1 = 7.5 + (350 - z2 / 2) - (200 + z1 / 2), tail = 500 - 350 - z2 / 2;
  const hy = up1 + 15 * Math.sin(a) + tail * Math.cos(a) + 5 * Math.sin(a) + 5, wx = x1 + 15 * (1 - Math.cos(a)) + tail * Math.sin(a) + 5 * Math.cos(a);
  ok(h.some((v) => Math.abs(v - wx) <= 0.6) && sh.dims.some((d) => d.dir === 'v' && Math.abs(d.value - hy) <= 0.6), 'the side view has its outside sizes', [wx, hy, JSON.stringify(sh.dims)].join(' '));
  ok(sh.items.every((i) => (i.pts || [[i.x ?? i.c[0], i.y ?? i.c[1]]]).every(([x, y]) => x > 5 && x < sh.w - 5 && y > 5 && y < sh.h - 5)), 'all on the sheet');
  const nc = writeNc1(part, { mark: 'p1' }), flat = writeNc1({ ...part, bends: undefined }, { mark: 'p1' });
  const ka = /KA\r\n(?: .*\r\n)+/;
  ok(nc.includes('BENDS 200 +90 R2.5; 350 -22.5 R10') && nc.replace(/BENDS.*/, '-').replace(ka, '') === flat, 'NC: the flat plate with its bends in a header line and a KA block');
  const read = readNc1(nc), rows = read.blocks.find((x) => x.type === 'KA')?.rows.map((x) => x.nums) || [];
  ok(JSON.stringify(rows) === JSON.stringify([[200, 0, 200, part.profile.b, 90, 2.5], [350, 0, 350, part.profile.b, -22.5, 10]]) && !read.notes, 'NC: the app reads its own bend lines back (x1 y1 x2 y2 angle radius), with no note', JSON.stringify([rows, read.notes]));
  const dxf = plateDxf(part), plain = plateDxf({ ...part, bends: undefined });
  const pairs = (s) => { const l = s.split('\r\n'), out = []; for (let i = 0; i + 1 < l.length; i += 2) out.push([Number(l[i]), l[i + 1]]); return out; };
  const segs = []; pairs(dxf).forEach(([c, v], i, all) => { if (c === 0 && v === 'LINE') { const q = Object.fromEntries(all.slice(i + 1, i + 8)); segs.push([q[8], +q[10], +q[20], +q[11], +q[21]]); } });
  ok(JSON.stringify(segs) === JSON.stringify([['BEND', 200, 0, 200, part.profile.b], ['BEND', 350, 0, 350, part.profile.b]]) && /B1 UP 90 DEG R2\.5/.test(dxf) && /B2 DOWN 22\.5 DEG R10/.test(dxf), 'the cutting file is the flat plate with its bend lines on their own layer', JSON.stringify(segs));
  ok(pairs(dxf).filter(([c, v]) => c === 0 && v === 'POLYLINE').length === pairs(plain).filter(([c, v]) => c === 0 && v === 'POLYLINE').length && !/BEND/.test(plain), 'and its outline is the flat plate\'s');
  const six = model((tx) => { id = tx.addMember({ type: 'plate', profile: 'PL6x200', position: 'middle', start: [0, 0, 0], end: [1350, 0, 0], bends: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ at: 150 * i, angle: i % 2 ? 90 : -90, r: 12 })) }); });
  const lines = writeNc1(look(six).b.byId.get(id), { mark: 'p1' }).split('\n').filter((l) => /BENDS/.test(l)).map((l) => l.trim());
  ok(lines.length > 1 && lines.length <= 4 && lines.every((l) => l.length <= 50) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => lines.some((l) => l.includes(150 * i + ' '))), 'eight bends in the four lines, none cut short', lines.join(' | '));
  for (const paper of ['A4', 'A3', 'A1']) { const s = shopDrawing(look(six).b.byId.get(id), { mark: 'p1', count: 1, paper }), low = Math.min(...s.items.filter((i) => i.k === 'text' && /BEND/.test(i.s)).map((i) => i.y)); ok(low > 11, paper + ': the notes of eight bends stay on the sheet', low); }
  const asm = setOf(m).sheets.find((s) => s.kind === 'assembly');
  ok(texts(asm).some((s) => /p1 has 2 bends: drawn flat here/.test(s)), 'the assembly drawing says it is drawn flat', texts(asm).join('|'));
}

console.log('Plans and elevations');
{
  const m = model((tx) => { tx.setGrids({ x: [{ label: '1', at: 0 }], y: [{ label: 'A', at: 0 }] }); plate(tx, { bends: [{ at: 200, angle: 90, r: 10 }] }); });
  const at = (kind) => { const s = setOf(m).sheets.find((q) => q.kind === kind), n = Number(s.scale.split(':')[1]); const p = s.items.filter((i) => i.k === 'path' && i.closed && i.w === 0.35).map((i) => i.pts); const x = p.flat().map((q) => q[0]), y = p.flat().map((q) => q[1]); return { n: p.length, w: (Math.max(...x) - Math.min(...x)) * n, h: (Math.max(...y) - Math.min(...y)) * n }; };
  const e = at('elevation'), p = at('plan');
  // the side: 0 to 203.219 + 5 along, −5 to 303.219 up; from above: 208.219 by the width
  near(e.w, 208.219, 0.5, 'the elevation: how far it reaches'); near(e.h, 308.219, 0.5, 'and how high'); near(p.w, 208.219, 0.5, 'the plan: its true length on the floor'); near(p.h, 200, 0.5, 'and its width'); ok(p.n === 3, 'two legs and a bend', p.n);
}

console.log('IFC and USD');
{
  const api = new W.IfcAPI(); await api.Init();
  let id;
  const m = model((tx) => { id = plate(tx, { bends: [{ at: 200, angle: 90, r: 10 }] }); tx.addHole(id, { face: 'plate', x: 400, y: 30, d: 22 }); }), text = ifcOf(m);
  // the solid: 34 points or so of the side, 200 across; the hole past the bend is on the leg standing at x = 203.219, 15 + 400 − 211.781 = 203.219 up
  ok(/IFCARBITRARYCLOSEDPROFILEDEF\(\.AREA\.,'PL10x200'/.test(text) && /IFCEXTRUDEDAREASOLID\(#\d+,#\d+,#\d+,200\.\)/.test(text), 'its side, extruded across its width');
  const ent = new Map([...text.matchAll(/^(#\d+)=(\w+)\((.*)\);$/gm)].map((q) => [q[1], q[3]])), nums = (r) => ent.get(r).match(/-?[\d.]+(E-?\d+)?/g).map(Number);
  const op = [...text.matchAll(/IFCOPENINGELEMENT\([^#]*(#\d+)/g)].map((q) => q[1])[0], pl = ent.get(op).match(/#\d+/g)[1], [o, ax] = ent.get(pl).match(/#\d+/g);
  const c = nums(o), d = nums(ax);
  ok(Math.abs(Math.abs(d[2]) - 1) < 1e-6 && Math.abs(c[1] - 203.219) < 0.01 && Math.abs(c[0] - 30) < 0.01 && Math.abs(c[2] + d[2] * 6 - 203.219) < 0.01, 'the hole goes through the turned leg', JSON.stringify([c, d]));
  for (const [profile, bends] of [['PL10x200', [{ at: 200, angle: 90 }]], ['PL10x40', [{ at: 150, angle: 90, r: 5 }, { at: 350, angle: 90, r: 5 }]], ['PL10x400', [{ at: 200, angle: 90 }]]]) {
    const r = await importIfc(W, api, new TextEncoder().encode(ifcOf(model((tx) => plate(tx, { profile, bends })))));
    ok(r.state.members.length === 0 && r.report.notConverted.length === 1 && /cross-section/.test(r.report.notConverted[0].why), 'read back, a bent ' + profile + ' is left out and said', JSON.stringify(r.report.notConverted));
  }
  const flat = await importIfc(W, api, new TextEncoder().encode(ifcOf(model((tx) => { plate(tx); plate(tx, { profile: 'PL25x100', start: [0, 900, 0], end: [300, 900, 0], outline: { pts: [[0, -50], [300, -50], [300, -45], [0, 50]] } }); }))));
  ok(flat.state.members.length === 2, 'flat ones come back', flat.state.members.length);
  // cut from plate, not bent: an L and a U with arms of 20 in a 25 plate are narrower than they are thick, and square outside
  const cut = [[[0, -60], [120, -60], [120, -40], [20, -40], [20, 60], [0, 60]], [[0, -60], [120, -60], [120, -40], [20, -40], [20, 40], [120, 40], [120, 60], [0, 60]]];
  const thick = await importIfc(W, api, new TextEncoder().encode(ifcOf(model((tx) => cut.forEach((pts, i) => plate(tx, { profile: 'PL25x120', start: [0, 900 * i, 0], end: [120, 900 * i, 0], outline: { pts } }))))));
  ok(thick.state.members.length === 2, 'and so do an L and a U cut from thick plate', JSON.stringify(thick.report.notConverted));
  // USD, in meters: 0 to 0.208 along, −0.005 to 0.303 up, 0.2 across; its volume by the divergence theorem is the flat plate's
  const { b, k } = look(m), usd = steelUsd(b, k).data, s = typeof usd === 'string' ? usd : new TextDecoder().decode(usd);
  const pts = [...s.match(/points = \[([^\]]*)\]/)[1].matchAll(/\(([^)]*)\)/g)].map((q) => q[1].split(',').map(Number)), list = (n) => s.match(new RegExp(n + ' = \\[([^\\]]*)\\]'))[1].split(',').map(Number);
  const box = [0, 1, 2].map((i) => [Math.min(...pts.map((q) => q[i])), Math.max(...pts.map((q) => q[i]))]);
  near(box[0][1], 0.208219, 1e-5, 'USD: along'); near(box[2][1], 0.303219, 1e-5, 'up'); near(box[1][1] - box[1][0], 0.2, 1e-6, 'across');
  const counts = list('faceVertexCounts'), idx = list('faceVertexIndices'); let vol = 0, j = 0;
  for (const n of counts) { const f = idx.slice(j, j + n).map((i) => pts[i]); j += n; for (let i = 1; i + 1 < n; i++) { const [p, q, r] = [f[0], f[i], f[i + 1]]; vol += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6; } }
  near(vol * 1e9 / 1e6, 1, 0.002, 'its volume is 500 × 200 × 10, its faces turned out');
}

console.log('Moved, mirrored, copied, saved');
{
  let id;
  const bends = [{ at: 200, angle: 90, r: 10 }], m = model((tx) => { id = plate(tx, { start: [100, 0, 0], end: [600, 0, 0], rotation: 30, bends }); });
  const tip = (p, u = 40) => { const [v, x] = Bd.formed(p.bends, 0, 500), f = p.frame; return [0, 1, 2].map((i) => f.o[i] + f.x[i] * x + f.u[i] * u + f.v[i] * v); };
  const was = tip(look(m).b.byId.get(id));
  m.change('mirror', (tx) => Xf.transformRefs(tx, m.state, [{ kind: 'member', id }], Xf.mirrorXf([0, 0], [0, 1000])));
  const now = tip(look(m).b.byId.get(id), -40);
  ok([0, 1, 2].every((i) => Math.abs(now[i] - (i ? 1 : -1) * was[i]) < 0.01), 'mirrored, the bent leg is where the image is', JSON.stringify([was, now]));
  const clip = Cb.readClip(JSON.stringify(Cb.copyClip(m.state, [{ kind: 'member', id }]).clip)); let r; m.change('paste', (tx) => { r = Cb.pasteInto(tx, clip, [0, 5000, 0]); });
  ok(m.member(r.refs[0].id).bends[0].angle === 90, 'a copy is bent too');
  const text = m.toJSON(), back = Md.readModel(text);
  ok(JSON.parse(text).version === 8 && !back.warnings.length && back.state.members.every((q) => q.bends.length === 1), 'a file with a bent plate is version 8 and opens bent');   // an app that reads up to version 7 refuses it by that number
  const bad = JSON.parse(text); bad.members[0].bends = [{ at: 499, angle: 90 }]; const w = Md.readModel(JSON.stringify(bad));
  ok(w.state.members.length === 2 && !w.state.members[0].bends && w.warnings.some((s) => /bends that do not fit/.test(s)), 'bends that do not fit are let go, and said', w.warnings.join());
  const fl = model((tx) => { tx.addProfile({ name: 'FB12x150', kind: 'FLAT', b: 150, t: 12 }); id = plate(tx, { profile: 'FB12x150', bends: [{ at: 200, angle: 90 }] }); });
  ok(Md.readModel(fl.toJSON()).state.members[0].bends?.length === 1, 'a flat bar of the model\'s own opens bent');
}

console.log('Without a bend nothing changes');
{
  const { sampleModel } = await load('sample.js'), s = sampleModel(), m = new Md.Model(s.state || s); m.change('p', (tx) => { const p = plate(tx, { start: [0, 0, 9000], end: [500, 0, 9000] }); tx.addHole(p, { face: 'plate', x: 100, y: 0, d: 22 }); });
  const text = m.toJSON(); ok(JSON.parse(text).version < 5 && !/bends/.test(text), 'the file keeps its version', JSON.parse(text).version);
  const { b, k } = look(m), one = JSON.stringify([k.parts, k.assemblies, [...k.forms]]); ok(!/bends/.test(one) && b.parts.every((p) => !p.bends), 'marks know no bends');
  const lone = model((tx) => { const p = plate(tx); tx.addHole(p, { face: 'plate', x: 100, y: 0, d: 22 }); }), q = look(lone);
  ok(q.k.forms.get('part:p1') === '["plate","PL10X200","A36",500,[["plate",100,0,22]],[]]', 'a flat plate keeps the form its mark is kept by', q.k.forms.get('part:p1'));
  ok(!/BENDS/.test(writeNc1(q.b.parts[0], { mark: 'p1' })) && !texts(shopDrawing(q.b.parts[0], { mark: 'p1' })).some((x) => /bend/i.test(x)) && /IFCRECTANGLEPROFILEDEF\(\.AREA\.,'PL10x200'/.test(ifcOf(lone)), 'its NC, drawing and IFC are a flat plate\'s');
}

console.log(`${fail ? 'FAIL' : 'ok'}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
