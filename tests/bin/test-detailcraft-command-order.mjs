#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-command-order.mjs: the two orders of the commands, Classic and By workflow (command-order.js, command-order-ui.js, input-detailcraft.js, workspace-detailcraft.js).
 * Every button, report tab and command is in both orders, so a new one that is left out fails here by its name; who never chose has the page exactly as it comes; the switch there and back on a
 * small stand-in for the page; a toolbar the person arranged, an add-on's button, and a changed ribbon stay; the program really uses it, at each place that has to. No browser.
 *   node bin/test-detailcraft-command-order.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f.split('?')[0])).href + (f.includes('?') ? '?' + f.split('?')[1] : ''));
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ': ' + extra : '')); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' / want ' + JSON.stringify(b));
/** Two lists with the same things, whatever their order: what is missing and what is too much, by name. */
const same = (got, want, m) => eq([want.filter((x) => !got.includes(x)), got.filter((x) => !want.includes(x)), got.length], [[], [], want.length], m + ' (left out, not there, how many)');
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, String(e.stack).slice(0, 500)); } };

const O = await load('command-order.js'), I = await load('input-detailcraft.js');
// the page: ui.inc
const inc = read('ui.inc'), cut = (from, to) => { const i = inc.indexOf(from), j = inc.indexOf(to, i); ok(i >= 0 && j > i, 'found in ui.inc: ' + from); return inc.slice(i, j); };
const perGroup = (text) => Object.fromEntries([...text.matchAll(/^    '(\w+)' => \[[\s\S]*?^    \]\],/gm)].map((g) => [g[1], [...g[0].matchAll(/^        \['([\w:-]+)'/gm)].map((x) => x[1])]));
const ROWS = perGroup(cut('$__tools = [', '\n];')), MORE = perGroup(cut('$__groupMore = [', '\n];')), TABS = [...inc.matchAll(/ data-tab="([\w-]+)"/g)].map((x) => x[1]);

await part('the toolbar and the report tabs', () => {
  ok(Object.values(ROWS).flat().length > 20 && Object.values(MORE).flat().length > 15 && TABS.length > 15, 'the page was read');
  same(Object.keys(O.TOOLBAR), Object.keys(ROWS), 'the groups');
  for (const g of Object.keys(ROWS)) { same(O.TOOLBAR[g].row, ROWS[g], 'the row of ' + g); same(O.TOOLBAR[g].more || [], MORE[g] || [], 'the More menu of ' + g); }
  same(O.REPORTS, TABS, 'the report tabs');
});

const idsIn = (t) => t.panels.flatMap((p) => [...p.items, ...(p.more || [])]).flatMap((x) => (typeof x === 'string' ? [x] : x.split || [x.id]));
await part('the ribbons', () => {
  const all = I.COMMANDS.map((c) => c.id), strings = JSON.parse(read('lang/en.json'));
  const need = I.COMMANDS.filter((c) => !c.keyOnly).map((c) => c.id), classic = {};
  for (const which of ['classic', 'work', 'classic']) {
    I.setOrder(which);
    for (const s of ['drafting', 'steel']) {
      const st = I.STYLES[s], ids = st.tabs.flatMap(idsIn), menus = [...st.menus.flatMap((m) => m.items), ...st.quick];
      eq(need.filter((id) => !ids.includes(id) && !menus.includes(id)), [], `${s}, ${which}: no command is left out`);
      eq(ids.filter((id) => !all.includes(id)), [], `${s}, ${which}: every command is a real one`);
      for (const t of st.tabs) { ok(t.panels.every((p) => p), `${s}, ${which}: every group was found`); ok(strings[t.label] && t.panels.every((p) => strings[p.label]), `${s}, ${which}: the names`); ok(new Set(idsIn(t)).size === idsIn(t).length, `${s}, ${which}, ${t.label}: nothing twice in a tab`); }
      const now = JSON.stringify(st.tabs); if (which === 'classic') { ok((classic[s] ??= now) === now, s + ': classic again, as it was'); } else ok(now !== classic[s], s + ': another order');
    }
  }
  eq([I.STYLES.steel, I.STYLES.drafting].map((s) => s.tabs.map((t) => t.label.slice(8))), [['modeling', 'detailing', 'edit', 'drawings', 'fabrication', 'view'], ['home', 'view', 'output']], 'classic is what these ribbons had');
  eq(I.STYLES.steel.tabs[0].panels[1].items, ['place.beam', { id: 'place.column', size: 'sm' }, { id: 'place.brace', size: 'sm' }, { id: 'place.plate', size: 'sm' }], 'and its first group too');
  // what a changed layout calls a tab and a group: the place, as before, in classic; the same name for the same group by workflow, and no two alike
  const names = () => ['drafting', 'steel'].flatMap((s) => { const st = I.STYLES[s]; return st.tabs.flatMap((t, ti) => t.panels.map((p, pi) => [s + ' ' + I.ribbonId(st, ti, pi), t.label + ' ' + p.label, s + ' ' + ti + '-' + pi])); });
  const was = names(); ok(was.every(([id, , place]) => id === place), 'classic: the place'); I.setOrder('work'); const now = names(), by = new Map(now.map(([id, what]) => [id, what]));
  ok(by.size === now.length && was.every(([id, what]) => by.get(id) === what), 'by workflow: the same names'); eq(I.ribbonId(I.STYLES.steel, 0), 'home', 'Home has its own');
  eq(I.ribbonId({ id: 'my-1', tabs: I.STYLES.steel.tabs }, 2, 1), '2-1', 'a ribbon of their own: the place'); I.setOrder('classic');
});

