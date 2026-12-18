#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-lang.mjs — integrity of the app's and built-in add-ons' language files, DOM-free.
 *
 *   node bin/test-detailcraft-lang.mjs
 *
 * Every app/lang/<locale>.json and app/addons/<id>/lang/<locale>.json against its en.json:
 * JSON object, @locale matches the file name, @name present, no empty values, keys exist in en.json,
 * en plural objects stay plural objects with an `other` form, plural categories are CLDR names or =n,
 * and every string keeps the {fills} of English (non-n fills for every plural form except zero/two,
 * which in Arabic and Hebrew rightly leave out words such as the count or a name).
 * Missing translations are not failures (the 75 other locales are still being translated); they are counted.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const CATS = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); } };

function fills(v) {
  const out = new Set();
  const scan = (s) => { for (const m of String(s).matchAll(/\{\{|\}\}|\{([A-Za-z_][A-Za-z0-9_]*)\}/g)) if (m[1]) out.add(m[1]); };
  if (typeof v === 'string') scan(v);
  else if (v && typeof v === 'object') Object.values(v).forEach(scan);
  return out;
}
const minus = (a, b) => [...a].filter((x) => !b.has(x));

function checkSet(enFile, globDir, label) {
  const en = JSON.parse(fs.readFileSync(enFile, 'utf8'));
  const enKeys = Object.keys(en).filter((k) => !k.startsWith('@'));
  const files = fs.readdirSync(globDir).filter((f) => f.endsWith('.json') && f !== 'en.json').sort();
  ok(files.length > 0, `${label}: has locale files`);
  let missingTotal = 0;
  for (const file of files) {
    const loc = file.slice(0, -5);
    const where = `${label}/${loc}`;
    const bad = [];
    const expect = (c, msg) => { if (!c) bad.push(msg); };
    let d;
    try { d = JSON.parse(fs.readFileSync(path.join(globDir, file), 'utf8')); }
    catch (e) { ok(false, `${where}: valid JSON`, e.message); continue; }
    if (!d || typeof d !== 'object' || Array.isArray(d)) { ok(false, `${where}: is an object`); continue; }
    expect(d['@locale'] === loc, `@locale is ${JSON.stringify(d['@locale'])}`);
    expect(typeof d['@name'] === 'string' && d['@name'].trim().length > 0, '@name missing');
    for (const k of Object.keys(d)) if (!k.startsWith('@') && !(k in en)) expect(false, `unknown key ${k}`);
    let missing = 0;
    for (const k of enKeys) {
      if (!(k in d)) { missing++; continue; }
      const ev = en[k], lv = d[k];
      if (typeof lv === 'string') {
        expect(lv.trim().length > 0, `${k}: empty`);
        expect(typeof ev === 'string', `${k}: string where en.json has a plural object`);
        if (typeof ev === 'string') { const miss = minus(fills(ev), fills(lv)); expect(miss.length === 0, `${k}: loses fills {${miss.join('}, {')}}`); }
      } else if (lv && typeof lv === 'object' && !Array.isArray(lv)) {
        if (typeof ev === 'string') expect(fills(ev).has('n'), `${k}: plural where en.json has no {n}`);
        expect(Object.keys(lv).length > 0, `${k}: empty plural`);
        expect(typeof lv.other === 'string' && lv.other.trim().length > 0, `${k}: plural has no other form`);
        for (const [cat, form] of Object.entries(lv)) {
          expect(CATS.has(cat) || /^=-?\d+$/.test(cat), `${k}: bad plural category ${cat}`);
          expect(typeof form === 'string' && form.trim().length > 0, `${k}.${cat}: empty`);
          if (typeof form !== 'string' || cat === 'zero' || cat === 'two' || typeof ev !== 'object') continue;
          const src = typeof ev[cat] === 'string' ? ev[cat] : typeof ev.other === 'string' ? ev.other : null;
          if (src === null) continue;
          const miss = minus(new Set(minus(fills(src), new Set(['n']))), fills(form));
          expect(miss.length === 0, `${k}.${cat}: loses fills {${miss.join('}, {')}}`);
        }
      } else expect(false, `${k}: is neither a string nor a plural object`);
    }
    ok(bad.length === 0, `${where} matches en.json`, bad.slice(0, 6).join('; '));
    missingTotal += missing;
  }
  return { files: files.length, missingTotal };
}

const app = checkSet(path.join(APP, 'lang/en.json'), path.join(APP, 'lang'), 'app/lang');
ok(app.files >= 70, 'app/lang checks every locale file', String(app.files));
for (const id of fs.readdirSync(path.join(APP, 'addons')).sort()) {
  const dir = path.join(APP, 'addons', id, 'lang');
  if (!fs.existsSync(path.join(dir, 'en.json'))) continue;
  const r = checkSet(path.join(dir, 'en.json'), dir, `addon:${id}`);
  ok(r.files >= 70, `addon:${id} checks every locale file`, String(r.files));
}
console.log(`  (${app.files} app locales; missing app keys across them: ${app.missingTotal})`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
