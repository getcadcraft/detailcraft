#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-plural-count.mjs — the number shown is the number counted, in every language.
 *
 *   node bin/test-detailcraft-plural-count.mjs
 *
 * A language chooses the plural form "one" for more numbers than 1: Russian for 21 and 31, French and Hindi for 0,
 * Slovenian for 101. A form with the figure 1 typed in it then says 1 for each of them. So for every language file, every
 * text that counts, and every whole number from 0 to 130 (and 1000 and 1000000): the form shown holds the count, or it is
 * shown for that one number only ("=1", or a form the language keeps for a single number).
 * A text a language does not have is shown in English, by the rules of that language: those are read too.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init, t, choosePlural } = await load('i18n.js');

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

const read = (loc) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', loc + '.json'), 'utf8'));
const LOCALES = fs.readdirSync(path.join(APP, 'lang')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const NUMBERS = [...Array(131).keys(), 1000, 1000000];
const en = read('en');
// Texts that show their count by another name than {n}.
const NAMED = { 'clash.none': 'parts', 'clash.clean': 'parts' };
const last = (v) => (typeof v === 'string' ? v : v.other);
const countOf = (k) => '{' + (NAMED[k] || 'n') + '}';
const counts = Object.keys(en).filter((k) => !k.startsWith('@') && last(en[k]).includes(countOf(k)));

// every plural text of English shows its count, under {n} or a name this test knows
{
  const none = Object.keys(en).filter((k) => !k.startsWith('@') && typeof en[k] === 'object' && !counts.includes(k));
  ok(none.length === 0, 'every plural text shows a count this test can read', none.join(', '));
}

/** The forms of a text that are shown for more than one number and leave the count out: [[form, its numbers]]. */
function wrong(v, k, loc) {
  const at = new Map();
  for (const n of NUMBERS) {
    const s = typeof v === 'string' ? v : choosePlural(v, n, loc);
    if (!s.includes(countOf(k))) at.set(s, [...(at.get(s) || []), n]);
  }
  return [...at].filter(([, ns]) => ns.length > 1);
}

for (const loc of LOCALES) {
  const own = read(loc), bad = [];
  for (const k of counts) for (const [s, ns] of wrong(own[k] ?? en[k], k, loc)) bad.push(`${k}${k in own ? '' : ' (English, not translated yet)'} at ${ns.slice(0, 3).join(', ')}: "${s.slice(0, 90)}"`);
  ok(bad.length === 0, `${loc}: the number shown is the number counted`, `${bad.length} texts say another number or none; write {n} in that form, and words for exactly one under "=1". ${bad.slice(0, 4).join('; ')}`);
}

// what a person reads
const lang = (loc) => init({ locale: loc, strings: { ...en, ...read(loc) } });
{
  lang('ru');
  ok(t('what.members', { n: 21 }) === '21 элемент', 'Russian: 21 members', t('what.members', { n: 21 }));
  ok(t('frame.note.clipangle', { n: 21 }).startsWith('21 '), 'Russian, a text still in English: 21 beam ends', t('frame.note.clipangle', { n: 21 }));
  ok(t('sheet.weld.note', { n: 1, weld: 'W' }) === 'W.' && t('sheet.weld.note', { n: 21, weld: 'W' }).includes('21'), 'Russian: a weld at 1 place says no number, at 21 places says 21', t('sheet.weld.note', { n: 21, weld: 'W' }));
  lang('fr');
  ok(t('what.members', { n: 0 }) === '0 élément' && t('what.members', { n: 1 }) === '1 élément', 'French: 0 and 1 members', t('what.members', { n: 0 }));
  lang('lv');
  ok([10, 20, 30].every((n) => t('frame.note.locked', { n }).includes(String(n))), 'Latvian: 10, 20 and 30 locked nodes are not "none"', t('frame.note.locked', { n: 10 }));
  ok(!/\d/.test(t('frame.note.locked', { n: 0 })), 'Latvian: 0 locked nodes keeps its words', t('frame.note.locked', { n: 0 }));
  lang('hr');
  ok(t('frame.total.added', { n: 31 }).includes('31'), 'Croatian: a word for one is not said for 31', t('frame.total.added', { n: 31 }));
  lang('en');
  ok(t('filter.count', { n: 1 }) === '1 member matches.' && t('model.err.locked', { n: 1 }) === 'Not changed: it would change a locked part or connection. Unlock it first (Edit › More › Unlock).', 'English at 1 reads as before', t('filter.count', { n: 1 }));
}

// a clean clash check says how many parts it checked: the form follows the parts, not the 0 clashes
{
  class Node {
    constructor(tag) { Object.assign(this, { tag, dataset: {}, style: {}, childNodes: [], attributes: {}, textContent: '', classList: { add() {}, remove() {}, toggle() {} } }); }
    append(...a) { this.childNodes.push(...a); }
    setAttribute(k, v) { this.attributes[k] = v; }
    addEventListener(e, f) { this['on' + e] = f; }
    dispatchEvent() { return true; }
  }
  globalThis.document = { createElement: (tag) => new Node(tag), createTextNode: (s) => Object.assign(new Node('#text'), { textContent: s }), activeElement: null };
  const text = (n) => (typeof n === 'string' ? n : (n.textContent || '') + (n.childNodes || []).map(text).join(' '));
  const all = (n) => (typeof n === 'string' ? [] : [n, ...(n.childNodes || []).flatMap(all)]);
  const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { mountClash } = await load('clash-ui.js');
  const check = (loc, count) => {
    lang(loc);
    const model = new Md.Model(Md.starterState('Count'));
    model.change('set', (tx) => { for (let i = 0; i < count; i++) tx.addMember({ type: 'column', profile: 'W14x68', start: [i * 3000, 0, 0], end: [i * 3000, 0, 5000], rotation: 0 }); });
    const built = build(model.state), said = [];
    const ctx = { model, built, marks: Object.assign(Mk.markParts(built), { footingMark: Mk.markFootings(model.state.footings) }), clashTol: 1, hiddenPhases: new Set(), print: (s) => said.push(s), exists: () => true, setTool() {}, setSelection() {}, renderReport() {}, edit() {}, numIn: () => new Node('input') };
    const panel = mountClash(ctx).clashPanel, run = panel().flatMap(all).find((n) => n.dataset && 'clashRun' in n.dataset);
    (run.onclick || run.attributes.onclick)();
    return { said: said.join(' '), panel: panel().map(text).join(' '), checked: ctx.clashRes.checked, clashes: ctx.clashRes.clashes.length };
  };
  const holds = (s, n) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(s);
  for (const loc of ['en', 'fr', 'hi', 'ar', 'lv']) {
    const r = check(loc, 7);
    ok(r.clashes === 0 && r.checked === 7, `${loc}: 7 columns, no clash`, JSON.stringify(r));
    ok(holds(r.said.replace(/\d+(?= ?(ms|مللي))/g, ''), 7), `${loc}: the message says 7 were checked`, r.said);
    ok(holds(r.panel, 7), `${loc}: the panel says 7 were checked`, r.panel);
  }
  const r = check('ru', 21);
  ok(holds(r.said, 21) && holds(r.panel, 21), 'Russian: 21 were checked', r.said + ' | ' + r.panel);
  const one = check('en', 1);
  ok(/^No clashes: 1 part checked in \d+ ms\.$/.test(one.said) && one.panel.includes('No clashes among the 1 part checked.'), 'English: 1 part checked', one.said + ' | ' + one.panel);
  delete globalThis.document;
}

console.log(`  (${LOCALES.length} languages, ${counts.length} texts that count, ${NUMBERS.length} numbers)`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