await part('the toolbox of the layouts', () => {
  // the list is read as text: its module needs the shell's own ones
  const src = read('workspace-detailcraft.js'), from = src.indexOf('const TOOLBOX = ['), rows = [...src.slice(from, src.indexOf('\n];', from)).matchAll(/^  \['(\w+)', *\[(.*)\]\],$/gm)];
  const list = rows.map(([, g, tools]) => [g, [...tools.matchAll(/'([\w.-]+)'/g)].map((m) => m[1])]), box = () => O.toolboxInOrder(list), flat = () => box().flatMap(([g, l]) => l.map((id) => g + ' ' + id)), all = I.COMMANDS.map((c) => c.id);
  const was = flat(), groups = box().map(([g]) => g); eq([groups.length, was.length > 40], [6, true], 'the list was read'); O.setNow('work'); same(flat(), was, 'the same tools in the same groups'); eq(box().map(([g]) => g), ['file', 'place', 'connect', 'edit', 'output', 'view'], 'by workflow');
  ok(box()[1][1].indexOf('place.column') < box()[1][1].indexOf('place.beam'), 'columns first'); O.setNow('classic'); eq(flat(), was, 'classic again'); eq(groups.slice(0, 3), ['file', 'edit', 'view'], 'as it was');
  eq(Object.entries(O.TOOLBAR).flatMap(([g, t]) => [...t.row, ...(t.more || [])].map((a) => g + '.' + a.replace('tool:', ''))).filter((id) => !all.includes(id)), [], 'every button has its command');
});

await part('inOrder', () => { eq(O.inOrder(['x', 'b', 'y', 'a', 'c'], ['a', 'b', 'gone', 'c']), ['x', 'a', 'y', 'b', 'c'], 'what is not named keeps its place'); eq(O.inOrder([], ['a']), [], 'nothing'); });

// ---- the page's side, on a small stand-in ----
let redrawn = 0;   // how often something came to the toolbar for the shell to draw its ribbon again
class El {
  constructor(tag, data = {}, kids = []) { this.tag = tag; this.dataset = data; this.children = []; this.parent = null; this.moves = 0; this.append(...kids); this.moves = 0; }
  append(...kids) { this.moves++; for (const k of kids) { if (k.tag === 'comment') redrawn++; k.remove(); k.parent = this; this.children.push(k); } }
  remove() { if (this.parent) { const l = this.parent.children; l.splice(l.indexOf(this), 1); this.parent = null; } }
  all() { return this.children.flatMap((c) => [c, ...c.all()]); }
  closest() { for (let e = this; e; e = e.parent) if (e.tag === 'group') return e; return null; }
  querySelector(s) { const m = /^\.dc-tool-row > \[data-act="([\w:-]+)"\]$/.exec(s); return this.all().find((e) => (m ? e.dataset.act === m[1] && e.parent.tag === 'dc-tool-row' : e.tag === s.slice(1))) || null; }
}
const button = (act) => new El('button', { act });
function page() {
  const group = (g) => new El('group', {}, [new El('label'), new El('dc-tool-row', {}, [...ROWS[g].map(button), ...(g === 'edit' ? [new El('details', {}, [new El('dc-menu-list', {}, ['cut', 'copy', 'paste'].map(button))])] : MORE[g] ? [new El('details', {}, [new El('dc-menu-list', {}, MORE[g].map(button))])] : [])])]);
  const tools = new El('dc-tools', {}, [...['file', 'edit', 'place', 'connect', 'output'].map(group), new El('input')]), tabs = new El('dc-tabs', {}, TABS.map((tab) => new El('button', { tab })));
  const root = new El('main', {}, [tools, tabs]), key = (e) => e.dataset.act || e.dataset.tab || e.tag;
  return { root, tools, tabs, look: () => root.all().map(key), acts: (i) => tools.children[i].children[1].children.map(key), moves: () => root.all().reduce((n, e) => n + e.moves, 0) };
}
const store = new Map(), heard = {}; let wrote = 0;
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem(k, v) { wrote++; store.set(k, String(v)); } };
globalThis.document = { createComment: () => new El('comment'), addEventListener: (t, f) => { heard[t] = f; } };
globalThis.window = { addEventListener: (t, f) => { heard[t] = f; } };
const { mountCommandOrder } = await load('command-order-ui.js'), later = () => new Promise((r) => setTimeout(r, 5));

