#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-ftin.mjs — lengths typed in feet and inches, or with a metric unit, in the number boxes (numtext.js).
 * The figures are worked by hand: 1 in = 25.4 mm, 1 ft = 304.8 mm.
 *   node bin/test-detailcraft-ftin.mjs [--build dev]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { readNum, lengthMm } = await load('numtext.js'), { calc } = await load('lencalc.js'), { parse } = await load('unit-table.js');
const { Model } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js');
const { shopSet } = await load('shop.js'), { writeNc1 } = await load('nc1.js'), { writeIfc } = await load('ifc.js'), { bendingSchedule } = await load('rebar.js');
const { mountFreeUi } = await load('free-ui.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);
const mm = (s, want) => { const r = readNum(s); ok(r.ok && Math.abs(r.value - want) < 1e-6, `${s} = ${JSON.stringify(r)}, not ${want}`); };
const refused = (s, code, pos) => { const r = readNum(s); ok(!r.ok && r.code === code && (pos === undefined || r.pos === pos), `${s} is refused (${code}${pos === undefined ? '' : ' at ' + pos}): ${JSON.stringify(r)}`); };

console.log('feet and inches');
mm("12'-6 1/2\"", 3822.7);          // 150.5 in
for (const s of ["12'-6\"", "12'6\"", "12'6", "12' 6\"", '12 ft 6 in', '12ft-6in', '12 feet 6 inches', '12 FT 6 IN', '12.5\'', '150"', "12'-6''"]) mm(s, 3810);
mm("2'", 609.6); mm('3/4"', 19.05); mm('6 in', 152.4); mm('6in.', 152.4); mm('.5"', 12.7); mm("1/2'", 152.4); mm("6/2'", 914.4); mm("0'-6\"", 152.4);
mm('3 ft 6 in', 1066.8); mm('6-1/2"', 165.1); mm("5'-6-1/2\"", 1689.1); mm("12'-0 1/16\"", 3659.1875);
console.log('marks as other programs paste them');
for (const s of ['12’-6”', '12′-6″', '12‘ 6“', '12´6″', '12’ 6']) mm(s, 3810);
console.log('metric units');
mm('450mm', 450); mm('45 cm', 450); mm('1.2 m', 1200); mm('1 1/2 m', 1500);
console.log('calculations over lengths');
mm("(24'-0\")/3", 2438.4); mm("12'-6\" + 300", 4110); mm("2*3'", 1828.8); mm("2*3ft", 1828.8); mm("12'-6\"/2", 1905); mm('1.2 m - 6"', 1047.6);
mm("24'-6\"", 7467.6); mm("24' - 6\"", 7162.8);   // no spaces: one length; spaces: a subtraction (23'-6")
mm("-1'-6\"", -457.2); mm("round(1'/100)*100", 300);   // the sign takes the whole length

console.log('what is not a length');
refused('abc', 'length'); refused('6"x', 'length'); refused("12'6'", 'length'); refused('5 ftx', 'length'); refused('5 min', 'length'); refused('12 6"', 'length');
refused("2'*3'", 'area'); refused("100/(2')", 'ratio'); refused("1/0'", 'divide'); refused("12'-", 'end'); refused("12'/0", 'divide');
refused('12 feet + abc', 'length', 10); refused("12' + abc", 'length', 6);   // the place is the one in the text as typed
eq([readNum('3 in 2 ft').text, readNum('12’ + 5 ft x').text, readNum('2 + ”').text], ['3 in 2 ft', '5 ft x', '”'], 'a refusal quotes the text as typed');
eq([lengthMm('12'), lengthMm(''), lengthMm('6 1/2'), lengthMm("'"), lengthMm('"'), lengthMm('12’-6”')], [null, null, null, null, null, 3810], 'a bare number is no length by itself');

console.log('text with no unit is read as before');
{
  // the reader as it was: the same calculator over plain numbers and fractions only
  const num = (x) => { const s = x.trim(), a = /^(?:(\d+)[- ])?(\d+)\/(\d+)$/.exec(s); if (/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(s)) return +s; return a && +a[3] > 0 ? +(a[1] || 0) + a[2] / a[3] : null; };
  const before = (s) => { const r = calc(s.trim(), (x) => { const v = num(x); return v === null ? null : { value: v, unit: false }; }); return r.ok ? { ok: true, value: r.value } : r; };
  for (const s of ['450', '-450', '.5', '12.', '1.5e-3', '6 1/2', '6-1/2', '1/2', '2*450', '4500/3', '(1200-2*25)/2', '2×450', '7÷2', '10−4', '10–4', 'round(7/2)', '', ' ', '1,5', '2+', '(3', '3)', '1/0', '4 5', 'x', 'foo(2)', '2 $', '12a', '()', '1..2']) eq(readNum(s), before(s), `"${s}"`);
}

console.log('the shared table of units reads the same lengths');
for (const s of ["12'6\"", "12' 6 1/2\"", "12'-6\"", '3 ft 6 in', '3/4"', '6-1/2"', "7'", '45 cm', '1.25 m']) { const r = parse(s, 'length'); ok(r.ok && Math.abs(r.value * 1000 - lengthMm(s)) < 1e-6, `${s}: ${lengthMm(s)} and ${r.value * 1000}`); }

console.log('a length typed in a panel');
{
  const m = new Model(), said = [], ST = { model: m, tool: 'bolt', curPhase: 1 };
  const free = mountFreeUi({ ST, opts: {}, print: (x) => said.push(x), edit: (l, f) => m.change(l, f), plateUi: { plane: () => ({ n: [0, 0, 1] }) } });
  ok(free.typePoints("10'-0\", 2' 6\", 3/4\"; 1000, 20 cm, 2*3\""), 'two bolts typed by their coordinates');
  eq(m.state.bolts?.map((b) => b.head), [[3048, 762, 19.05], [1000, 200, 152.4]], 'they are where they were typed, in millimeters');
  ok(!free.typePoints("10'x, 0, 0") && m.state.bolts.length === 2, 'a point that cannot be read places nothing');
}

console.log('the model keeps millimeters: the same file, marks, drawings, NC and IFC as typing the millimeters');
{
  const make = (v) => {
    const m = new Model();
    m.change('x', (tx) => {
      const c = tx.addMember({ type: 'column', profile: 'W10x49', start: [0, 0, 0], end: [0, 0, v("12'-0\"")] });
      const b = tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: [0, 0, v("10'")], end: [v("20'-6\""), 0, v("10'")] });
      tx.addHole(b, { face: 'web', x: v("3'"), y: 0, d: v('7/8"') });
      tx.addHole(c, { face: 'web', x: v('1.5 m'), y: 0, d: 22 });
    });
    const b = build(m.state), k = markParts(b), now = new Date(Date.UTC(2026, 0, 2));
    return { state: m.state, marks: [...k.partMark], draw: shopSet(b, k, { model: 'Test', date: '2026-01-02' }), nc: b.parts.map((p) => writeNc1(p, { order: 'T', mark: k.partMark.get(p.id), count: 1 })), ifc: writeIfc(m.state, b, Object.assign(k, { footingMark: new Map() }), bendingSchedule(b.footings), { now }) };
  };
  const hand = { "12'-0\"": 3657.6, "10'": 3048, "20'-6\"": 6248.4, "3'": 914.4, '7/8"': 22.225, '1.5 m': 1500 };
  const typed = make((s) => readNum(s).value), plain = make((s) => hand[s]);
  for (const k of ['state', 'marks', 'draw', 'nc', 'ifc']) { ok(JSON.stringify(plain[k]).length > 20, k + ' is there'); ok(JSON.stringify(typed[k]) === JSON.stringify(plain[k]), k + ' is the same'); }
  ok(!/['"]\s*-|\bft\b/.test(JSON.stringify(typed.state.members.map((x) => [x.start, x.end]))), 'no text of the typed length is stored');
}

console.log('a dimension figure in feet and inches is read back (dim-adjust.js: opening the connection it measures)');
{
  const Su = await load('sheet-units.js'), Da = await load('dim-adjust.js'), Dr = await load('dimrows.js');
  Su.setSheetUnits('ftin');
  for (const v of [19.05, 75, 100, 350, 304.8, 306, 3810, 4499.8]) ok(Math.abs(Su.lenValue(Su.lenText(v)) - v) <= 0.8, `${v} written ${Su.lenText(v)} reads back ${Su.lenValue(Su.lenText(v))}`);
  ok(Number.isNaN(Su.lenValue('b12')) && Number.isNaN(Su.lenValue('"')), 'other text is no figure');
  const figuresOf = (vals) => {
    const items = [], t = Da.tracker(items, []);
    const rows = Dr.spacings(vals).map((q) => q.label);
    t.begin('front', 'h', 0, 'c' + vals.join(','));
    for (const s of rows) items.push({ k: 'text', s, x: 0, y: 0, h: 2.2, align: 'center', rot: 0 });
    t.end();
    return { rows, figs: Da.applyEdits({ items, dims: [] }, t.groups).adjust.groups[0].figs };
  };
  const r = figuresOf([0, 75, 150, 225]);
  ok(r.rows.length === 1 && r.rows[0].includes('@') && r.rows[0].includes('"'), 'equal spaces are one figure: ' + r.rows);
  eq(Da.paramsFor({ pitch: 75, gauge: 100 }, r.figs), ['pitch'], 'a chain in feet and inches names the pitch');
  eq(Da.paramsFor({ pitch: 75, gauge: 100 }, [Su.lenValue(Su.lenText(100))]), ['gauge'], 'one figure, 3 15/16", names the gauge');
  Su.setSheetUnits('mm');
  eq(Da.paramsFor({ pitch: 75 }, figuresOf([0, 75, 150, 225]).figs), ['pitch'], 'and in millimeters as before');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
