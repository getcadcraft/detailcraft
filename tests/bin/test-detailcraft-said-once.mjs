#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-said-once.mjs — in Problems and in the notes of a drawing a name stands once ("End plate: a hole …", "Corbel 1: 2 of its
 * checks fail"), for every kind of connection, a stair, and members with and without a name of their own; and a count of one reads as one
 * ("1 hole Ø22 in each p1", "1 bar is fewer than the 2 needed"), in every language. DOM-free, light.
 *   node bin/test-detailcraft-said-once.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const lang = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const I = await load('i18n.js'), t = I.t, en = lang('en');
I.init({ strings: en });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { drawingSet } = await load('drawings.js');
const { dcProblems } = await load('problems-detailcraft.js'), SS = await load('steelstair/steelstair.js');
const R = await load('rc-detail.js'), K = await load('corbel.js'), D = await load('dapped.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (got, want, m) => ok(got === want, `${m}: "${got}"${got === want ? '' : ` is not "${want}"`}`);
const twice = (s) => /(?:^|: )(.{3,}?) \1(?=[ :])/i.exec(s)?.[1];   // "End plate End plate: …", "… column 1: Corbel Corbel 1: …"
ok(twice('End plate End plate: a hole') === 'End plate' && twice('Concrete column 1: Corbel Corbel 1: 1 of') === 'Corbel' && !twice('Base plate: a plate'), 'what counts as a name said twice');

// ---- Problems: the plates of every kind of connection, each made with a size or a hole that does not fit
const joint = (type, params) => {
  const m = new Md.Model(Md.starterState('T'));
  const mem = (kind, profile, start, end) => m.change('m', (tx) => tx.addMember({ type: kind, profile, start, end }));
  const two = (z) => ({ a: mem('beam', 'W16x26', [-3000, 0, z], [0, 0, 3000]), aEnd: 'end', b: mem('beam', 'W16x26', [0, 0, 3000], [3000, 0, z]), bEnd: 'start' });
  const column = () => mem('column', 'W10x49', [0, 0, 0], [0, 0, 4000]);
  const ends = type === 'splice' ? two(3000) : type === 'mitre' ? two(2000) : type === 'baseplate' ? { column: column() }
    : type === 'gusset' ? { support: column(), brace: mem('brace', 'L4x4x3/8', [0, 0, 200], [3000, 0, 3000]), end: 'start' }
      : { column: column(), beam: mem('beam', 'W16x26', [0, 0, 3800], [6000, 0, 3800]), end: 'start' };
  m.change('j', (tx) => tx.addConnection({ type, ...ends, params }));
  return dcProblems(build(m.state), m.state, { strings: en });
};
for (const [type, params, ...parts] of [
  ['endplate', { width: 45 }, 'End plate'], ['sheartab', { width: 28 }, 'Shear tab'], ['clipangle', { hole: 88 }, 'Clip angle'],
  ['moment', { fpW: 37 }, 'Top flange plate', 'Bottom flange plate'], ['baseplate', { width: 100 }, 'Base plate'],
  ['splice', { hole: 88 }, 'Top flange splice plate', 'Bottom flange splice plate', 'Web splice plate'], ['gusset', { hole: 88 }, 'Gusset plate'], ['mitre', { mWidth: 6.25 }, 'Miter end plate'],
]) {
  const list = joint(type, params), two = list.filter((p) => twice(p.text));
  ok(!two.length, `${type}: no name twice: ${two.map((p) => p.text.slice(0, 70)).join(' | ')}`);
  for (const part of parts) {
    const own = list.filter((p) => p.text.startsWith(part + ': a hole made by its connection or stair '));
    ok(own.length >= 1 && own.every((p) => p.code === 'build.err.hole-steel-own' && p.msg.vars.part === part), `${type}: "${part}: a hole …", with the code an accepted problem is kept by (${own.length})`);
  }
}
{ // a stair on a stringer too shallow for its holes
  const m = new Md.Model(Md.starterState('S'));
  m.change('s', (tx) => tx.addStair({ ...SS.defaults(), stringer: 'PL10x150', fix: 'bolt' }));
  const said = build(m.state).problems.map((q) => q.text).filter((s) => /a hole made by/.test(s));
  ok(said.some((s) => s.startsWith('Stringer, left: a hole ')) && said.some((s) => s.startsWith('Stringer, right: a hole ')) && !said.some(twice), 'a stair: each stringer named once: ' + [...new Set(said.map((s) => s.slice(0, 40)))].join(' | '));
}

// ---- and members: what it is, then a name of its own; once when the name says what it is; no space before the colon without a name
for (const [name, called] of [['Beam 12', 'Beam 12'], ['B7', 'Beam B7'], ['', 'Beam'], ['Beamer', 'Beam Beamer']]) {
  const m = new Md.Model(Md.starterState('T'));
  const id = m.change('a', (tx) => { const q = tx.addMember({ type: 'beam', profile: 'W16x26', name, start: [0, 0, 0], end: [4000, 0, 0] }); tx.addHole(q, { face: 'web', x: 1000, y: 5000, d: 22 }); tx.addHole(q, { face: 'top', x: 2000, y: 40, d: 22 }); tx.addCut(q, { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 1000 }); return q; });
  const off = build(m.state).problems.filter((q) => q.ref === id).map((q) => q.text);
  m.change('p', (tx) => tx.updateMember(id, { profile: 'L6x4x1/2' }));
  const face = build(m.state).problems.filter((q) => q.ref === id).map((q) => q.text);
  for (const [list, what] of [[off, 'a hole is not wholly on the steel'], [off, 'a cope does not fit'], [face, 'a hole is on a face that L6x4x1/2 does not have']]) ok(list.some((s) => s.startsWith(`${called}: ${what}`)), `a beam named "${name}", ${called}: ${what} (${list.map((s) => s.slice(0, 45)).join(' | ')})`);
}

// ---- concrete: a corbel and a dapped end by their names, a rule that asks for one bar
const column = { id: 'c1', kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, w: 600, d: 400, cover: 40, long: { bar: '#8', nw: 3, nd: 3 }, ties: { bar: '#3', hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 } };
const beam = { id: 'b1', kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000], w: 400, h: 700, cover: 40 };
const rc = (elements, more = {}) => R.rcProblems(R.rcBuild({ rc: R.cleanRc({ settings: {}, elements }), ...more }));
const placed = (names, loads) => rc([column, beam], {
  corbels: [K.cleanCorbel({ ...K.CORBEL_DEFAULTS, id: 'cb1', name: names[0], ...loads, host: { el: 'c1', face: 0, z: 2000 } })],
  dappedEnds: [D.cleanDapped({ ...D.dappedDefaults('si'), id: 'de1', name: names[1], Vu: 2000, host: { el: 'b1', end: 'start' } })],
}).filter((p) => /corbel-check|dap-check/.test(p.code));
const names = [t('corbel.default-name', { n: 1 }), t('dapped.default-name', { n: 1 })];
{
  const one = placed(names, { Vu: 400 }), two = placed(names, { Vu: 400, h: 300 }), own = placed(['CB-4', 'D2'], { Vu: 400 });
  const by = (list, code) => list.find((p) => p.code === code)?.text;
  eq(by(one, 'rc.corbel-check'), 'Concrete column 1: Corbel 1: 1 of its checks fails. Open the Corbels tab.', 'a new corbel with one failed check');
  eq(by(two, 'rc.corbel-check'), 'Concrete column 1: Corbel 1: 2 of its checks fail. Open the Corbels tab.', 'with two');
  eq(by(own, 'rc.corbel-check'), 'Concrete column 1: CB-4: 1 of its checks fails. Open the Corbels tab.', 'a corbel with a name of its own');
  const dap = by(one, 'rc.dap-check') || '', dapOwn = by(own, 'rc.dap-check') || '';
  ok(/^Concrete beam 1: Dapped end 1: \d+ of its checks fails?\. Open the Dapped ends tab\.$/.test(dap) && !/: D2 D2|end D2/.test(dapOwn) && /: D2: \d/.test(dapOwn), `a dapped end: ${dap} | ${dapOwn}`);
  ok(one[0]?.msg.vars.n === 1 && one[0].msg.vars.name === 'Corbel 1', 'the number and the name an accepted problem is compared by are as they were');
}
const few = (more, code) => rc([{ ...beam, ...more }]).find((p) => p.code === code)?.text;
eq(few({ top: { bar: '#5', n: 3, s: 100, rule: { k: 'nAt', n: 1 } } }, 'rc.setout-beam-few'), 'Concrete beam 1: Top bars: 1 bar is fewer than the 2 needed; the typed number of bars is kept', 'one top bar asked for');
eq(few({ stir: { rule: { k: 'fixed', n: 1 } } }, 'rc.setout-few'), 'Concrete beam 1: between the end zones: 1 bar is fewer than the 2 needed; the typed spacing is used instead', 'one stirrup asked for');
eq(t('rc.chk.setout-few', { role: 'Ties', zone: '', n: 2, min: 4 }), 'Ties: 2 bars is fewer than the 4 needed; the typed spacing is used instead', 'two: as it read');