await part('who never chose', async () => {
  for (const [kept, want] of [[null, 'classic'], ['{}', 'classic'], ['not JSON', 'classic'], ['null', 'classic'], ['{"order":"other"}', 'classic'], ['{"order":"classic"}', 'classic'], ['{"order":"work"}', 'work']]) {
    if (kept === null) store.clear(); else store.set('detailcraft.settings', kept);
    eq((await load('command-order.js?' + Math.random())).order(), want, 'kept: ' + kept);
  }
  store.clear(); wrote = 0;
  const p = page(), was = p.look(); mountCommandOrder({ root: p.root, changed() { ok(false, 'nothing changed'); } });
  eq(p.look(), was, 'the page as it comes'); eq([p.moves(), wrote], [0, 0], 'nothing was touched or kept');
});

await part('there and back', async () => {
  const p = page(), was = p.look(); let told = 0; const show = mountCommandOrder({ root: p.root, changed: () => told++ });
  const styles = structuredClone(I.STYLES); store.set(I.STORE, '{"style":"steel","tab":2}');
  const ui = window.ccInput = { styles, state: { tab: 2 }, current: () => ({ ...styles[ui.id], builtin: true }), id: 'steel' };
  show('work');
  eq(p.tools.children.slice(0, 5).map((g) => g.children[1].children[0].dataset.act), ['new', 'tool:select', 'baseplate', 'undo', 'drawings'], 'the groups'); eq(p.tools.children[5].tag, 'input', 'the file box stays');
  eq(p.acts(1), [...O.TOOLBAR.place.row, 'details'], 'Place, and More is still the last'); eq(p.tabs.children.map((b) => b.dataset.tab), O.REPORTS, 'the report tabs'); same(p.look(), was, 'the same buttons');
  eq([ui.state.tab, JSON.parse(store.get(I.STORE))], [3, { style: 'steel', tab: 3 }], 'still on Edit, which is one further'); eq([told, redrawn], [1, 1], 'told once, and the shell draws its ribbon again once'); show('work'); eq(told, 1, 'the same order again: nothing');
  ok(!p.look().includes('comment'), 'no trace left');
  p.tools.children[1].children[1].append(button('addon')); show('classic'); eq(p.look().filter((k) => k !== 'addon'), was, 'classic again, as it was'); eq(p.acts(2).at(-1), 'addon', "an add-on's button keeps its place"); eq(ui.state.tab, 2, 'and the tab');
  ui.state.tab = 6; show('work'); eq(ui.state.tab, 7, 'the Add-ons tab, after the others'); ui.state.tab = 0; show('classic'); eq(ui.state.tab, 0, 'from Home to the first');
  // the shell's reset puts back the order of the start; this one comes after it
  show('work'); const good = p.look(), upset = () => { const g = p.tools.children[1]; g.remove(); p.tools.append(g); ok(p.look().join() !== good.join(), 'out of order'); };
  for (const reset of ['[data-tb-order-reset]', '[data-layout-reset]', '[data-settings-reset]', '.shell-arrange-bar [data-a="reset"]', '[data-tb-menu]']) { upset(); heard.click({ target: { closest: (s) => s.split(', ').includes(reset) } }); await later(); eq(p.look(), good, 'put right after ' + reset); }
  upset(); const bad = p.look(); heard.click({ target: { closest: () => null } }); heard.storage({ key: 'other' }); await later(); eq(p.look(), bad, 'another click, another key: nothing'); heard.storage({ key: 'cc-layout-reset' }); await later(); eq(p.look(), good, 'put right after a reset asked in another window'); show('classic');
});

