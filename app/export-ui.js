/* SPDX-License-Identifier: Apache-2.0 */
/**
 * export-ui.js: detailcraft.js's 12 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountExports(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { t as tr } from './i18n.js';
import { writeIfc } from './ifc.js';
import { IFC_CHOICES, exportInSchema, lastChoice, noteLines, rememberChoice } from './ifc/export-schema.js';
import { ncRefusal, writeNc1, markOutlines } from './nc1.js';
import { cutFiles, cutRefused } from './cutfile.js';   // FX.852: DXF cutting files of the plates
import { zip } from './zip.js';
import { bomTables } from './marks.js';
import { sectionsCsv, toCsv } from './csv.js';
import { cutListTables, plateCutTable, plateSheetTable } from './nest.js';
import { phaseReport, reportCsv, reportSheets } from './report.js';
import { toPdf } from './pdf.js';
import { paperLabel } from './paper.js';
import { localDay, localStamp } from './local-date.js';
import { kissMetric, kissFile } from './kiss.js';
import { revsByNumber } from './issues.js';
import { scheduleTable } from './rebar.js';
import { barOf as rcBarOf } from './rc-detail.js';   // MW.1795

export function mountExports(ctx) {
  const { print, safeName, download, nestResult, ask } = ctx;

  // ---- exports ----
  /** 0.11 IFC43.2: the IFC version. `o.ifcSchema` (the Export set's answer) skips the question; null = the person cancelled. */
  async function pickIfcSchema(o) {
    if (o && IFC_CHOICES.includes(o.ifcSchema)) return o.ifcSchema;
    const last = lastChoice();
    const k = await ask({ title: tr('ifc.schema.label'), text: tr('ifc.schema.note.43'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['IFC4', tr('ifc.schema.4'), last === 'IFC4' ? 'btn-plot' : 'btn-line'], ['IFC4X3_ADD2', tr('ifc.schema.43'), last === 'IFC4X3_ADD2' ? 'btn-plot' : 'btn-line']] });
    if (!IFC_CHOICES.includes(k)) return null;
    rememberChoice(k);
    return k;
  }
  async function exportIfc(o = {}) {
    if (!ctx.built.parts.length && !ctx.model.state.footings.length && !ctx.rcb.items.length && !ctx.rcb.loose.length && !ctx.rcb.hand.length) { print(tr('app.export.nothing')); return; }
    const schema = await pickIfcSchema(o);
    if (!schema) return;
    const now = new Date();
    let txt = writeIfc(ctx.model.state, ctx.built, ctx.marks, ctx.schedule, { now });
    if (schema !== 'IFC4') {
      const r = await exportInSchema(txt, schema);
      if (r.refused) { print(tr('ifc.schema.refused', { why: r.problems[0] ? r.problems[0].text : '' })); return; }
      txt = r.text.replace(/^(FILE_NAME\('(?:[^']|'')*',')[^']*/m, (all, name) => name + localStamp(now));   // the move to 4.3 writes the header again, with the UTC time
      print(tr('ifc.schema.exported', { version: tr('ifc.schema.43'), file: safeName() + '.ifc' }) + (r.n ? ' ' + tr('ifc.schema.problems', { n: r.n }) + ' ' + noteLines(r, 3).join(' ') : ''));
      download(safeName() + '.ifc', txt, 'application/x-step');
      return;
    }
    download(safeName() + '.ifc', txt, 'application/x-step');
    print(tr('app.export.ifc', { parts: ctx.built.parts.length, bolts: ctx.built.bolts.length, footings: ctx.model.state.footings.length, bars: ctx.built.footings.reduce((s, f) => s + f.bars.reduce((t, g) => t + g.count, 0), 0) }));
    if (ctx.rcb.items.length || ctx.rcb.loose.length || ctx.rcb.hand.length) print(tr('app.export.ifc', { parts: ctx.built.parts.length, bolts: ctx.built.bolts.length, footings: ctx.model.state.footings.length, bars: ctx.built.footings.reduce((s, f) => s + f.bars.reduce((t, g) => t + g.count, 0), 0) }) + ' ' + tr('rc.export.ifc', { n: ctx.rcb.items.length, bars: ctx.rcb.items.reduce((s, i) => s + i.res.groups.reduce((t2, g) => t2 + g.count, 0), 0) + ctx.rcb.loose.reduce((s, g) => s + g.count, 0) + ctx.rcb.hand.reduce((s, g) => s + g.count, 0) }));
  }
  // 0.7 XF.8 (session usd): the steel model as USD — usd-detailcraft.js on cc-usd (./usd/, lib/usd synced)
  async function exportUsd() {
    if (!ctx.built.parts.length) { print(tr('app.export.nothing')); return; }
    const k = await ask({ title: tr('usd.dialog.title'), text: tr('usd.export.lede'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['usda', tr('usd.dialog.format.usda'), 'btn-line'], ['usdc', tr('usd.dialog.format.usdc'), 'btn-line'], ['usdz', tr('usd.dialog.format.usdz'), 'btn-plot']] });
    if (!['usda', 'usdc', 'usdz'].includes(k)) return;
    try {
      const { steelUsd } = await import('./usd-detailcraft.js');
      const r = steelUsd(ctx.built, ctx.marks, { format: k, name: safeName() });
      download(safeName() + '.' + k, new Blob([r.data], { type: k === 'usda' ? 'model/vnd.usda' : k === 'usdz' ? 'model/vnd.usdz+zip' : 'application/octet-stream' }));
      print(tr('usd.done', { name: safeName() + '.' + k, n: r.report.parts }) + (r.report.notes.length ? ' ' + tr('usd.steel.not_in') : ''));
    } catch (err) { print(tr('usd.export.failed', { why: String(err.message || err) })); }
  }
  /**
   * The NC1 files of every part that can have one: { files: [{ name, data }], skipped: [marks] }. With "Markings in NC files" on in Settings, also
   * unmarked: the marks whose pieces have their welded plates at different places, so their file has no plate outlines, and unsigned: those with
   * no room for the part mark.
   */
  function ncFiles() {
    const files = [], skipped = [], bought = boughtMarks(), unmarked = [], unsigned = [];
    for (const row of ctx.marks.parts) {
      const part = ctx.built.byId.get(row.ids[0]);
      const why = ncRefusal(part);
      if (why) { if (!part.bought) skipped.push(row.mark); continue; }
      const info = { order: ctx.model.state.name, mark: row.mark, count: row.count, phase: String(part.phase || 1) };
      if (ctx.settings.ncMarks) {
        const ko = markOutlines(row.ids, ctx.built);
        Object.assign(info, { sign: true, outlines: ko.outlines, under: ko.under });
        if (ko.differ) unmarked.push(row.mark);
      }
      const data = writeNc1(part, info);
      if (info.sign && !/^SI\r$/m.test(data)) unsigned.push(row.mark);
      files.push({ name: row.mark + '.nc1', data });
    }
    return { files, skipped, bought, unmarked, unsigned };
  }
  /** The marks of grating: bought to size, so no file cuts it. */
  const boughtMarks = () => ctx.marks.parts.filter((r) => ctx.built.byId.get(r.ids[0]).bought).map((r) => r.mark);
  /** What the person is told about the marks with no file, with no plate outlines and with no part mark in it. */
  const ncNotes = (made) => [['skipped4', made.skipped], ['bought', made.bought], ['unmarked', made.unmarked], ['unsigned', made.unsigned]].map(([k, marks]) => (marks?.length ? ' ' + tr('app.export.nc.' + k, { marks: marks.join(', ') }) : '')).join('');
  // 0.8 round 3 (EG.40): "Send NC to a machine…". Studio's desktop shell offers `window.ccSendToMachine({ app, kind, files: [{ name, bytes }], note }) → Promise<{ ok, sent, error? }>`
  // (the dialog that picks the machine, studio_PART_3) and the bridge `cadcraftDesktop.machines`; without both the button stays hidden. Files are uploaded, never started from here.
  const machinesReady = () => !!(window.ccSendToMachine && window.cadcraftDesktop && window.cadcraftDesktop.machines);
  async function sendNc() {
    if (!machinesReady()) { print(tr('ncsend.none')); return; }
    const made = ncFiles(), { files } = made;
    if (!files.length) { print(tr(ctx.built.parts.length ? 'app.export.nc.none2' : 'app.export.nothing') + ncNotes(made)); return; }
    const enc = new TextEncoder();
    try {
      const r = await window.ccSendToMachine({ app: 'detailcraft', kind: 'nc1', files: files.map((f) => ({ name: f.name, bytes: typeof f.data === 'string' ? enc.encode(f.data) : f.data })), note: ctx.model.state.name });
      if (r && r.ok) print(tr('ncsend.done', { n: r.sent ?? files.length }) + ncNotes(made) + ' ' + tr('app.export.nc.check'));
      else if (r && r.cancelled) print(tr('ncsend.cancelled'));
      else print(tr('ncsend.failed', { error: String((r && r.error) || '') }));
    } catch (err) { print(tr('ncsend.failed', { error: String(err && err.message || err) })); }
  }
  /**
   * What an add-on's exporter gets from DetailCraft (add-on API `api.files.exporter`, docs/ADDONS-SPEC.md § 5.3; the first one is the Zeman export, DC.133):
   * { name (the file name stem), order (the model's name: the order line of the NC files), built, marks, selection: [ids of the selected parts],
   *   ncRefusal(part), writeNc(part, { order, mark, count, phase }) (nc1.js), zip(files) }. Its write() returns the file's data, or
   * { data, name?, message? } (data null = nothing to save; the message is said either way).
   */
  function exportInput() {
    const ids = [];
    for (const r of ctx.selection || []) {
      if (r.kind === 'member') ids.push(r.id);
      else if (r.kind === 'conn') for (const p of ctx.built.parts) if (p.conn === r.id) ids.push(p.id);
    }
    return { name: safeName(), order: ctx.model.state.name, built: ctx.built, marks: ctx.marks, selection: ids.filter((id) => ctx.built.byId.has(id)), ncRefusal, writeNc: writeNc1, zip };
  }
  async function exportWith(ex) {
    try {
      const out = await ex.write(exportInput());
      const plain = out && typeof out === 'object' && !(out instanceof Uint8Array) && !(out instanceof ArrayBuffer) && !(out instanceof Blob);
      const o = plain ? out : { data: out };
      if (o.data === null || o.data === undefined) { print(o.message ? String(o.message) : tr('app.export.addon.nothing', { label: ex.label })); return; }
      const name = String(o.name || safeName() + ex.extension);
      download(name, o.data instanceof Blob ? o.data : new Blob([o.data], { type: ex.mime }));
      print(o.message ? String(o.message) : tr('app.export.addon.done', { file: name }));
    } catch (err) { print(tr('app.export.addon.failed', { label: ex.label, error: String(err && err.message || err) })); }
  }
  function exportNc1() {
    const made = ncFiles(), { files } = made;
    if (!files.length) { print(tr(ctx.built.parts.length ? 'app.export.nc.none2' : 'app.export.nothing') + ncNotes(made)); return; }
    download(safeName() + ' NC.zip', new Blob([zip(files)], { type: 'application/zip' }));
    print(tr('app.export.nc.done', { n: files.length }) + ncNotes(made) + ' ' + tr('app.export.nc.check'));
  }
  // NC files: with an add-on that writes another file set switched on (window.ccAddons.exporters()), ask which; with none, the DSTV files at once, as before
  function exportNc() {
    const extra = (window.ccAddons && typeof window.ccAddons.exporters === 'function' ? window.ccAddons.exporters() : []) || [];
    if (!extra.length) return exportNc1();
    return ask({ title: tr('app.export.nc.ask.title'), text: tr('app.export.nc.ask.text'),
      buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ...extra.map((x) => [x.id, x.label, 'btn-line']), ['nc1', tr('app.export.nc.ask.nc1'), 'btn-plot']] }).then((k) => {
      if (k === 'nc1') return exportNc1();
      const ex = extra.find((x) => x.id === k);
      return ex ? exportWith(ex) : undefined;
    });
  }
  /** FX.852: one DXF per plate mark, the true outline and holes at full size, zipped. */
  function exportCutDxf() {
    const files = cutFiles(ctx.built, ctx.marks), off = cutRefused(ctx.built, ctx.marks);
    const notes = ncNotes({ bought: boughtMarks() }) + (off.length ? ' ' + tr('app.export.cutdxf.off', { marks: off.join(', ') }) : '');
    if (!files.length) { print(off.length ? notes.trim() : tr('app.export.cutdxf.none') + notes); return; }
    download(safeName() + ' DXF.zip', new Blob([zip(files)], { type: 'application/zip' }));
    print(tr('app.export.cutdxf.done', { n: files.length }) + notes);
  }
  function exportBom() {
    const t = bomTables(ctx.marks, ctx.built.bolts);
    download(safeName() + ' BOM.csv', '﻿' + sectionsCsv([[tr('app.k.parts'), t.parts], [tr('app.k.assemblies'), t.assemblies], [tr('app.rep.bolts'), t.bolts]]), 'text/csv');
    print(tr('app.export.bom', { n: ctx.marks.parts.length }));
  }

  function exportNest() {
    const T = cutListTables(nestResult()), plates = plateCutTable(ctx.built, ctx.marks);
    const sheets = plateSheetTable(ctx.built, ctx.marks, ctx.settings.nest).table;   // FX.1358
    download(safeName() + ' ' + tr('nest.file') + '.csv', '\ufeff' + sectionsCsv([[tr('nest.summary'), T.summary], [tr('nest.bars'), T.bars], ...(T.splices.length ? [[tr('nest.splices', { n: T.splices.at(-1)[3] }), T.splices]] : []), ...(plates.length ? [[tr('nest.plates'), plates]] : []), ...(sheets.length ? [[tr('nest.sheet.title', { n: sheets.length - 1 }), sheets]] : [])]), 'text/csv');
    print(tr('nest.saved'));
  }
  function exportReport() {
    const rep = phaseReport(ctx.model.state, ctx.built, ctx.marks, ctx.schedule);
    download(safeName() + ' ' + tr('rep.file') + '.csv', '\ufeff' + reportCsv(rep), 'text/csv');
    print(tr('rep.saved.csv', { n: rep.phases.length }));
  }
  async function exportReportPdf() {
    const rep = phaseReport(ctx.model.state, ctx.built, ctx.marks, ctx.schedule);
    const pages = reportSheets(rep, { paper: ctx.settings.paper, model: ctx.model.state.name, date: localDay() });
    const { bytes, missing } = await toPdf(pages, { title: tr('rep.title') });
    download(safeName() + ' ' + tr('rep.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' }));
    print(tr('rep.saved.pdf', { n: pages.length, paper: paperLabel(ctx.settings.paper) }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  }
  function exportKiss() {
    if (!ctx.built.parts.length) { print(tr('kiss.empty')); return; }
    const metric = ctx.settings.kiss === 'auto' ? kissMetric(ctx.built) : ctx.settings.kiss === 'metric';
    const r = kissFile(ctx.model.state, ctx.built, ctx.marks, { metric, revs: revsByNumber(ctx.model.state.issues) });
    download(safeName() + '.kss', r.text, 'text/plain');
    print(tr('kiss.saved', { job: r.job, units: tr(metric ? 'kiss.metric' : 'kiss.imperial'), d: r.counts.D, m: r.counts.M }));
  }
  function exportBending() {
    if (!ctx.schedule.rows.length) { print(tr('app.export.bending.none')); return; }
    download(safeName() + ' ' + tr('app.export.bending.file') + '.csv', '﻿' + toCsv(scheduleTable(ctx.schedule.rows, { codes: ctx.settings.shapeCodes, naming: ctx.settings.barNames, fittings: ctx.schedule.fittings, barOf: rcBarOf })), 'text/csv');
    print(tr('app.export.bending', { n: ctx.schedule.rows.length }));
  }

  return { exportCutDxf, exportIfc, exportUsd, machinesReady, sendNc, exportNc, exportBom, exportNest, exportReport, exportReportPdf, exportKiss, exportBending };
}
