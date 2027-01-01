/* SPDX-License-Identifier: Apache-2.0 */
/**
 * profile-edit-ui.js — Select, Edit and Remove beside each of the model's own profiles, and the Custom profile form while it changes one.
 *
 *   mountProfileEdit({ ui, model, edit, print, renderDims, redraw, kept, keep, select, tools }) → { render, row, save }
 *     ui: the form's parts (detailcraft.js) · model(): the open model · edit(name, fn): one undo step, null when it was refused (and said)
 *     renderDims(): the size boxes of the shape chosen · redraw(): the panel the form is in · kept(p), keep(p, was): My profiles has p; puts p in it, in the place of was
 *     select(refs) · tools(): [[the settings of a placing tool, its defaults]], whose sections have to be in the model too
 *   render() follows the model, before the list is drawn; row(p) is the buttons of one profile; save(p) takes what the form holds and
 *   says whether it was changing a profile (false: it is a new one).
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { getProfile } from './profiles.js';
import { eachSection, profileKey, profileUsers, usersText } from './profile-edit.js';

export function mountProfileEdit({ ui, model, edit, print, renderDims, redraw, kept, keep, select, tools }) {
  let open = null, renamed = null, users = new Map();   // open: the profile in the form, { state, name, was }: the model it is of and its text when the form opened
  const go = ui.profileForm.querySelector('[type="submit"]'), goText = go.textContent;
  const cancel = el('button', { type: 'button', className: 'btn-line btn-sm-dc', hidden: true, dataset: { profileCancel: '' }, onclick: () => close() }, t('app.ask.cancel'));
  const note = el('p', { className: 'dc-note span', hidden: true, dataset: { profileNote: '' } });
  go.after(cancel);
  ui.profileForm.prepend(note);

  function show() {
    const u = open && users.get(profileKey(open.name));
    note.hidden = cancel.hidden = !open;
    note.textContent = !open ? '' : u ? t('app.profile.editing-used', { name: open.name, what: usersText(u) }) : t('app.profile.editing', { name: open.name });
    go.textContent = open ? t('app.profile.save') : goText;
    ui.pkind.disabled = !!u;
  }
  function close() {
    open = null;
    ui.pname.value = ''; ui.pkeep.checked = true;
    renderDims(); show();
  }
  function start(p) {
    open = { state: model().state, name: p.name, was: JSON.stringify(p) };
    ui.pname.value = p.name; ui.pkind.value = p.kind; ui.pkeep.checked = kept(p);
    renderDims(); show();
    const boxes = [...ui.pdims.querySelectorAll('[data-pdim]')];
    for (const i of boxes) i.value = String(p[i.dataset.pdim]);
    boxes[0]?.focus();
  }
  function save(p) {
    if (!open) return false;
    const was = open, old = JSON.parse(was.was);
    open = null; renamed = { from: profileKey(was.name), to: p.name.trim() };   // the redraw this edit brings is not somebody else's change
    const r = edit(t('app.undo.edit-profile', { name: was.name }), (tx) => tx.updateProfile(was.name, p) || { profile: old, same: true });
    renamed = null;
    if (!r) { open = was; return true; }
    const name = r.profile.name, mine = ui.pkeep.checked && !kept(r.profile), said = [];
    if (!r.same) said.push(r.users ? t('app.profile.changed-used', { name, what: usersText(r.users) }) : t('app.profile.changed', { name }));
    if (mine) said.push(t('app.mine.added', { name }));
    close();
    if (said.length && (!mine || keep(r.profile, old))) print(said.join(' '));   // when My profiles cannot take it, why it cannot has the last word
    if (mine) redraw();
    return true;
  }
  function render() {
    const s = model().state;
    users = profileUsers(s);
    for (const [rec, usual] of tools()) eachSection(rec, (r, k) => { if (renamed && profileKey(r[k]) === renamed.from) r[k] = renamed.to; if (!getProfile(r[k], s.profiles)) r[k] = usual[k]; });
    if (!open) return;
    if (open.state !== s) { close(); return; }   // another file, or a session joined
    const { name, was } = open;
    if (JSON.stringify(s.profiles.find((p) => profileKey(p.name) === profileKey(name))) === was) show(); else { close(); print(t('app.profile.stale', { name })); }
  }
  const button = (key, onclick, more = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick, ...more }, t(key));
  function row(p) {
    const u = users.get(profileKey(p.name)), name = p.name;
    return el('span', { className: 'dc-row start dc-own' },
      u ? button('app.profile.select', () => {
        const refs = [...u.members.map((id) => ({ kind: 'member', id })), ...u.stairs.map((id) => ({ kind: 'stair', id }))];
        if (refs.length) select(refs);
        print(t(refs.length ? 'app.profile.selected' : 'app.profile.in-plant', { name, what: usersText(u) }));
      }, { title: t('app.profile.used', { what: usersText(u) }) }) : '',
      button('plant.btn.edit', () => start(p)),
      button('app.mine.remove', () => { if (edit(t('app.undo.remove-profile', { name }), (tx) => tx.removeProfile(name)) !== null) print(t('app.profile.removed', { name })); }));
  }
  return { render, row, save };
}
