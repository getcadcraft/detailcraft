#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-bars.mjs — the bars of concrete elements: hooks, laps, anchorage and where bars stand. Every expected figure is worked by hand in the comment beside it, or comes
 * from another part of the app that already had it right. DOM-free, invented models only.
 *   node bin/test-detailcraft-rc-bars.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const R = await load('rebar.js'), RD = await load('rc-detail.js'), A = await load('rc/anchorage.js'), E = await load('rc/elements.js'), Sh = await load('rc/sheets.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
const bar = (n) => R.BARS.get(n);
const footing = (o = {}) => { const D = structuredClone(R.FOOTING_DEFAULTS); return R.cleanFooting({ ...D, ...o, mat: { ...D.mat, ...o.mat }, starters: { ...D.starters, ...o.starters } }).footing; };
const run = (els, settings = {}, footings = [], loose = []) => RD.rcBuild({ rc: RD.cleanRc({ settings, elements: els.map((e, i) => ({ id: 'r' + i, ...e })), loose }), footings });
const one = (...a) => run(...a).items[0];
const get = (it, code) => it.checks.filter((c) => c.code === code);
const group = (it, role) => it.res.groups.filter((g) => g.role.startsWith(role));

await part('stirrups with 90° hooks', () => {
  // #4, 300 × 600 beam, cover 40: rc 2.5 · 12.7 = 31.75, tail 76.2. Centre lines 207.3 × 507.3; vertex path 2 · 714.6 + 2 · (76.2 + 31.75) = 1645.1;
  // each of five 90° bends saves 2 · 31.75 − π/2 · 31.75 = 13.63: cut 1577
  const it = one([{ kind: 'beam', a: [0, 0, 0], b: [6000, 0, 0], w: 300, h: 600, cover: 40, stir: { bar: '#4', hook: 90, s: 200 } }]), g = group(it, 'stir')[0];
  near(g.dims.A, 220, 0.1, 'width'); near(g.dims.B, 520, 0.1, 'height'); near(g.dims.C, 76.2, 0.1, 'the straight tail'); near(g.length, 1577, 1.5, 'cut length');
  const p = g.polys[0], leg = (i, j) => p[j].map((v, k) => v - p[i][k]), a = leg(0, 1), b = leg(1, 2);
  near(a.reduce((s, v, k) => s + v * b[k], 0) / Math.hypot(...a) / Math.hypot(...b), 0, 0.02, 'drawn as a 90° hook');
  near(group(one([{ kind: 'beam', a: [0, 0, 0], b: [6000, 0, 0], w: 300, h: 600, cover: 40, stir: { bar: '#4', hook: 135, s: 200 } }]), 'stir')[0].dims.C, 76.2, 0.1, 'a 135° one as before');
});

await part('lapped pieces', () => {
  // a 15 m beam from 12 m stock: every pair of bars at a section is a bar apart, centre to centre, and inside the stirrup
  const it = one([{ kind: 'beam', a: [0, 0, 0], b: [15000, 0, 0], w: 300, h: 600, cover: 40, bot: { bar: '#7', n: 4 }, top: { bar: '#7', n: 5 } }], { stock: 12000 });
  for (const role of ['bot', 'top']) {
    const runs = it.res.groups.filter((g) => g.role === role).flatMap((g) => g.polys).map((p) => p.slice(1).map((x, i) => [p[i], x]).sort((q, r) => Math.abs(r[1][0] - r[0][0]) - Math.abs(q[1][0] - q[0][0]))[0]);
    let least = Infinity;
    const lo = ([a, b]) => Math.min(a[0], b[0]), hi = ([a, b]) => Math.max(a[0], b[0]);
    runs.forEach((p, i) => runs.slice(i + 1).forEach((q) => { if (Math.min(hi(p), hi(q)) - Math.max(lo(p), lo(q)) > 10) least = Math.min(least, Math.hypot(p[0][1] - q[0][1], p[0][2] - q[0][2])); }));
    ok(runs.length > 5 && least > 22.1, role + ': no bar runs inside another', least);
  }
  // #6 in a 4 m slab: no lapped piece in the cover at the edge
  const g = group(one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 20000, B: 4000, t: 200, bot: { u: { bar: '#6', s: 150 }, v: { bar: '#4', s: 200 } }, top: { on: false } }], { stock: 12000 }), 'bot-u').flatMap((q) => q.polys);
  const edge = Math.max(...g.flat().map((p) => Math.abs(p[1]))); ok(edge <= 2000 - 20 - 19.05 / 2 + 0.1, 'nor in the cover at the edge of a slab', edge);
  // side bars of an 18 m beam: 4 bars, two pieces each
  const sk = group(one([{ kind: 'beam', a: [0, 0, 0], b: [18000, 0, 0], w: 300, h: 900, cover: 40, skin: { bar: '#4', n: 2 } }], { stock: 12000 }), 'skin');
  ok(sk.every((q) => q.length <= 12000) && sk.reduce((n, q) => n + q.count, 0) === 8, 'side bars are cut from the stock too', sk.map((q) => [q.count, Math.round(q.length)]));
});

