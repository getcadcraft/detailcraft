/* SPDX-License-Identifier: Apache-2.0 */
/**
 * block-layout-ui.js — "Your own layout" of the title block in Settings › DetailCraft (settings.inc): its rows and cells to fill in, with a
 * preview. The rules are in block-layout.js. Rows that cannot be a title block stay in the form, with a message, and are not kept: the
 * drawings go on with the rows from before.
 *
 *   mountBlockLayout({ dlg, settings: () → the settings, office: () → the office's and the model's fields with the logo, model: () → its name,
 *     labels: () → the office's field labels, set(blockRows), paint(canvas, sheet), print(text) }) → { refresh() }
 *     dlg       the Settings dialog
 *     set       keeps the layouts, then calls refresh()
 *     refresh   the settings or the office's words changed: the form and the preview follow
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { localDay } from './local-date.js';
import { paperOf } from './paper.js';
import { withStrip } from './sideblock.js';
import { officeWords } from './office.js';
import { LOW, CELLS, MAX_ROWS, ROOM, KEYS, kindsOf, kindName, wordsOf, cellWords, labelChoice, standardRows, cleanRows, refusal, missing, unprinted, heightOf, sampleBlock } from './block-layout.js';

export function mountBlockLayout({ dlg, settings, office, model, labels, set, paint, print }) {
  const box = dlg.querySelector('[data-block-layout]');
  if (!box) return { refresh() {} };
  const forms = Object.fromEntries(KEYS.map((key) => [key, { draft: null, past: [], kept: '' }]));   // draft: rows that cannot be kept yet; past: the steps back
  const button = (text, onclick, props = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-cc', onclick, ...props }, text);
  const icon = (name) => el('i', { className: 'bi bi-' + name, 'aria-hidden': 'true' });
  const which = el('select', { id: 'dc-set-layout-of', className: 'select-cc', onchange: () => { says(''); refresh(); } }, el('option', { value: 'ga' }, tr('set.layout.of.ga')), el('option', { value: 'shop' }, tr('set.layout.of.shop')));
  which.value = 'ga';
  const canvas = el('canvas', { className: 'dc-set-block', role: 'img', 'aria-label': tr('set.layout.preview') }), list = el('ol', { className: 'dc-set-rows' });
  const said = el('p', { className: 'shell-hint-text', role: 'status', 'aria-live': 'polite' }), used = el('p', { className: 'shell-hint-text' }), lacks = el('p', { className: 'shell-hint-text' });
  const more = button(tr('set.layout.row.add'), () => change((rows) => rows.push({ h: 8, cells: [{ k: 'blank', w: 100 }] }), () => nodes[now().length - 1]?.cells[0].k)), undo = button(tr('set.layout.undo'), back);
  const start = button(tr('set.layout.start'), () => keep(null));
  const known = el('datalist', { id: 'dc-set-layout-labels' });
  box.replaceChildren(el('div', { className: 'shell-row' }, el('label', { for: which.id }, tr('set.layout.of')), which), canvas, used, list, known, el('p', { className: 'shell-env-row' }, more, undo, start), said, lacks);

  const nodes = [];   // the rows on the page: made once each, then only filled in, so a box keeps the cursor while the form changes round it
  const says = (text) => { said.textContent = text; };
  const key = () => which.value + (withStrip(paperOf(settings().paper), settings().block).strip ? 'Side' : 'Corner');
  const now = () => forms[key()].draft || settings().blockRows?.[key()] || standardRows(key());
  const whyNot = (why) => tr('set.layout.not', { why: tr('set.layout.why.' + why[0], why[1]) });

  /** These rows from now on (null: the standard block's); those that cannot be a title block only in the form. */
  function put(rows) {
    const k = key(), why = rows && refusal(rows, k), { [k]: was, ...rest } = settings().blockRows || {};
    forms[k].draft = why ? rows : null;
    says(why ? whyNot(why) : '');
    if (why) { refresh(); return; }
    const next = rows ? { ...rest, [k]: cleanRows(rows, k) } : rest;
    forms[k].kept = JSON.stringify(next[k] || null);
    set(next);
  }
  function keep(rows) {
    const form = forms[key()];
    form.past.push(form.draft || settings().blockRows?.[key()] || null);
    put(rows);
  }
  function change(how, focus = null) {
    const rows = structuredClone(now());
    how(rows);
    keep(rows);
    focus?.()?.focus();
  }
  function back() {
    const { past } = forms[key()];
    if (past.length) put(past.pop());
    (past.length ? undo : more).focus();
  }

  /** A number box: what it refuses it says, and the number from before is back. */
  function number(i, aria, min, max, step, get, take) {
    const input = el('input', { type: 'number', className: 'field-cc', min: String(min), max: String(max), step: String(step), 'aria-label': aria, onchange: () => {
      const v = Number(input.value);
      if (input.value === '' || !(v >= min && v <= max)) { input.value = String(get(now()[i])); says(tr('set.layout.bad', { what: aria, min, max })); return; }
      change((rows) => take(rows[i], v));
    } });
    return input;
  }
  function cellNodes(i, j) {
    const at = { n: i + 1, m: j + 1 }, cell = (rows) => rows[i].cells[j];
    const k = el('select', { className: 'select-cc', 'aria-label': tr('set.layout.cell.k', at), onchange: () => change((rows) => { const c = cell(rows); rows[i].cells[j] = { k: k.value, w: c.w }; }, () => (wordsOf(k.value) ? s : null)) });
    const w = number(i, tr('set.layout.cell.w', at), 1, 100, 1, (r) => r.cells[j].w, (r, v) => { r.cells[j].w = Math.round(v) || 1; });
    const s = el('input', { type: 'text', className: 'field-cc dc-set-text', autocomplete: 'off', 'aria-label': tr('set.layout.cell.s', at), onchange: () => change((rows) => { const c = cell(rows); c.s = cellWords(c.k, s.value); }) });
    const label = el('input', { type: 'checkbox', 'aria-label': tr('set.layout.cell.label.n', at), onchange: () => change((rows) => { if (label.checked) delete cell(rows).label; else cell(rows).label = false; }) });
    const labeled = el('label', { className: 'shell-check' }, label, ' ' + tr('set.layout.cell.label'));
    const drop = button(icon('x-lg'), () => change((rows) => rows[i].cells.splice(j, 1), () => nodes[i].add), { title: tr('set.layout.cell.drop', at), 'aria-label': tr('set.layout.cell.drop', at) });
    return { k, w, s, label, labeled, drop, li: el('li', {}, k, el('span', { className: 'dc-set-share' }, w, ' ' + tr('set.layout.cell.parts')), labeled, drop, s) };
  }
  function rowNodes(i) {
    const at = { n: i + 1 }, cells = Array.from({ length: CELLS }, (_, j) => cellNodes(i, j)), h = number(i, tr('set.layout.row.h', at), LOW, ROOM.gaSide, 0.5, (r) => r.h, (r, v) => { r.h = Math.round(v * 10) / 10; });
    const act = (name, text, how, focus) => button(icon(name), () => change(how, focus), { title: text, 'aria-label': text });
    const move = (by) => (rows) => rows.splice(i + by, 0, ...rows.splice(i, 1));
    const up = act('arrow-up', tr('set.layout.row.up', at), move(-1), () => nodes[i - 1].h), down = act('arrow-down', tr('set.layout.row.down', at), move(1), () => nodes[i + 1].h);
    const drop = act('trash', tr('set.layout.row.drop', at), (rows) => rows.splice(i, 1), () => nodes[Math.min(i, now().length - 1)].h);
    const add = button(tr('set.layout.cell.add'), () => change((rows) => { const { cells: list } = rows[i]; list.push({ k: 'blank', w: Math.max(1, Math.round(list.reduce((a, c) => a + c.w, 0) / list.length)) }); }, () => nodes[i].cells[now()[i].cells.length - 1].k));
    const li = el('li', {}, el('p', { className: 'dc-set-rowhead' }, el('strong', {}, tr('set.layout.row', at)), el('span', { className: 'dc-set-share' }, h, ' mm'), up, down, drop, add), el('ul', {}, cells.map((c) => c.li)));
    return { li, h, up, down, drop, add, cells };
  }

  const value = (input, v) => { if (input.value !== v) input.value = v; };
  function refresh() {
    box.hidden = settings().blockLayout !== 'own';
    if (box.hidden || !dlg.open) return;   // it is filled in when the dialog opens: until then there may be no model
    const k = key(), form = forms[k], kept = JSON.stringify(settings().blockRows?.[k] || null);
    if (form.kept && form.kept !== kept) Object.assign(form, { draft: null, past: [] });   // changed elsewhere: another tab, a set-up file
    form.kept = kept;
    const rows = now(), why = refusal(rows, k), kinds = kindsOf(k);
    while (nodes.length < rows.length) { nodes.push(rowNodes(nodes.length)); list.append(nodes[nodes.length - 1].li); }
    nodes.forEach((n, i) => {
      const r = rows[i];
      n.li.hidden = !r;
      if (!r) return;
      value(n.h, String(r.h));
      n.up.disabled = i === 0; n.down.disabled = i === rows.length - 1; n.drop.disabled = rows.length === 1; n.add.disabled = r.cells.length === CELLS;
      n.cells.forEach((q, j) => {
        const c = r.cells[j];
        q.li.hidden = !c;
        if (!c) return;
        if (q.of !== k) { q.of = k; q.k.replaceChildren(...kinds.map((x) => el('option', { value: x }, kindName(x)))); }
        value(q.k, c.k); value(q.w, String(c.w)); value(q.s, c.s || '');
        q.s.hidden = !wordsOf(c.k); q.s.maxLength = wordsOf(c.k) || 80;
        if (c.k === 'field') q.s.setAttribute('list', known.id); else q.s.removeAttribute('list');
        q.labeled.hidden = !labelChoice(c.k); q.label.checked = c.label !== false;
        q.drop.disabled = r.cells.length === 1;
      });
    });
    more.disabled = rows.length >= MAX_ROWS; undo.disabled = !form.past.length; start.disabled = !form.draft && kept === 'null';
    known.replaceChildren(...labels().map((s) => el('option', { value: s })));
    used.textContent = tr('set.layout.used', { sum: heightOf(rows), room: ROOM[k] });
    const fields = officeWords(office()), gone = missing(rows, k).map(kindName), left = unprinted(rows, fields.job);
    lacks.textContent = [gone.length ? tr('set.layout.missing', { list: gone.join(', ') }) : '', left.length ? tr('set.layout.fields', { list: left.join('; ') }) : ''].filter(Boolean).join(' ');
    if (!why) shown = sampleBlock(k, { ...fields, layout: { [k]: rows } }, paperOf(settings().paper), { model: model(), date: localDay() });   // rows that do not fit: the picture stays as it was
    draw();
  }
  let shown = null;
  function draw() {
    if (!shown || !dlg.open || box.hidden) return;
    canvas.style.width = shown.w < 100 ? '13rem' : '100%'; canvas.style.aspectRatio = shown.w + ' / ' + shown.h;
    paint(canvas, shown);
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(draw).observe(canvas);   // its tab of the dialog was opened, or the dialog got wider

  function forget() { for (const form of Object.values(forms)) Object.assign(form, { draft: null, past: [] }); says(''); }
  dlg.addEventListener('close', () => { if (Object.values(forms).some((f) => f.draft)) print(tr('set.layout.dropped')); forget(); });
  dlg.addEventListener('cc-settings-reset', () => { forget(); refresh(); });
  refresh();
  return { refresh };
}
