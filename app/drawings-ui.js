/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawings-ui.js: detailcraft.js's 23 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountDrawings(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { weldKey, weldSays } from './connections.js';
import { ftin, lenText, plateText, sizeText, tenthText } from './sheet-units.js';   // detailcraft#46
import { drawingSet } from './drawings.js';
import { toPdf } from './pdf.js';
import { t as tr } from './i18n.js';
import { PAPER_KEYS, paperLabel, DEFAULT_PAPER, isPaperKey } from './paper.js';
import { localDay, clockAsUtc } from './local-date.js';
import { sheetStatus, planIssue } from './issues.js';
import { el } from './ui-util.js';
import { sheetDxf, sheetModel, LAYER_SETS } from './dwgout.js';
import { zip } from './zip.js';
import { shopSet, shopRefusal, offSteelMarks } from './shop.js';
import { keptFrom } from './kept-marks.js';
import { MAX_SHIFT, sigOf, spaceAt } from './dim-adjust.js';
import { noteTool } from './sheet-notes-ui.js';

export function mountDrawings(ctx) {
  const { ui, print, fillPaper, setSetting, edit, selectedPart, safeName, download, exportNc, exportIfc, restoreFocus, mm } = ctx;

  function makeDrawings(paper = ctx.settings.paper, titleBlock = null) { return drawingSet(ctx.model.state, ctx.built, ctx.marks, { date: (titleBlock?.use && titleBlock.date) || localDay(), paper, block: ctx.settings.block, asmDims: ctx.settings.asmDims, dims: ctx.settings.dims, titleBlock, office: ctx.settings.office }); }
  /** What a PDF had to do without: letters its font lacks, a logo that could not be read. */
  const lacks = ({ missing, lost }) => (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : '') + (lost ? ' ' + tr('app.pdf.no-logo') : '');
  /** The whole set as one PDF and its download: the drawings dialog's "all sheets" button, and the export set's entry (exportSet). */
  async function saveSetPdf(set) {
    const pdf = await toPdf(set.sheets, { title: tr('app.dwg.pdf-title', { name: ctx.model.state.name }) });
    download(safeName() + ' ' + tr('app.dwg.file') + '.pdf', new Blob([pdf.bytes], { type: 'application/pdf' }));
    print(tr('app.dwg.saved.pdf', { n: set.sheets.length, ref: set.ref }) + lacks(pdf));
  }
  /**
   * The export set's entry (SuperCad Studio's Finalize and export, SC.7): the Output menu's writers run with options instead of the drawings dialog; the files
   * leave through the same download. sheets() → the drawing set's sheets with their issue revision; can(kind) → null | 'empty' | 'unknown';
   * run(kind, o) → [{ sheets }] for the PDF (one entry per page, in page order). o = { paper: 'iso-a3' | 'A3' … (else the sheet size in Settings) }
   */
  const paperOf = (k) => { const x = k === 'tabloid' ? 'ANSI-B' : String(k || '').replace(/^iso-/i, '').toUpperCase(); return PAPER_KEYS.includes(x) ? x : ctx.settings.paper; };   // tabloid is this app's ANSI B
  const sheetRows = (set, block = false) => { const st = sheetStatus(set.sheets, ctx.model.state.issues); return set.sheets.map((sh) => ({ id: sh.id, number: sh.number, title: sh.title, scale: sh.scale, revision: st.get(sh.id)?.rev || '', paper: set.paper, block })); };
  const exportSet = {
    kinds: ['pdf', 'dstv', 'ifc'],
    sheets: () => (ctx.built.parts.length ? sheetRows(makeDrawings()) : []),
    can: (kind) => (!exportSet.kinds.includes(kind) ? 'unknown' : ctx.built.parts.length ? null : 'empty'),
    async run(kind, o = {}) {
      if (kind === 'pdf') { const set = makeDrawings(paperOf(o.paper), o.titleBlock || null); if (!set.sheets.length) return []; await saveSetPdf(set); return [{ sheets: sheetRows(set, !!o.titleBlock) }]; }   // o.titleBlock: the project's fields go in the sheets' own title block
      if (kind === 'dstv') await exportNc(); else if (kind === 'ifc') await exportIfc({ ifcSchema: o.ifcSchema || 'IFC4' });   // 0.11 IFC43.2: the Export set's IFC version answer; none = IFC4, never a dialog
      return [];
    },
  };
  function openDrawings() {
    if (!ctx.built.parts.length) { print(tr('app.dwg.nothing')); return; }
    if (!fillDrawings(0)) return;
    ctx.lastFocus = document.activeElement;
    ui.dwg.showModal();
    dwgAdj.clear();
    requestAnimationFrame(() => dwgAdj.shown());
    ui.dwgSheet.focus();
  }
  /** (Re)makes the set on the chosen sheet size and fills the dialog; keeps the sheet shown. */
  function fillDrawings(at) {
    ctx.dwgSet = makeDrawings();
    if (!ctx.dwgSet.sheets.length) { print(tr('app.dwg.empty')); return false; }
    const st = sheetStatus(ctx.dwgSet.sheets, ctx.model.state.issues);
    const tag = (sh) => { const x = st.get(sh.id); return !x.issued ? '' : x.changed ? ' ' + tr('issue.tag.changed', { rev: x.rev }) : ' ' + tr('issue.tag.rev', { rev: x.rev }); };
    ui.dwgSheet.replaceChildren(...ctx.dwgSet.sheets.map((sh, i) => el('option', { value: String(i) }, sh.number + ' — ' + sh.title + ' (' + sh.scale + ')' + tag(sh))));
    ui.dwgSheet.value = String(Math.min(at, ctx.dwgSet.sheets.length - 1));
    syncIssue();
    fillPaper(ui.dwgPaper);
    ui.dwgLayers.value = ctx.settings.cadLayers;
    ui.dwgNote.textContent = tr('dwg.note', { n: ctx.dwgSet.sheets.length, paper: paperLabel(ctx.dwgSet.paper), ref: ctx.dwgSet.ref });
    return true;
  }
  ui.dwgPaper.addEventListener('change', () => {
    setSetting('paper', isPaperKey(ui.dwgPaper.value) ? ui.dwgPaper.value : DEFAULT_PAPER, tr('dwg.paper.set', { paper: paperLabel(ui.dwgPaper.value) }));
    if (ctx.dwgSet && fillDrawings(Number(ui.dwgSheet.value) || 0)) dwgAdj.shown();
  });
  ui.dwgSheet.addEventListener('change', () => { if (ctx.dwgSet) { dwgAdj.clear(); dwgAdj.shown(); syncIssue(); } });
  // ---- issue log (D17) ----
  function syncIssue() {
    if (!ctx.dwgSet) return;
    const st = sheetStatus(ctx.dwgSet.sheets, ctx.model.state.issues);
    const sh = ctx.dwgSet.sheets[Number(ui.dwgSheet.value)], x = st.get(sh.id);
    ui.issueStatus.textContent = !x.issued ? tr('issue.st.new') : x.changed ? tr('issue.st.changed', { rev: x.rev, date: x.date }) : tr('issue.st.current', { rev: x.rev, date: x.date });
    ui.issueStatus.classList.toggle('is-changed', x.issued && x.changed);
    ui.issueOne.disabled = x.issued && !x.changed;
    ui.issueOne.title = ui.issueOne.disabled ? tr('issue.one.why') : '';
    const n = ctx.dwgSet.sheets.filter((s2) => st.get(s2.id).changed).length;
    ui.issueAll.textContent = tr('issue.all', { n });
    ui.issueAll.disabled = !n;
  }
  function issueSheets(ids) {
    const date = localDay();
    const list = planIssue(ctx.dwgSet.sheets, ctx.model.state.issues, ids, { date, note: ui.issueNote.value });
    if (!list.length) return;
    if (!edit(tr('issue.undo'), (tx) => { tx.addIssues(list); tx.keepMarks(keptFrom(ctx.marks, ctx.model.state.footings, ctx.dwgSet.sheets.filter((s) => list.some((x) => x.sheet === s.id)))); })) return;   // an issued mark stays
    const at = Number(ui.dwgSheet.value) || 0;
    if (fillDrawings(at)) dwgAdj.shown();
    print(list.length === 1 ? tr('issue.done.one', { number: list[0].number, rev: list[0].rev }) : tr('issue.done.all', { n: list.length }));
  }
  ui.issueOne.addEventListener('click', () => { if (ctx.dwgSet) issueSheets([ctx.dwgSet.sheets[Number(ui.dwgSheet.value)].id]); });
  ui.issueAll.addEventListener('click', () => { if (ctx.dwgSet) { const st = sheetStatus(ctx.dwgSet.sheets, ctx.model.state.issues); issueSheets(ctx.dwgSet.sheets.filter((s2) => st.get(s2.id).changed).map((s2) => s2.id)); } });
  ui.dwgClose.addEventListener('click', () => ui.dwg.close());
  ui.dwg.addEventListener('close', () => { ctx.dwgSet = null; restoreFocus(); });
  // PDF, DWG (cc-dwg's writer, loaded on first use) or DXF R12 (dwgout.js); several DWG / DXF sheets go in one zip
  const fmtName = () => ui.dwgFormat.selectedOptions[0]?.textContent || 'PDF';
  function syncFormat() {
    ui.dwgOneLabel.textContent = tr('dwg.one', { format: fmtName() });
    ui.dwgAllLabel.textContent = tr('dwg.all', { format: fmtName() });
    ui.dwgLayers.hidden = ui.dwgFormat.value === 'pdf';   // a PDF has no layers
  }
  ui.dwgLayers.addEventListener('change', () => setSetting('cadLayers', LAYER_SETS.includes(ui.dwgLayers.value) ? ui.dwgLayers.value : 'dc'));
  ui.dwgFormat.addEventListener('change', syncFormat);
  syncFormat();
  let dwgWriter = null;
  async function cadFiles(sheets) {
    const f = ui.dwgFormat.value, layers = ctx.settings.cadLayers, noLogo = sheets.some((sh) => sh.items.some((it) => it.k === 'image')) ? [tr('dwg.note.logo')] : [];
    const name = (sh) => safeName() + ' ' + sh.number + (f === 'dxf' ? '.dxf' : '.dwg');
    if (f === 'dxf') {
      let fills = 0;
      const files = sheets.map((sh) => { const r = sheetDxf(sh, { title: sh.title, layers }); fills += r.notes.reduce((t, n) => t + n.n, 0); return { name: name(sh), data: latin1(r.text) }; });
      return { files, notes: [...(fills ? [tr('dxf.note.fills', { n: fills })] : []), ...noLogo] };
    }
    if (!dwgWriter) {
      try { dwgWriter = await import('./dwg/write.js'); }
      catch { print(tr('dwg.nowriter')); return null; }
    }
    const version = f.slice(4), notes = [];
    const files = sheets.map((sh) => { const r = dwgWriter.writeDwg(sheetModel(sh, { title: sh.title, layers }), { version, created: clockAsUtc() }); notes.push(...r.report.notes); return { name: name(sh), data: r.bytes }; });
    return { files, notes: [...notes, ...noLogo] };
  }
  const latin1 = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
  async function saveCad(sheets, all) {
    const r = await cadFiles(sheets);
    if (!r) return;
    const ext = ui.dwgFormat.value === 'dxf' ? 'DXF' : 'DWG';
    if (r.files.length === 1) download(r.files[0].name, new Blob([r.files[0].data], { type: 'application/octet-stream' }));
    else download(safeName() + ' ' + tr('app.dwg.file') + ' ' + ext + '.zip', new Blob([zip(r.files)], { type: 'application/zip' }));
    print(tr(all ? 'dwg.saved.all' : 'dwg.saved.one', { n: r.files.length, format: fmtName(), paper: paperLabel(ctx.dwgSet.paper) }) + (r.notes.length ? ' ' + r.notes.join(' ') : ''));
  }
  ui.dwgAll.addEventListener('click', async () => {
    if (!ctx.dwgSet) return;
    if (ui.dwgFormat.value !== 'pdf') return saveCad(ctx.dwgSet.sheets, true);
    await saveSetPdf(ctx.dwgSet);
  });
  ui.dwgOne.addEventListener('click', async () => {
    if (!ctx.dwgSet) return;
    const sh = ctx.dwgSet.sheets[Number(ui.dwgSheet.value)];
    if (ui.dwgFormat.value !== 'pdf') return saveCad([sh], false);
    const { bytes, lost } = await toPdf(sh, { title: sh.number + ' ' + sh.title });
    download(safeName() + ' ' + sh.number + '.pdf', new Blob([bytes], { type: 'application/pdf' }));
    print(tr('app.dwg.saved.sheet', { number: sh.number }) + lacks({ lost }));
  });

  // ---- shop drawing dialog ----
  let shopSheets = null, shopList = null, shopMark = '', shopOrphans = [];
  function openShop() {
    if (!ctx.built.parts.length) { print(tr('app.dwg.nothing')); return; }
    const part = selectedPart();
    shopAdj.clear();
    const open = fillShop(part ? part.id : null, 0);
    if (!open && offSteel()) print(offSteel());
    if (part && shopRefusal(part)) print(shopRefusal(part));
    if (!open) return;
    ctx.lastFocus = document.activeElement;
    ui.shop.showModal();
    requestAnimationFrame(drawShop);
    ui.shopPdf.focus();
  }
  /** (Re)makes the set: one sheet per part mark, on the chosen sheet size. Opens on the part's own mark, else on sheet `at`. */
  function fillShop(partId, at) {
    const date = localDay();
    const first = new Map(); for (const w of ctx.built.welds) if (!w.site) for (const id of w.between) if (!first.has(id)) first.set(id, w);
    const weld = (part) => { const w = first.get(part.id); return w ? tr('app.shop.weld' + weldKey(w), ftin() ? { ...weldSays(w), size: sizeText(w.size), s: tenthText(w.groove?.depth || 0), e: tenthText(w.groove?.throat || 0) } : weldSays(w)) : ''; };
    const set = shopSet(ctx.built, ctx.marks, { model: ctx.model.state.name, date, paper: ctx.settings.paper, block: ctx.settings.block, office: ctx.settings.office, issues: ctx.model.state.issues, dims: ctx.settings.dims, edits: ctx.model.state.dimEdits, notes: ctx.model.state.sheetNotes, weld });
    if (!set.sheets.length) { print(tr('app.dwg.empty')); return false; }
    shopSheets = set.sheets; shopOrphans = set.orphanNotes;
    const own = partId ? shopSheets.findIndex((s) => s.ids.includes(partId)) : -1;
    const st = sheetStatus(shopSheets, ctx.model.state.issues), tag = (s) => { const x = st.get(s.id); return !x.issued ? '' : x.changed ? ' ' + tr('issue.tag.changed', { rev: x.rev }) : ' ' + tr('issue.tag.rev', { rev: x.rev }); };
    ui.shopSheet.replaceChildren(...shopSheets.map((s, i) => el('option', { value: String(i) }, (s.template ? s.title + (s.template.pages > 1 ? ' ' + s.template.page + '/' + s.template.pages : '') : s.mark + ' — ' + plateText(s.profileName) + ' x ' + (ftin() ? lenText(s.length) : mm(s.length)) + (s.count > 1 ? ' (' + s.count + ')' : '')) + tag(s))));
    ui.shopSheet.value = String(own >= 0 ? own : Math.min(at, shopSheets.length - 1));
    ui.shopAll.lastChild.textContent = ' ' + tr('shop.all', { n: shopSheets.length });
    fillPaper(ui.shopPaper);
    shopOff = offSteel();
    showShop();
    return true;
  }
  let shopOff = '';   // what the dialog says of the marks that have no sheet
  /** Names the marks without a sheet because a hole or a cope is not on the steel; '' when there are none. */
  function offSteel() {
    const marks = offSteelMarks(ctx.built, ctx.marks);
    return marks.length ? tr('app.shop.off-steel', { marks: marks.join(', ') }) : '';
  }
  function showShop() {
    const s = shopSheets[Number(ui.shopSheet.value)] || shopSheets[0];
    shopList = s; shopMark = s.mark;
    ui.shopH.textContent = tr('app.shop.title', { mark: shopMark });
    ui.shopNote.textContent = tr(ftin() ? 'shop.note.ft' : 'shop.note', { part: plateText(s.profileName) + ' x ' + (ftin() ? lenText(s.length) : mm(s.length)), n: s.count, paper: paperLabel(s.paper) }) + (shopOff && ' ' + shopOff);
    syncShopIssue();
  }
  // ---- issuing part drawings: the same log, letters and rule as the drawing set's sheets (issues.js) ----
  const shopIssue = (n) => ui.shop.querySelector('[data-shop-issue-' + n + ']');
  function syncShopIssue() {
    if (!shopSheets || !shopList) return;
    const st = sheetStatus(shopSheets, ctx.model.state.issues), x = st.get(shopList.id), one = shopIssue('one'), all = shopIssue('all');
    shopIssue('status').textContent = !x.issued ? tr('issue.st.new') : x.changed ? tr('issue.st.changed', { rev: x.rev, date: x.date }) : tr('issue.st.current', { rev: x.rev, date: x.date });
    shopIssue('status').classList.toggle('is-changed', x.issued && x.changed);
    one.disabled = x.issued && !x.changed; one.title = one.disabled ? tr('issue.one.why') : '';
    const n = shopSheets.filter((s) => st.get(s.id).changed).length;
    all.textContent = tr('issue.all', { n }); all.disabled = !n;
  }
  function issueShop(ids) {
    const date = localDay();
    const list = planIssue(shopSheets, ctx.model.state.issues, ids, { date, note: shopIssue('note').value });
    if (!list.length) return;
    if (!edit(tr('issue.undo'), (tx) => { tx.addIssues(list); tx.keepMarks(keptFrom(ctx.marks, ctx.model.state.footings, shopSheets.filter((s) => list.some((x) => x.sheet === s.id)))); })) return;   // an issued part keeps its mark
    if (fillShop(null, Number(ui.shopSheet.value) || 0)) drawShop();
    print(list.length === 1 ? tr('issue.done.one', { number: list[0].number, rev: list[0].rev }) : tr('issue.done.all', { n: list.length }));
  }
  shopIssue('one').addEventListener('click', () => { if (shopList) issueShop([shopList.id]); });
  shopIssue('all').addEventListener('click', () => { if (shopSheets) { const st = sheetStatus(shopSheets, ctx.model.state.issues); issueShop(shopSheets.filter((s) => st.get(s.id).changed).map((s) => s.id)); } });
  ui.shopSheet.addEventListener('change', () => { if (shopSheets) { showShop(); shopAdj.clear(); drawShop(); } });
  ui.shopPaper.addEventListener('change', () => {
    setSetting('paper', isPaperKey(ui.shopPaper.value) ? ui.shopPaper.value : DEFAULT_PAPER, tr('dwg.paper.set', { paper: paperLabel(ui.shopPaper.value) }));
    if (shopSheets && fillShop(null, Number(ui.shopSheet.value) || 0)) drawShop();
  });
  function drawShop() { if (shopList) shopAdj.shown(); }
  let logo = { src: '', image: null };
  /** The office's logo as the canvas draws it; null while the browser still reads it, and then the canvas is painted again. */
  function imageOf(src, again) {
    if (logo.src !== src) { logo = { src, image: new Image() }; logo.image.src = src; }
    if (!logo.image.complete) logo.image.addEventListener('load', again, { once: true });
    return logo.image.complete && logo.image.naturalWidth ? logo.image : null;
  }
  /** Paints a display list (pdf.js items, mm, y up) on a canvas, white paper, black ink. */
  function drawList(c, list, hl = null) {
    if (!list) return;
    const r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
    const ctx = c.getContext('2d');
    const k = Math.min(c.width / list.w, c.height / list.h);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    const ox = (c.width - list.w * k) / 2, oy = (c.height + list.h * k) / 2;
    c._map = { k, ox, oy, dpr };   // paper mm ↔ canvas pixels, for clicks on the sheet
    c._shown = [list, hl];
    ctx.setTransform(k, 0, 0, -k, ox, oy);
    ctx.strokeStyle = '#000'; ctx.fillStyle = '#000'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const it of list.items) {
      if (it.k === 'path' || it.k === 'circle') {
        ctx.lineWidth = Math.max(it.w ?? 0.25, 0.6 / k * dpr * 0.5);
        ctx.setLineDash(it.dash || []);
        ctx.beginPath();
        if (it.k === 'circle') ctx.arc(it.c[0], it.c[1], it.r, 0, Math.PI * 2);
        else { ctx.moveTo(it.pts[0][0], it.pts[0][1]); for (const p of it.pts.slice(1)) ctx.lineTo(p[0], p[1]); if (it.closed) ctx.closePath(); }
        if (it.fill) ctx.fill(); else ctx.stroke();
      } else if (it.k === 'text') {
        ctx.save();
        ctx.translate(it.x, it.y); ctx.rotate(it.rot || 0); ctx.scale(1, -1);
        ctx.font = (it.bold ? '700 ' : '400 ') + it.h + 'px Helvetica, Arial, sans-serif';   // i18n-ignore (CSS font)
        ctx.textAlign = it.align || 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(it.s, 0, 0);
        ctx.restore();
      } else if (it.k === 'image') {
        const im = imageOf(it.src, () => { if (c.isConnected) drawList(c, ...c._shown); });
        if (!im) continue;
        ctx.save();
        ctx.translate(it.x, it.y + it.h); ctx.scale(1, -1); ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(im, 0, 0, it.w, it.h);
        ctx.restore();
      }
    }
    ctx.setLineDash([]);
    if (hl?.box) {   // the dimension picked: a box round it, where it would go while dragged
      const { box: b, dx = 0, dy = 0 } = hl, m = 1.2;
      ctx.strokeStyle = '#1a73e8'; ctx.fillStyle = 'rgba(26, 115, 232, 0.12)'; ctx.lineWidth = Math.max(0.3, 1.5 / k * dpr);
      ctx.beginPath(); ctx.rect(b.x0 - m + dx, b.y0 - m + dy, b.x1 - b.x0 + 2 * m, b.y1 - b.y0 + 2 * m); ctx.fill(); ctx.stroke();
    }
    if (hl?.dots) {   // adding a dimension: the points it can join, and the one picked
      ctx.fillStyle = 'rgba(26, 115, 232, 0.55)';
      for (const p of hl.dots) { ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(0.35, 2.2 / k * dpr), 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#d93025'; ctx.lineWidth = Math.max(0.3, 2 / k * dpr);
      for (const p of hl.marks || []) { ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1, 6 / k * dpr), 0, Math.PI * 2); ctx.stroke(); }
    }
  }
  /**
   * Moving and hiding dimensions on a sheet (dim-adjust.js, kept in the model as state.dimEdits): click one on the canvas,
   * drag it (or the arrow keys, Shift for 5 mm) across its line, Delete hides it; the bar under the sheet puts it back,
   * shows the hidden ones again and drops the edits the model no longer matches. The same bar writes notes on the sheet
   * (sheet-notes-ui.js). sheet() → the sheet shown; refill() makes the set again; orphans() → the set's notes with no sheet.
   */
  function adjuster(canvas, bar, sheet, refill, orphans) {
    const q = (n) => bar.querySelector('[data-dimbar-' + n + ']');
    let pick = null, drag = null, adding = null;   // adding: null, or { first: snap | null } while a dimension is being added
    let space = null;   // the figure of the row's space clicked: a connection's parameters are matched to it
    canvas.tabIndex = 0;
    const groups = () => sheet()?.adjust?.groups || [];
    const toPaper = (e) => { const m = canvas._map, r = canvas.getBoundingClientRect(); if (!m) return null; const px = (e.clientX - r.left) * m.dpr, py = (e.clientY - r.top) * m.dpr; return [(px - m.ox) / m.k, (m.oy - py) / m.k]; };
    const hit = (p) => {
      let best = null, area = Infinity;
      for (const g of groups()) {
        if (g.hidden) continue;
        const b = g.box, m = 1.5;
        if (p[0] < b.x0 - m || p[0] > b.x1 + m || p[1] < b.y0 - m || p[1] > b.y1 + m) continue;
        const a = (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1);
        if (a < area) { area = a; best = g; }
      }
      return best;
    };
    const current = () => (pick ? groups().find((g) => g.key === pick) : null);
    const notes = noteTool({ canvas, bar, sheet, orphans, paint: () => paint(), sync: () => sync(), dimsOff: () => { pick = null; space = null; drag = null; adding = null; say = ''; },
      record: (noteId) => (ctx.model.state.sheetNotes || []).find((n) => n.id === noteId), commit: (label, fn) => commit(label, fn) });
    function paint(dx = 0, dy = 0) {
      const marked = notes.highlight();
      if (marked) { drawList(canvas, sheet(), marked); return; }
      if (adding) { const sn = (sheet()?.adjust?.snaps || []).filter((s) => !adding.first || s.view === adding.first.view); drawList(canvas, sheet(), { dots: sn.map((s) => s.p), marks: adding.first ? [adding.first.p] : [] }); return; }
      const g = current(); drawList(canvas, sheet(), g && !g.hidden ? { box: g.box, dx, dy } : null);
    }
    const nearest = (p, view) => { let best = null, d = 3; for (const s of sheet()?.adjust?.snaps || []) { if (view && s.view !== view) continue; const e = Math.hypot(s.p[0] - p[0], s.p[1] - p[1]); if (e < d) { d = e; best = s; } } return best; };
    let say = '';   // a passing message in the bar while adding
    function sync() {
      const s = sheet(), gs = groups(), g = current(), hidden = gs.filter((x) => x.hidden).length, lost = s?.adjust?.lost?.length || 0, mine = notes.sync();
      q('st').textContent = mine.busy ?? (adding ? say || tr(adding.first ? 'dwg.adj.add.second' : 'dwg.adj.add.first') : g ? tr('dwg.adj.sel', { label: g.label || '—' }) + (space ? ' ' + tr('dwg.adj.space', { mm: String(space.len) }) : '') + (g.shift ? ' ' + tr('dwg.adj.moved', { mm: String(g.shift) }) : '') : mine.idle ?? tr('dwg.adj.hint'));
      q('hide').disabled = !g || !!adding; q('reset').disabled = !g || !g.shift || !!adding;
      q('hide').textContent = tr(g?.add ? 'dwg.adj.remove' : 'dwg.adj.hide');
      q('add').textContent = tr(adding ? 'dwg.adj.add.cancel' : 'dwg.adj.add'); q('add').setAttribute('aria-pressed', adding ? 'true' : 'false');
      q('show').hidden = !hidden; q('show').textContent = tr('dwg.adj.show', { n: hidden });
      q('lost').hidden = !lost; q('lost').textContent = tr('dwg.adj.lost', { n: lost });
      // the connections the selected dimension measures: one button each opens it, its matching parameters marked
      const cs = !adding && g && !g.hidden ? (space?.conns || g.conns || []).filter((c) => ctx.connName(c)).slice(0, 3) : [];
      const names = cs.map((c) => ctx.connName(c)), twice = (n) => names.filter((x) => x === n).length > 1;
      q('conns').hidden = !cs.length;
      q('conns').replaceChildren(...cs.map((c, i) => {
        const keys = ctx.connParams(c, space ? [space.len] : g.figs || []), name = names[i] + (twice(names[i]) ? ' (' + (names.slice(0, i + 1).filter((x) => x === names[i]).length) + ')' : '');
        const b = el('button', { type: 'button', className: 'btn-line btn-sm-dc' }, tr('dwg.adj.conn', { name }));
        b.title = keys.length ? tr('dwg.adj.conn.params', { list: keys.map((k) => ctx.paramLabel(k)).join(', ') }) : tr('dwg.adj.conn.title');
        b.addEventListener('click', () => { bar.closest('dialog')?.close(); ctx.openConn(c, keys); });
        return b;
      }));
    }
    function commit(label, fn) {
      if (!edit(label, fn)) return;
      refill();
      if (pick && !current()) pick = null;
      paint(); sync();
    }
    const id = () => sheet()?.id;
    const move = (g, by) => commit(tr('dwg.adj.undo.move'), (tx) => tx.setDimEdit({ sheet: id(), key: g.key, shift: Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, Math.round(((g.shift || 0) + by) * 2) / 2)), ...(g.add ? { add: g.add } : {}) }));
    /** Adding a dimension: the first click picks a point of the steel, the second another in the same view; it runs the way they are farther apart. */
    function addAt(p) {
      const s = nearest(p, adding.first?.view);
      if (!s) { say = tr('dwg.adj.add.none'); sync(); return; }
      if (!adding.first) { adding.first = s; say = ''; paint(); sync(); return; }
      const a = adding.first, dir = Math.abs(s.p[0] - a.p[0]) >= Math.abs(s.p[1] - a.p[1]) ? 'h' : 'v', k = dir === 'h' ? 0 : 1;
      if (Math.abs(s.m[k] - a.m[k]) < 0.5) { say = tr('dwg.adj.add.zero'); sync(); return; }
      const [m1, m2] = [a.m, s.m].sort((x, y) => x[k] - y[k]), key = '+' + a.view + '|' + dir + '|' + sigOf(m1) + '|' + sigOf(m2);
      // it goes outside the view, on the side of the view the two points are nearer to
      const all = (sheet()?.adjust?.snaps || []).filter((x) => x.view === a.view).map((x) => x.p[1 - k]), mid = (Math.min(...all) + Math.max(...all)) / 2;
      const side = (a.p[1 - k] + s.p[1 - k]) / 2 >= mid ? 1 : -1, edge = side > 0 ? Math.max(...all) : Math.min(...all), near = side > 0 ? Math.max(a.p[1 - k], s.p[1 - k]) : Math.min(a.p[1 - k], s.p[1 - k]);
      const off = side * Math.min(MAX_SHIFT, Math.abs(edge - near) + 10);
      adding = null; say = ''; pick = key;
      commit(tr('dwg.adj.undo.add'), (tx) => tx.setDimEdit({ sheet: id(), key, add: { view: a.view, dir, a: m1, b: m2, off } }));
    }
    q('add').addEventListener('click', () => { notes.stop(); adding = adding ? null : { first: null }; say = ''; pick = null; paint(); sync(); canvas.focus(); });
    canvas.addEventListener('pointerdown', (e) => {
      const p = toPaper(e); if (!p) return;
      if (adding) { addAt(p); return; }
      if (notes.down(p, e)) return;
      const g = hit(p);
      pick = g ? g.key : null;
      space = g ? spaceAt(g, g.dir === 'h' ? p[0] : p[1]) : null;   // { len, conns }
      drag = g ? { p, g, id: e.pointerId } : null;
      if (g) canvas.setPointerCapture(e.pointerId);
      canvas.focus(); paint(); sync();
    });
    canvas.addEventListener('pointermove', (e) => {
      const at = toPaper(e);
      if (at && notes.move(at)) return;
      if (!drag) return;
      const p = toPaper(e), d = drag.g.dir === 'h' ? p[1] - drag.p[1] : p[0] - drag.p[0];
      drag.d = d;
      paint(drag.g.dir === 'v' ? d : 0, drag.g.dir === 'h' ? d : 0);
    });
    const drop = () => { if (notes.up()) return; const d = drag; drag = null; if (d && Math.abs(d.d || 0) >= 0.5) move(d.g, d.d); };
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', () => { notes.stop(); drag = null; paint(); sync(); });
    canvas.addEventListener('keydown', (e) => {
      if (notes.key(e)) return;
      const g = current(); if (!g || adding) return;
      const step = e.shiftKey ? 5 : 1, keys = g.dir === 'h' ? { ArrowUp: step, ArrowDown: -step } : { ArrowRight: step, ArrowLeft: -step };
      if (keys[e.key]) { e.preventDefault(); move(g, keys[e.key]); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); q('hide').click(); }
      else if (e.key === 'Escape' && pick) { e.preventDefault(); e.stopPropagation(); pick = null; paint(); sync(); }
    });
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && adding) { e.preventDefault(); e.stopPropagation(); adding = null; say = ''; paint(); sync(); }
    });
    q('hide').addEventListener('click', () => { const g = current(); if (g) { pick = null; commit(tr(g.add ? 'dwg.adj.undo.remove' : 'dwg.adj.undo.hide'), (tx) => tx.setDimEdit(g.add ? { sheet: id(), key: g.key } : { sheet: id(), key: g.key, hide: true, shift: g.shift })); } });   // an added one is removed
    q('reset').addEventListener('click', () => { const g = current(); if (g) commit(tr('dwg.adj.undo.reset'), (tx) => tx.setDimEdit({ sheet: id(), key: g.key, ...(g.add ? { add: g.add } : {}) })); });
    q('show').addEventListener('click', () => { const keys = groups().filter((g) => g.hidden).map((g) => g.key); commit(tr('dwg.adj.undo.show'), (tx) => { for (const k of keys) { const g = groups().find((x) => x.key === k); tx.setDimEdit({ sheet: id(), key: k, shift: g?.shift }); } }); });
    q('lost').addEventListener('click', () => { const keys = sheet()?.adjust?.lost || []; commit(tr('dwg.adj.undo.lost'), (tx) => tx.clearDimEdits(id(), keys)); });
    return { shown() { if (pick && !current()) pick = null; drag = null; paint(); sync(); }, clear() { notes.clear(); pick = null; drag = null; adding = null; say = ''; } };
  }
  ui.shopPdf.addEventListener('click', async () => {
    if (!shopList) return;
    const pdf = await toPdf(shopList, { title: tr('app.shop.title', { mark: shopMark }) });
    download(safeName() + ' ' + shopMark + '.pdf', new Blob([pdf.bytes], { type: 'application/pdf' }));
    print(tr('app.shop.saved', { mark: shopMark }) + lacks(pdf));
  });
  ui.shopAll.addEventListener('click', async () => {
    if (!shopSheets) return;
    const pdf = await toPdf(shopSheets, { title: tr('app.shop.set-title', { name: ctx.model.state.name }) });
    download(safeName() + ' ' + tr('app.shop.file') + '.pdf', new Blob([pdf.bytes], { type: 'application/pdf' }));
    print(tr('app.shop.saved.all', { n: shopSheets.length }) + lacks(pdf));
  });
  ui.shopClose.addEventListener('click', () => ui.shop.close());
  ui.shop.addEventListener('close', () => { shopSheets = null; shopList = null; restoreFocus(); });

  const dwgAdj = adjuster(ui.dwgCanvas, ui.dwg.querySelector('[data-dimbar]'), () => ctx.dwgSet?.sheets[Number(ui.dwgSheet.value) || 0], () => { fillDrawings(Number(ui.dwgSheet.value) || 0); }, () => ctx.dwgSet?.orphanNotes || []);
  const shopAdj = adjuster(ui.shopCanvas, ui.shop.querySelector('[data-dimbar]'), () => shopList, () => { fillShop(null, Number(ui.shopSheet.value) || 0); }, () => shopOrphans);

  return { makeDrawings, exportSet, openDrawings, openShop, drawList };
}
