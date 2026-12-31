/* SPDX-License-Identifier: Apache-2.0 */
/**
 * title-fields-ui.js — the Title block fields fold of the Model panel: a row per field, its label and its value (title-fields.js).
 * A value goes into the model, one undo step each; a label typed over is also the office's from then on, kept in this browser.
 *
 *   mountTitleFields({ after, model, edit, labels, setLabels }) → { render }
 *     after: the section it goes under · model(): the open model · edit(name, fn): detailcraft.js's one undo step
 *     labels(): the office's labels, or null when it has none of its own yet · setLabels(labels): keeps them
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { TITLE_FIELDS, LABEL_LENGTH, VALUE_LENGTH, cleanTitleField, titleRows, withTitleField, withLabel } from './title-fields.js';

export function mountTitleFields({ after, model, edit, labels, setLabels }) {
  const office = () => labels() || [t('page.left.tf.job'), t('page.left.tf.client'), t('page.left.tf.location')];
  let shown = [], of = null;   // the rows as they were last filled in, and the state they are of (a file opened or a session joined puts in a new one)
  // Ctrl+S and Ctrl+O do not leave the box: what is typed in it goes into the model first, so it is in the file that is saved
  const box = (i, part, max) => el('input', { type: 'text', className: 'dc-input', maxlength: String(max), autocomplete: 'off', onchange: () => typed(i, part), onblur: () => render(), onkeydown: (e) => { if ((e.ctrlKey || e.metaKey) && /^[so]$/i.test(e.key)) typed(i, part); } });
  const rows = Array.from({ length: TITLE_FIELDS }, (_, i) => {
    const label = box(i, 'label', LABEL_LENGTH), value = box(i, 'value', VALUE_LENGTH);
    label.placeholder = t('page.left.tf.label'); label.setAttribute('aria-label', t('page.left.tf.label.n', { n: i + 1 }));
    return { label, value, li: el('li', {}, label, value) };
  });
  after.after(el('details', { className: 'dc-sec dc-fold', dataset: { afId: 'titlefields' } }, el('summary', { className: 'dc-h' }, t('page.left.tf.title')),
    el('ul', { className: 'dc-tfields' }, rows.map((r) => r.li)), el('p', { className: 'dc-note' }, t('page.left.tf.note'))));

  function typed(i, part) {
    const was = shown[i], kept = cleanTitleField({ label: rows[i].label.value, value: rows[i].value.value }), now = kept || { label: cleanTitleField({ label: rows[i].label.value, value: '-' }).label, value: '' };
    if (part === 'label' && now.label !== was.label) setLabels(withLabel(office(), was.label, now.label));
    const above = shown.slice(0, i);
    shown[i] = now; fill(i);
    if ((was.value || now.value) && (was.value !== now.value || was.label !== now.label)) edit(t('app.undo.title-fields'), (tx) => tx.setTitleFields(withTitleField(model().state.titleFields, above, was, now)));
    render();
  }
  const fill = (i) => { for (const k of ['label', 'value']) if (rows[i][k].value !== shown[i][k]) rows[i][k].value = shown[i][k]; };
  /** The rows of the open model. While a box is half typed in they all stay as they are, so what is typed never lands on a field that someone else
   *  put in that row meanwhile; they are filled in again when it is left. Another model opened under it: at once. */
  function render() {
    const active = after.ownerDocument.activeElement, state = model().state;   // the panel's own document: it may be in the panels window
    if (of === state && rows.some((r, i) => shown[i] && ['label', 'value'].some((k) => r[k] === active && r[k].value !== shown[i][k]))) return;
    const next = titleRows(state.titleFields, office());
    rows.forEach((r, i) => {
      r.li.hidden = !next[i];
      const now = next[i] || { label: '', value: '' };
      for (const k of ['label', 'value']) if (r[k].value !== now[k]) r[k].value = now[k];
      r.value.setAttribute('aria-label', now.label || t('page.left.tf.value.n', { n: i + 1 }));
    });
    shown = next; of = state;
  }
  render();
  return { render };
}
