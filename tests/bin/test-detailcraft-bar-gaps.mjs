#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar-gaps.mjs — hooks in a footing, gaps between the bars of a large footing, corbels and the largest fillet weld. Every expected figure is worked by hand in the comment beside it, or comes
 * from another part of the app that already had it right. DOM-free, invented models only.
 *   node bin/test-detailcraft-bar-gaps.mjs [--build dev]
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
const R = await load('rebar.js'), CB = await load('corbel.js'), CG = await load('congestion.js');
const Md = await load('model.js'), { build } = await load('build.js'), { constructability } = await load('constructability.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
const bar = (n) => R.BARS.get(n);
const by = (r, id) => r.checks.find((c) => c.id === id);
const footing = (o = {}) => { const D = structuredClone(R.FOOTING_DEFAULTS); return R.cleanFooting({ ...D, ...o, mat: { ...D.mat, ...o.mat }, starters: { ...D.starters, ...o.starters } }).footing; };

await part('hooks in a footing', () => {
  const p = R.footingProblems(footing({ L: 3000, B: 900, starters: { on: true, bar: '#8', nx: 1, ny: 2, sx: 250, sy: 500, projection: 600, hook: true } })).map((x) => x.text);
  const over = 250 + R.hookLeg(bar('#8')) - 25.4 / 2 - 450;                // 250 out, a 406 mm leg, the side at 450
  ok(over > 0 && p.some((x) => /past the side/.test(x) && x.includes(String(Math.round(over * 10) / 10))), 'a hook that leaves the short side is told, with how much', p);
  ok(!R.footingProblems(footing()).some((x) => /hook/i.test(x.text)), 'the footing the app starts with is clean');
  // depth 410, cover 75: 260 for the lower bars, 260 − 15.9 = 244.1 for the upper; a #5 hook needs 254
  const q = R.footingProblems(footing({ H: 410 })).map((x) => x.text);
  ok(q.length === 1 && /244\.1/.test(q[0]), 'the upper mat bars have one bar less of depth for their hooks', q);
});

await part('congestion on a large footing', () => {
  // #8 (25.4) at 50 leaves less than the 25.4 it needs; on the 8 m footing the cells are 50 wide too and all stand on bars
  for (const L of [2000, 8000, 12000]) {
    const f = footing({ L, B: L, H: 1500, mat: { barX: '#8', barY: '#8', sX: 50, sY: 50 } }), m = CG.congestion(f);
    const n = Math.ceil((L - 150 - 25.4) / 50) + 1, gap = (L - 150 - 25.4) / (n - 1) - 25.4;
    ok(Math.abs(m.worst.opening - gap) < 0.1 && CG.congestionProblems(m, { label: 'F', id: 'f', t, footing: f }).length === 1, L + ': the tight mat is found and told', [m.worst.opening, gap]);
  }
  ok(CG.congestionProblems(CG.congestion(footing()), { label: 'F', id: 'f', t, footing: footing() }).length === 0, 'the footing the app starts with has no problem');
});

await part('corbel', () => {
  // friction steel with fy 600 as with 420: 500000 / (0.75 · 420 · 1.4) = 1134 mm²; steel needed 2/3 · 1134 + 100000 / (0.75 · 600) = 978, three #6 are 852
  const r = CB.checkCorbel({ bw: 400, d: 450.5, h: 500, Vu: 500, Nuc: 100, av: 100, fy: 600, mainBar: '#6', mainN: 3 });
  near(r.figures.Avf, 1134, 1, 'Avf'); near(r.figures.Asc, 978, 2, 'Asc'); ok(by(r, 'main-steel').status === 'fail' && by(r, 'friction-fy'), 'three #6 do not do, and the lower fy is told');
  const c = (o) => by(CB.checkCorbel(CB.cleanCorbel({ ...CB.CORBEL_DEFAULTS, bw: 400, h: 500, h1: 300, av: 100, Vu: 500, Nuc: 100, fc: 35, ...o })), 'shear-max').status;
  ok(c({ surface: 'hardened' }) === 'ok' && c({ surface: 'hardened', Vu: 1500, Nuc: 300 }) === 'fail', 'the greatest shear is checked against hardened concrete too'); ok(c({ lambda: 0.75 }) === 'note', 'lightweight still says that it is not');
});

await part('fillet weld sizes', () => {
  const m = new Md.Model(Md.starterState());
  const add = (o) => m.change('p', (tx) => tx.addMember({ type: 'plate', profile: 'PL10x80', position: 'middle', start: [0, 0, 0], end: [500, 0, 0], ...o }));
  const a = add({}), lap = add({ start: [0, 0, 10], end: [500, 0, 10] }), tee = add({ profile: 'PL10x500', start: [250, 0, 5], end: [250, 0, 105] });
  const run = (w) => constructability(m.state, { ...build(m.state), welds: [{ kind: 'fillet', ...w }] }, {}).filter((p) => p.msg?.vars?.which);
  ok(run({ member: a, size: 10, between: [a, lap] }).some((p) => p.msg.vars.which === 'max'), '10 mm along the edge of a 10 mm plate that lies on another: over 8.4');
  ok(!run({ member: a, size: 10, between: [a, tee] }).length, 'where a plate stands on another there is no largest size');
  const s = run({ stair: 's7', size: 3, between: [a, tee] });
  ok(s.length === 1 && s[0].about.some((q) => q.kind === 'stair' && q.id === 's7'), "a stair's weld names the stair", s[0]?.about);
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
