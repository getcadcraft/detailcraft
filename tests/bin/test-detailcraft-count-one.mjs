#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-count-one.mjs — a count of one reads as one: "1 problem", "1 connection (j3)", "1 hole Ø22 in B1", "1 part", and
 * "a fillet of 8 mm" instead of "a 8 mm fillet"; every other count reads as it did, in every language. DOM-free, light.
 *   node bin/test-detailcraft-count-one.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8'), lang = (l) => JSON.parse(read('lang/' + l + '.json'));
const I = await load('i18n.js'), t = I.t;
I.init({ strings: lang('en') });
const Md = await load('model.js'), { build } = await load('build.js'), C = await load('constructability.js'), { markParts } = await load('marks.js'), Dw = await load('drawings.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (got, want, m) => ok(got === want, `${m}: "${got}"${got === want ? '' : ` is not "${want}"`}`);

// 1. Problems, from the check itself: beams on end plates with a weld under the least size of Table J2.4
const frame = (beams, params) => {
  const m = new Md.Model(Md.starterState('T'));
  for (let i = 0; i < beams; i++) {
    const y = i * 5000, col = m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'W10x49', start: [0, y, 0], end: [0, y, 4000] }));
    const beam = m.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, y, 3800], end: [6000, y, 3800] }));
    m.change('j', (tx) => tx.addConnection({ type: 'endplate', beam, end: 'start', column: col, params }));
  }
  return C.constructability(m.state, build(m.state));
};
const said = (list, code) => list.filter((p) => p.code === 'cons.' + code).map((p) => t(p.msg.key, p.msg.vars));
const one = said(frame(1, { weld: 2 }), 'weld'), two = said(frame(2, { weld: 2 }), 'weld');
ok(one.length === 1 && /^1 connection \(\w+\): the 2 mm fillet weld on /.test(one[0]), 'one connection with a weld too small: ' + one[0]);
ok(two.length === 1 && /^2 connections \(\w+, \w+\): the 2 mm fillet weld on /.test(two[0]), 'two of them: ' + two[0]);
const reach = frame(1, { gauge: 10, weld: 4 }).filter((p) => p.code === 'cons.access')[0].msg;
ok(reach.vars.n > 1 && t(reach.key, reach.vars).includes(`: ${reach.vars.n} bolts cannot be tightened from the `), 'bolts a wrench cannot reach: ' + t(reach.key, reach.vars));
ok(t(reach.key, { ...reach.vars, n: 1 }).includes(': 1 bolt cannot be tightened from the '), 'one of them: ' + t(reach.key, { ...reach.vars, n: 1 }));

// 2. the notes of an assembly drawing: a beam with one hole, and with two
const holes = (n) => {
  const m = new Md.Model(Md.starterState('T'));
  m.change('a', (tx) => { const id = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 0], end: [3000, 0, 0] }); for (let i = 0; i < n; i++) tx.addHole(id, { face: 'web', x: 500 + 100 * i, y: 0, d: 22 }); });
  const b = build(m.state), k = markParts(b);
  return Dw.drawingSet(m.state, b, k, { date: '2026-12-30', paper: 'A3' }).sheets.filter((s) => s.id.startsWith('assembly:')).flatMap((s) => s.items).filter((i) => i.k === 'text' && /\bholes? Ø/.test(i.s)).map((i) => i.s);
};
const h1 = holes(1), h2 = holes(2);
ok(h1.length === 1 && /^1 hole Ø22 in \w+\.$/.test(h1[0]), 'the drawing of a beam with one hole: ' + h1.join(' | '));
ok(h2.length === 1 && /^2 holes Ø22 in \w+\.$/.test(h2[0]), 'and with two: ' + h2.join(' | '));

// 3. the status line: what is selected on the Concrete tab, what is in the model, what was saved
const rc = (bars, n) => t('rc.ref', { name: 'Concrete column 1', bars, n });
eq(rc(26, 1), 'Concrete column 1: 26 bars, 1 problem.', 'a column with one problem');
eq(rc(26, 0), 'Concrete column 1: 26 bars, 0 problems.', 'with none');
eq(rc(39, 2), 'Concrete column 1: 39 bars, 2 problems.', 'with two');
const bar = (p, b) => t('app.bar.counts', { parts: t('app.count.parts', { n: p }), bolts: t('app.count.bolts', { n: b }), steel: '130.5' });
eq(bar(1, 0), '1 part · 0 bolts · steel 130.5 kg', 'the first member of a new model');
eq(bar(2, 1), '2 parts · 1 bolt · steel 130.5 kg', 'two plates and one bolt');
eq(bar(25, 88), '25 parts · 88 bolts · steel 130.5 kg', 'a model as it always read');
eq(t('rc.sheets.saved', { n: 1 }), '1 reinforcement sheet saved as PDF.', 'This sheet');
eq(t('rc.sheets.saved', { n: 4 }), '4 reinforcement sheets saved as PDF.', 'All sheets');
const app = read('detailcraft.js'), call = (key) => (app.split('\n').find((l) => l.includes(`tr('${key}'`)) || '').split(`tr('${key}'`)[1] || '';
ok(/\bbars: it \?/.test(call('rc.ref')) && /\bn: it \? it\.checks\.filter/.test(call('rc.ref')) && !/\bfails:/.test(call('rc.ref')), 'the app counts the problems for the wording and gives the bars beside them');
ok(/parts: tr\('app\.count\.parts', \{ n: [^}]*parts\.length \}\), bolts: tr\('app\.count\.bolts', \{ n: [^}]*bolts\.length \}\)/.test(call('app.bar.counts')), 'and words parts and bolts each by its own count');