// ---- the notes of an assembly drawing: a plate on a beam, with one hole and with two
const notes = (n) => {
  const m = new Md.Model(Md.starterState('T'));
  m.change('a', (tx) => { const on = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 0], end: [3000, 0, 0] }), q = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [1500, 60, -100], end: [1500, 60, 100], attach: on }); for (let i = 0; i < n; i++) tx.addHole(q, { face: 'plate', x: 60 + 60 * i, y: 0, d: 22 }); });
  const b = build(m.state);
  return drawingSet(m.state, b, markParts(b), { date: '2026-12-31', paper: 'A3' }).sheets.filter((s) => s.id.startsWith('assembly:')).flatMap((s) => s.items).filter((i) => i.k === 'text' && /\bholes? Ø.* in each /.test(i.s)).map((i) => i.s);
};
const n1 = notes(1), n2 = notes(2);
ok(n1.length === 1 && /^1 hole Ø22 in each \w+\.$/.test(n1[0]), 'the drawing of a plate with one hole: ' + n1.join(' | '));
ok(n2.length === 1 && /^2 holes Ø22 in each \w+\.$/.test(n2[0]), 'and with two: ' + n2.join(' | '));
eq(t('shopdwg.points.more', { n: 1 }), '1 more point: see the NC or DXF file.', 'one point past the table of a shop drawing');
eq(t('shopdwg.points.more', { n: 7 }), '7 more points: see the NC or DXF file.', 'and seven');

