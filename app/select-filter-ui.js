/* SPDX-License-Identifier: Apache-2.0 */
/**
 * select-filter-ui.js — the Select by properties dialog (Edit › More), the page's side of select-filter.js (detailcraft#42).
 *
 * mountSelectFilter(ctx) is called once by start() → { openFilter() }. What the form holds stays for the next time it is opened.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { MEMBER_TYPES } from './model.js';
import { filterMembers, combine, MODES } from './select-filter.js';

export function mountSelectFilter(ctx) {
  const { ST, print, setTool, setSelection, selected, field, numIn, selectIn, ROW_START, root, restoreFocus, hiddenPhases, typeName, phaseName } = ctx;
  const forms = { filter: { match: 'all', types: [], profile: '', material: '', phase: '', mark: '', min: '', max: '', locked: '', connected: '', mode: 'replace' } };

  // ---- Select by properties ----
  function openFilter() {
    if (ST.tool !== 'select') setTool('select');
    ST.lastFocus = document.activeElement;
    const o = forms.filter, s = ST.model.state, count = el('p', { className: 'dc-note', dataset: { filterCount: '' }, 'aria-live': 'polite' });
    if (o.phase && !s.phases.some((p) => String(p.n) === o.phase)) o.phase = '';
    const text = (k, names) => {
      const i = el('input', { type: 'text', className: 'dc-input', id: 'dc-fl-' + k, value: o[k], maxLength: 400, autocomplete: 'off', spellcheck: false, dataset: { filter: k } });
      const lst = names && el('datalist', { id: 'dc-fl-' + k + '-l' }, ...names.map((n) => el('option', { value: n })));
      if (lst) i.setAttribute('list', lst.id);
      i.addEventListener('input', () => { o[k] = i.value; update(); });
      return el('span', {}, i, ...(lst ? [lst] : []));
    };
    const lengthBox = (k) => { const i = numIn(0, (v) => { o[k] = v; update(); }, { id: 'dc-fl-' + k, min: 0 }); i.value = o[k]; i.dataset.filter = k; i.addEventListener('change', (e) => { if (!i.value.trim()) { e.stopImmediatePropagation(); i.removeAttribute('aria-invalid'); o[k] = ''; update(); } }, true); return i; };
    const pick = (k, list) => { const x = selectIn(list, o[k], (v) => { o[k] = v; update(); }, { id: 'dc-fl-' + k }); x.dataset.filter = k; return x; };
    const either = [['', tr('filter.either')], ['yes', tr('filter.yes')], ['no', tr('filter.no')]];
    const types = el('span', { className: ROW_START }, ...MEMBER_TYPES.map((k) => {
      const c = el('input', { type: 'checkbox', checked: o.types.includes(k), dataset: { filterType: k } });
      c.addEventListener('change', () => { o.types = c.checked ? [...o.types, k] : o.types.filter((x) => x !== k); update(); });
      return el('label', {}, c, ' ', typeName(k));
    }));
    const used = (k) => [...new Set(s.members.map((m) => m[k]))].sort();
    const body = el('form', { className: 'dc-props dlg-body-cc', id: 'dc-fl-form' },
      ...field(tr('filter.match'), pick('match', [['all', tr('filter.match.all')], ['any', tr('filter.match.any')]])),
      el('span', { className: 'k' }, tr('filter.type')), types,
      ...field(tr('filter.profile'), text('profile', used('profile'))), ...field(tr('filter.material'), text('material', used('material'))),
      ...field(tr('filter.phase'), pick('phase', [['', tr('filter.either')], ...s.phases.map((p) => [String(p.n), phaseName(p.n)])])),
      ...field(tr('filter.mark'), text('mark')), ...field(tr('filter.min'), lengthBox('min')), ...field(tr('filter.max'), lengthBox('max')),
      ...field(tr('filter.locked'), pick('locked', either)), ...field(tr('filter.connected'), pick('connected', either)),
      ...field(tr('filter.mode'), pick('mode', MODES.map((k) => [k, tr('filter.mode.' + k)]))),
      el('p', { className: 'dc-note span' }, tr('filter.note')), count);
    const yes = el('button', { type: 'submit', className: 'btn-plot btn-sm-dc', dataset: { filterGo: '' } }, tr('filter.go'));
    yes.setAttribute('form', 'dc-fl-form');
    const dlg = el('dialog', { className: 'dc-dialog dc-ask', 'aria-labelledby': 'dc-fl-h', dataset: { filterDlg: '' } }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-fl-h' }, tr('filter.title')),
        el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('mitre.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      body, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => dlg.close() }, tr('mitre.dlg.cancel')), yes)));
    const yn = (v) => (v === '' ? undefined : v === 'yes');
    const find = () => (o.min !== '' && o.max !== '' && o.max < o.min ? 'range' : filterMembers(ST.model.state, { match: o.match, types: o.types, profile: o.profile, material: o.material, phases: o.phase ? [Number(o.phase)] : [], mark: o.mark, min: o.min, max: o.max, locked: yn(o.locked), connected: yn(o.connected) },
      { built: ST.built, marks: ST.marks, hidden: hiddenPhases, off: ST.hidden.off }));
    function update() { const got = find(); count.textContent = got === 'range' ? tr('filter.range') : got ? tr('filter.count', { n: got.length }) + (hiddenPhases.size && !o.phase ? ' ' + tr('phase.all.note') : '') + (ST.hidden.size ? ' ' + tr('app.hide.leftout') : '') : tr('filter.empty'); yes.disabled = !got || got === 'range'; }
    body.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const k of ['min', 'max']) { const i = body.querySelector('#dc-fl-' + k); i.dispatchEvent(new Event('change')); if (i.getAttribute('aria-invalid') === 'true') { i.focus(); return; } }
      const got = find();
      if (!got || got === 'range') return;
      dlg.close();
      if (!got.length) { print(tr('filter.none')); return; }
      setSelection(combine(selected(), got, o.mode));
      print(tr('filter.done', { n: got.length, total: selected().length }));
    });
    dlg.addEventListener('close', () => { dlg.remove(); restoreFocus(); });
    root.append(dlg);
    update();
    dlg.showModal();
    body.querySelector('select')?.focus();
  }

  return { openFilter };
}
