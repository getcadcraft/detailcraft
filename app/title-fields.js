/* SPDX-License-Identifier: Apache-2.0 */
/**
 * title-fields.js — a model's own title block fields: the job number, the client, or whatever the office names. They are kept in the
 * model file (state.titleFields, [{ label, value }]) and printed on that model's sheets, so one job's number never reaches another
 * job's drawings. The labels an office uses are kept in the browser and offered, empty, in its next model. No DOM, no imports.
 *
 *   cleanTitleFields(anything) → the well-formed fields that have a value, at most TITLE_FIELDS (a field may do without a label)
 *   cleanLabels(anything) → the labels an office uses, or null when it has none of its own yet
 *   titleRows(fields, labels) → the rows to fill in: the model's fields in their order, the office's other labels, an empty one
 *   withTitleField(fields, above, was, now) → the fields after one row was typed in: `was` became `now`, a new one goes under
 *                                             the nearest of the rows `above` it, if there is room; the others stay as they are
 *   withLabel(labels, was, now) → the office's labels after one was typed over
 *   blockFields(office, fields) → the office's fields (office.js) and the model's in the one list the drawings take
 */
export const TITLE_FIELDS = 6, LABEL_LENGTH = 24, VALUE_LENGTH = 60;

// control and direction marks become spaces, as the office standard reads a value
export const fieldText = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n).trim();
const labelText = (v) => fieldText(String(v ?? '').replace(/[\s:]+$/, ''), LABEL_LENGTH);   // the colon is printed with it
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** A field as it is kept, or null when it has no value. */
export function cleanTitleField(f) {
  const value = fieldText(f?.value, VALUE_LENGTH);
  return value ? { label: labelText(f.label), value } : null;
}
export const cleanTitleFields = (raw) => (Array.isArray(raw) ? raw : []).slice(0, 100).map(cleanTitleField).filter(Boolean).slice(0, TITLE_FIELDS);

export function cleanLabels(raw) {
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const s of raw.slice(0, 100).map(labelText)) if (s && !out.some((x) => same(x, s))) out.push(s);
  return out.slice(0, TITLE_FIELDS);
}

export function titleRows(fields, labels) {
  const rows = cleanTitleFields(fields), at = (s) => rows.findIndex((r) => r.label && same(r.label, s));
  labels.forEach((label, i) => { if (rows.length < TITLE_FIELDS && at(label) < 0) rows.splice(i ? at(labels[i - 1]) + 1 : 0, 0, { label, value: '' }); });
  if (rows.length < TITLE_FIELDS) rows.push({ label: '', value: '' });
  return rows;
}

export function withTitleField(fields, above, was, now) {
  const list = cleanTitleFields(fields), next = cleanTitleField(now);
  // the row's field, by its label when someone else has changed its value since it was shown
  const find = (f) => { const i = f?.value ? list.findIndex((x) => x.label === f.label && x.value === f.value) : -1; return i < 0 && f?.value && f.label ? list.findIndex((x) => same(x.label, f.label)) : i; };
  const at = find(was);
  if (at >= 0) list.splice(at, 1, ...(next ? [next] : []));
  else if (next && list.length < TITLE_FIELDS) list.splice(above.reduce((k, f) => Math.max(k, find(f) + 1), 0), 0, next);
  return cleanTitleFields(list);
}

export function withLabel(labels, was, now) {
  const list = [...labels], from = labelText(was), to = labelText(now), at = from ? list.findIndex((s) => same(s, from)) : -1;
  if (at >= 0) list.splice(at, 1, to); else list.push(to);
  return cleanLabels(list);
}

/** The key says whose field it is: job1, job2 … are the model's (office.js officeWords). */
export const blockFields = (office, fields) => [...(office || []), ...cleanTitleFields(fields).map((f, i) => ({ key: 'job' + (i + 1), ...f }))];
