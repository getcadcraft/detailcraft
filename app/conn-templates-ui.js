/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-templates-ui.js — the "Templates" block of a connection's panel (0.14 MW.502): Save as template (in the project or in the
 * person's own list on this computer), Use a template (on this joint, or on every selected joint of its kind), and the file.
 * templateBlock(ctx, conns) gives the block for one connection or for several of one type; the rules are in conn-templates.js.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { templateFromConn, withTemplate, planUse, templateFileText, readTemplateFile, readLocal, writeLocal } from './conn-templates.js';

const storage = () => { try { return window.localStorage; } catch { return null; } };

export function mountConnTemplates(ctx) {
  const { ST, print, edit, field, textIn, selectIn, renderProps } = ctx;
  let report = null;   // { ids, lines } what the last use did: shown under the block until another is made

  const projectList = () => ST.model.state.connTemplates || [];
  const localList = () => { const s = storage(); return s ? readLocal(s) : []; };
  const jointName = (id) => {
    const c = ST.model.connection(id);
    if (!c) return id;
    const part = (mid) => { const m = ST.model.member(mid); return m ? m.profile + ' ' + (ST.marks.partMark.get(mid) || '') : '?'; };
    return c.beam ? part(c.beam) + ' / ' + part(c.column) : c.column ? part(c.column) : id;
  };

  function use(tpl, ids) {
    const plan = planUse(ST.model.state, tpl, ids);
    // refused (a template can hold a size that is no plate): nothing was set, and the reason stays on the status line
    if (plan.set.length && edit(tr('tpl.undo.use', { name: tpl.name }), (tx) => { for (const s of plan.set) tx.updateConnection(s.id, s.params); }) === null) return;
    const lines = [];
    for (const s of plan.set) for (const c of s.changes) lines.push(tr('tpl.changed', { joint: jointName(s.id), what: (ctx.label(c.key) || c.key).toLowerCase(), from: ctx.r1(c.from), to: ctx.r1(c.to), why: tr(c.why) }));
    for (const s of plan.skipped) lines.push(tr('tpl.skipped', { joint: jointName(s.id), why: tr('tpl.skip.' + s.reason) }));
    report = { ids, lines };
    print(tr('tpl.used', { name: tpl.name, n: plan.set.length, skipped: plan.skipped.length }));
    renderProps();
  }

  function templateBlock(conns) {
    const type = conns[0].type;
    const box = el('div', { className: 'dc-props dc-block', dataset: { templates: '' } }, el('p', { className: 'dc-sub' }, tr('tpl.sub')));
    // Use a template
    const all = [...projectList().map((x) => ({ ...x, src: 'project' })), ...localList().map((x) => ({ ...x, src: 'local' }))].filter((x) => x.type === type);
    const key = (x) => x.src + ':' + x.name;
    const sel = selectIn(all.length ? all.map((x) => [key(x), x.name + ' (' + tr('tpl.src.' + x.src) + ')']) : [['', tr('tpl.none')]], all.length ? key(all[0]) : '', () => {}, { id: 'dc-tpl-use' });
    sel.dataset.tplUse = '';
    const pick = () => all.find((x) => key(x) === sel.value);
    const ids = conns.map((c) => c.id);
    box.append(...field(tr('tpl.use'), sel));
    const useBtn = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tplApply: '' }, disabled: !all.length, onclick: () => { const x = pick(); if (x) use(x, ids); } }, tr('tpl.apply', { n: ids.length }));
    const delBtn = el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', disabled: !all.length, onclick: () => {
      const x = pick(); if (!x) return;
      if (x.src === 'project') edit(tr('tpl.undo.delete', { name: x.name }), (tx) => tx.removeTemplate(x.id));
      else { const s = storage(); if (s) writeLocal(s, localList().filter((y) => !(y.type === x.type && y.name === x.name))); renderProps(); }
      print(tr('tpl.deleted', { name: x.name }));
    } }, tr('tpl.delete'));
    // Save as template (one connection)
    const acts = el('div', { className: 'dc-actions' }, useBtn, delBtn);
    if (conns.length === 1) {
      const c = conns[0];
      const name = textIn('', () => {}, { max: 40, id: 'dc-tpl-name' });
      name.placeholder = tr('tpl.name-ph');
      name.dataset.tplName = '';
      const where = selectIn([['project', tr('tpl.src.project')], ['local', tr('tpl.src.local')]], 'project', () => {}, { id: 'dc-tpl-where' });
      where.dataset.tplWhere = '';
      box.append(...field(tr('tpl.name'), name), ...field(tr('tpl.where'), where));
      acts.prepend(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tplSave: '' }, onclick: () => {
        const tpl = templateFromConn(c, name.value);
        if (!tpl) { print(tr('tpl.need-name')); return; }
        if (where.value === 'project') edit(tr('tpl.undo.save', { name: tpl.name }), (tx) => tx.addTemplate(tpl));
        else { const s = storage(); if (!s || !writeLocal(s, withTemplate(localList(), tpl))) { print(tr('tpl.local-failed')); return; } renderProps(); }
        print(tr('tpl.saved', { name: tpl.name, where: tr('tpl.src.' + where.value) }));
      } }, tr('tpl.save')));
    }
    box.append(acts);
    // the file
    box.append(el('div', { className: 'dc-actions' },
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tplFileSave: '' }, disabled: !projectList().length && !localList().length, onclick: () => {
        const merged = localList().reduce((l, x) => withTemplate(l, x), projectList().map((x) => ({ ...x })));
        ctx.download(tr('tpl.file') + '.json', templateFileText(merged), 'application/json');
        print(tr('tpl.file-saved', { n: merged.length }));
      } }, tr('tpl.file-save')),
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tplFileLoad: '' }, onclick: async () => {
        let files;
        try { files = await ctx.fileHost.openFile({ types: [{ description: 'DetailCraft templates', extensions: ['.json'] }] }); } catch (err) { print(tr('file.open.failed', { error: err.message || String(err) })); return; }   // i18n-ignore: a file type label
        if (!files?.[0]) return;
        let r;
        try { r = readTemplateFile(await files[0].text(), (code) => new Error(tr('tpl.file-bad.' + code))); } catch (err) { print(err.message); return; }
        edit(tr('tpl.undo.load'), (tx) => { for (const x of r.list) tx.addTemplate(x); });
        print(tr('tpl.file-loaded', { n: r.list.length, dropped: r.dropped }));
      } }, tr('tpl.file-load'))));
    box.append(el('p', { className: 'dc-note' }, tr('tpl.note')));
    if (report && report.ids.some((id) => ids.includes(id)) && report.lines.length) box.append(el('ul', { className: 'dc-msgs', dataset: { tplReport: '' } }, ...report.lines.map((l) => el('li', {}, l))));
    return box;
  }
  return { templateBlock };
}