await part('lengths', () => {
  // a 3 m wall, #4, 28 / 420 MPa: 420 · 1.3 / (2.1 · 5.2915) · 12.7 = 624, class B 811; upright 1.3 · 480 = 624
  const L = one([{ kind: 'wall', a: [0, 0], b: [20000, 0], z0: 0, z1: 3000, t: 250, cover: 40, u: { bar: '#4', s: 300 }, v: { bar: '#4', s: 300 } }], { fc: 28, fy: 420, code: 'aci' }).res.info.layers[0].dirs;
  near(L.u.lap.req.value, 811, 2, 'a horizontal lap in a wall has over 300 mm of concrete below'); near(L.v.lap.req.value, 624, 2, 'an upright one as before');
  // EN 1992-1-1 Figure 8.2: poor bond past 250 mm
  const mat = { u: { bar: 'H12', s: 200 }, v: { bar: 'H12', s: 200 } }, top = (th) => one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 20000, B: 4000, t: th, bot: mat, top: { on: true, ...mat } }], { code: 'ec2', fc: 30, fy: 500 }).res.laps.find((l) => l.role === 'top-u').terms['η1'];
  ok(top(300) === 0.7 && top(250) === 1, 'EN: the top bars of a 300 slab are in poor bond', [top(300), top(250)]);
  // Table 8.2, H16, C30, cd 48 = 3φ: a hook has α1 = 1 and α2 = 1, all of lb,rqd = 572; cd 56: 0.7 · (1 − 0.15 · 8 / 16) = 370
  const o = { code: 'ec2', fc: 30, fy: 500, clear: 500 };
  near(A.hookDevelop(bar('H16'), { ...o, cover: 48 }).value, 572, 2, 'EN hook, cd 48'); near(A.hookDevelop(bar('H16'), { ...o, cover: 56 }).value, 370, 2, 'EN hook, cd 56'); near(A.develop(bar('H16'), { ...o, cover: 48 }).value, 572 * 0.7, 2, 'a straight bar as before');
  // ACI 318-19 25.5.5.1: over fy 550 a compression lap is no shorter than the tension lap
  const c = { fc: 28, cover: 50, clear: 100, confined: true };
  near(A.lap(bar('#8'), { ...c, fy: 690, compression: true }).value, A.lap(bar('#8'), { ...c, fy: 690 }).value, 1e-6, 'compression lap, fy 690'); near(A.lap(bar('#8'), { ...c, fy: 550, compression: true }).value, (0.13 * 550 - 24) * 25.4, 0.1, 'fy 550 as before');
  // a column of #8 on #5 starters, f'c 21: the #8 develops in 420 / (1.7 · 4.583) · 25.4 = 1369 mm
  const f = footing({ H: 500, starters: { on: true, bar: '#5', nx: 2, ny: 2, sx: 250, sy: 250, projection: 950, hook: true } });
  const lap = get(one([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 4000, w: 500, d: 500, cover: 40, long: { bar: '#8', nw: 3, nd: 3 } }], { code: 'aci', fc: 21, fy: 420, colLap: 'tension' }, [{ ...f, id: 'f1' }]), 'lap-base')[0];
  near(lap.req.value, 1369, 3, 'starters smaller than the column bars: the larger one decides'); ok(lap.status === 'fail', '950 is too short');
});

await part('minimum steel of a slab', () => {
  // #4 (129 mm²) at 400 at most in 200 mm: 0.16 to 0.17 % against 0.18 %
  const at = (fy) => get(one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4000, B: 4000, t: 200, bot: { u: { bar: '#4', s: 400 }, v: { bar: '#4', s: 400 } }, top: { on: false } }], { fy }), 'rho-min');
  for (const fy of [300, 420, 550]) ok(at(fy).length && at(fy).every((c) => c.status === 'fail' && Math.abs(c.req.value - 0.18) < 1e-9), 'fy ' + fy + ': 0.0018 Ag', at(fy).map((c) => c.req.value));
  ok(/0\.1[67] ?%.*0\.18 ?%/.test(RD.checkText(at(420)[0])), 'the words show the two figures apart', RD.checkText(at(420)[0]));
});