await part("a menu style of a person's own", () => {
  const p = page(), show = mountCommandOrder({ root: p.root, changed() {} }), styles = structuredClone(I.STYLES), names = (s) => s.tabs.map((t) => t.label.slice(8));
  const ui = window.ccInput = { styles, state: { tab: 2, custom: [] }, current() { const c = ui.state.custom[0]; return { ...structuredClone(styles[c.base] || {}), ...c, builtin: false }; } };
  ui.state.custom = [{ id: 'my-1', base: 'steel', keys: { 'place.beam': ['Q'] } }]; eq(I.tabsFrom(ui.current(), ui.state.custom), 'steel', 'only keys: the tabs of the style under it');
  show('work'); eq([names(ui.current())[ui.state.tab], ui.state.tab], ['edit', 3], 'they follow, still on Edit'); eq(I.ribbonId(ui.current(), 0, undefined, 'steel'), 'home', 'Home has its own name there too'); show('classic'); eq([names(ui.current())[0], ui.state.tab], ['modeling', 2], 'and back');
  ui.state.custom = [{ id: 'my-2', base: 'steel', tabs: structuredClone(I.STYLES.steel.tabs) }]; const was = JSON.stringify(ui.current().tabs); eq(I.tabsFrom(ui.current(), ui.state.custom), null, 'tabs of its own');
  show('work'); eq([JSON.stringify(ui.current().tabs) === was, ui.state.tab], [true, 2], 'they stay, and the person too'); show('classic'); eq(I.tabsFrom(styles.drafting), 'drafting', 'a built-in one: itself'); delete window.ccInput;
});

await part('a toolbar the person arranged', () => {
  store.set('cc-app-settings:detailcraft', '{"order":{"groups":[],"rows":{}}}');
  const p = page(), show = mountCommandOrder({ root: p.root, changed() {} }), row = p.acts(2); show('work');
  eq(p.acts(2), row, 'stays as it is'); eq(p.tools.children[2].all().find((e) => e.tag === 'dc-menu-list').children.map((b) => b.dataset.act), O.TOOLBAR.place.more, 'its More menu follows'); eq(p.tabs.children[1].dataset.tab, O.REPORTS[1], 'the report tabs follow'); show('classic'); store.clear();
});

await part('the setting', () => {
  const set = read('settings.inc'), main = read('detailcraft.js');
  eq([...set.matchAll(/name="dcOrder" value="(\w+)"/g)].map((m) => m[1]), ['classic', 'work'], 'two choices'); ok(main.includes("order: 'classic'"), 'classic is the start');
  for (const l of ['en', 'es-MX', 'es-ES']) { const w = JSON.parse(read('lang/' + l + '.json')); eq(['set.order.legend', 'set.order.classic', 'set.order.work', 'set.order.hint', 'app.set.order.classic', 'app.set.order.work'].filter((k) => !w[k]), [], 'the words in ' + l); }
});

await part('the program uses it', async () => {
  // who chose By workflow: the ribbons stand so from the start
  O.setNow('work'); eq([(await load('input-detailcraft.js?work')).STYLES.steel.tabs[0].label, I.STYLES.steel.tabs[0].label], ['input.m.home', 'input.m.modeling'], 'the ribbons at the start'); O.setNow('classic');
  // detailcraft.js and workspace-detailcraft.js need the whole page, so here they are read: each place that has to know the order
  const code = (f) => read(f).split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n').replace(/\s+/g, ' ').replace(/\/\*.*?\*\//g, ''), has = (text, piece, what) => ok(text.includes(piece), what, 'not there: ' + piece);
  const main = code('detailcraft.js'), ws = code('workspace-detailcraft.js'), body = (from, to) => { const i = main.indexOf(from), j = main.indexOf(to, i); ok(i >= 0 && j > i, 'found in detailcraft.js: ' + from); return main.slice(i, j); };
  const mount = main.indexOf('const showOrder = mountCommandOrder({ root, changed: () => ST.workspace?.refresh() });'), start = main.indexOf('async function start(root) {');
  ok(start >= 0 && mount > start && !/\bawait\b/.test(main.slice(start, mount)), 'mounted in start(), before it waits for anything'); has(main, 'out.order = cleanOrder(v.order);', 'the kept choice is read');
  has(body('function setSetting(', ' function '), "if (k === 'order') showOrder(v);", 'a choice shows at once'); has(body('function reloadSettings(', 'syncSettingsForm(); }'), 'showOrder(ST.settings.order);', 'a choice made in another window'); has(body("addEventListener('cc-settings-reset'", '});'), 'showOrder(ST.settings.order);', 'the reset of the settings');
  has(main, "else if (t.name === 'dcOrder') setSetting('order', cleanOrder(t.value)", 'the two choices of the settings'); has(main, 'input[name="dcOrder"]\').forEach((r) => { r.checked = r.value === ST.settings.order; })', 'the settings say which one it is');
  has(ws, 'const box = toolboxInOrder(TOOLBOX)', 'the toolbox of the layouts'); has(ws, 'ribbon, ribbonKey: order,', 'their ribbon is drawn again'); has(ws, 'from = tabsFrom(style, I.state?.custom), name = (ti, pi) => sid + \'-\' + ribbonId(style, ti, pi, from);', 'the names of its tabs and groups'); has(ws, 'tab: name(ti),', 'a tab'); has(ws, 'id: name(ti, pi),', 'a group');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
