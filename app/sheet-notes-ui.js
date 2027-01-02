/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-notes-ui.js — writing, moving and removing the notes of the sheet shown (sheet-notes.js), in the bar under it beside
 * the dimensions (drawings-ui.js adjuster).
 *
 *   noteTool({ canvas, bar, sheet, orphans, record, commit, paint, sync, dimsOff }) → {
 *     down(p, event), move(p), up(), key(event)   true when the event was for a note
 *     highlight()                                 what drawList marks, or null
 *     sync() → { busy, idle }                     the bar's controls; busy = what it says while a note is being written or is
 *                                                 picked, idle = what it says when nothing is picked (else null)
 *     clear(), stop()                             forget everything; stop writing and let the picked note go
 *   }
 *   sheet() → the sheet shown; orphans() → the set's notes no sheet carries; record(id) → the note as the model keeps it;
 *   commit(label, fn) → one undo step, then the set is made again; dimsOff() → the dimension tools let go
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { MAX_TEXT, freeSpot, viewPrint } from './sheet-notes.js';

const REACH = 3;   // paper mm: a click this near a point of the steel takes it

export function noteTool({ canvas, bar, sheet, orphans, record, commit, paint, sync, dimsOff }) {
  let sel = null, adding = null, drag = null, say = '';   // adding: null, or { point: snap | null } while a note is being written
  let put = '';   // the words the box was filled with: only words typed over them are saved, never over a change from elsewhere
  const button = (name) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', ['data-note-' + name]: true, hidden: true });
  const add = button('add'), keep = button('keep'), remove = button('remove');
  const input = el('input', { type: 'text', className: 'dc-input dc-note-text', maxLength: MAX_TEXT, 'aria-label': tr('dwg.notes.field'), placeholder: tr('dwg.notes.field'), 'data-note-text': true, hidden: true });
  const lost = el('span', { className: 'dc-dimbar-conns', 'data-note-lost': true, hidden: true });
  bar.append(add, input, keep, remove, lost);

  const can = () => { const s = sheet(); return !!s?.adjust?.area && s.kind !== 'field'; };
  const notes = () => sheet()?.adjust?.notes || [];
  const snaps = () => sheet()?.adjust?.snaps || [];
  const current = () => (sel ? notes().find((n) => n.id === sel) : null);
  const at = ([x, y]) => { const [w, h] = sheet().adjust.area; return [x / w, y / h]; };
  const refresh = () => { paint(); sync(); };
  const fill = (words) => { input.value = put = words; };
  const spot = (text) => freeSpot(sheet().items, sheet().adjust.area, text);   // a note placed without a click
  const nearest = (p) => { let best = null, d = REACH; for (const s of snaps()) { const e = Math.hypot(s.p[0] - p[0], s.p[1] - p[1]); if (e < d) { d = e; best = s; } } return best; };
  const hit = (p) => [...notes()].reverse().find(({ box: b }) => p[0] >= b.x0 - 1 && p[0] <= b.x1 + 1 && p[1] >= b.y0 - 1 && p[1] <= b.y1 + 1);

  /** Changes the note with this id (part: the fields that change); no `text` in it keeps its words. */
  function change(label, id, part) { const was = record(id); if (was) commit(tr(label), (tx) => { tx.setSheetNote({ ...was, ...part }); }); }
  /** The words typed for the picked note, not yet saved. */
  function flush() {
    const text = input.value.replace(/\s+/g, ' ').trim();
    if (!adding && current() && text && text !== put) { put = text; change('dwg.notes.undo.text', sel, { text }); }
  }
  function place(pos) {
    const text = input.value.trim(), s = sheet();
    if (!text) { say = tr('dwg.notes.add.empty'); sync(); input.focus(); return; }
    const to = adding.point ? { view: adding.point.view, m: adding.point.m, on: s.of?.[0], v: viewPrint(snaps(), adding.point.view) } : undefined;
    adding = null; say = '';
    commit(tr('dwg.notes.undo.add'), (tx) => { sel = tx.setSheetNote({ sheet: s.id, text, at: at(pos), of: s.of, like: s.like, to }); });
  }
  const moveBy = (n, dx, dy) => change('dwg.notes.undo.move', n.id, { at: at([n.pos[0] + dx, n.pos[1] + dy]) });
  function drop() { const n = current(); if (!n) return; commit(tr('dwg.notes.undo.remove'), (tx) => { sel = null; tx.setSheetNote({ id: n.id, text: '' }); }); }
  function stop() { adding = null; sel = null; drag = null; say = ''; }

  add.addEventListener('click', () => {
    const was = adding;
    flush(); dimsOff(); stop();
    if (!was) { adding = { point: null }; fill(''); }
    refresh();
    if (adding) input.focus(); else canvas.focus();
  });
  remove.addEventListener('click', () => { drop(); canvas.focus(); });
  keep.addEventListener('click', () => { change('dwg.notes.undo.arrow', sel, { to: undefined }); canvas.focus(); });
  input.addEventListener('change', flush);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (adding) place(spot(input.value)); else flush();
      if (!adding) canvas.focus();
    } else if (e.key === 'Escape') {   // the dialog stays open
      e.preventDefault(); e.stopPropagation();
      if (adding) stop(); else fill(current()?.text || '');
      canvas.focus(); refresh();
    }
  });

  return {
    stop,
    clear() { stop(); fill(''); },
    down(p, e) {
      if (adding) {
        const near = !adding.point && nearest(p);
        if (near) { adding.point = near; say = ''; refresh(); input.focus(); } else place(p);
        if (adding) e.preventDefault();   // still writing: the click does not take the box's focus
        return true;
      }
      flush();
      const n = hit(p);
      if (!n) { sel = null; return false; }
      dimsOff();
      sel = n.id; fill(n.text); drag = { p, n, d: [0, 0] };
      canvas.setPointerCapture(e.pointerId); canvas.focus(); refresh();
      return true;
    },
    move(p) {
      if (!drag) return false;
      drag.d = [p[0] - drag.p[0], p[1] - drag.p[1]];
      paint();
      return true;
    },
    up() {
      if (!drag) return false;
      const { n, d } = drag;
      drag = null;
      if (Math.hypot(d[0], d[1]) >= 0.5) moveBy(n, d[0], d[1]); else paint();
      return true;
    },
    key(e) {
      if (adding) {
        if (e.key !== 'Escape') return false;
        e.preventDefault(); e.stopPropagation(); stop(); refresh(); return true;
      }
      const n = current();
      if (!n) return false;
      const step = e.shiftKey ? 5 : 1, way = { ArrowUp: [0, step], ArrowDown: [0, -step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] }[e.key];
      if (way) moveBy(n, way[0], way[1]);
      else if (e.key === 'Delete' || e.key === 'Backspace') drop();
      else if (e.key === 'Escape') { sel = null; refresh(); }
      else return false;
      e.preventDefault(); e.stopPropagation();
      return true;
    },
    highlight() {
      if (adding) return { dots: adding.point ? [] : snaps().map((s) => s.p), marks: adding.point ? [adding.point.p] : [] };
      const n = current();
      return n ? { box: n.box, dx: drag?.d[0] || 0, dy: drag?.d[1] || 0 } : null;
    },
    sync() {
      const on = can();
      if (!on) stop();
      if (sel && !current()) sel = null;
      const n = current(), away = on ? orphans() : [], adrift = notes().filter((x) => x.adrift).length;
      add.hidden = !on; add.textContent = tr(adding ? 'dwg.notes.cancel' : 'dwg.notes.add'); add.setAttribute('aria-pressed', adding ? 'true' : 'false');
      input.hidden = !adding && !n;
      if (n && (document.activeElement !== input || input.value === put)) fill(n.text);
      remove.hidden = !n; remove.textContent = tr('dwg.notes.remove');
      keep.hidden = !n?.adrift; keep.textContent = tr('dwg.notes.keep');
      lost.hidden = !away.length;
      lost.replaceChildren(...away.slice(0, 3).map((o) => {
        const b = el('button', { type: 'button', className: 'btn-line btn-sm-dc', title: tr('dwg.notes.lost.title') }, tr('dwg.notes.lost', { text: o.text.length > 32 ? o.text.slice(0, 31) + '…' : o.text }));
        b.addEventListener('click', () => { const s = sheet(); dimsOff(); adding = null; sel = o.id; change('dwg.notes.undo.here', o.id, { sheet: s.id, of: s.of, like: s.like, to: undefined, at: at(spot(o.text)) }); canvas.focus(); });
        return b;
      }));
      const busy = say || (adding ? tr(adding.point ? 'dwg.notes.add.second' : snaps().length ? 'dwg.notes.add.first' : 'dwg.notes.add.plain') : n ? tr(n.adrift ? 'dwg.notes.adrift' : 'dwg.notes.sel') : null);
      return { busy, idle: away.length ? tr('dwg.notes.lost.n', { n: away.length }) : adrift ? tr('dwg.notes.adrift.n', { n: adrift }) : null };
    },
  };
}