// ---- every language: whole texts, the count and the names in each, and no name said twice
const KEYS = { 'sheet.holes.each': { d: '22', mark: 'B1' }, 'shopdwg.points.more': {}, 'rc.chk.dap-check': { name: 'NAME 7' }, 'rc.chk.corbel-check': { name: 'NAME 7' }, 'rc.chk.setout-few': { role: '', zone: 'ZONE', min: 77 }, 'rc.chk.setout-beam-few': { role: 'ROLE', min: 77 } };
const bad = [], before = [], locales = fs.readdirSync(path.join(APP, 'lang')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const l of locales) {
  const strings = lang(l); I.init({ locale: l, strings });
  for (const [k, v] of Object.entries(KEYS)) {
    if (!strings[k]) continue;   // not in this language yet: the page shows the English text
    for (const n of [1, 2, 5, 21, 100]) { const s = t(k, { ...v, n }); if (s === k || /[{}]/.test(s) || !Object.values(v).every((x) => s.includes(String(x))) || (n !== 1 && !s.includes(String(n)))) bad.push(`${l} ${k} ${n}: ${s}`); }
    if (/(dap|corbel)-check$/.test(k) && !t(k, { ...v, n: 2 }).startsWith('NAME 7')) before.push(l);
  }
}
ok(locales.length > 70 && !bad.length, `${locales.length} languages: no text loses a count, a name or a size ${bad.slice(0, 5).join(' | ')}`);
ok(!before.length, 'the name of a corbel and of a dapped end stands first in every language, with no word before it: ' + [...new Set(before)].join(' '));
const reads = (l, want) => { I.init({ locale: l, strings: lang(l) }); for (const [k, v, s] of want) eq(t(k, v), s, l); };
const h = { n: 1, d: '22', mark: 'p3' }, asked = { role: 'R', min: 2, n: 1 };
reads('de', [['sheet.holes.each', h, '1 Bohrung Ø22 in jeder p3.'], ['sheet.holes.each', { ...h, n: 2 }, '2 Bohrungen Ø22 in jeder p3.'], ['rc.chk.setout-beam-few', asked, 'R: 1 Stab ist weniger als die nötigen 2; die eingegebene Stabanzahl bleibt erhalten']]);
reads('es-ES', [['sheet.holes.each', h, '1 agujero Ø22 en cada p3.'], ['rc.chk.corbel-check', { name: 'Ménsula 1', n: 1 }, 'Ménsula 1: 1 de sus comprobaciones no cumple. Abra la pestaña Ménsulas.']]);
reads('es-MX', [['sheet.holes.each', h, '1 agujero Ø22 en cada p3.'], ['rc.chk.dap-check', { name: 'Extremo rebajado 1', n: 3 }, 'Extremo rebajado 1: 3 de sus verificaciones no cumplen. Abra la pestaña Extremos rebajados.']]);
reads('fr', [['sheet.holes.each', h, '1 trou Ø22 dans chaque p3.'], ['shopdwg.points.more', { n: 1 }, '1 autre point : voir le fichier NC ou DXF.']]);
reads('ja', [['sheet.holes.each', h, 'p3 のそれぞれに孔 1個 (Ø22)。']]);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