// 4. "a 8 mm": the article does not stand before a size
const sized = { 'cons.prob.weld': { n: 1, conns: 'j3', t: 12, limit: 5, which: 'max', size: 8 }, 'conn.warn.mo-wedge': { gap: 8 }, 'conn.warn.seat-flange': { g: 60, bf: 82 }, 'conn.warn.ca-weld-short': { l: 30, w: 8, min: 32 }, 'conn.warn.seat-stiff-bolts': { g: 60, t: 8 } };
for (const [k, v] of Object.entries(sized)) ok(!/\ba (8|11|18)/.test(t(k, v)) && !/[{}]/.test(t(k, v)), k + ': ' + t(k, v));

// 5. every language: one is said in the right number where the language has a word for it, and every text is whole
const KEYS = { 'rc.ref': { name: 'N', bars: 26 }, 'cons.prob.weld': { conns: 'j3', size: 8, t: 12, limit: 5, which: 'max' }, 'cons.prob.access': { conn: 'j3', side: 'head', part: 'm2', free: 10, need: 60 }, 'sheet.holes': { d: '22', mark: 'B1' }, 'rc.sheets.saved': {}, 'app.count.parts': {}, 'app.count.bolts': {}, 'app.bar.counts': { parts: 'P', bolts: 'B', steel: 'S' } };
const bad = [], locales = fs.readdirSync(path.join(APP, 'lang')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const l of locales) {
  const strings = lang(l); I.init({ locale: l, strings });
  for (const [k, v] of Object.entries(KEYS)) for (const n of [0, 1, 2, 5, 21, 100]) {
    const s = t(k, { ...v, n });
    if (s === k || /[{}]/.test(s) || !Object.values(v).every((x) => s.includes(String(x))) || (k !== 'app.bar.counts' && n !== 1 && !s.includes(String(n)))) bad.push(`${l} ${k} ${n}: ${s}`);
  }
}
ok(locales.length > 70 && !bad.length, `${locales.length} languages: no text loses a count, a name or a size ${bad.slice(0, 5).join(' | ')}`);
const reads = (l, want) => { I.init({ locale: l, strings: lang(l) }); for (const [k, v, s] of want) eq(t(k, v), s, l); };
const w1 = { n: 1, ...KEYS['cons.prob.weld'] }, p = (k, n) => t(k, { n });
reads('de', [['rc.ref', { name: 'N', bars: 26, n: 1 }, 'N: 26 Stäbe, 1 Problem.'], ['rc.ref', { name: 'N', bars: 26, n: 3 }, 'N: 26 Stäbe, 3 Probleme.'], ['sheet.holes', { n: 1, d: '22', mark: 'B1' }, '1 Bohrung Ø22 in B1.']]);
ok(t('cons.prob.weld', w1).startsWith('1 Anschluss (j3): ') && p('app.count.parts', 1) === '1 Bauteil' && p('app.count.bolts', 2) === '2 Schrauben', 'de: connection, part and bolts');
reads('es-ES', [['rc.ref', { name: 'N', bars: 26, n: 1 }, 'N: 26 barras, 1 problema.'], ['sheet.holes', { n: 1, d: '22', mark: 'B1' }, '1 agujero Ø22 en B1.'], ['rc.sheets.saved', { n: 1 }, '1 hoja de armado guardada en PDF.']]);
reads('es-MX', [['cons.prob.access', { n: 1, ...KEYS['cons.prob.access'] }, 'Conexión j3: 1 perno no se puede apretar desde el lado de head: m2 está a 10 mm del perno y un dado necesita 60 mm.']]);
reads('fr', [['rc.ref', { name: 'N', bars: 26, n: 1 }, 'N : 26 armatures, 1 problème.'], ['app.count.bolts', { n: 1 }, '1 boulon']]);
reads('pt-BR', [['rc.ref', { name: 'N', bars: 26, n: 0 }, 'N: 26 barras, 0 problemas.'], ['rc.ref', { name: 'N', bars: 26, n: 1 }, 'N: 26 barras, 1 problema.'], ['app.count.parts', { n: 0 }, '0 peças']]);
reads('ja', [['rc.ref', { name: 'N', bars: 26, n: 1 }, 'N: 鉄筋26本、問題1件。']]);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
