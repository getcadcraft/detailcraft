/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-ui.js: the Clashes tab: what the check found, by cause and assembly by assembly, with what would clear it (clash-fix.js).
 * mountClash(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { clashCheck } from './clash.js';
import { boltClashes, reviewClashes, fixOf, fixesOf, applyFixes } from './clash-fix.js';
import { busy } from './app-busy.js';
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { nodeName } from './model.js';

export function mountClash(ctx) {
  const { hiddenPhases, print, exists, setTool, setSelection, numIn, renderReport, edit } = ctx;
  const ROWS = 10;                                      // lines of a cause shown at first
  const FIXABLE = new Set(['end', 'cross', 'member']);  // the causes with fixes to try
  const open = new Set();                               // the causes whose every line is shown
  let trying = [], timer = 0;                           // the lines whose fix is still to be tried: the list is shown first

  function runClashes() {
    const phases = new Set(ctx.model.state.phases.map((p) => p.n).filter((n) => !hiddenPhases.has(n)));
    const opts = { tol: ctx.clashTol, phases }, res = clashCheck(ctx.model.state, ctx.built, opts);
    res.clashes.push(...boltClashes(ctx.model.state, ctx.built, opts));
    ctx.clashRes = { ...res, review: reviewClashes(ctx.model.state, ctx.built, ctx.marks, res.clashes, opts), model: ctx.model, version: ctx.model.version, hidden: hiddenPhases.size };
    ctx.reportTab = 'clashes';
    renderReport();
    const n = ctx.clashRes.clashes.length;
    // n chooses the plural form: the clashes found, or, where the text counts them, the parts checked
    print(tr(n ? 'clash.found' : 'clash.none', { n: n || ctx.clashRes.checked, parts: ctx.clashRes.checked, ms: ctx.clashRes.ms }));
  }
  const isStale = () => ctx.clashRes.model !== ctx.model || ctx.clashRes.version !== ctx.model.version;   // the model changed, or another was opened
  /** One side of a clash, by the part's own mark and section. */
  const label = (r, id) => {
    if (r.kind === 'bolt') return tr('clash.bolt');
    if (r.kind === 'footing') return (ctx.marks.footingMark.get(r.id) || '') + ' ' + tr('clash.footing');
    return (ctx.marks.partMark.get(id) || '') + ' ' + (ctx.built.byId.get(id)?.profileName || '');
  };
  const fixText = (f) => {
    const mark = ctx.marks.partMark.get(f.member || f.conn.beam || f.conn.brace) || '';
    if (f.kind === 'connect') return tr('clash.fix.connect.' + f.conn.type, { mark });
    return f.kind === 'shift' ? tr('clash.fix.shift', { mark, by: f.by }) : tr('clash.fix.shorten', { mark, by: f.by, end: tr('app.word.' + f.end) });
  };
  function show(c) {
    if (ctx.tool !== 'select') setTool('select');
    setSelection([c.a, c.b].filter(exists));
    ctx.view?.focusPoint(c.at, 2500);
    print(tr('clash.shown', { a: c.kind === 'bolt' ? tr('clash.bolt') : label(c.a, c.aPart), b: label(c.b, c.bPart), d: c.depth }));
  }
  const pause = () => new Promise((done) => setTimeout(done, 0));
  /** Puts the fixes of these places in the model as one undo step, checks again and says what came of it. */
  async function apply(places) {
    if (isStale()) { print(tr('clash.stale')); return; }
    const res = ctx.clashRes;
    const all = await busy({ title: tr('clash.trying') }, async (job) => {   // some milliseconds each: the page stays alive, and Stop leaves the model as it is
      let t0 = Date.now();
      for (let i = 0; i < places.length; i++) {
        fixOf(res.review, places[i]);
        if (Date.now() - t0 > 50) { job.progress((i + 1) / places.length); await pause(); t0 = Date.now(); }
        if (job.stopped || isStale()) return false;
      }
      return true;
    });
    if (ctx.clashRes !== res || isStale()) { print(tr('clash.stale')); return; }
    if (!all) return;
    const before = res.clashes.length, fixes = fixesOf(res.review, places);
    if (!fixes.length) { print(tr('clash.fix.none')); return; }
    if (fixes.some((f) => ctx.model.member(f.member)?.gen) && !window.confirm(tr('plant.detach.ask'))) return;
    if (edit(tr('clash.undo.fix'), (tx) => applyFixes(tx, fixes)) === null) return;
    runClashes();
    print(tr('clash.fix.done', { n: fixes.length, before, after: ctx.clashRes.clashes.length }));
  }
  /** Tries the fixes of the lines shown, a few at a time, and writes each in its line. */
  function tryShown() {
    timer = 0;
    for (const t0 = Date.now(); trying.length && Date.now() - t0 < 50;) { if (isStale()) trying = []; else trying.shift()(); }
    if (trying.length) timer = setTimeout(tryShown, 0);
  }
  const link = (text, onclick, extra = {}) => el('button', { type: 'button', className: 'dc-linkbtn', ...extra, onclick }, text);
  const head = (key, className = '') => el('th', { scope: 'col', ...(className ? { className } : {}) }, key ? tr(key) : '');
  /** One line: a kind of meeting, at one place or at several like ones. The fix told is the first place's. */
  function row(g, fixable, stale) {
    const { review } = ctx.clashRes, n = g.places.length, told = el('td', {}), acts = el('td', {}, link(tr('clash.show'), () => show(g.places[0].hit.c)));
    const parts = g.parts.slice(0, 4).map(([a, b]) => (a === '*' ? tr('clash.bolt') : a) + ' · ' + b).join(', ') + (g.parts.length > 4 ? ' …' : '');
    if (fixable && !stale) trying.push(() => {
      const fix = fixOf(review, g.places[0]);
      told.append(fix ? fixText(fix) : tr('clash.fix.byhand'));
      if (fix) acts.append(' ', link(tr('clash.fix.make'), () => apply(g.places), { dataset: { clashFix: g.cause }, title: n > 1 ? tr('clash.fix.places', { n }) : '' }));
    });
    return el('tr', { dataset: { clash: '' } },
      el('td', {}, g.marks.map((m) => m || '?').join(' – ') + (n > 1 ? ' ×' + n : '')), el('td', {}, parts), el('td', { className: 'n' }, String(g.depth)), el('td', {}, nodeName(ctx.model.state, g.at)), fixable ? told : null, acts);
  }
  function section(cause, groups) {
    const places = groups.flatMap((g) => g.places), n = groups.reduce((s, g) => s + g.count, 0), stale = isStale(), fixable = FIXABLE.has(cause);
    const out = [
      el('div', { className: 'dc-rep-head', dataset: { clashCause: cause } }, el('h4', {}, tr('clash.cause.' + cause) + ' — ' + tr('clash.places', { n, places: places.length })),
        fixable && !stale ? el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { clashFixAll: cause }, onclick: () => apply(places) }, tr('clash.fix.all')) : null),
      el('p', { className: 'dc-note' }, tr('clash.do.' + cause)),
      el('table', { className: 'dc-table' },
        el('thead', {}, el('tr', {}, head('clash.col.asm'), head('clash.col.parts'), head('clash.col.depth', 'n'), head('clash.col.at'), fixable ? head('clash.col.fix') : null, head(''))),
        el('tbody', {}, ...(open.has(cause) ? groups : groups.slice(0, ROWS)).map((g) => row(g, fixable, stale)))),
    ];
    if (groups.length > ROWS) out.push(link(tr(open.has(cause) ? 'clash.less' : 'clash.more', { n: groups.length }), () => { if (!open.delete(cause)) open.add(cause); renderReport(); }));
    return out;
  }
  function clashPanel() {
    const tol = numIn(ctx.clashTol, (v) => { ctx.clashTol = Math.max(0, Math.min(50, v)); }, { min: 0, max: 50, step: 0.5, id: 'dc-clash-tol' });
    tol.dataset.clashTol = '';
    const top = el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('clash.title')),
      el('label', { for: 'dc-clash-tol', className: 'dc-muted' }, tr('clash.tol')), tol,
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { clashRun: '' }, onclick: () => { tol.dispatchEvent(new Event('change')); runClashes(); } }, tr('clash.run')));
    const out = [top];
    if (!ctx.clashRes) { out.push(el('p', { className: 'dc-note' }, tr('clash.intro'))); return out; }
    if (isStale()) out.push(el('p', { className: 'dc-warn' }, tr('clash.stale')));
    if (!ctx.clashRes.clashes.length) out.push(el('p', { className: 'dc-note' }, tr('clash.clean', { n: ctx.clashRes.checked, parts: ctx.clashRes.checked })));
    else {
      const { groups } = ctx.clashRes.review;
      trying = [];
      for (const cause of new Set(groups.map((g) => g.cause))) out.push(...section(cause, groups.filter((g) => g.cause === cause)));
      if (trying.length && !timer) timer = setTimeout(tryShown, 0);
    }
    out.push(el('p', { className: 'dc-note' }, tr('clash.note') + (ctx.clashRes.hidden ? ' ' + tr('clash.hidden') : '')));
    return out;
  }

  return { clashPanel };
}