await part('where stirrups and ties stand', () => {
  const st = one([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 3600, w: 400, d: 400, ties: { bar: '#3', hook: 135, s: 300, ends: { len: 600, s: 175 }, first: 50 } }]).res.info.stations;
  const at = st.findIndex((x, i) => i && x - st[i - 1] > 176); ok(st[at - 1] - st[0] >= 600 - 1e-6, 'the closer ties cover the whole zone of 600, not 525', st);
  const beam = (L, stir) => [{ kind: 'beam', a: [0, 0, 0], b: [L, 0, 0], w: 300, h: 600, cover: 40, stir: { bar: '#3', first: 50, hook: 135, ...stir } }];
  const b = one(beam(8000, { s: 200, rule: { k: 'nAt', n: 5 }, ends: { len: 1200, s: 125 } })).res.info.stations;
  ok(b.filter((x, i) => i && Math.abs(x - b[i - 1] - 200) < 1e-6).length === 4, 'a rule of five at 200 gives five', b);
  const s = one(beam(2000, { s: 250, ends: { len: 1200, s: 130 } })).res.info.stations;
  const near2 = E.stations(50, 566.4, 191.7, 128.9, 350);   // 4 · 128.9 = 515.6 of 516.4: not two stirrups 0.8 mm apart
  ok(near2.every((x, i) => !i || (x - near2[i - 1] > 100 && x - near2[i - 1] <= 128.9)), 'nor two of them on one another where the zones just miss', near2);
  // the same with a rule: 5 · 100 = 500 at each end of 1000.8 (the middle's rule, then the ends')
  for (const rules of [{ mid: { k: 'nAt', n: 3 } }, { ends: { k: 'nAt', n: 6 } }]) { const x = E.stations(0, 1000.8, 500, 100, 200, rules, 9.5); ok(x.length > 5 && x.every((v, i) => !i || v - x[i - 1] > 50), 'nor with a rule', x); }
  // three at 350 between zones 700.69 apart: the last is 0.69 mm from the zone's own stirrup
  const near3 = E.stations(0, 1216.29, 191.7, 128.9, 350, { mid: { k: 'nAt', n: 3 } }, 9.5); ok(near3.length === 7 && near3.every((v, i) => !i || v - near3[i - 1] > 100), "nor one of the middle's on an end zone's", near3);
  ok(s.every((x, i) => !i || (x - s[i - 1] > 50 && x - s[i - 1] <= 130 + 1e-6)), 'zones that meet are one run', s);
  // five fixed places in the middle: the drawing gives the spacing they have, not the 250 typed
  const it = one(beam(8000, { s: 250, rule: { k: 'fixed', n: 5 }, ends: { s: 100, len: 1200 } })), words = [];
  const o = { w: (k, v) => { if (k === 'rc.sheet.zone') words.push(String(v.s)); return k; }, bar, barLabel: (n) => n, shapeCode: (x) => x, scheduleDims: (q, d) => d, codeName: '', codesName: '', paper: { w: 420, h: 297, k: 1, key: 'A3' }, textWidth: (q, h) => q.length * h * 0.6, model: 'M', ref: 'R', date: '' };
  Sh.elementSheet({ el: it.el, res: it.res, marks: [], notes: [], n: 1, total: 1 }, o);
  ok(it.res.info.trueS.mid > 700 && Math.abs(Number(words[1].replace(/[^0-9.]/g, '')) - it.res.info.trueS.mid) < 2, 'the sheet gives the true spacing', [words, it.res.info.trueS.mid]);
});

await part('openings and wall ends', () => {
  const at = (y) => one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4000, B: 4000, t: 200, open: [{ x: 0, y, w: 600, h: 600 }], top: { on: false } }]), it = at(-1620), bad = get(it, 'trim-short');
  ok(bad.length && bad.every((c) => c.status === 'fail') && /trimmers/.test(RD.checkText(bad[0])), 'an opening near the edge: trimmers that do not fit are told', it.checks.map((c) => c.code));
  ok(!get(at(0), 'trim-short').length && get(at(0), 'trim').length === 2, 'one in the middle has them all');
  const door = (h) => get(one([{ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3500, t: 250, open: [{ at: 2500, sill: 0, w: 1000, h }] }]), 'trim-short');
  ok(!door(2100).length && door(3400).length, 'a door has no concrete under it to put trimmers in; over it they are still asked for', door(2100).map((c) => c.vars));
  const w = one([{ kind: 'wall', a: [0, 0], b: [4000, 0], z0: 0, z1: 3000, t: 250, u: { bar: '#4', s: 150 }, v: { bar: '#5', s: 400 } }]), n = (role) => group(w, role).reduce((s, g) => s + g.count, 0);
  ok(w.checks.length > 4 && w.checks.every((c) => !/rc\.role/.test(RD.checkText(c))), "a wall's checks name its bars in words", w.checks.map((c) => RD.checkText(c)).find((x) => /rc\.role/.test(x)));
  ok(n('f1-h') > 0 && n('edge') === 2 * n('f1-h'), 'a U-bar at each end of every horizontal bar of a wall', [n('f1-h'), n('edge')]);
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
