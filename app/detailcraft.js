/* SPDX-License-Identifier: Apache-2.0 */
/**
 * detailcraft.js — the DetailCraft page: toolbar, panels, the 3D view, reports and exports.
 * Every model edit goes through model.change() (one undo step). The model is rebuilt into parts
 * (build.js), marked (marks.js) and scheduled (rebar.js) after every change; the view and panels
 * redraw from that. Model text reaches the page only through el() (text nodes) — files are untrusted.
 * Nothing is uploaded: open reads a local file, save and exports download.
 * Edit: several things can be selected (Shift/Ctrl+click adds or takes away, Ctrl+A selects all); Copy/Cut put the
 * members and footings (with their connections, holes and copes) on a clipboard kept in memory and in localStorage
 * "detailcraft.clipboard" (another tab can paste; read back through clipboard.js readClip, as untrusted as a file);
 * Paste follows the pointer and lands on the grid intersection clicked (or a typed offset / grid in Properties),
 * Paste in place keeps the coordinates, Duplicate pastes at the Settings offset. Each is one undo step.
 * Settings › DetailCraft (settings.inc; localStorage "detailcraft.settings"): steel for new members (US / EN),
 * the duplicate/paste offset, copy connections with members, show bolts in 3D; the office's name, address lines and drawn by,
 * kept as { key, label, value } fields (office.js) and printed in the title block of drawings and shop drawings, and its logo (logo.js).
 * Select and change (0.4 D1): a drag in Plan / Elevation (Shift+drag in 3D) draws a selection window (winsel.js: to the
 * right = wholly inside, to the left = touching; Shift adds); Properties of a selection has "Change on all of them" (one
 * property on many members, transform.js applyToMany) and "Move, rotate, mirror" (transform.js; by offset, by picking two
 * grid intersections with the Move tool (M), rotate about the selection's middle or a node, mirror in a grid line; optionally
 * keeping the original). Each is one undo step. New strings since 0.4 go through t() (lang/en.json).
 * Phases (0.4 D13): the Phases panel lists the model's phases (show / hide in the view and window selection, names, part
 * counts, add, remove an empty one), which phase new parts go in, and "Number marks per phase" (marks.js perPhase).
 * Properties set a part's phase; several selected: one phase for all.
 * Files (0.4 W2.19, 1.4): open, drop, save, exports, files the desktop app starts with and the start screen's recent list
 * all go through the shell's host.js — the browser's picker and downloads, or the desktop's dialogs and saving in place.
 * Autosave (0.4 1.2, the shell's app-autosave.js): the open model is one document; a copy is kept while it has unsaved
 * changes and offered back by the shell's "Recover your work?" after a crash.
 * Reference pictures (0.8 D8.15, picture.js): a copied area of a sheet (MarkupCraft's Copy area: the PNG on the system
 * clipboard, the clip in localStorage "cadcraft.areaclip", areaclip.js) pastes as a picture lying on a level at its true size.
 * Ctrl+V / Edit › Paste take the copied area when it was copied after DetailCraft's own clipboard; else the parts as before.
 * On Ctrl+V the browser's paste event shows what the system clipboard holds: a picture of another size there (copied later,
 * from somewhere else) stops the area paste. A picture pasted another way (the browser's menu) whose size is the clip's
 * (areaclip.js sameImage) uses the clip's size too. Selected alone, moved by dragging, deleted, one undo step each.
 * window.detailcraft exposes the model and actions for the browser check.
 */
import { el, fillDl } from './ui-util.js';
import { Model, modelFromImport, importLossText, olderCopy, starterState, gridsFromSpacings, spacingsOf, nodeName, pointAt, MATERIALS, defaultsFor, connPhase, recoverText } from './model.js';
import { followJournal } from './history/index.js';   // 0.10 PERF.24
import { getProfile, catalogGroups, plateName, CUSTOM_KINDS, describe, holeFaces, cleanCustom, cleanLibrary, DIM_BOX } from './profiles.js';
import { build } from './build.js';
import { markParts, bomTables, markFootings } from './marks.js';
import { setSheetUnits } from './sheet-units.js';   // detailcraft#46
import { keptFrom } from './kept-marks.js';
import { findJoints, similarJoints, similarColumns, freeSplices, similarSplices, freeBraceEnds, similarBraceEnds, freeMitres, similarMitres, PARAM_LABELS, PARAM_HELP, PARAM_CHOICES, dg1Row, isBeamEnd, DEFAULTS_OF } from './connections.js';
import { STAIR_DEFAULTS, stairGeometry } from './stair.js';
import { barLabel, bendingSchedule, scheduleTable, FOOTING_DEFAULTS, shapeCode, scheduleDims } from './rebar.js';
import { nestBars, piecesFromMarks, cutListTables, plateCutTable, plateSheetTable, readStockBy } from './nest.js';
import { installAgents } from './agents.js';
import { mountDetailShell } from './shell-mount.js';   // 0.8 round 3: the shell's seven modules (calc, reasons, totals, lessons, Suggest, activity, Ask)
import { writeIfc, guidFor } from './ifc.js';
import { mountIds } from './ids-ui.js';   // 0.7.1 71.25: Output › Check against IDS… (cc-ids in ./ids/)
import { shopRefusal } from './shop.js';
import { cleanFields, officeTyped, officeFill, OFFICE_BOXES } from './office.js';   // the office's name, address lines and drawn by (title blocks)
import { LOGO_KEY, logoField } from './logo.js';   // and its logo
import { mountLogo } from './logo-ui.js';
import { cleanLabels, blockFields } from './title-fields.js';   // the model's own title block fields
import { mountTitleFields } from './title-fields-ui.js';
import { mountProfileEdit } from './profile-edit-ui.js';
import { sameProfile } from './profiles.js';
import { toPdf } from './pdf.js';
import { sampleModel } from './sample.js';
import { PAPER_KEYS, paperLabel, DEFAULT_PAPER, isPaperKey, customKey, paperOf } from './paper.js';
import { membersOf, connKind } from './connections.js';
import { DIM_DEFAULTS, cleanDims } from './dim-style.js';   // how the drawings are dimensioned
import { mountSheetSetup } from './sheet-setup-ui.js';   // the settings about sheets as a file
import { paramsFor } from './dim-adjust.js';
import { phaseReport, reportTables } from './report.js';
import { getHost } from "./host.js";
import { Autosave } from "./app-autosave.js";
import { handoffParam, takeHandoff } from "./handoff.js";
import { clipSegments, CLIP_KEY } from './clipboard.js';
import { pictureSizeMm, pictureCorners, areaClipNewer, OPACITY_MIN, cleanPicture, srcHash } from './picture.js';
import { mountMyObjects } from './myobjects/my-objects.js';   // 0.12 PO.3: My objects (lib/myobjects, synced)
import { objectPicture } from './object-picture.js';   // 0.12 PO.3: a Library object's plan as a reference picture
import { mountViewCube, mountAxisIcon } from './viewcube.js';
import { t as tr, has as hasKey } from './i18n.js';   // t() of the language files, named tr here: t is a common local name in this file
import { lazyStrings as langStrings } from './i18n.js';
let langStringsOnce = null;   // one proxy, so the problem templates are built once (problems-detailcraft.js caches on identity)
import { dcProblems, anchorOf } from './problems-detailcraft.js';   // 0.7.1 → 0.8: the shell's Problems (docs/0.8-PROBLEMS-SPEC.md)
import { elevDepthOf } from './elevdepth.js';   // DC.132: the depth of an elevation
import { readNum, readCount } from './numtext.js';   // 0.6 DF.3: arithmetic in number boxes
import { mountBarUi } from './bar-ui.js';   // MW.1513
import { rcPoints } from './rc-move.js';
import { handPoints, moveXf, transformRefs, ghostLines, manyPatchable, applyToMany } from './transform.js';
import { selectionItems, windowSelect } from './winsel.js';
import { similarRefs, sameRefs } from './select-like.js';
import { recognizeJoints, applyJoints } from './recognize.js';
import { Hidden } from './view-hidden.js';
import { mountSelectFilter } from './select-filter-ui.js';
import { threeCubeOptions } from './viewcube-three.js';
import { constructability } from './constructability.js';   // 0.8 EG.43: constructability checks in Problems
import { mountDetailIssues } from './issues-detail.js';   // 0.10 BK.48 (bk-r3-stages-10): the shared issue history: DetailCraft's sheet issues, records against them
import { mountSupply } from './supply-ui.js';   // 0.8 round 3, EG.51: the Supply tab (supplier stock and lead times against the cut list's bars)
import { mountFraming } from './framing-ui.js';   // 0.8 EG.6: the Framing tab (timber / light-gauge panels, cut lists, shop drawings)
import { mountCorbel } from './corbel-ui.js';   // MW.1055: the Corbels tab
import { mountDapped } from './dapped-ui.js';   // MW.1413: the Dapped ends tab
import { mountFoundation } from './foundation-ui.js';   // 0.8 EG.5: the Foundation tab (footing design checks)
import { mountCongestion } from './congestion-ui.js';   // 0.8 EG.74: the Congestion tab (rebar heat map per footing)
import { lapPlace } from './rc/laps.js';
import { nibsOver } from './placed-rc.js';   // MW.1506
import { beamFrame, columnFrame } from './rc/elements.js';
import { rcBuild, mergeSchedule, rcProblems, rcAnchor, barOf as rcBarOf } from './rc-detail.js';
import { dcInterfaces } from './interfaces-detailcraft.js';   // 0.10 BK.20 (bk-r3-checks-10): LOD 350 interface rules on walls with openings (lib/modelaudit)   // 0.9 RC.1: reinforced concrete detailing (cc-rc in ./rc/)
import { mountRc } from './rc-ui.js';   // 0.9 RC.1: the Concrete tab, an element's properties, reinforcement shop drawings
import { genDefaults } from './stair-ui.js';   // 0.10 SU.1814c: the steel stair generator's fields and results
import { mountAutopilot } from './autopilot-ui.js';   // 0.8 EG.73: the Autopilot tab (connections for the open joints)
import { mountErection } from './erection-ui.js';   // 0.8 EG.72: the Erection tab (crane chart, picks, the movie file)
import { mountAnalysis } from './analysis-ui.js';   // 0.6 LC.4: the Analysis tab (frame analysis, an aid, not a code check)
import { writeModel } from './save-file.js';
import { mountUndoHook } from './undo-hook.js';   // 0.9 EG.77: tells Studio each finished step
import { leaveSession } from './live-session.js';
import { mountExports } from './export-ui.js';
import { mountMitre } from './mitre-ui.js';
import { mountXf } from './xf-ui.js';
import { mountClipboard } from './clipboard-ui.js';
import { mountDrawings } from './drawings-ui.js';
// 0.15 PERF.51: ifc-import-ui.js (and ifc-import.js, 47 KB) is read on the first IFC file opened, not at start
import { mountFootingStair } from './footing-stair-ui.js';
import { mountClash } from './clash-ui.js';
import { mountReportPanel } from './report-panel-ui.js';
import { mountConnProps } from './conn-props-ui.js';
import { mountPrepUi } from './prep-ui.js';   // FX.1153 / FX.1154: weld edge preparation and cone holes
import { mountWelds } from './weld-ui.js';   // MW.659: the Welds tab, class and treatment, spot welds
import { mountMemberProps } from './member-props-ui.js';
import { mountManyProps } from './many-props-ui.js';
import { mountToolOptions } from './tool-options-ui.js';
import { mountConnAdd } from './conn-add-ui.js';
import { mountPlace } from './place-ui.js';
import { mountFreeUi } from './free-ui.js';   // FX.852: single bolts and single welds placed freely
import { mountPlateUi } from './plate-ui.js';   // FX.852: plates by their outline, the tapered beam, welded assemblies
import { mountReportsSplitter } from './reports-splitter.js';   // 0.15 FX.1115
import { mountPlant } from './plant-ui.js';   // 0.13 FX.745: Place > Plant steel

const root = document.querySelector('[data-detailcraft]');
if (root) start(root);

const r1 = (v) => String(Math.round(v * 10) / 10);
const mm = (v) => String(Math.round(v));
const kg = (v) => v.toFixed(1);

async function start(root) {
  // PERF.71 round two (perf-finish-11 code): the closure's mutable state in one object (tools/perf/main-state.mjs); was one `let` each
  const ST = { mine: undefined, model: undefined, built: undefined, marks: undefined, schedule: undefined, tool: undefined, sel: undefined, multi: undefined, pickReady: undefined, pickLast: undefined, pickGuids: undefined, shellMount: undefined, pasteClip: undefined, moveRefs: undefined, curPhase: undefined, pending: undefined, viewMode: undefined, reportTab: undefined, idsUi: undefined, frameProblems: undefined, frameProblemsSet: undefined, problemsSync: undefined, breakSet: undefined, breakProblems: undefined, consSet: undefined, consTimer: undefined, consCache: undefined, supply: undefined, supplySet: undefined, framing: undefined, frmSet: undefined, foundation: undefined, fndSet: undefined, corbel: undefined, cbSet: undefined, congestion: undefined, congSet: undefined, rcUi: undefined, rcSet: undefined, ifaceSet: undefined, rcb: undefined, autopilot: undefined, erection: undefined, extraProblems: undefined, extraSet: undefined, autoProblems: undefined, autoSet: undefined, analysis: undefined, workspace: undefined, view: undefined, viewCube: undefined, axisIcon: undefined, cubeOpts: undefined, cornerShown: undefined, settings: undefined, buildVer: undefined, clip: undefined, clipRaw: undefined, fid: undefined, saveTarget: undefined, leaving: undefined, clashRes: undefined, clashTol: undefined, dwgSet: undefined, lastFocus: undefined, copyPending: undefined, guidMap: undefined, guidBuilt: undefined, guidName: undefined };
  const $ = (s) => root.querySelector(s);
  const ui = {
    tools: $('.dc-tools'), file: $('[data-file]'), name: $('[data-model-name]'),
    gridForm: $('[data-grid-form]'), gx: $('[data-gx]'), gxs: $('[data-gxs]'), gy: $('[data-gy]'), gys: $('[data-gys]'),
    levelForm: $('[data-level-form]'), levels: $('[data-levels]'), levelAdd: $('[data-level-add]'),
    profileForm: $('[data-profile-form]'), pkeep: $('[data-pkeep]'), myList: $('[data-my-list]'), pname: $('[data-pname]'), pkind: $('[data-pkind]'), pdims: $('[data-pdims]'), customList: $('[data-custom-list]'),
    marks: $('[data-marks]'), phases: $('[data-phases]'), stage: $('[data-stage]'), canvas: $('[data-canvas]'), hint: $('[data-hint]'), drop: $('[data-drop]'), nogl: $('[data-nogl]'),
    vlevel: $('[data-vlevel]'), vgrid: $('[data-vgrid]'), vdepth: $('[data-vdepth]'), vdepthBox: $('[data-vdepth-box]'),   // DC.132
    edepthForm: $('[data-edepth-form]'), edepth: $('[data-edepth]'), edepthList: $('[data-edepth-list]'),
    propsH: $('[data-props-h]'), props: $('[data-props]'),
    report: $('[data-report]'), countProblems: $('[data-count-problems]'), countClashes: $('[data-count-clashes]'),
    shop: $('[data-shop]'), shopH: $('[data-shop-h]'), shopCanvas: $('[data-shop-canvas]'), shopNote: $('[data-shop-note]'), shopPdf: $('[data-shop-pdf]'), shopAll: $('[data-shop-all]'), shopSheet: $('[data-shop-sheet]'), shopClose: $('[data-shop-close]'),
    node: $('[data-node]'), status: $('[data-status]'), counts: $('[data-counts]'),
    dwg: $('[data-dwg]'), dwgSheet: $('[data-dwg-sheet]'), dwgCanvas: $('[data-dwg-canvas]'), dwgNote: $('[data-dwg-note]'),
    dwgOne: $('[data-dwg-one]'), dwgAll: $('[data-dwg-all]'), dwgClose: $('[data-dwg-close]'),
    dwgPaper: $('[data-dwg-paper]'), shopPaper: $('[data-shop-paper]'), dwgFormat: $('[data-dwg-format]'), dwgLayers: $('[data-dwg-layers]'),
    dwgOneLabel: $('[data-dwg-one-label]'), dwgAllLabel: $('[data-dwg-all-label]'),
    issueStatus: $('[data-issue-status]'), issueNote: $('[data-issue-note]'), issueOne: $('[data-issue-one]'), issueAll: $('[data-issue-all]'),
  };
  // 0.11 PERF.78 (perf-finish-11 r2): the Properties panel section for each kind of selected thing (was an else-if chain in renderProps; same
  // order of work, same nodes). Each entry sets the panel head and pushes its rows into `body`.
  // Declared up here (it only names closure bindings inside the entries) so renderProps can run at any point of the start-up.
  const PROPS_BY_KIND = {
    member: (body) => { const m = ST.model.member(ST.sel.id); ui.propsH.textContent = typeName(m.type) + (ST.marks.partMark.get(m.id) ? ' ' + ST.marks.partMark.get(m.id) : ''); body.push(...memberProps(m)); },
    conn: (body) => { const c = ST.model.connection(ST.sel.id); ui.propsH.textContent = tr('app.props.' + connKind(c)); body.push(...connProps(c)); },
    stair: (body) => { const x = ST.model.stair(ST.sel.id); ui.propsH.textContent = tr('app.props.stair', { mark: (ST.marks.asmMark.get(x.id + '.stringerL') || ST.marks.asmMark.get(x.id + '.f1stringerL') || '') }); body.push(...stairProps(x), ...(ST.welds?.assemblyBlocks(ST.built.parts.filter((p) => p.stair === x.id).map((p) => p.id)) || [])); },
    picture: (body) => { const p = ST.model.picture(ST.sel.id); ui.propsH.textContent = tr('pic.props'); body.push(...pictureProps(p)); },
    footing: (body) => { const f = ST.model.footing(ST.sel.id); ui.propsH.textContent = tr('app.props.footing', { mark: ST.marks.footingMark.get(f.id) || '' }); body.push(...footingProps(f)); },
    rc: (body) => { const x = ST.model.state.rc.elements.find((q) => q.id === ST.sel.id); ui.propsH.textContent = ST.rcb.labels.get(x.id) || tr('rc.kind.' + x.kind); body.push(...ST.rcUi.props(x)); },
    rchand: (body) => { const x = ST.model.state.rc.placed.find((q) => q.id === ST.sel.id); ui.propsH.textContent = tr(x.set ? 'rc.hand.props.set' : 'rc.hand.props.bar'); body.push(...barUi.props(x)); },   // MW.1513
    rcbar: (body) => { ui.propsH.textContent = tr('rc.props.loose'); body.push(el('p', { className: 'dc-note' }, describeRef(ST.sel)), el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMakePlaced: '' }, onclick: () => barUi.fromLoose([ST.sel.id]) }, tr('rc.hand.lap.loose.make')), el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete')))); },
  };
  // My profiles: custom profiles kept in this browser (localStorage), copied into every new model
  const MY_KEY = 'detailcraft.myprofiles';
  const readMine = () => { try { return cleanLibrary(JSON.parse(localStorage.getItem(MY_KEY) || '[]')); } catch { return []; } };
  ST.mine = readMine();
  const writeMine = () => { try { localStorage.setItem(MY_KEY, JSON.stringify(ST.mine)); return true; } catch { print(tr('app.mine.nosave')); return false; } };
  const freshState = () => { const s = starterState(tr('app.model.untitled')); s.profiles = ST.mine.map((p) => ({ ...p })); return s; };
  const isKept = (p) => ST.mine.some((x) => sameProfile(x, p));
  /** Keeps a profile in My profiles, in the place of `was` when the list has that one; false (and a message) when another one already has its name. */
  function keepProfile(p, was = null) {
    const r = cleanCustom(p);
    if (!r.ok) { print(r.error); return false; }
    const rest = was ? ST.mine.filter((x) => !sameProfile(x, was)) : ST.mine, old = rest.find((x) => x.name.toUpperCase() === r.profile.name.toUpperCase());
    if (old) {
      if (JSON.stringify(old) === JSON.stringify(r.profile)) return true;
      print(tr('app.mine.taken', { name: r.profile.name })); return false;
    }
    if (rest.length >= 200) { print(tr('app.mine.full')); return false; }
    ST.mine = [...rest, r.profile];
    return writeMine();
  }

  ST.model = new Model(freshState());
  const undoHook = mountUndoHook({ getModel: () => ST.model });   // 0.9 EG.77 undo across apps (follows the model when a file opens: attach)
  ST.built = null;
  ST.marks = null;
  ST.schedule = null;
  ST.tool = 'select';
  ST.sel = null;                      // { kind: 'member'|'conn'|'footing'|'stair', id } when one thing is selected
  ST.multi = [];                      // two or more refs when several are (sel is then null)
  function selected() { return ST.multi.length ? ST.multi : ST.sel ? [ST.sel] : []; }
  const selListeners = new Set();      // the shell's design reasons listen for the selection (shell-mount.js)
  ST.pickReady = false;
  ST.pickLast = '';
  ST.pickGuids = null;   // SC.5: the pick adapter (announcePick, near the end): on once the page is up
  ST.shellMount = null;               // the shell's seven modules, attached after the assistants below
  ST.pasteClip = null;                // the clipboard being placed by the paste tool
  ST.moveRefs = null;                 // what the Move tool moves (the selection when it started)
  ST.curPhase = 1;                    // new members and footings go in this phase (D13)
  ST.hidden = new Hidden();            // pieces hidden one by one (view-hidden.js; view only)
  const hiddenPhases = new Set();      // phases not drawn, not picked, not selected by Ctrl+A or a window (view only)
  ST.pending = null;                  // first node of a two-point placement
  ST.viewMode = '3d';
  ST.reportTab = 'problems';
  ST.idsUi = null;                    // 0.7.1 71.25: the IDS check of the IFC export (ids-ui.js)
  ST.frameProblems = null;
  ST.frameProblemsSet = null;   // the Analysis tab's concrete / seismic problems (0.8 SU.1056): kept until the shell's Problems is there
  ST.problemsSync = null;             // the shell's Problems (manifest "problems"): hands build.js's problems over after every rebuild
  ST.breakSet = null;
  ST.breakProblems = [];
  ST.consSet = null;
  ST.consTimer = 0;
  ST.consCache = new Map();
  ST.supply = null;
  ST.supplySet = null;
  ST.framing = null;
  ST.frmSet = null;
  ST.foundation = null;
  ST.corbel = null;
  ST.cbSet = null;
  ST.dapped = null;
  ST.deSet = null;
  ST.fndSet = null;
  ST.congestion = null;
  ST.congSet = null;
  ST.rcUi = null;
  ST.rcSet = null;
  ST.ifaceSet = null;
  ST.rcb = null;
  ST.autopilot = null;
  ST.erection = null;
  ST.extraProblems = [];
  ST.extraSet = null;
  ST.autoProblems = [];
  ST.autoSet = null;   // the Erection tab (0.8 EG.72) and the problems of the round-2 checks, kept until the shell's Problems is there
  ST.analysis = null;                 // the Analysis tab (0.6 LC.4, analysis-ui.js), mounted with the reports below
  ST.workspace = null;                // the workspace layouts (0.7 WS.13, workspace-detailcraft.js): told after every redraw
  const opts = {
    beam: { ...defaultsFor('beam') }, column: { ...defaultsFor('column'), to: '' }, brace: { ...defaultsFor('brace') },
    plate: { t: 20, w: 200, material: 'A36', position: 'middle', rotation: 0 },
    footing: { L: FOOTING_DEFAULTS.L, B: FOOTING_DEFAULTS.B, H: FOOTING_DEFAULTS.H, concrete: FOOTING_DEFAULTS.concrete, mat: { ...FOOTING_DEFAULTS.mat }, starters: { ...FOOTING_DEFAULTS.starters } },
    stair: { ...STAIR_DEFAULTS, tread: { ...STAIR_DEFAULTS.tread }, rise: 0 },      // rise 0 = up to the next level (D23)
    steelStair: { ...genDefaults(), tread: { ...genDefaults().tread }, rise: 0 }, useGen: false,   // 0.10 SU.1814c: the generator's settings, and whether the Stair tool places one
  };

  // ---- the 3D view (WebGL may be missing: everything else still works) ----
  ST.view = null;
  // FX.852: made before the placing code, which hands it the clicks of its two tools (the field helpers below are only read when used)
  const plateUi = mountPlateUi({
    ST, opts, print, edit, ui,
    get renderProps() { return renderProps; }, get setSelection() { return setSelection; }, get setView() { return setView; },
    get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; }, get materialOptions() { return materialOptions; },
  });
  const freeUi = mountFreeUi({
    ST, opts, print, edit, plateUi,
    get renderProps() { return renderProps; },
    get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; },
  });
  // MW.1513: bars placed by hand and sets along a path (bar-ui.js)
  const barUi = mountBarUi({
    ST, opts, print, edit, plateUi,
    get renderProps() { return renderProps; }, get setTool() { return setTool; }, get setSelection() { return setSelection; }, get deleteSelection() { return deleteSelection; },
    get field() { return field; }, get numIn() { return numIn; }, get textIn() { return textIn; }, get selectIn() { return selectIn; }, get phaseField() { return phaseField; },
    get xfBlock() { return xfBlock; },
  });
  const { placeAt, placeLine } = mountPlace({
    ST, opts, print, edit, setTool, plateUi, freeUi, barUi,
    get runXf() { return runXf; },
    get pasteClipAt() { return pasteClipAt; },
    get mm() { return mm; },
    get r1() { return r1; },
  });
  try {
    const { View3D } = await import('./view3d.js');
    ST.view = new View3D(ui.canvas, {
      onPick: (ref, e) => { pick(ref, e); },
      onNode: placeAt,
      onHoverNode: (n) => { ui.node.value = n ? nodeName(ST.model.state, n.p) : ''; barUi.hover(n); },
      onWindow: windowPicked,
    });
  } catch (err) {
    ui.nogl.hidden = false;
    ui.canvas.hidden = true;
    console.warn('DetailCraft: no 3D view —', err?.message || err);
  }

  function print(msg) { ui.status.textContent = msg; }
  if (ST.view) ST.view.pictureSrc = (h) => ST.model.pictureSrcs.get(h);   // D8.15: the PNGs are the Model's, not the state's

  // ---- corner indicator (Settings › DetailCraft): the view cube (viewcube.js through viewcube-three.js) | the X/Y/Z axis
  // icon | none — in the 3D view only (plan and elevation are fixed square views)
  ST.viewCube = null;
  ST.axisIcon = null;
  ST.cubeOpts = null;
  ST.cornerShown = '';
  if (ST.view) {
    ST.cubeOpts = threeCubeOptions({ camera: () => ST.view.camera, controls: () => ST.view.controls, render: () => ST.view.render(), home: () => ST.view.fit() });
    ST.viewCube = mountViewCube(ui.stage, { ...ST.cubeOpts, i18n: { t: tr, has: hasKey } });   // the view cube's words from our language file
    ST.axisIcon = mountAxisIcon(ui.stage, { getView: ST.cubeOpts.getView, i18n: { t: tr, has: hasKey } });
    ST.view.onRender = () => { syncCorner(); ST.viewCube.update(); ST.axisIcon.update(); };
    ui.canvas.addEventListener('pointerdown', () => ST.cubeOpts.stop(), true);
    // touch (S.8): a long press adds the part to the selection or takes it out — a tablet has no Shift
    ST.view.onLongPress = (ref) => {
      if (ST.tool !== 'select') return;
      pick(ref, { shiftKey: true });
      navigator.vibrate?.(15);
    };
    // D2: press on a selected part and drag moves the selection (snapping the held part onto grid intersections)
    let dragRefs = null;
    ST.view.dragParts = {
      can: (ref) => ST.tool === 'select' && ref.kind !== 'conn' && selected().some((r) => refKey(r) === refKey(ref)),
      start: (ref) => {
        dragRefs = selected().filter((r) => r.kind !== 'conn');
        if (!dragRefs.length) return null;
        const m = ref.kind === 'member' ? ST.model.member(ref.id) : null, f = ref.kind === 'footing' ? ST.model.footing(ref.id) : null, st = ref.kind === 'stair' ? ST.model.stair(ref.id) : null;
        const pic = ref.kind === 'picture' ? ST.model.picture(ref.id) : null;   // D8.15: its middle and corners snap onto grid intersections
        const hb = ref.kind === 'rchand' ? ST.model.state.rc?.placed?.find((q) => q.id === ref.id) : null;   // MW.1513
        const ce = ref.kind === 'rc' ? ST.model.state.rc?.elements.find((q) => q.id === ref.id) : null;
        const points = hb ? handPoints(hb) : ce ? rcPoints(ce) : m ? [m.start, m.end] : f ? [[f.x, f.y, f.top]] : st ? [[st.x, st.y, st.z]] : pic ? [[pic.x, pic.y, pic.z], ...pictureCorners(pic)] : [];
        return { points, ghost: [...ghostLines(ST.model.state, dragRefs, [0, 0, 0]), ...pictureGhost(dragRefs)] };
      },
      move: (off, node) => print(tr(node ? 'drag.snap' : 'drag.free', { x: mm(off[0]), y: mm(off[1]), z: mm(off[2]), node: node ? nodeName(ST.model.state, node) : '' })),
      end: (off) => {
        const refs = dragRefs; dragRefs = null;
        const pics = refs.filter((r) => r.kind === 'picture').map((r) => r.id), parts = refs.filter((r) => r.kind !== 'picture');
        if (!pics.length) { runXf(refs, moveXf(...off), false, { kind: 'move', d: off }); return; }
        // pictures (and any parts with them) move in one undo step
        const r = edit(tr('xf.undo.move'), (tx) => { const x = parts.length ? transformRefs(tx, tx.s, parts, moveXf(...off)) : { members: 0, footings: 0, hand: 0, notes: [] }; tx.movePictures(pics, off); return x; });
        if (!r) return;
        setSelection(refs);
        print(tr('pic.moved', { n: pics.length, x: mm(off[0]), y: mm(off[1]), z: mm(off[2]) }) + (parts.length ? ' ' + tr('xf.done.move', { what: whatText(r.members, r.footings, r.hand, r.rc), x: mm(off[0]), y: mm(off[1]), z: mm(off[2]) }) : '') + r.notes.map((n) => ' ' + tr(n.key, { n: n.n })).join('') + ' ' + tr('xf.undo.hint'));
      },
      cancel: () => { dragRefs = null; print(tr('drag.cancel')); },
    };
    // FX.1358: drag a selected plate's corners; MW.1513: and a selected bar's place and turn, or a set's path points
    const gripsOf = (g) => (g.hand ? barUi.grips : plateUi.cornerGrips);
    ST.view.cornerGrips = {
      list: () => [...plateUi.cornerGrips.list(), ...barUi.grips.list()],
      begin: (g) => gripsOf(g).begin?.(g), move: (g, p) => gripsOf(g).move(g, p), end: (g) => gripsOf(g).end(g),
      cancel: () => { plateUi.cornerGrips.cancel?.(); barUi.grips.cancel(); },
    };
    // a grip on each end of the one selected member: drag it to stretch the member (the other end stays put)
    const gripMember = () => { const r = ST.tool === 'select' && !ST.multi.length ? ST.sel : null; const m = r && r.kind === 'member' ? ST.model.member(r.id) : null; return m && m.start && m.end && !m.attach ? m : null; };
    ST.view.endGrips = {
      list: () => { const m = gripMember(); return m ? [{ key: m.id + ':start', id: m.id, which: 'start', p: m.start }, { key: m.id + ':end', id: m.id, which: 'end', p: m.end }] : []; },
      start: (g) => {
        const m = ST.model.member(g.id);
        if (!m) return null;
        const fixed = g.which === 'start' ? m.end : m.start, len = (off) => Math.hypot(...[0, 1, 2].map((i) => g.p[i] + off[i] - fixed[i]));
        print(tr('drag.end.grip', { end: tr('drag.end.' + g.which) }));
        return {
          points: [g.p], ghost: [[fixed, g.p]],
          move: (off, node) => print(tr(node ? 'drag.end.snap' : 'drag.end.free', { len: mm(len(off)), node: node ? nodeName(ST.model.state, node) : '' })),
          end: (off) => {
            const p = g.p.map((v, i) => Math.round((v + off[i]) * 1000) / 1000);
            if (len(off) < 1) { print(tr('drag.end.short')); return; }
            const made = !!ST.model.member(g.id)?.gen;   // made by a rack or platform: asked about first, as in Properties
            if (made && !window.confirm(tr('plant.detach.ask'))) return;
            const r = edit(tr('app.undo.stretch'), (tx) => { if (made) tx.detachMember(g.id); tx.updateMember(g.id, { [g.which]: p }); return true; });
            if (r) print(tr('drag.end.done', { len: mm(len(off)) }) + ' ' + tr('xf.undo.hint'));
          },
          cancel: (click) => { if (!click) print(tr('drag.cancel')); },
        };
      },
    };
    ST.view.placing = ST.tool !== 'select'; ST.view.boxSelect = ST.tool === 'select';   // the tool chosen before the view was made (a fresh page: Select)
    // MW.631: a grip on each lap of the selected beam: drag along the bar (length kept; stops at a zone free of laps and at the bar's ends)
    let lapNow = null;
    const lapPoint = (I, ex, bar, at) => [0, 1, 2].map((k) => I.o[k] + ex[k] * at + I.across[k] * I.ys[bar]);   // MW.1410
    const lapItem = () => { const r = ST.tool === 'select' && !ST.multi.length ? ST.sel : null; const it = r && r.kind === 'rc' ? ST.rcb?.byId.get(r.id) : null; return it && it.el.kind === 'beam' && it.res.info ? it : null; };
    const beamLapGrips = {
      list: () => {
        const it = lapItem(), out = [];
        if (!it) return out;
        // MW.1410: one grip for each lap of each bar, on that bar's own line
        const ex = it.res.info.ex;
        for (const role of ['bot', 'top']) {
          const I = it.res.info[role];
          if (!I || !I.o) continue;
          const r = Math.max(20, Math.min(120, I.lapL / 6, I.spacing ? I.spacing * 0.45 : 120));
          I.centres.forEach((list, bar) => list.forEach((at, j) => out.push({ key: it.el.id + ':' + role + ':' + bar + ':' + j, id: it.el.id, role, bar, j, at, p: lapPoint(I, ex, bar, at), a: [ex[0], ex[1], ex[2]], r })));
        }
        return out;
      },
      begin: (g) => { lapNow = { at: g.at, stop: null }; print(tr('rc.lapdrag.bar.grip', { layer: tr('rc.role.' + g.role), n: g.bar + 1 })); },
      move: (g, delta) => {
        const it = lapItem(); if (!it) return null;
        const I = it.res.info[g.role], ex = it.res.info.ex;
        const q = lapPlace({ x0: I.x0, x1: I.x1, lapL: I.lapL, role: g.role, from: g.at, want: g.at + delta, others: I.centres[g.bar].filter((_, j) => j !== g.j), free: (it.el.lapPlan?.free) || [] });
        lapNow = q;
        print(q.stop === 'zone' ? tr('rc.lapdrag.hint.zone') : q.stop === 'end' ? tr('rc.lapdrag.hint.end') : q.stop === 'lap' ? tr('rc.lapdrag.hint.lap') : tr('rc.lapdrag.at', { at: Math.round(q.at) }));
        return { p: lapPoint(I, ex, g.bar, q.at) };
      },
      end: (g, all) => {
        const it = lapItem(), q = lapNow; lapNow = null;
        if (!it || !q || Math.abs(q.at - g.at) < 0.05) return;
        const at = it.res.info[g.role].centres[g.bar].map((c, j) => (j === g.j ? q.at : Math.round(c * 10) / 10));
        const layer = g.role === 'bot' ? 'bottom' : 'top';   // Shift: every bar of the layer; else this bar alone
        edit(tr('rc.undo.lapdrag'), (tx) => tx.updateRc(g.id, { lapPlan: { by: { [layer]: all ? { at, bars: null, gone: null } : { bars: { [g.bar]: at }, gone: null } } } }));
        print(tr(all ? 'rc.lapdrag.layer.done' : 'rc.lapdrag.bar.done', { layer: tr('rc.role.' + g.role), n: g.bar + 1, at: Math.round(q.at) }));
      },
      cancel: () => { lapNow = null; },
    };
    // MW.1514: and on each lap of a selected placed bar or set
    const lapsOf = (g) => (g.hand ? barUi.lapGrips : beamLapGrips);
    ST.view.lapGrips = {
      list: () => [...beamLapGrips.list(), ...barUi.lapGrips.list()],
      begin: (g) => lapsOf(g).begin(g), move: (g, d, all) => lapsOf(g).move(g, d, all), end: (g, all) => lapsOf(g).end(g, all),
      cancel: (g) => { beamLapGrips.cancel(); barUi.lapGrips.cancel(); },
    };
    // 0.8 Track ID: hand the view to the input-device layer (assets/js/app-devices-ui.js) — one canvas for 3D, Plan and Elevation
    // (kind follows view.mode; Plan / Elevation don't orbit, their controls have rotate off). Moves go through the view's OrbitControls
    // as its own drag and wheel do (_pan × panSpeed, _rotateLeft/_rotateUp at 2π·px/height × rotateSpeed, _dollyIn(1 / f), then
    // update(), whose change event renders); a view cube turn in progress stops first, as a press does; fit = Fit
    const oc = () => ST.view.controls;
    (window.ccViews ||= []).push({ el: ui.canvas, get kind() { return ST.view.mode === '3d' ? '3d' : '2d'; },
      pan(dx, dy) { ST.cubeOpts.stop(); const c = oc(); if (!c.enablePan) return; c._pan(dx * c.panSpeed, dy * c.panSpeed); c.update(); },
      zoom(f, x, y) {
        ST.cubeOpts.stop(); const c = oc(); if (!c.enableZoom || !(f > 0)) return;
        if (x != null && y != null) { const r = ui.canvas.getBoundingClientRect(); c._updateZoomParameters(r.left + x, r.top + y); }   // only acts with zoomToCursor, as the wheel
        c._dollyIn(1 / f); c.update();
      },
      orbit(dx, dy) {
        ST.cubeOpts.stop(); const c = oc(); if (ST.view.mode !== '3d' || !c.enableRotate) return;
        const k = 2 * Math.PI * c.rotateSpeed / Math.max(1, ui.canvas.clientHeight);
        c._rotateLeft(dx * k); c._rotateUp(dy * k); c.update();
      },
      fit: () => ST.view.fit() });
  }
  function syncCorner() {
    if (!ST.viewCube) return;
    const want = ST.view.mode === '3d' ? ST.settings.corner : 'none';
    if (want !== ST.cornerShown) { ST.cornerShown = want; ST.viewCube.setVisible(want === 'cube'); ST.axisIcon.setVisible(want === 'axes'); }
  }

  // ---- settings (Settings › DetailCraft, settings.inc; conveniences for this viewer, kept in this browser) ----
  const SET_KEY = 'detailcraft.settings';
  const DIM_BOXES = new Map([['dcDimGroup', 'group'], ['dcDimHoles', 'holes'], ['dcDimEdges', 'edges'], ['dcDimHeights', 'heights'], ['dcDimOverall', 'overall']]);
  const SET_DEFAULTS = { steel: 'us', offset: [6000, 0, 0], conns: true, bolts: true, bars3d: 'show', corner: 'cube', paper: DEFAULT_PAPER, block: 'corner', asmDims: 'all', dims: { ...DIM_DEFAULTS }, cadLayers: 'dc', kiss: 'auto', ncMarks: false, barNames: 'imperial', shapeCodes: 'dc', dragSel: 'rect', nest: { stock: [6000, 12000], kerf: 3, trim: 0, keep: 500, sheet: [3000, 1500] }, office: [], titleLabels: null };
  const STEEL = {
    us: { beam: ['W16x26', 'A992'], column: ['W12x50', 'A992'], brace: ['HSS6x6x1/4', 'A500 Gr C'], plate: 'A36' },
    eu: { beam: ['IPE300', 'S355'], column: ['HEB200', 'S355'], brace: ['HEA160', 'S355'], plate: 'S355' },
  };
  const freshSettings = () => ({ ...SET_DEFAULTS, offset: [...SET_DEFAULTS.offset], dims: { ...DIM_DEFAULTS } });
  function readSettings() {
    const out = freshSettings();
    try {
      const v = JSON.parse(localStorage.getItem(SET_KEY) || '{}');
      if (v && typeof v === 'object') {
        if (v.steel === 'us' || v.steel === 'eu') out.steel = v.steel;
        if (Array.isArray(v.offset) && v.offset.length === 3 && v.offset.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1e6)) out.offset = v.offset.slice();
        if (typeof v.conns === 'boolean') out.conns = v.conns;
        if (typeof v.bolts === 'boolean') out.bolts = v.bolts;
        if (['show', 'soft', 'hide'].includes(v.bars3d)) out.bars3d = v.bars3d;   // FX.1116
        if (['cube', 'axes', 'none'].includes(v.corner)) out.corner = v.corner;
        if (isPaperKey(v.paper)) out.paper = v.paper;
        if (['dc', 'ncs'].includes(v.cadLayers)) out.cadLayers = v.cadLayers;
        if (['corner', 'side'].includes(v.block)) out.block = v.block;
        if (['all', 'plates'].includes(v.asmDims)) out.asmDims = v.asmDims;
        out.dims = cleanDims(v.dims);   // how the drawings are dimensioned (dim-style.js)
        if (['auto', 'imperial', 'metric'].includes(v.kiss)) out.kiss = v.kiss;
        if (typeof v.ncMarks === 'boolean') out.ncMarks = v.ncMarks;
        if (v.sheetUnits === 'ftin') out.sheetUnits = 'ftin';
        if (['rect', 'lasso'].includes(v.dragSel)) out.dragSel = v.dragSel;
        if (v.nest && typeof v.nest === 'object') {
          const st = (Array.isArray(v.nest.stock) ? v.nest.stock : []).map(Number).filter((x) => x >= 100 && x <= 30000).slice(0, 8);
          const nb = (x, lo, hi, d) => (Number.isFinite(Number(x)) && Number(x) >= lo && Number(x) <= hi ? Number(x) : d);
          const sh = (Array.isArray(v.nest.sheet) ? v.nest.sheet : []).map(Number).filter((x) => x >= 100 && x <= 30000);
          out.nest = { sheet: sh.length === 2 ? sh : [3000, 1500], stock: st.length ? st : [6000, 12000], kerf: nb(v.nest.kerf, 0, 20, 3), trim: nb(v.nest.trim, 0, 500, 0), keep: nb(v.nest.keep, 0, 30000, 500),
            stockBy: typeof v.nest.stockBy === 'string' ? v.nest.stockBy.slice(0, 300) : '',
            splice: v.nest.splice === true, spliceMin: nb(v.nest.spliceMin, 100, 10000, 1000), spliceNot: typeof v.nest.spliceNot === 'string' ? v.nest.spliceNot.slice(0, 200) : '' };
        }
        if (['imperial', 'metric'].includes(v.barNames)) out.barNames = v.barNames;
        if (['dc', 'aci', 'bs8666'].includes(v.shapeCodes)) out.shapeCodes = v.shapeCodes;
        out.office = cleanFields(v.office);
        out.titleLabels = cleanLabels(v.titleLabels);
      }
    } catch { /* private window or a damaged value: the defaults */ }
    return out;
  }
  ST.settings = readSettings();
  setSheetUnits(ST.settings.sheetUnits);   // the units the drawings and lists are written in (sheet-units.js)
  const persistSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(ST.settings)); } catch { /* private window: this visit only */ } };
  const settingsDlg = document.querySelector('[data-app-settings]');
  function applySteel() {
    const st = STEEL[ST.settings.steel];
    for (const t of ['beam', 'column', 'brace']) { opts[t].profile = st[t][0]; opts[t].material = st[t][1]; }
    opts.plate.material = st.plate;
    // new footings: ASTM bars and psi concrete with US steel; BS 4449 bars and a C-class with European steel (D9)
    const eu = ST.settings.steel === 'eu';
    Object.assign(opts.footing.mat, { barX: eu ? 'H16' : FOOTING_DEFAULTS.mat.barX, barY: eu ? 'H16' : FOOTING_DEFAULTS.mat.barY });
    opts.footing.starters.bar = eu ? 'H20' : FOOTING_DEFAULTS.starters.bar;
    opts.footing.concrete = eu ? 'C30/37' : FOOTING_DEFAULTS.concrete;
  }
  function applyBolts() {
    if (!ST.view) return;
    ST.view.showBolts = ST.settings.bolts;
    if (ST.view.barsMode !== ST.settings.bars3d) { ST.view.barsMode = ST.settings.bars3d; ST.view.styleBars(); }   // FX.1116
    if (ST.built) { ST.view.setModel(ST.model.state, ST.built, ST.marks); ST.view.setSelection(selected()); }
  }
  function syncSettingsForm() {
    if (!settingsDlg) return;
    const q = (n) => settingsDlg.querySelector('[name="' + n + '"]');
    settingsDlg.querySelectorAll('input[name="dcSteel"]').forEach((r) => { r.checked = r.value === ST.settings.steel; });
    ['dcOffX', 'dcOffY', 'dcOffZ'].forEach((n, i) => { const f = q(n); if (f && document.activeElement !== f) { f.value = String(ST.settings.offset[i]); f.removeAttribute('aria-invalid'); } });
    const c = q('dcConns'), b = q('dcBolts'), nm = q('dcNcMarks');
    if (c) c.checked = ST.settings.conns;
    if (b) b.checked = ST.settings.bolts;
    if (nm) nm.checked = ST.settings.ncMarks;
    settingsDlg.querySelectorAll('input[name="dcBars3d"]').forEach((r) => { r.checked = r.value === ST.settings.bars3d; });
    settingsDlg.querySelectorAll('input[name="dcCorner"]').forEach((r) => { r.checked = r.value === ST.settings.corner; });
    settingsDlg.querySelectorAll('input[name="dcKiss"]').forEach((r) => { r.checked = r.value === ST.settings.kiss; });
    settingsDlg.querySelectorAll('input[name="dcDragSel"]').forEach((r) => { r.checked = r.value === ST.settings.dragSel; });
    settingsDlg.querySelectorAll('input[name="dcBarNames"]').forEach((r) => { r.checked = r.value === ST.settings.barNames; });
    settingsDlg.querySelectorAll('input[name="dcShapeCodes"]').forEach((r) => { r.checked = r.value === ST.settings.shapeCodes; });
    if (q('dcBlock')) q('dcBlock').value = ST.settings.block;
    if (q('dcAsmDims')) q('dcAsmDims').value = ST.settings.asmDims;
    const dm = ST.settings.dims;
    if (q('dcDimStyle')) q('dcDimStyle').value = dm.style;
    if (q('dcDimH')) q('dcDimH').value = String(dm.h);
    for (const [n, k] of DIM_BOXES) if (q(n)) q(n).checked = dm[k];
    if (q('dcSheetUnits')) q('dcSheetUnits').value = ST.settings.sheetUnits === 'ftin' ? 'ftin' : 'mm';
    const pp = q('dcPaper');
    if (pp) fillPaper(pp, true);
    const sz = paperOf(ST.settings.paper);   // the custom size boxes start from the sheet chosen
    for (const [n, v] of [['dcPaperW', sz.w], ['dcPaperH', sz.h]]) if (q(n)) q(n).value = String(Math.round(v));
    officeFill(ST.settings.office, q, document.activeElement);
    ST.logoForm?.refresh();
    ST.sheetSetup?.refresh();
  }
  /** A sheet-size list (Settings, the Drawings and Shop drawing dialogs): the standard sheets, a custom size when it is the one chosen,
   * and in Settings (pick) an entry that takes the size typed in its boxes. */
  function fillPaper(sel, pick = false) {
    const cur = ST.settings.paper, keys = [...PAPER_KEYS, ...(PAPER_KEYS.includes(cur) ? [] : [cur])];
    sel.replaceChildren(...keys.map((k) => el('option', { value: k }, paperLabel(k))), ...(pick ? [el('option', { value: 'custom' }, tr('set.paper.custom-pick'))] : []));
    sel.value = cur;
  }
  function setSetting(k, v, say) {
    ST.settings[k] = v;
    persistSettings();
    if (k === 'steel') { applySteel(); if (ST.tool !== 'select') renderProps(); }
    if (k === 'bolts') applyBolts();
    if (k === 'corner') syncCorner();
    if (k === 'sheetUnits') { setSheetUnits(v); renderReport(); }
    syncSettingsForm();
    if (say) print(say);
  }
  /** A whole set of settings at once (a sheet set-up file, sheet-setup-ui.js). Only its units and its rebar names and codes show outside the drawing windows. */
  function takeSettings(next) {
    ST.settings = next;
    persistSettings();
    setSheetUnits(next.sheetUnits);
    renderProps(); renderReport(); syncSettingsForm();
  }
  /** Settings changed elsewhere (another tab, or before the dialog opened): take them, re-applying only what moved. */
  function reloadSettings() {
    const prev = ST.settings;
    ST.settings = readSettings();
    if (ST.settings.steel !== prev.steel) { applySteel(); if (ST.tool !== 'select') renderProps(); }
    if (ST.settings.bolts !== prev.bolts || ST.settings.bars3d !== prev.bars3d) applyBolts();
    if (ST.settings.corner !== prev.corner) syncCorner();
    if (ST.settings.sheetUnits !== prev.sheetUnits) { setSheetUnits(ST.settings.sheetUnits); renderReport(); }
    syncSettingsForm();
  }
  if (settingsDlg) {
    settingsDlg.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'dcSteel') setSetting('steel', t.value === 'eu' ? 'eu' : 'us', tr(t.value === 'eu' ? 'app.set.steel.eu' : 'app.set.steel.us'));
      else if (/^dcOff[XYZ]$/.test(t.name)) {
        const v = Number(t.value);
        if (t.value === '' || !Number.isFinite(v) || Math.abs(v) > 1e6) { t.setAttribute('aria-invalid', 'true'); print(tr('app.set.offset.bad')); return; }
        t.removeAttribute('aria-invalid');
        const off = ST.settings.offset.slice();
        off['XYZ'.indexOf(t.name.slice(-1))] = v;
        setSetting('offset', off, tr('app.set.offset.done', { x: String(off[0]), y: String(off[1]), z: String(off[2]) }));
      } else if (t.name === 'dcSheetUnits') setSetting('sheetUnits', t.value === 'ftin' ? 'ftin' : 'mm');
      else if (t.name === 'dcConns') setSetting('conns', t.checked, tr(t.checked ? 'app.set.conns.on' : 'app.set.conns.off'));
      else if (t.name === 'dcCorner') setSetting('corner', ['cube', 'axes', 'none'].includes(t.value) ? t.value : 'cube');
      else if (t.name === 'dcBarNames') { setSetting('barNames', t.value === 'metric' ? 'metric' : 'imperial'); renderProps(); renderReport(); }
      else if (t.name === 'dcShapeCodes') { setSetting('shapeCodes', ['dc', 'aci', 'bs8666'].includes(t.value) ? t.value : 'dc'); renderReport(); }
      else if (t.name === 'dcDragSel') { setSetting('dragSel', t.value === 'lasso' ? 'lasso' : 'rect'); if (ST.view) ST.view.lasso = ST.settings.dragSel === 'lasso'; }
      else if (t.name === 'dcBlock') setSetting('block', t.value === 'side' ? 'side' : 'corner');
      else if (t.name === 'dcAsmDims') setSetting('asmDims', t.value === 'plates' ? 'plates' : 'all');
      else if (t.name === 'dcDimStyle') setSetting('dims', cleanDims({ ...ST.settings.dims, style: t.value }));
      else if (t.name === 'dcDimH') setSetting('dims', cleanDims({ ...ST.settings.dims, h: Number(t.value) }));
      else if (DIM_BOXES.has(t.name)) setSetting('dims', cleanDims({ ...ST.settings.dims, [DIM_BOXES.get(t.name)]: t.checked }));
      else if (OFFICE_BOXES[t.name]) setSetting('office', officeTyped(ST.settings.office, t.name, t.value, tr));
      else if (t.name === 'dcKiss') setSetting('kiss', ['auto', 'imperial', 'metric'].includes(t.value) ? t.value : 'auto');
      else if (t.name === 'dcNcMarks') setSetting('ncMarks', t.checked, tr(t.checked ? 'app.set.ncmarks.on' : 'app.set.ncmarks.off'));
      else if (t.name === 'dcPaper' || t.name === 'dcPaperW' || t.name === 'dcPaperH') {   // the list, or a size typed in the boxes, brought inside the limits
        const box = (n) => settingsDlg.querySelector('[name="' + n + '"]')?.value;
        const key = t.name === 'dcPaper' && t.value !== 'custom' ? t.value : customKey(box('dcPaperW'), box('dcPaperH')) || ST.settings.paper;
        setSetting('paper', isPaperKey(key) ? key : DEFAULT_PAPER, tr('dwg.paper.set', { paper: paperLabel(key) }));
      }
      else if (t.name === 'dcBars3d') { setSetting('bars3d', ['show', 'soft', 'hide'].includes(t.value) ? t.value : 'show', tr('app.set.bars3d.' + t.value)); applyBolts(); }
      else if (t.name === 'dcBolts') setSetting('bolts', t.checked, tr(t.checked ? 'app.set.bolts.on' : 'app.set.bolts.off'));
    });
    settingsDlg.addEventListener('cc-settings-reset', () => { ST.settings = freshSettings(); persistSettings(); applySteel(); applyBolts(); syncCorner(); if (ST.tool !== 'select') renderProps(); syncSettingsForm(); ST.titleForm?.render(); });
    // the shared dialog has no "open" event of its own: watch its open attribute and fill the fields each time
    new MutationObserver(() => { if (settingsDlg.open) reloadSettings(); }).observe(settingsDlg, { attributes: true, attributeFilter: ['open'] });
    ST.logoForm = mountLogo({ dlg: settingsDlg, print: (s) => print(s) });
    ST.sheetSetup = mountSheetSetup({ dlg: settingsDlg, settings: () => ST.settings, take: takeSettings, download: (...a) => download(...a), print: (s) => print(s) });
  }
  window.addEventListener('storage', (e) => {
    if (e.key === SET_KEY || e.key === LOGO_KEY) reloadSettings();
    if (e.key === CLIP_KEY || e.key === null) renderBar();
  });
  applySteel();
  if (ST.view) { ST.view.showBolts = ST.settings.bolts; ST.view.lasso = ST.settings.dragSel === 'lasso'; }
  syncSettingsForm();

  // ---- model → parts → marks; then redraw ----
  const buildCache = {};
  ST.buildVer = -1;
  function recompute() {
    ST.built = build(ST.model.state, { cache: buildCache, dirty: ST.model.dirtySince?.(ST.buildVer) ?? null });   // 0.11 PERF.36: an edit runs only the connections it touched; the model says which chunks changed since the last build
    ST.buildVer = ST.model.version;
    const perPhase = ST.model.state.numbering?.perPhase !== false;
    ST.marks = markParts(ST.built, { perPhase, kept: ST.model.state.keptMarks });
    ST.marks.footingMark = markFootings(ST.model.state.footings, { perPhase, kept: ST.model.state.keptMarks });
    ST.rcb = rcBuild(ST.model.state);   // 0.9 RC.1: concrete elements, their bars and checks; loose bars read from a file
    ST.built.rc = ST.rcb;
    ST.schedule = mergeSchedule(bendingSchedule(ST.model.state.footings), ST.rcb);   // one bending schedule over the whole structure
  }
  function refresh() {
    for (const n of [...hiddenPhases]) if (!ST.model.state.phases.some((p) => p.n === n)) hiddenPhases.delete(n);
    if (!ST.model.state.phases.some((p) => p.n === ST.curPhase)) ST.curPhase = ST.model.state.phases[0]?.n || 1;
    ST.hidden.prune(ST.model.state);
    if (ST.view) { ST.view.hiddenPhases = hiddenPhases; ST.view.off = ST.hidden.off; }
    if (ST.sel && !exists(ST.sel)) ST.sel = null;
    ST.multi = ST.multi.filter(exists);
    if (ST.multi.length === 1) { ST.sel = ST.multi[0]; ST.multi = []; }
    recompute();
    if (ST.view) { ST.view.setModel(ST.model.state, ST.built, ST.marks); ST.view.setSelection(selected()); ST.view.cornerMarks = plateUi.cornerMarks(); ST.view.cranes = ST.erection?.cranesForView() || []; ST.view.drawOverlay(); }   // FX.1098: the Erection tab's cranes in 3D
    announcePick();   // SC.5: a selection set without setSelection (a connection just added) and one that lost its object end here
    renderLeft();
    // while someone is typing or tabbing in the properties panel, redraw it once focus has settled
    if (ui.props.contains(ui.props.ownerDocument.activeElement)) setTimeout(renderProps, 0); else renderProps();   // ownerDocument: the panel may be in the panels window
    syncSpots();
    ST.analysis?.modelChanged();
    if (ST.extraSet) { ST.extraSet(ST.erection.problems()); ST.autoSet?.(ST.autopilot.problems()); ST.congSet?.(ST.congestion.problems()); ST.fndSet?.(ST.foundation.problems()); ST.cbSet?.(ST.corbel.problems()); ST.deSet?.(ST.dapped.problems()); ST.frmSet?.(ST.framing.problems()); ST.rcSet?.(rcProblems(ST.rcb)); ST.ifaceSet?.(dcInterfaces(ST.model.state).problems); if (ST.consSet) { clearTimeout(ST.consTimer); ST.consTimer = setTimeout(() => ST.consSet?.(constructability(ST.model.state, ST.built, { cache: ST.consCache })), 400); } }   // 0.8 EG.72/73: their Problems follow the model, not the open tab
    ST.problemsSync?.();
    ST.idsUi?.changed();   // 0.7.1 71.25: re-check the IFC export against the IDS
    renderReport();
    renderBar();
    ui.hint.hidden = !!ST.model.state.rc?.placed?.length || ST.model.state.members.length > 0 || ST.model.state.footings.length > 0 || !!ST.model.state.rc?.elements.length || !!ST.model.state.rc?.loose.length;
  }
  ST.model.on(refresh);
  ST.model.on(() => refreshAutosave());
  // The add-on host (add-on API 1.4, addons.js): the open model, for the Building regulations add-on. `model` is replaced when a file is opened.
  window.ccAddonModel = { current: () => ({ name: ST.model.state.name || '' }), read: (fn) => fn(ST.model) };
  const addonModelChanged = () => window.dispatchEvent(new CustomEvent('cc-addon-model-changed'));
  ST.model.on(addonModelChanged);
  const exists = (r) => (r.kind === 'member' ? !!ST.model.member(r.id) : r.kind === 'conn' ? !!ST.model.connection(r.id) : r.kind === 'stair' ? !!ST.model.stair(r.id) : r.kind === 'picture' ? !!ST.model.picture(r.id)
    : r.kind === 'rc' ? !!ST.model.state.rc?.elements.some((x) => x.id === r.id) : r.kind === 'rcbar' ? !!ST.model.state.rc?.loose.some((x) => x.id === r.id) : r.kind === 'rchand' ? !!ST.model.state.rc?.placed?.some((x) => x.id === r.id) : !!ST.model.footing(r.id));

  /** One undo step; a refused edit is said in the status bar and nothing changes. */
  function edit(label, fn) {
    try { const r = ST.model.change(label, fn); return r === undefined ? true : r; }
    catch (err) { print(err.message || String(err)); renderProps(); return null; }
  }

  ST.model.on(sessionLoaded);
  function setModel(m) {
    leaveSession(liveNow());   // confirmDiscard asked; one that began since ends too, while the model it is on is still here
    ST.model = m;
    undoHook.attach();
    ST.model.on(refresh);
    ST.model.on(() => refreshAutosave());
    ST.model.on(sessionLoaded);
    ST.model.on(addonModelChanged); addonModelChanged();
    ST.sel = null; ST.multi = []; ST.pending = null; ST.clashRes = null;
    ST.shellMount?.modelChanged();
    hiddenPhases.clear(); ST.hidden.clear(); ST.curPhase = ST.model.state.phases?.[0]?.n || 1;
    ST.saveTarget = null;
    ST.docFile = null;
    if (ST.view) ST.view.fitted = false;
    syncViewSelects();
    refresh();
    if (ST.view) setView(ST.viewMode);
  }

  // ---- toolbar ----
  ui.tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const menu = b.closest('details.dc-menu');
    if (menu) menu.open = false;
    act(b.dataset.act);
  });
  // the More menu closes on a click anywhere else
  document.addEventListener('click', (e) => { for (const d of root.querySelectorAll('details.dc-menu[open]')) if (!d.contains(e.target)) d.open = false; });
  // on the controls themselves, not the bar: a workspace layout moves the 3D / Plan / Elevation picker into its info box (0.7 WS.13)
  root.querySelector('.dc-viewbar .dc-seg').addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) setView(v.dataset.view); });
  root.querySelector('.dc-viewbar [data-act="fit"]').addEventListener('click', () => ST.view?.fit());
  root.querySelector('.dc-viewbar [data-show-menu]').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; e.currentTarget.open = false; act(b.dataset.act); });
  function act(a) {
    if (a.startsWith('tool:')) return setTool(a.slice(5));
    switch (a) {
      case 'new': return newModel();
      case 'close': return newModel(true);   // 0.12 FX.666 (m-1711): close = back to an empty model (asks about unsaved changes)
      case 'open': return pickAndOpen(openTypes());
      case 'import': return pickAndOpen(IFC_TYPES);
      case 'save': return saveModel();
      case 'save-older': return saveOlder();   // 0.11 DC.27
      case 'sample': return openSample();
      case 'endplates': return addEndPlates();
      case 'baseplate': return addBasePlate();
      case 'sheartabs': return addShearTabs();
      case 'clipangles': return addClipAngles();
      case 'moments': return addMoments();
      case 'splice': return addSplices();
      case 'purlins': return addPurlins();
      case 'gusset': return addGussets();
      case 'mitre': return addMitres();
      case 'similar': return applySimilar();
      case 'plant': { const g = ST.sel?.kind === 'member' ? ST.model.member(ST.sel.id)?.gen : null; return openPlant(g ? { id: g.slice(0, g.indexOf(':')) } : {}); }   // 0.13 FX.745: a rack member selected opens its rack
      case 'undo': { const l = ST.model.undo(); print(l ? tr('app.undo.done', { label: l }) : tr('app.undo.nothing')); return; }
      case 'redo': { const l = ST.model.redo(); print(l ? tr('app.redo.done', { label: l }) : tr('app.redo.nothing')); return; }
      case 'delete': return deleteSelection();
      case 'copy': return void copySelection();
      case 'cut': return cutSelection();
      case 'paste': return pasteNewest();   // D8.15: the copied area when it is newer than DetailCraft's clipboard
      case 'paste-in-place': return startPaste(true);
      case 'duplicate': return duplicate();
      case 'my-objects': return ST.myObjects?.open();   // 0.12 PO.3
      case 'move': return setTool('move');   // the M key's command (Edit › More), so menu styles can place and remap it
      case 'select-all': return selectAll();
      case 'lock': return lockSelection(true);   // lock.js
      case 'unlock': return lockSelection(false);
      case 'select-similar': return selectSimilar();
      case 'select-material': return selectSame('material');
      case 'select-phase': return selectSame('phase');
      case 'select-mark': return selectSame('mark');
      case 'select-filter': return selectFilter.openFilter();
      case 'isolate': case 'hide-selection': case 'show-all': case 'invert-shown': return hidePieces(a);   // view-hidden.js
      case 'select-none': { const had = selected().length; setSelection([]); print(tr(had ? 'app.sel.none.done' : 'app.sel.none.already')); return; }
      case 'ifc': return exportIfc();
      case 'ids': return ST.idsUi?.open();   // 0.7.1 71.25
      case 'usd': return exportUsd();   // 0.7 XF.8 (session usd)
      case 'nc': return exportNc();
      case 'cutdxf': return exportCutDxf();   // FX.852
      case 'nc-send': return sendNc();
      case 'bom': return exportBom();
      case 'bending': return exportBending();
      case 'rc-mesh': return ST.rcUi.meshCsv();   // MW.407: the mesh list as CSV
      case 'rc-sheets': return ST.rcUi.openSheets(null);   // 0.9 RC.1: reinforcement shop drawings and bending sheets
      case 'rc-tab': ST.reportTab = 'rc'; renderReport(); ui.report.focus(); print(tr('rc.tab.opened')); return;
      case 'shop': return openShop();
      case 'drawings': return openDrawings();
      case 'kiss': return exportKiss();
      case 'weldlist': ST.reportTab = 'welds'; renderReport(); ui.report.focus(); print(tr('weld.tab.opened')); return;   // MW.659
      case 'report': ST.reportTab = 'phases'; renderReport(); ui.report.focus(); print(tr('rep.opened')); return;
      case 'fit': return ST.view?.fit();
    }
  }
  function renderBar() {
    const btn = (a) => ui.tools.querySelector('[data-act="' + a + '"]');
    // the Edit buttons and their twins in the More menu: disabled with the reason in the title
    const setEdit = (a, on, title, why) => { for (const b of ui.tools.querySelectorAll('[data-act="' + a + '"]')) { b.disabled = !on; b.title = on ? title : tr('app.bar.why', { title, why }); } };
    const lastLabel = (stack) => stack[stack.length - 1]?.label || '';
    setEdit('undo', ST.model.canUndo, ST.model.canUndo ? tr('app.bar.undo.label', { label: lastLabel(ST.model.undoStack) }) : tr('app.bar.undo'), tr('app.bar.undo.why'));
    setEdit('redo', ST.model.canRedo, ST.model.canRedo ? tr('app.bar.redo.label', { label: lastLabel(ST.model.redoStack) }) : tr('app.bar.redo'), tr('app.bar.redo.why'));
    const picked = selected(), copyable = picked.some((r) => r.kind !== 'conn' && r.kind !== 'picture');
    const needCopy = tr(picked.length ? 'app.bar.copy.why.conn' : 'app.bar.copy.why.none');
    setEdit('copy', copyable, tr('app.bar.copy'), needCopy);
    setEdit('cut', copyable, tr('app.bar.cut'), needCopy);
    setEdit('duplicate', copyable, tr('app.bar.duplicate'), needCopy);
    setEdit('move', copyable, tr('app.bar.move'), needCopy);
    setEdit('delete', picked.length > 0, tr('app.bar.delete'), tr('app.bar.delete.why'));
    const canPaste = !!ST.clip || clipStored();
    setEdit('paste', canPaste || !!storedArea(), tr('app.bar.paste'), tr('app.bar.paste.why'));
    setEdit('paste-in-place', canPaste, tr('app.bar.paste-in-place'), tr('app.bar.paste.why'));
    const any = ST.model.state.members.length + ST.model.state.footings.length > 0;
    setEdit('select-all', any, tr('app.bar.select-all'), tr('app.bar.select-all.why'));
    setEdit('select-similar', picked.some((r) => r.kind === 'member' || r.kind === 'conn'), tr('app.bar.select-similar'), tr('app.bar.select-similar.why'));
    setEdit('select-filter', ST.model.state.members.length > 0, tr('app.bar.select-filter'), tr('app.bar.select-filter.why'));
    for (const w of ['material', 'phase', 'mark']) setEdit('select-' + w, picked.some((r) => r.kind === 'member'), tr('app.bar.select-' + w), tr('app.bar.select-same.why'));
    const st = ST.model.state, content = any || !!st.rc?.placed?.length || st.stairs.length + st.connections.length > 0 || !!st.rc?.elements.length || !!st.rc?.loose.length;
    for (const b of ui.tools.querySelectorAll('[data-act]')) {
      const a = b.dataset.act;
      if (a === 'new' || a === 'close') b.disabled = !content && !ST.model.dirty;
      else if (['save', 'ifc', 'nc', 'cutdxf', 'bom', 'bending', 'drawings', 'kiss', 'fit'].includes(a)) b.disabled = !content;
      else if (a === 'nc-send') { b.hidden = !machinesReady(); b.disabled = !content; }
    }
    const lk = picked.filter((r) => r.kind === 'member').map((r) => ST.model.member(r.id)).filter(Boolean);
    setEdit('lock', lk.some((m) => !m.locked), tr('app.bar.lock'), tr('app.bar.lock.why'));
    setEdit('unlock', lk.some((m) => m.locked || ST.model.member(m.attach)?.locked), tr('app.bar.unlock'), tr('app.bar.unlock.why'));
    setEdit('select-none', picked.length > 0, tr('app.bar.select-none'), tr('app.bar.select-none.why'));
    for (const b of root.querySelectorAll('.dc-viewbar [data-show-menu] [data-act]')) {
      const some = b.dataset.act === 'isolate' || b.dataset.act === 'hide-selection', on = !!ST.view && (some ? picked.length > 0 : ST.hidden.size > 0), title = b.textContent.trim();
      b.disabled = !on; b.title = on ? title : tr('app.bar.why', { title, why: tr(some ? 'app.bar.delete.why' : 'app.hide.why.none') });
    }
    btn('endplates').disabled = !(ST.sel?.kind === 'member' && ST.model.member(ST.sel.id)?.type === 'beam');
    btn('baseplate').disabled = !(ST.sel?.kind === 'member' && ST.model.member(ST.sel.id)?.type === 'column');
    btn('sheartabs').disabled = btn('moments').disabled = btn('endplates').disabled;
    btn('clipangles').disabled = btn('endplates').disabled;
    btn('purlins').disabled = !picked.some((r) => r.kind === 'member' && ST.model.member(r.id)?.type === 'beam');
    btn('gusset').disabled = !picked.some((r) => r.kind === 'member' && ST.model.member(r.id)?.type === 'brace');
    btn('splice').disabled = !picked.some((r) => r.kind === 'member' && ['beam', 'column'].includes(ST.model.member(r.id)?.type));
    btn('mitre').disabled = picked.filter((r) => r.kind === 'member').length < 2 && !(ST.sel?.kind === 'conn' && ST.model.connection(ST.sel.id)?.type === 'mitre');
    btn('similar').disabled = !(ST.sel?.kind === 'conn');
    const part = selectedPart();
    btn('shop').disabled = !ST.built.parts.length;   // no selection needed: the dialog holds every part mark
    for (const b of ui.tools.querySelectorAll('[data-act^="tool:"]')) b.setAttribute('aria-pressed', String(b.dataset.act === 'tool:' + ST.tool));
    const steel = ST.built.parts.reduce((s, p) => s + p.weight, 0), bars = ST.schedule.rows.reduce((s, r) => s + r.totalWeight, 0);
    ui.counts.textContent = tr('app.bar.counts', { parts: tr('app.count.parts', { n: ST.built.parts.length }), bolts: tr('app.count.bolts', { n: ST.built.bolts.length }), steel: kg(steel) }) + (bars ? ' ' + tr('app.bar.counts.rebar', { rebar: kg(bars) }) : '');
    if (ST.hidden.size) { const s = picked.filter((r) => ST.hidden.has(refKey(r))).length; ui.counts.textContent += ' · ' + tr(s ? 'app.hide.count.sel' : 'app.hide.count', { n: ST.hidden.count, s }); }   // a list can still select what is not seen
    window.ccSetDocTitle ? window.ccSetDocTitle(ST.model.state.name, ST.model.dirty) : (document.title = (ST.model.dirty ? '• ' : '') + ST.model.state.name + ' — DetailCraft | CadCraft');   // 2026-11-09: the shell's one title pattern
    ST.workspace?.refresh();
  }

  function setTool(t) {
    if (t === 'move') {
      ST.moveRefs = selected().filter((r) => r.kind !== 'conn');
      if (!ST.moveRefs.length) { print(tr('xf.none')); return; }
    } else ST.moveRefs = null;
    ST.tool = t;
    ST.pending = null;
    ST.pasteClip = t === 'paste' ? currentClip(true) : null;
    if (t === 'paste' && !ST.pasteClip) ST.tool = t = 'select';
    if (ST.view) { ST.view.placing = t !== 'select'; ST.view.boxSelect = t === 'select'; ST.view.rubberFrom = null; ST.view.ghost = ST.pasteClip ? clipSegments(ST.pasteClip) : null; ST.view.updateHover(); }
    ui.stage.classList.toggle('is-placing', t !== 'select');
    plateUi.toolStarted(t);
    barUi.toolStarted(t);   // MW.1513
    if (t !== 'select') ST.sel = null, ST.multi = [], ST.view?.setSelection(ST.moveRefs || []);
    renderBar();
    renderProps();
    if (t === 'move') { print(tr('xf.move.from')); return; }
    if (t === 'select') { print(tr('tool.select.how')); return; }
    if (t === 'bar') return;   // MW.1513: bar-ui.js says how
    const how = ['beam', 'brace', 'plate', 'column', 'footing', 'stair', 'select', 'paste', 'shape', 'taper', 'bolt', 'weld'].includes(t) ? tr('app.tool.how.' + t) : '';
    print(how || '');
  }

  // ---- views ----
  function syncViewSelects() {
    const s = ST.model.state;
    const lv = ui.vlevel.value, gv = ui.vgrid.value;
    ui.vlevel.replaceChildren(...s.levels.map((l) => el('option', { value: l.name }, l.name)));
    ui.vgrid.replaceChildren(...s.grids.y.map((g) => el('option', { value: g.label }, tr('app.view.grid', { label: g.label }))));
    if (s.levels.some((l) => l.name === lv)) ui.vlevel.value = lv;
    if (s.grids.y.some((g) => g.label === gv)) ui.vgrid.value = gv;
    syncDepth();
  }
  /** DC.132: the depth box of the elevation shown, and the cut of the 3D elevation when the depth changed (an edit, an undo, a file). */
  function syncDepth() {
    const s = ST.model.state, grid = s.grids.y.find((g) => g.label === ui.vgrid.value) || s.grids.y[0];
    const d = elevDepthOf(s, grid);
    if (ui.vdepth.ownerDocument.activeElement !== ui.vdepth) { ui.vdepth.value = grid && grid.depth ? String(grid.depth) : ''; ui.vdepth.placeholder = String(elevDepthOf(s, null)); }
    if (ST.view && ST.viewMode === 'elevation' && grid && ST.view.modeOpts.depth !== d) ST.view.setDepth(d);
  }
  function setView(mode) {
    ST.viewMode = mode;
    for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-checked', String(b.dataset.view === mode));
    ui.vlevel.hidden = mode !== 'plan';
    ui.vgrid.hidden = mode !== 'elevation';
    ui.vdepthBox.hidden = mode !== 'elevation';   // DC.132
    const level = ST.model.state.levels.find((l) => l.name === ui.vlevel.value) || ST.model.state.levels[ST.model.state.levels.length - 1];
    const grid = ST.model.state.grids.y.find((g) => g.label === ui.vgrid.value) || ST.model.state.grids.y[0];
    if (mode === 'plan' && level) ui.vlevel.value = level.name;
    if (mode === 'elevation' && grid) ui.vgrid.value = grid.label;
    ST.view?.setMode(mode, { level, grid, depth: elevDepthOf(ST.model.state, grid) });   // DC.132: the elevation's own depth
    ST.workspace?.refresh();
  }
  ui.vlevel.addEventListener('change', () => setView('plan'));
  /** A depth box's text as a number: '' = none (null), a calculation allowed, anything unreadable = NaN (the edit then says so). */
  const depthIn = (txt) => { const x = String(txt).trim(); if (x === '') return null; const r = readNum(x); return r.ok ? r.value : NaN; };
  ui.vgrid.addEventListener('change', () => { ui.vdepth.value = ''; syncDepth(); setView('elevation'); });
  // DC.132: this elevation's depth, typed in the view bar (empty = the project default); one undo step
  ui.vdepth.addEventListener('change', () => {
    const label = ui.vgrid.value, txt = ui.vdepth.value.trim();
    if (edit(tr('app.undo.elevdepth'), (tx) => tx.setGridDepth('y', label, depthIn(txt)))) print(tr('app.elevdepth.done'));
    else syncDepth();
  });

  // ---- selection ----
  function select(ref) {
    if (ST.tool !== 'select') return;
    setSelection(ref && exists(ref) ? [ref] : []);
    if (ST.sel) print(describeRef(ST.sel));
  }
  /** Any number of refs (missing ones and repeats dropped): one → sel, several → multi. */
  function setSelection(refs) {
    const seen = new Set(), list = [];
    for (const r of refs) { if (!r || !exists(r) || seen.has(refKey(r))) continue; seen.add(refKey(r)); list.push(r); }
    if (list.length <= 1) { ST.sel = list[0] || null; ST.multi = []; } else { ST.sel = null; ST.multi = list; }
    ST.view?.setSelection(selected());
    if (ST.view) { ST.view.cornerMarks = plateUi.cornerMarks(); ST.view.drawOverlay(); }   // FX.852: a shaped plate's corner numbers
    renderProps();
    renderBar();
    for (const fn of selListeners) { try { fn(); } catch (e) { /* a listener must not stop the selection */ } }
    if (ST.reportTab === 'analysis') renderReport();   // 0.6 LC.4: the Analysis tab loads the selected members
  }
  /** A click in the view: plain = select that; Shift/Ctrl/Cmd = add it or take it away. */
  function pick(ref, e) {
    if (ST.tool !== 'select') return;
    if (!(e && (e.shiftKey || e.ctrlKey || e.metaKey))) { select(ref); if (ref?.tab) openPlaced(ref.tab, ref.rec); return; }   // MW.1506: a click on a notch or a bracket opens its record
    if (!ref) return;
    const cur = selected();
    const next = cur.some((r) => refKey(r) === refKey(ref)) ? cur.filter((r) => refKey(r) !== refKey(ref)) : [...cur, ref];
    setSelection(next);
    print(next.length === 1 ? describeRef(next[0]) : tr('app.sel.many', { n: next.length }));
  }
  const refKey = (r) => r.kind + ':' + r.id;
  /** MW.1506: the tab of a placed detail, at its record. */
  function openPlaced(tab, id) {
    ST.reportTab = tab; renderReport();
    ui.report.querySelector(`[data-${tab === 'dapped' ? 'dapped-on' : 'corbel-on'}="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' });
  }
  /** A selection window let go in the view: what it takes (winsel.js), added with Shift. */
  function windowPicked(w) {
    if (ST.tool !== 'select' || !ST.view || !ST.built) return;
    const got = windowSelect(selectionItems(ST.model.state, ST.built, hiddenPhases, ST.hidden.off), (p) => ST.view.project(p), w.path, w.mode, ST.view.cutPlanes());
    const kind = w.mode === 'fence' ? 'fence' : w.mode === 'crossing' ? 'crossing' : 'window';
    if (!got.length) { if (!w.add) setSelection([]); print(tr('sel.' + kind + '.none')); return; }
    const next = w.add ? [...selected(), ...got] : got;
    setSelection(next);
    print(tr('sel.' + kind + '.got', { n: got.length }) + (w.add ? ' ' + tr('sel.total', { n: selected().length }) : ''));
  }
  /** lock.js: locks the selected members (and what is welded to them), or unlocks them and the assemblies they are welded into. */
  function lockSelection(on) {
    const ms = selected().filter((r) => r.kind === 'member').map((r) => ST.model.member(r.id)).filter(Boolean);
    const ids = [...new Set(ms.flatMap((m) => (on ? [m.id] : [m.id, ...(m.attach && ST.model.member(m.attach)?.locked ? [m.attach] : [])])))];
    if (!ids.length) return print(tr('app.lock.none'));
    const n = edit(tr(on ? 'app.undo.lock' : 'app.undo.unlock'), (tx) => tx.setLocked(ids, on));
    if (n !== null) print(tr(on ? 'app.lock.done' : 'app.unlock.done', { n }));
  }
  function selectAll() {
    if (ST.tool !== 'select') setTool('select');
    const s = ST.model.state;
    const off = ST.hidden.off, vis = (kind) => (x) => !hiddenPhases.has(x.phase || 1) && !off?.(kind + ':' + x.id);
    const mem = s.members.filter(vis('member')), foot = s.footings.filter(vis('footing')), conns = s.connections.filter((c) => !hiddenPhases.has(connPhase(s, c)) && !off?.('conn:' + c.id)), sts = (s.stairs || []).filter(vis('stair'));
    const hand = (s.rc?.placed || []).filter(vis('rchand'));   // MW.1513
    const refs = [...hand.map((x) => ({ kind: 'rchand', id: x.id })), ...mem.map((m) => ({ kind: 'member', id: m.id })), ...conns.map((c) => ({ kind: 'conn', id: c.id })), ...foot.map((f) => ({ kind: 'footing', id: f.id })), ...sts.map((x) => ({ kind: 'stair', id: x.id }))];
    if (!refs.length) { print(off ? tr('app.hide.allhidden') : hiddenPhases.size ? tr('phase.all.hidden') : tr('app.sel.all.empty')); return; }
    setSelection(refs);
    print(tr('app.sel.all.done', { what: countText({ members: mem.length, connections: conns.length, footings: foot.length, stairs: sts.length, hand: hand.length }) }) + hiddenNote());
  }
  /** What a Select similar or Select same command found: selects it and says what it was. Nothing in the phases shown: the selection stays. */
  function takeLike(got, none, done) {
    if (!got) { print(tr(none)); return; }
    const refs = [...got.members.map((m) => ({ kind: 'member', id: m.id })), ...(got.connections || []).map((c) => ({ kind: 'conn', id: c.id }))];
    if (!refs.length) { print(tr('app.sel.like.hidden')); return; }
    setSelection(refs);
    print(done(countText({ members: got.members.length, connections: got.connections?.length || 0 })));
  }
  const hiddenNote = () => (hiddenPhases.size ? ' ' + tr('phase.all.note') : '') + (ST.hidden.size ? ' ' + tr('app.hide.leftout') : '');
  function selectSimilar() {
    if (ST.tool !== 'select') setTool('select');
    takeLike(similarRefs(ST.model.state, selected(), hiddenPhases, ST.hidden.off), 'app.sel.similar.none', (what) => tr('app.sel.similar.done', { what }) + hiddenNote());
  }
  /** what = 'material', 'phase' (the whole phase, shown or not) or 'mark' (the assembly mark). */
  function selectSame(what) {
    if (ST.tool !== 'select') setTool('select');
    const got = sameRefs(ST.model.state, selected(), what, ST.marks, hiddenPhases, ST.hidden.off);
    const none = selected().some((r) => r.kind === 'member') ? 'app.sel.like.unmarked' : 'app.sel.same.none';   // a member that could not be built has no mark
    takeLike(got, none, (n) => tr('app.sel.same.done', { what: n, by: got.by.map((v) => (what === 'phase' ? phaseName(v) : v)).join(', ') }) + (what === 'phase' ? (ST.hidden.size ? ' ' + tr('app.hide.leftout') : '') : hiddenNote()));
  }
  function describeRef(r) {
    if (r.kind === 'member') { const m = ST.model.member(r.id); const mk = ST.marks.partMark.get(r.id); return mk ? tr('app.ref.member.marked', { type: typeName(m.type), profile: m.profile, part: mk, asm: ST.marks.asmMark.get(r.id) || '' }) : tr('app.ref.member', { type: typeName(m.type), profile: m.profile }); }
    if (r.kind === 'conn') { const c = ST.model.connection(r.id); return tr('app.ref.' + connKind(c), { id: c.id }); }
    if (r.kind === 'stair') { const x = ST.model.stair(r.id); return tr('app.ref.stair', { mark: (ST.marks.asmMark.get(r.id + '.stringerL') || ST.marks.asmMark.get(r.id + '.f1stringerL') || ''), rise: mm(x.rise), width: mm(x.width) }); }
    if (r.kind === 'picture') { const p = ST.model.picture(r.id), [w, h] = pictureSizeMm(p); return tr('pic.ref', { name: p.name || tr('pic.unnamed'), w: mm(w), h: mm(h) }); }
    if (r.kind === 'rc') { const x = ST.model.state.rc.elements.find((q) => q.id === r.id), it = ST.rcb?.byId.get(r.id); return tr('rc.ref', { name: ST.rcb?.labels.get(r.id) || r.id, bars: it ? it.res.groups.reduce((a, g) => a + g.count, 0) : 0, n: it ? it.checks.filter((c) => c.status === 'fail').length : 0, kind: tr('rc.kind.' + x.kind) }); }
    if (r.kind === 'rchand') return barUi.describe(r.id);   // MW.1513
    if (r.kind === 'rcbar') { const b = ST.model.state.rc.loose.find((q) => q.id === r.id); return tr('rc.ref.loose', { bar: barLabel(b.bar, ST.settings.barNames), mark: b.mark || '—', host: b.host?.name || b.host?.cls || tr('rc.loose.nohost') }); }
    const f = ST.model.footing(r.id); return tr('app.ref.footing', { mark: ST.marks.footingMark.get(f.id) || '', l: mm(f.L), b: mm(f.B), h: mm(f.H) });
  }
  function selectedPart() {
    if (!ST.sel) return null;
    if (ST.sel.kind === 'member') return ST.built.byId.get(ST.sel.id) || null;
    if (ST.sel.kind === 'conn') return ST.built.byId.get(ST.sel.id + '.plate') || null;
    return null;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  /** A member type's name (beam, column, brace, plate), capitalized. */
  const typeName = (t) => (hasKey('app.type.' + t) ? tr('app.type.' + t) : cap(t));

  function deleteRefs(refs, label, before = null) {   // before(tx): what Cut takes away with them, in the same step
    const ids = (k) => refs.filter((r) => r.kind === k).map((r) => r.id);
    const ms = ids('member'), cs = ids('conn'), fs = ids('footing'), ss = ids('stair'), ps = ids('picture'), rs = ids('rc'), xs = ids('rcbar'), hs = ids('rchand');
    const hostedOn = [...(ST.model.state.dappedEnds || []), ...(ST.model.state.corbels || [])].filter((x) => rs.includes(x.host?.el)).length;   // MW.1506
    const ok = edit(label, (tx) => { before?.(tx); tx.removeConnections(cs); tx.removeMembers(ms); tx.removeFootings(fs); tx.removeStairs(ss); tx.removePictures(ps); tx.removeRc(rs); if (xs.length) tx.removeLoose(xs); tx.removePlaced(hs); });
    setSelection([]);
    if (ok && hostedOn) print(tr('rc.place.kept', { n: hostedOn }));
    return ok;
  }
  function deleteSelection() {
    const refs = selected();
    if (!refs.length) { print(tr('app.delete.none')); return; }
    const r = refs[0];
    const label = refs.length > 1 ? tr('app.undo.delete.many', { n: refs.length }) : r.kind === 'member' ? tr('app.undo.delete.' + ST.model.member(r.id).type) : tr(r.kind === 'conn' ? 'app.undo.delete.conn' : r.kind === 'picture' ? 'pic.undo.delete' : r.kind === 'rc' ? 'rc.undo.delete' : r.kind === 'rcbar' ? 'rc.undo.delete-bar' : r.kind === 'rchand' ? 'rc.hand.undo.delete' : 'app.undo.delete.footing');
    if (deleteRefs(refs, label)) print(refs.length > 1 ? tr('app.delete.done.many', { n: refs.length }) : tr('app.delete.done.one'));
  }

  // ---- clipboard: this tab's copy in memory, and in localStorage so another tab can paste it ----
  ST.clip = null;
  ST.clipRaw = null;     // the last copy (checked by readClip) and the stored text it came from
  const { clipStored, currentClip, countText, copySelection, cutSelection, startPaste, storedArea, pasteNewest, pictureGhost, keyPasteArea, duplicate, pasteClipAt } = mountClipboard({
    ui, selected, print, edit, renderBar, setTool, setSelection, deleteRefs, mm,
    get clipRaw() { return ST.clipRaw; }, set clipRaw(v) { ST.clipRaw = v; },
    get clip() { return ST.clip; }, set clip(v) { ST.clip = v; },
    get model() { return ST.model; },
    get built() { return ST.built; },
    get settings() { return ST.settings; },
    get tool() { return ST.tool; },
    get viewMode() { return ST.viewMode; },
  });

  // 0.12 PO.3: My objects. "Place as a picture" puts the object's plan drawing on a level as a reference picture at the object's own size (one undo step).
  ST.myObjects = mountMyObjects({ app: 'detailcraft', t: tr, status: print, uses: [{ id: 'picture', label: tr('myobj.use.picture'), title: tr('myobj.use.picture.title'), run: async (card, io) => {
    const item = await io.item();
    const r = objectPicture(item);
    if (!r) throw new Error(tr('myobj.use.noplan'));
    const s = ST.model.state, lv = (ST.viewMode === 'plan' && s.levels.find((l) => l.name === ui.vlevel.value)) || s.levels[0] || { name: '', z: 0 };
    const mid = (g) => (g.length ? (g[0].at + g[g.length - 1].at) / 2 : 0);
    const pic = cleanPicture({ name: card.name, px: r.px, mmPerPx: r.mmPerPx, x: mid(s.grids.x), y: mid(s.grids.y), z: lv.z, opacity: 1, size: 'real', hash: srcHash(r.src) });
    if (!pic) throw new Error(tr('myobj.use.noplan'));
    const hash = ST.model.pictureSrcs.put(r.src);
    const id = edit(tr('myobj.use.undo'), (tx) => tx.addPicture({ ...pic, hash }));
    if (!id) return '';
    io.close(); setSelection([{ kind: 'picture', id }]);
    return tr('myobj.use.done', { name: card.name, w: mm(r.widthMm), h: mm(r.heightMm), level: lv.name });
  } }] });
  const { addEndPlates, addShearTabs, addClipAngles, addMoments, addSplices, addGussets, addMitres, addBasePlate, applySimilar } = mountConnAdd({
    ST, selected, print, refresh, edit,
    get openMitre() { return openMitre; },
  });
  const { openMitre } = mountMitre({
    print, refresh, edit, numIn, textIn, restoreFocus, root, r1,
    get lastFocus() { return ST.lastFocus; }, set lastFocus(v) { ST.lastFocus = v; },
    get model() { return ST.model; },
    get marks() { return ST.marks; },
    get sel() { return ST.sel; }, set sel(v) { ST.sel = v; },
    get multi() { return ST.multi; }, set multi(v) { ST.multi = v; },
  });

  // ---- left panel ----
  /** MW.659: the spot weld marks of the 3D view follow the model and the shown phases. */
  function syncSpots() { if (ST.view && ST.welds) { ST.view.spotWelds = ST.welds.marksFor(hiddenPhases, ST.hidden.off); ST.view.edgeWelds = ST.welds.linesFor(hiddenPhases, ST.hidden.off); ST.view.drawOverlay(); } }
  function renderLeft() {
    const s = ST.model.state;
    const focused = ui.name.ownerDocument.activeElement;   // the panel's own document: it may be in the panels window
    if (focused !== ui.name) ui.name.value = s.name;
    ST.titleForm?.render();
    const inGrid = ui.gridForm.contains(focused);
    if (!inGrid) {
      ui.gx.value = s.grids.x.map((g) => g.label).join(' '); ui.gxs.value = spacingsOf(s.grids.x);
      ui.gy.value = s.grids.y.map((g) => g.label).join(' '); ui.gys.value = spacingsOf(s.grids.y);
    }
    if (!ui.edepthForm.contains(focused)) renderDepths(s);   // DC.132
    if (!ui.levelForm.contains(focused)) renderLevels(s.levels);
    if (!ui.phases.contains(focused)) renderPhases();
    syncViewSelects();
    ST.profileEdit?.render();
    ui.customList.replaceChildren(...s.profiles.map((p) => el('li', {}, el('span', { className: 'dc-ellip' }, p.name + ' · ' + kindName(p.kind)),
      isKept(p) ? el('span', { className: 'dc-muted' }, tr('app.mine.kept'))
        : el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { if (keepProfile(p)) { print(tr('app.mine.added', { name: p.name })); refresh(); } } }, tr('app.mine.keep')), ST.profileEdit?.row(p))));
    ui.myList.replaceChildren(...ST.mine.map((p) => el('li', {}, el('span', { className: 'dc-ellip' }, p.name + ' · ' + kindName(p.kind)),
      el('span', { className: 'dc-row' },
        s.profiles.some((x) => x.name.toUpperCase() === p.name.toUpperCase()) ? '' : el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { if (edit(tr('app.undo.add-profile', { name: p.name }), (tx) => tx.addProfile(p))) print(tr('app.mine.used', { name: p.name })); } }, tr('app.mine.use')),
        el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { ST.mine = ST.mine.filter((x) => x !== p); if (writeMine()) { print(tr('app.mine.removed', { name: p.name })); refresh(); } } }, tr('app.mine.remove'))))));
    if (!ST.mine.length) ui.myList.append(el('li', { className: 'dc-muted' }, tr('app.mine.none')));
    ui.marks.replaceChildren(...ST.marks.parts.map((p) => el('li', {},
      el('button', { type: 'button', onclick: () => { setTool('select'); select(refForPart(p.ids[0])); }, title: tr('app.marks.select-first', { mark: p.mark }) },
        el('span', { className: 'dc-mk' }, p.mark), el('span', { className: 'dc-ellip' }, p.profile + ' x ' + mm(p.length))),
      el('span', { className: 'dc-muted' }, '× ' + p.count))));
    if (!ST.marks.parts.length) ui.marks.append(el('li', { className: 'dc-muted' }, tr('app.marks.none')));
  }
  const kindName = (k) => { const key = ({ I: 'app.kind.i', C: 'app.kind.c', L: 'app.kind.l', RHS: 'app.kind.rhs', CHS: 'app.kind.chs', FLAT: 'app.kind.flat', PL: 'app.kind.pl' })[k]; return key ? tr(key) : k; };
  const refForPart = (pid) => { const p = ST.built.byId.get(pid); return p?.member ? { kind: 'member', id: p.member } : p?.conn ? { kind: 'conn', id: p.conn } : null; };

  // ---- phases (D13) ----
  const phaseName = (n) => ST.model.state.phases.find((p) => p.n === n)?.name || tr('phase.default', { n });
  const phaseOptions = () => ST.model.state.phases.map((p) => [String(p.n), phaseName(p.n)]);
  function renderPhases() {
    const s = ST.model.state;
    const count = (n) => s.members.filter((m) => (m.phase || 1) === n).length + s.footings.filter((f) => (f.phase || 1) === n).length;
    const list = el('ul', { className: 'dc-phases' }, ...s.phases.map((p) => {
      const show = el('input', { type: 'checkbox', checked: !hiddenPhases.has(p.n), 'aria-label': tr('phase.show', { phase: phaseName(p.n) }), dataset: { phaseShow: String(p.n) } });
      show.addEventListener('change', () => setPhaseShown(p.n, show.checked));
      const name = el('input', { type: 'text', className: 'dc-input', value: p.name, placeholder: tr('phase.default', { n: p.n }), maxLength: 40, 'aria-label': tr('phase.name', { n: p.n }), dataset: { phaseName: String(p.n) } });
      name.addEventListener('change', () => edit(tr('phase.undo.rename'), (tx) => tx.renamePhase(p.n, name.value)));
      const del = el('button', { type: 'button', className: 'shell-x', 'aria-label': tr('phase.remove', { phase: phaseName(p.n) }), title: tr('phase.remove', { phase: phaseName(p.n) }), dataset: { phaseRemove: String(p.n) }, onclick: () => { if (edit(tr('phase.undo.remove'), (tx) => tx.removePhase(p.n))) print(tr('phase.removed', { phase: phaseName(p.n) })); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
      return el('li', { className: hiddenPhases.has(p.n) ? 'is-hidden' : '' }, show, el('span', { className: 'dc-mk' }, String(p.n)), name, el('span', { className: 'dc-muted' }, tr('phase.count', { n: count(p.n) })), del);
    }));
    const add = el('button', { type: 'button', className: 'dc-linkbtn', dataset: { phaseAdd: '' }, onclick: () => { const n = edit(tr('phase.undo.add'), (tx) => tx.addPhase()); if (n) { ST.curPhase = n; renderPhases(); print(tr('phase.added', { phase: phaseName(n) })); } } }, el('i', { className: 'bi bi-plus-lg', 'aria-hidden': 'true' }), ' ', tr('phase.add'));
    const cur = selectIn(phaseOptions(), String(ST.curPhase), (v) => { ST.curPhase = Number(v); print(tr('phase.current.set', { phase: phaseName(ST.curPhase) })); }, { id: 'dc-phase-cur' });
    cur.dataset.phaseCurrent = '';
    const per = el('input', { type: 'checkbox', id: 'dc-phase-per', checked: s.numbering?.perPhase !== false, dataset: { phasePer: '' } });
    per.addEventListener('change', () => { if (edit(tr('phase.undo.numbering'), (tx) => tx.setNumbering({ perPhase: per.checked }))) print(tr(per.checked ? 'phase.per.on' : 'phase.per.off')); });
    ui.phases.replaceChildren(list, el('div', { className: 'dc-row' }, add),
      el('div', { className: 'dc-props' }, ...field(tr('phase.current'), cur), ...field(tr('phase.per'), per)),
      el('p', { className: 'dc-note' }, tr('phase.per.hint')));
  }
  function setPhaseShown(n, on) {
    if (on) hiddenPhases.delete(n); else hiddenPhases.add(n);
    if (ST.view) { ST.view.setModel(ST.model.state, ST.built, ST.marks); }
    // what is hidden cannot stay selected
    setSelection(selected().filter((r) => !hiddenPhases.has(r.kind === 'conn' ? connPhase(ST.model.state, ST.model.connection(r.id)) : (r.kind === 'member' ? ST.model.member(r.id) : r.kind === 'stair' ? ST.model.stair(r.id) : ST.model.footing(r.id))?.phase || 1)));
    renderPhases();
    syncSpots();
    print(tr(on ? 'phase.shown' : 'phase.hidden', { phase: phaseName(n) }));
  }
  /** Isolate, hide, show all, invert (view-hidden.js). Only how the model is looked at changes: no undo step. */
  function hidePieces(a) {
    if (!ST.view) return;
    const H = ST.hidden, s = ST.model.state, picked = selected(), phases = hiddenPhases.size ? ' ' + tr('app.hide.phases') : '';
    let say = tr('app.hide.all') + phases;
    if (a === 'show-all') H.clear();
    else if (a !== 'invert-shown' || H.size) {
      const n = a === 'isolate' ? H.isolate(s, picked) : a === 'invert-shown' ? H.invert(s) : H.hide(s, picked);
      if (n === null) { print(tr('app.hide.nothing')); return; }
      say = a === 'isolate' ? (n ? tr('app.hide.isolated', { n }) : tr('app.hide.whole')) + phases : tr(a === 'hide-selection' ? 'app.hide.hidden' : 'app.hide.inverted', { n });
    }
    ST.view.off = H.off;
    ST.view.setModel(s, ST.built, ST.marks);
    setSelection(picked.filter((r) => !H.has(refKey(r))));   // what is hidden cannot stay selected
    if (ST.moveRefs?.some((r) => H.has(refKey(r)))) setTool('select');   // nothing is moved unseen
    syncSpots();
    print(say);
  }
  /** Phase select for the properties panel: puts refs (members and footings) in a phase, one undo step. */
  function phaseField(refs, value) {
    const own = refs.filter((r) => r.kind !== 'conn');
    const s2 = selectIn(phaseOptions(), value ? String(value) : '', (v) => {
      if (!v) return;
      const n = Number(v);
      if (edit(tr('phase.undo.set'), (tx) => tx.setPhaseOf(own, n))) print(tr('phase.set', { what: whatText(own.filter((r) => r.kind === 'member').length, own.filter((r) => r.kind === 'footing').length, own.filter((r) => r.kind === 'rchand').length), phase: phaseName(n) }));
    }, { id: 'dc-phase-of' });
    if (!value) { s2.prepend(el('option', { value: '', className: 'dc-varies' }, tr('many.varies'))); s2.value = ''; s2.classList.add('dc-varies'); }
    s2.dataset.phaseOf = '';
    return field(tr('phase.prop'), s2);
  }

  /** DC.132: the default elevation depth and one box per grid line (its own elevation's depth; empty = the default). */
  function renderDepths(s) {
    ui.edepth.value = s.elevDepth ? String(s.elevDepth) : '';
    ui.edepth.placeholder = String(elevDepthOf(null, null));
    const row = (axis, g) => el('li', {},
      el('label', { for: 'dc-ed-' + axis + g.label }, tr('app.view.grid', { label: g.label })),
      el('input', { type: 'text', inputMode: 'decimal', id: 'dc-ed-' + axis + g.label, className: 'dc-input', value: g.depth ? String(g.depth) : '', placeholder: String(elevDepthOf(s, null)), autocomplete: 'off', dataset: { edAxis: axis, edLabel: g.label } }));
    ui.edepthList.replaceChildren(...s.grids.y.map((g) => row('y', g)), ...s.grids.x.map((g) => row('x', g)));
  }
  ui.edepthForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const rows = [...ui.edepthList.querySelectorAll('[data-ed-axis]')].map((i) => ({ axis: i.dataset.edAxis, label: i.dataset.edLabel, v: depthIn(i.value) }));
    const def = depthIn(ui.edepth.value);
    if (edit(tr('app.undo.elevdepth'), (tx) => { tx.setElevDepth(def); for (const r of rows) tx.setGridDepth(r.axis, r.label, r.v); })) print(tr('app.elevdepth.done'));
    renderDepths(ST.model.state);
  });
  function renderLevels(levels) {
    ui.levels.replaceChildren(...levels.map((l, i) => levelRow(l.name, l.z, i)));
  }
  function levelRow(name, z, i) {
    const li = el('li', {},
      el('input', { type: 'text', className: 'dc-input', value: name, 'aria-label': tr('app.levels.name'), maxLength: 40, dataset: { lname: '' } }),
      el('input', { type: 'number', className: 'dc-input', value: String(z), step: 'any', 'aria-label': tr('app.levels.z'), dataset: { lz: '' } }),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.levels.remove', { n: i + 1 }), 'aria-label': tr('app.levels.remove', { n: i + 1 }), onclick: () => { li.remove(); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })));
    return li;
  }
  ui.levelAdd.addEventListener('click', () => {
    const zs = [...ui.levels.querySelectorAll('[data-lz]')].map((i) => Number(i.value) || 0);
    const z = zs.length ? Math.max(...zs) + 4000 : 0;
    const row = levelRow(tr('app.levels.default', { n: zs.length + 1 }), z, zs.length);
    ui.levels.append(row);
    row.querySelector('input').focus();
  });
  ui.levelForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const rows = [...ui.levels.children].map((li) => ({ name: li.querySelector('[data-lname]').value, z: li.querySelector('[data-lz]').value }));
    if (edit(tr('app.undo.levels'), (tx) => tx.setLevels(rows))) print(tr('app.levels.done'));
    renderLevels(ST.model.state.levels);
  });
  ui.gridForm.addEventListener('submit', (e) => {
    e.preventDefault();
    let g;
    try { g = gridsFromSpacings(ui.gx.value, ui.gxs.value, ui.gy.value, ui.gys.value); }
    catch (err) { print(err.message); return; }
    if (edit(tr('app.undo.grids'), (tx) => tx.setGrids(g))) { print(tr('app.grids.done')); if (ST.view) { ST.view.fitted = false; ST.view.fit(); } }
  });
  ui.name.addEventListener('change', () => edit(tr('app.undo.rename-model'), (tx) => tx.setName(ui.name.value)));
  ST.titleForm = mountTitleFields({ after: ui.name.closest('section'), model: () => ST.model, edit, labels: () => ST.settings.titleLabels, setLabels: (v) => setSetting('titleLabels', v) });

  // custom profiles
  function renderProfileDims() {
    const kind = ui.pkind.value;
    ui.pdims.replaceChildren(...CUSTOM_KINDS[kind].flatMap((k) => {
      const id = 'dc-pd-' + k;
      return [el('label', { for: id }, tr(DIM_BOX[k])), el('input', { type: 'number', id, className: 'dc-input', min: '0', step: 'any', dataset: { pdim: k } })];
    }));
  }
  ui.pkind.addEventListener('change', renderProfileDims);
  renderProfileDims();
  ui.profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const p = { name: ui.pname.value, kind: ui.pkind.value };
    for (const i of ui.pdims.querySelectorAll('[data-pdim]')) p[i.dataset.pdim] = i.value === '' ? NaN : Number(i.value);
    if (ST.profileEdit.save(p)) return;
    if (edit(tr('app.undo.add-profile', { name: p.name }), (tx) => tx.addProfile(p))) {
      const name = p.name.trim();
      print(tr('app.profile.added', { name }) + (ui.pkeep.checked && keepProfile(p) ? ' ' + tr('app.mine.added', { name }) : ''));
      ui.pname.value = ''; refresh();
    }
  });
  ST.profileEdit = mountProfileEdit({ ui, model: () => ST.model, edit, print, renderDims: renderProfileDims, redraw: () => renderLeft(), kept: isKept, keep: keepProfile, select: (refs) => { setTool('select'); setSelection(refs); },
    tools: () => [...['beam', 'column', 'brace'].map((k) => [opts[k], { profile: STEEL[ST.settings.steel][k][0] }]), [opts.stair, STAIR_DEFAULTS], [opts.steelStair, genDefaults()]] });

  // ---- properties panel ----

  function renderProps() {
    ST.fid = 0;
    const body = [];
    if (ST.tool === 'paste') { ui.propsH.textContent = tr('app.props.paste'); body.push(...pasteOptions()); }
    else if (ST.tool === 'move') { ui.propsH.textContent = tr('xf.move.title'); body.push(el('p', { className: 'dc-note' }, tr('xf.move.help'))); }
    else if (ST.tool !== 'select') { ui.propsH.textContent = tr('app.props.place.' + ST.tool); body.push(...toolOptions()); }
    else if (ST.multi.length) { ui.propsH.textContent = tr('app.props.selected', { n: ST.multi.length }); body.push(...multiProps()); }
    else if (ST.sel && Object.hasOwn(PROPS_BY_KIND, ST.sel.kind)) PROPS_BY_KIND[ST.sel.kind](body);   // 0.11 PERF.78: one entry per kind of selection, below
    else { ui.propsH.textContent = tr('app.props.model'); body.push(...modelSummary()); }
    const pdoc = ui.props.ownerDocument;   // the panel may be in the panels window
    const focusedId = pdoc.activeElement && ui.props.contains(pdoc.activeElement) ? pdoc.activeElement.id : null;
    const focusedRow = pdoc.activeElement && ui.props.contains(pdoc.activeElement) ? pdoc.activeElement.getAttribute('data-pg-row') : null;   // a property grid row (0.8)
    ui.props.replaceChildren(...body);   // field ids are numbered in order (fid reset below), so focus comes back to the same field
    if (focusedRow) [...ui.props.querySelectorAll('[data-pg-row]')].find((e) => e.getAttribute('data-pg-row') === focusedRow)?.focus();
    else if (focusedId) pdoc.getElementById(focusedId)?.focus();
  }

  ST.fid = 0;
  /** A labeled field row pair for a .dc-props grid. */
  function field(label, input) { if (!input.id) input.id = 'dc-f' + (++ST.fid); return [el('label', { for: input.id }, label), input]; }
  // a number box reads arithmetic too (0.6 DF.3, numtext.js: 2*450, 4500/3): a text box, refusals say where they went wrong
  // o.count: the box counts things, and refuses a fraction
  function numIn(value, onSet, o = {}) {
    const i = el('input', { type: 'text', className: 'dc-input dc-num', value: String(Math.round(value * 1000) / 1000), id: o.id, autocomplete: 'off', spellcheck: false });
    i.addEventListener('change', () => {
      if (i.value.trim() === '') { i.setAttribute('aria-invalid', 'true'); print(tr('app.num.bad')); return; }
      const r = (o.count ? readCount : readNum)(i.value);
      if (!r.ok) { i.setAttribute('aria-invalid', 'true'); print(tr('calc.err.' + r.code, { pos: r.pos + 1, text: r.text })); return; }
      i.removeAttribute('aria-invalid');
      onSet(r.value);
    });
    return i;
  }
  function textIn(value, onSet, o = {}) {
    const i = el('input', { type: 'text', className: 'dc-input', value: value ?? '', maxLength: o.max || 40, id: o.id, autocomplete: 'off' });
    i.addEventListener('change', () => onSet(i.value));
    return i;
  }
  function selectIn(options, value, onSet, o = {}) {
    const s = el('select', { className: 'dc-select', id: o.id });
    for (const opt of options) {
      if (opt.group) s.append(el('optgroup', { label: opt.group }, ...opt.items.map(([v, l]) => el('option', { value: v }, l))));
      else s.append(el('option', { value: opt[0] }, opt[1]));
    }
    s.value = value;
    if (s.value !== value && value) { s.prepend(el('option', { value }, value)); s.value = value; }
    s.addEventListener('change', () => onSet(s.value));
    return s;
  }
  const { profileOptions, materialOptions, positionOptions, toolOptions, addByGridForm, pasteOptions, multiProps } = mountToolOptions({
    plateUi, freeUi, barUi, ST, opts, print, act, placeAt, placeLine, deleteSelection, pasteClipAt, phaseField, renderProps, field, numIn, selectIn, deepAssign,
    get footingForm() { return footingForm; },
    get stairForm() { return stairForm; },
    get ROW_START() { return ROW_START; },
    get manyEditor() { return manyEditor; },
    get templateBlock() { return templateBlock; },
    get xfBlock() { return xfBlock; },
    get mm() { return mm; },
    get kg() { return kg; },
  });

  const { ROW_START, manyEditor } = mountManyProps({
    ST, print, edit, field, numIn, selectIn, profileOptions, materialOptions, positionOptions,
  });

  const selectFilter = mountSelectFilter({ ST, print, setTool, setSelection, selected, field, numIn, selectIn, ROW_START, root, restoreFocus, hiddenPhases,
    typeName: (t) => typeName(t), phaseName: (n) => phaseName(n) });   // Edit › More › Select by properties (detailcraft#42)

  const { xfBlock, runXf, whatText } = mountXf({
    print, edit, setTool, setSelection, field, numIn, selectIn, ROW_START, mm,
    get model() { return ST.model; },
    get settings() { return ST.settings; },
  });

  const { openPlant } = mountPlant({ ST, print, edit, field, numIn, textIn, selectIn, profileOptions, materialOptions, root, restoreFocus });   // 0.13 FX.745
  const { memberProps } = mountMemberProps({
    plateUi, get openPlant() { return openPlant; }, renderProps,
    ST, print, edit, deleteSelection, addEndPlates, addShearTabs, addClipAngles, addMoments, addBasePlate, phaseField, field, numIn, textIn, selectIn, profileOptions, materialOptions, positionOptions, ROW_START, xfBlock,
    get openShop() { return openShop; },
    get r1() { return r1; },
    get kg() { return kg; },
  });

  const { connProps, pictureProps, templateBlock } = mountConnProps({
    ST, print, edit, deleteSelection, openMitre, applySimilar, renderProps, field, numIn, textIn, selectIn,
    get fileHost() { return fileHost; }, download: (...a) => download(...a),
    get openShop() { return openShop; },
    get r1() { return r1; },
    get mm() { return mm; },
  });

  const { footingProps, footingForm, stairForm, stairProps } = mountFootingStair({
    opts, print, edit, deleteSelection, phaseField, renderProps, field, numIn, textIn, selectIn, materialOptions, addByGridForm, xfBlock, check, deepAssign, download, mm, r1,
    get built() { return ST.built; },
    get schedule() { return ST.schedule; },
    get settings() { return ST.settings; },
    get model() { return ST.model; },
    get safeName() { return safeName; },
  });
  function check(value, onSet) {
    const i = el('input', { type: 'checkbox', checked: !!value });
    i.addEventListener('change', () => onSet(i.checked));
    return i;
  }
  function deepAssign(o, patch) { for (const [k, v] of Object.entries(patch)) { if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(o[k], v); else o[k] = v; } }

  function modelSummary() {
    const s = ST.model.state;
    const steel = ST.built.parts.reduce((t, p) => t + p.weight, 0), bars = ST.schedule.rows.reduce((t, r) => t + r.totalWeight, 0);
    const dl = el('dl', { className: 'dc-props' });
    fillDl(dl, [[tr('app.k.members'), s.members.length], [tr('app.k.connections'), s.connections.length], [tr('app.k.footings'), s.footings.length], [tr('app.k.parts'), ST.built.parts.length], [tr('app.k.part-marks'), ST.marks.parts.length], [tr('app.k.assemblies'), ST.marks.assemblies.length], [tr('app.k.bolts-rods'), ST.built.bolts.length], [tr('app.k.steel'), tr('app.unit.kg', { v: kg(steel) })], [tr('app.k.rebar'), tr('app.unit.kg', { v: kg(bars) })], [tr('app.k.grids'), s.grids.x.length + ' × ' + s.grids.y.length], [tr('app.k.levels'), s.levels.length]]);
    for (const n of dl.querySelectorAll('dt')) n.className = 'k';
    for (const n of dl.querySelectorAll('dd')) n.className = 'v';
    const out = [dl, el('p', { className: 'dc-note' }, tr('app.model.note'))];
    // loose bolts from an IFC import (D11): they stay where they are; one click takes them all out
    const nb = (s.bolts || []).length;
    if (nb) out.push(el('div', { className: 'dc-block' }, el('p', { className: 'dc-note' }, tr('app.bolts.loose', { n: nb })), ...(ST.jointsLeft?.model === ST.model ? [el('p', { className: 'dc-note', dataset: { jointsLeft: '' } }, tr('rec.left', { list: ST.jointsLeft.left.map((l) => tr('rec.why.' + l.why, { n: l.count })).join('; ') }))] : []),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { makeJoints: '' }, title: tr('rec.btn.title'), onclick: makeJoints }, tr('rec.btn')), el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', dataset: { removeBolts: '' }, onclick: () => { if (edit(tr('app.undo.bolts-remove'), (tx) => tx.removeBolts(null))) print(tr('app.bolts.removed', { n: nb })); } }, tr('app.btn.bolts-remove')))));
    return out;
  }

  /** Loose plates, holes and bolts that are exactly what a connection would make become that connection (recognize.js): one undo step. */
  function makeJoints() {
    const r = recognizeJoints(ST.model.state, ST.built, ST.marks), n = r.found.length;
    ST.jointsLeft = r.left.length ? { model: ST.model, left: r.left } : null;
    if (!n) { print(tr('rec.none')); renderLeft(); return; }
    const by = new Map();
    for (const s of r.found) by.set(s.conn.type, (by.get(s.conn.type) || 0) + 1);
    if (edit(tr('rec.undo'), (tx) => applyJoints(tx, r))) print(tr('rec.done', { n, list: [...by].map(([k, c]) => c + ' × ' + tr('app.props.' + k).toLowerCase()).join(', ') }));
  }

  const { renderReport, table } = mountReportPanel({
    ST, ui, setTool, select, refForPart, nestPanel, root,
    get exportBom() { return exportBom; },
    get clashPanel() { return clashPanel; },
    get exportReport() { return exportReport; },
    get exportReportPdf() { return exportReportPdf; },
    get exportBending() { return exportBending; },
    get kg() { return kg; },
    /** Keeps every mark as it is now (true), or lets all go and numbers afresh (false): one undo step. */
    keepMarks(on) { if (edit(tr(on ? 'marks.kept.undo.keep' : 'marks.kept.undo.release'), (tx) => (on ? tx.keepMarks(keptFrom(ST.marks, ST.model.state.footings)) : tx.releaseMarks()))) print(tr(on ? 'marks.kept.done.keep' : 'marks.kept.done.release')); },
  });
  const { exportCutDxf, exportIfc, exportUsd, machinesReady, sendNc, exportNc, exportBom, exportNest, exportReport, exportReportPdf, exportKiss, exportBending } = mountExports({
    print, safeName, download, nestResult, ask,
    get built() { return ST.built; },
    get model() { return ST.model; },
    get rcb() { return ST.rcb; },
    get marks() { return ST.marks; },
    get selection() { return selected(); },   // for an add-on's exporter (export-ui.js exportInput)
    get schedule() { return ST.schedule; },
    get settings() { return ST.settings; },
  });
  // ---- reports ----
  ST.welds = mountWelds({ ST, print, edit, selectIn, field, download, safeName, fileHost: { openFile: (o) => fileHost.openFile(o) }, rerender: () => renderReport(), describe: (r) => describeRef(r) });   // MW.659, MW.705
  ST.prep = mountPrepUi({ ST, print, edit, field, numIn, selectIn, download, safeName, renderProps: () => renderProps() });   // FX.1153 / FX.1154
  ST.erection = mountErection({ getModel: () => ST.model, view: () => ST.view, built: () => ST.built, marks: () => ST.marks, edit, print, download, safeName, rerender: renderReport, setProblems: (list) => { ST.extraProblems = list; ST.extraSet?.(list); } });
  window.detailcraftIssues = mountDetailIssues({ root, t: tr, model: () => ST.model, download: (data, name, type) => download(name, data, type) });   // 0.10 BK.48; tests
  ST.supply = mountSupply({ getModel: () => ST.model, edit, print, nest: nestResult, built: () => ST.built, rerender: renderReport, setProblems: (list) => ST.supplySet?.(list) });
  ST.framing = mountFraming({ getModel: () => ST.model, edit, print, download, safeName, rerender: renderReport, setProblems: (list) => ST.frmSet?.(list) });
  // MW.1506: what the two tabs need of the model to place a record on a member
  const onMember = { labels: () => ST.rcb?.labels, selection: () => ST.sel, seats: () => ST.rcb?.seats || [], nibs: (col, cb) => nibsOver(ST.model.state, ST.rcb?.placed || new Map(), col, cb, { beamFrame, columnFrame }) };
  ST.corbel = mountCorbel({ getModel: () => ST.model, edit, print, rerender: renderReport, setProblems: (list) => ST.cbSet?.(list), ...onMember });   // MW.1055
  ST.dapped = mountDapped({ getModel: () => ST.model, edit, print, rerender: renderReport, setProblems: (list) => ST.deSet?.(list), ...onMember });   // MW.1413
  ST.foundation = mountFoundation({ getModel: () => ST.model, edit, print, rerender: renderReport, select, label: (id) => ST.marks?.footingMark?.get(id) || id, analysisResult: () => ST.analysis?.result || null, profileSize: (name) => { const p = getProfile(name, ST.model.state.profiles || []); return p ? [Math.round(p.width), Math.round(p.depth)] : null; }, setProblems: (list) => ST.fndSet?.(list) });
  // 0.9 RC.1: the Concrete tab, a concrete element's properties and the reinforcement shop drawings (rc-ui.js)
  ST.rcUi = mountRc({ placeBar: () => setTool('bar'), getModel: () => ST.model, rb: () => ST.rcb, schedule: () => ST.schedule, edit, print, select: (ref) => { setTool('select'); select(ref); }, rerender: renderReport,
    barLabel: (b) => (rcBarOf(b)?.set === 'other' ? b : barLabel(b, ST.settings.barNames)), paper: () => ST.settings.paper, numIn, textIn, selectIn, field, phaseField, deleteSelection, xfBlock,
    download, safeName, root, drawList: (c, l) => drawList(c, l), toPdf, remember: () => { ST.lastFocus = document.activeElement; }, restoreFocus,
    shapeCode: (sh) => shapeCode(sh, ST.settings.shapeCodes) || sh, scheduleDims: (sh, d) => scheduleDims(sh, d, ST.settings.shapeCodes), phase: () => ST.curPhase });
  ST.congestion = mountCongestion({ getModel: () => ST.model, rerender: renderReport, print, select, label: (id) => { const m = ST.marks?.footingMark?.get(id); return m || id; }, setProblems: (list) => ST.congSet?.(list) });
  ST.autopilot = mountAutopilot({ getModel: () => ST.model, edit, print, selected, rerender: renderReport, label: (id) => ST.marks?.partMark.get(id) || ST.model.member(id)?.name || id, setProblems: (list) => { ST.autoProblems = list; ST.autoSet?.(list); } });
  ST.analysis = mountAnalysis({ getModel: () => ST.model, getView: () => ST.view, edit, selected, select, print, download, safeName, rerender: renderReport, setFrameProblems: (list) => { ST.frameProblems = list; ST.frameProblemsSet?.(list); }, setBreakProblems: (list) => { ST.breakProblems = list; ST.breakSet?.(list); } });
  mountReportsSplitter(root.querySelector('.dc-reports'), { label: tr('page.rep.resize') });
  root.querySelector('.dc-tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { ST.reportTab = t.dataset.tab; renderReport(); } });
  root.querySelector('.dc-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const tabs = [...root.querySelectorAll('[data-tab]')], i = tabs.findIndex((t) => t.dataset.tab === ST.reportTab);
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    ST.reportTab = n.dataset.tab; renderReport(); n.focus();
  });

  // ---- files ----
  function safeName() { return (ST.model.state.name || 'model').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().slice(0, 80) || 'model'; }
  // the shell's host adapter: the browser's picker and downloads, or the desktop's dialogs (saving in place there)
  const fileHost = getHost({ app: 'detailcraft' });
  const MODEL_TYPES = [{ description: 'DetailCraft', extensions: ['.detailcraft'] }];   // i18n-ignore: a file type label the OS shows   // DC.130: Save writes .detailcraft (the same JSON inside)
  const IFC_TYPES = [{ description: 'IFC', extensions: ['.ifc'] }];             // i18n-ignore
  /** Open's file types, plus what add-on importers read (window.ccAddons.importers()). */
  const openTypes = () => { const ext = [...new Set((window.ccAddons?.importers?.() || []).flatMap((i) => i.extensions || []))]; return ext.length ? [...OPEN_TYPES, { description: 'Add-on files', extensions: ext }] : OPEN_TYPES; };   // i18n-ignore
  const OPEN_TYPES = [{ description: 'DetailCraft, IFC, project bundle', extensions: ['.detailcraft', '.json', '.ifc', '.ccbundle', '.zip'] }];   // i18n-ignore   // DC.130: Open takes the new name and an older .json
  ST.saveTarget = null;               // the HostFile the open model came from, when it can be written in place
  /** Every export and download: a copy (the browser downloads it; the desktop asks where). */
  function download(name, data, type) { fileHost.download(data, name, type); }
  // ---- AI assistants and scripts (0.4 X.12; agents.js on host.js's control channel): off until Settings › Assistants ----
  window.detailcraftControl = installAgents({
    model: () => ST.model, built: () => ST.built, marks: () => ST.marks, selected, analysis: () => ST.analysis,
    select: (refs) => { setTool('select'); setSelection(refs); return selected().length; },
    busy: () => (ST.pending ? 'placing a member' : ST.moveRefs ? 'moving parts' : ST.tool === 'paste' ? 'pasting' : null),   // i18n-ignore: read by the assistant
    save: saveModel,
    hasFile: () => !!ST.saveTarget,   // headless (AGENTS-SPEC § 9f): model_save without a path needs a file the model already has
    usd: async (format) => {   // 0.7 AS.6: as Output › USD (exportUsd) makes it
      const { steelUsd } = await import('./usd-detailcraft.js');
      const r = steelUsd(ST.built, ST.marks, { format, name: safeName() });
      return { data: r.data, report: r.report, name: safeName(), type: format === 'usda' ? 'model/vnd.usda' : format === 'usdz' ? 'model/vnd.usdz+zip' : 'application/octet-stream' };
    },
    download,
    exports: { ifc: exportIfc, nc: exportNc, bom: exportBom, bending: exportBending, kiss: exportKiss, cutlist: exportNest },
  });
  // ---- the shell's modules (0.8 round 3; docs/apps/shell-modules.md § Mounting): calc sheets, design reasons, running totals, lessons, Suggest, activity, Ask ----
  ST.shellMount = mountDetailShell({
    model: () => ST.model, built: () => ST.built, schedule: () => ST.schedule, selected, setSelection: (refs) => { setTool('select'); setSelection(refs); },
    describe: describeRef, control: window.detailcraftControl, name: () => ST.model.state.name, path: () => ST.saveTarget?.path || ST.saveTarget?.name || '',
    onSelection: (fn) => { selListeners.add(fn); return () => selListeners.delete(fn); },
  });
  // ---- drafting without sight (0.8 round 3, EG.52; assets/js/app-access.js): the model's members, connections, stairs and footings in order, each said with its mark ----
  {
    const refKey2 = (r) => r.kind + ':' + r.id;
    const rows = () => { const m = ST.model.state; return [...m.members.map((x) => ({ kind: 'member', id: x.id })), ...m.connections.map((x) => ({ kind: 'conn', id: x.id })), ...(m.stairs || []).map((x) => ({ kind: 'stair', id: x.id })), ...m.footings.map((x) => ({ kind: 'footing', id: x.id }))].filter(exists); };
    const goAccess = () => window.ccAccess.mount({
      stage: ui.canvas, label: () => tr('app.access.stage'),
      walk: () => rows().map((r) => ({ id: refKey2(r), ref: r, label: describeRef(r) })),
      describe: () => { const m = ST.model.state, n = m.members.length + m.connections.length + m.footings.length + (m.stairs || []).length; return n ? tr('app.access.model', { name: m.name || '', what: countText({ members: m.members.length, connections: m.connections.length, footings: m.footings.length, stairs: (m.stairs || []).length }) }) : tr('app.access.empty'); },
      selection: () => { const l = selected(); return l.length ? tr('app.access.selected', { n: l.length, what: l.slice(0, 5).map(describeRef).join(' ') }) : tr('app.access.nosel'); },
      pick: (p, item) => { if (item) { setTool('select'); setSelection([item.ref]); window.ccAccess.say(tr('app.access.selected', { n: 1, what: item.label })); } else window.ccAccess.say(tr('app.access.nosel')); },
    });
    const goStatus = () => window.ccAccess.follow(ui.status, { max: 240 });
    for (const f of [goAccess, goStatus]) { if (window.ccAccess) f(); else document.addEventListener('cc-access-ready', f, { once: true }); }
  }
  // MW.1212 (lab): the open model for About > Report a problem's "Attach a copy of the open file": what Save writes now, built only at Send
  window.ccAboutFile = { name: () => safeName() + '.detailcraft', size: () => null, bytes: () => new Blob([ST.model.toJSON()], { type: 'application/json' }) };   // i18n-ignore: a file name
  /** The teacher looks in on a student's file (live-classroom.js): it is on screen in place of the own one and is not saved from here. */
  const lookingIn = () => { if (!globalThis.ccClassLookIn) return false; print(tr('live.cr.nosave')); return true; };
  async function saveModel() {
    if (lookingIn()) return false;   // it must not go over the teacher's file
    ST.shellMount?.beforeSave();
    const name = safeName() + '.detailcraft';   // DC.130: was .detailcraft.json
    const was = ST.saveTarget, m = ST.model;
    const r = await writeModel(fileHost, m, { target: was, name, types: MODEL_TYPES });
    if (!r.ok) { if (!r.cancelled) print(tr('file.save.failed', { error: String(r.error?.message || r.error || '') })); return false; }
    const told = () => { print(r.how === 'written' ? tr('file.save.written', { file: r.path || r.name || name }) : tr('app.file.saved', { file: name })); return true; };
    if (ST.model !== m) return told();   // another model was opened while this one was written: the file is not that one's
    if (r.target?.writable) ST.saveTarget = r.target;
    // 2026-12-09: a NEW file the person named in the Save dialog (Studio, or a browser that saves in place) names the model: the title bar and the tab follow it.
    // A plain Save over the same file, and a download, change nothing. The file is written once more with its new name inside, so opening it shows the same name.
    const fileKey = (f) => (f && (f.path || f.name)) || '';
    if (r.how === 'written' && fileKey(r.target) && fileKey(r.target) !== fileKey(was)) {
      const stem = String(r.name || r.target?.name || '').replace(/^.*[\\/]/, '').replace(/\.(detailcraft|json)$/i, '').trim();
      if (stem && stem !== safeName() && edit(tr('app.undo.rename-model'), (tx) => tx.setName(stem))) {
        await writeModel(fileHost, m, { target: ST.saveTarget, name: safeName() + '.detailcraft', types: MODEL_TYPES });   // if this write fails the model stays marked unsaved, so the next Save writes it
        if (ST.model !== m) return told();
      }
    }
    renderBar();
    refreshAutosave();
    // MW.670: the start screen's picture of this file is the view as it is at this save (a browser save writes a new file)
    if (r.target?.handle || r.path) ST.docFile = r.target;
    if (ST.docFile && ST.view) { ST.view.renderNow(); fileHost.recentPicture(ST.docFile, ui.canvas); }
    return told();
  }
  /** 0.11 DC.27: Save for 0.10: a copy whose new ids are numbered again into the range 0.10 and older read (model.js olderCopy).
   *  Only when someone picks it; Save (Ctrl+S) always writes the model as it is. The copy is not this model's file. */
  async function saveOlder() {
    if (lookingIn()) return false;
    ST.shellMount?.beforeSave();
    let data;
    try { data = olderCopy(ST.model.toJSON()); } catch { print(tr('file.older.full')); return false; }
    const name = safeName() + ' (0.10).detailcraft';   // i18n-ignore: a file name   // DC.130
    const r = await fileHost.save({ target: null, data, name, types: MODEL_TYPES });
    if (!r.ok) { if (!r.cancelled) print(tr('file.save.failed', { error: String(r.error?.message || r.error || '') })); return false; }
    print(tr('file.older.saved', { file: r.path || r.name || name }));
    return true;
  }
  async function pickAndOpen(types) {
    let files;
    try { files = await fileHost.openFile({ types }); } catch (err) { print(tr('file.open.failed', { error: err.message || String(err) })); return; }
    if (files?.[0]) await openFile(files[0]);
  }
  fileHost.onOpenFiles(async (files) => { if (files?.[0]) await openFile(files[0]); });
  /** The session this window is in, or null. */
  function liveNow() { const c = fileHost.live?.client; return c && !c.final ? c : null; }
  /** Someone else's file came in with the session in place of the one open here: Save must not go over that one. */
  function sessionLoaded(why) { const c = why === 'load' && !globalThis.ccClassLookIn ? liveNow() : null; if (c && c.role !== 'host') { ST.saveTarget = null; ST.docFile = null; } }
  /** Asked before another model takes this one's place (every way to open one comes through here). */
  async function confirmDiscard() {
    if (globalThis.ccClassLookIn) { print(tr('live.cr.noopen')); return false; }   // the teacher's own file waits behind the student's: it would come back over the new one
    const session = liveNow();
    if (session) {
      const host = session.role === 'host';
      if (await ask({ title: tr('live.open.title'), text: tr(host ? 'live.open.host' : 'live.open.guest'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['leave', tr(host ? 'live.open.end' : 'live.open.leave'), 'btn-plot']] }) !== 'leave') return false;
      leaveSession(session);
      if (globalThis.ccClassLookIn) return false;
    }
    if (!ST.model.dirty) return true;
    const c = await ask({ title: tr('app.ask.unsaved.title'), text: tr('app.ask.unsaved.text', { name: ST.model.state.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['discard', tr('app.ask.unsaved.discard'), 'btn-line btn-danger'], ['save', tr('app.ask.unsaved.save'), 'btn-plot']] });
    if (c === 'save') return (await saveModel()) && confirmDiscard();   // an edit made while it was written is asked about again
    return c === 'discard';
  }
  async function newModel(closing = false) {
    if (!(await confirmDiscard())) return;
    setModel(new Model(freshState()));
    setTool('select');
    print(tr(closing ? 'app.file.closed' : 'app.file.new'));
    window.dispatchEvent(new CustomEvent('cc-doc-new'));   // DI.1: the shell starts the model's details today (created = today, author = the signed-in name)
  }
  async function openSample() {
    if (!(await confirmDiscard())) return;
    setModel(sampleModel());
    setTool('select');
    print(tr('app.file.sample'));
  }
  root.querySelectorAll('[data-sample-open]').forEach((b) => b.addEventListener('click', openSample));
  // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
  { const regSample = () => window.ccPalette?.register?.([{ id: 'detail-sample', label: tr('ui.hint.trysample'), group: 'file', keywords: 'sample example demo try frame', run: openSample }]); if (window.ccPalette) regSample(); else window.addEventListener('load', regSample); }
  ui.file.addEventListener('change', () => { const f = ui.file.files[0]; ui.file.value = ''; if (f) openFile(f); });
  /** A File or a host.js HostFile (both have name, size, text(); bytes from either). */
  const bytesOf = async (f) => (f.bytes ? f.bytes() : new Uint8Array(await f.arrayBuffer()));
  /** 0.8 BIM-BUNDLE-OPEN: a project bundle (.ccbundle.zip) opens as its model (shared reader and plan, ./bundle/plan.js). */
  // Owner 2026-11-28: a file this app could not open leaves Recent files (host.recent.refused)
  const refuseFile = async (f) => { try { await fileHost.recent.refused(f); } catch { /* the list stays */ } };
  async function openBundleModel(file) {
    const r = await (await import('./bundle/plan.js')).expandBundles([file], 'detailcraft', { prefer: ['model'], limit: 1 });
    const n = r.notes[0];
    if (!n || n.code === 'failed') { print(tr('bundle.failed', { file: file.name, why: n ? n.why : '' })); await refuseFile(file); return; }
    if (n.code === 'empty' || !r.files.length) { print(tr('bundle.nomodel', { file: file.name })); await refuseFile(file); return; }
    print(tr('bundle.model', { file: file.name }));
    return openIfc(r.files[0]);
  }
  /** 0.12: a file an add-on importer reads (e.g. Steel shop files: .nc1). The importer returns { detailcraft: { name, members, notes } } (model.js modelFromImport). */
  async function openFromAddon(file, imp) {
    if (!(await confirmDiscard())) return;
    try {
      const got = await imp.read(file);
      if (!got || !got.detailcraft) throw new Error(tr('app.file.wrong-type.native'));
      const { model, notes, losses } = modelFromImport(got.detailcraft);
      setModel(model); setTool('select');
      print([tr('app.file.opened', { file: file.name }), ...notes, importLossText(losses)].filter(Boolean).join(' '));
    } catch (err) { print(tr('app.file.open.error', { file: file.name, error: err.message })); await refuseFile(file); }
  }
  async function openFile(file) {
    if (/\.ccbundle$|ccbundle\.zip$/i.test(file.name)) return openBundleModel(file);
    if (/\.ifc$/i.test(file.name)) return openIfc(file);
    { const imp = window.ccAddons?.importerFor?.(file.name); if (imp) return openFromAddon(file, imp); }   // 0.12: an add-on that reads this kind of file (api.files.importer) is asked before the app refuses it, as BimCraft does
    if (!/\.(detailcraft|json)$/i.test(file.name)) { print(tr('app.file.wrong-type.native')); await refuseFile(file); return; }   // DC.130: the new name or an older .json (m.load checks the content)
    if (file.size > 400 * 1024 * 1024) { print(tr('app.file.too-big')); await refuseFile(file); return; }   // PERF.20 (scale-11): one string still fits at 400 MB; the model keeps its first 20,000 members and says so in a warning
    if (!(await confirmDiscard())) return;
    let text;
    try { text = await file.text(); } catch (err) { print(tr('app.file.open.error', { file: file.name, error: err.message })); await refuseFile(file); return; }
    const m = new Model();
    try { const { warnings, cut } = m.load(text); m.takeIdBlock(); setModel(m); ST.saveTarget = file.writable && !cut ? file : null; ST.docFile = (file.handle || file.path) && !cut ? file : null; setTool('select'); print(tr('app.file.opened', { file: file.name }) + (warnings.length ? ' ' + warnings.join(' ') : '')); }
    catch (err) { print(tr('app.file.open.error', { file: file.name, error: err.message })); await refuseFile(file); }
  }
  root.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); ui.drop.hidden = false; } });
  root.addEventListener('dragleave', (e) => { if (e.target === ui.drop || !root.contains(e.relatedTarget)) ui.drop.hidden = true; });
  root.addEventListener('drop', async (e) => {
    e.preventDefault(); ui.drop.hidden = true;
    let files = [];
    try { files = await fileHost.fromDrop(e.dataTransfer); } catch { files = [...(e.dataTransfer?.files || [])]; }
    if (files[0]) openFile(files[0]);
  });
  // Leaving by a link on the page asks in the page; the browser's own "Leave site?" is left for what no page can
  // catch (closing the tab, reloading, typing an address). After "save first", wait for the download to start.
  ST.leaving = false;
  window.addEventListener('beforeunload', (e) => { if (ST.model.dirty && !ST.leaving) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('click', async (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || !ST.model.dirty || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
    const url = new URL(a.href, location.href);
    if (!/^https?:$/.test(url.protocol) || (url.hash && url.href.split('#')[0] === location.href.split('#')[0])) return;
    e.preventDefault();
    if (!(await confirmDiscard())) return;
    ST.leaving = true;
    setTimeout(() => location.assign(url.href), ST.model.dirty ? 0 : 800);
  });

  // ---- clash check (D15): on demand, visible phases only; the result is kept until the model changes ----
  ST.clashRes = null;
  ST.clashTol = 1;
  const { clashPanel } = mountClash({
    hiddenPhases, print, exists, setTool, setSelection, numIn, renderReport, edit,
    get model() { return ST.model; },
    get clashRes() { return ST.clashRes; }, set clashRes(v) { ST.clashRes = v; },
    get built() { return ST.built; },
    get clashTol() { return ST.clashTol; }, set clashTol(v) { ST.clashTol = v; },
    get reportTab() { return ST.reportTab; }, set reportTab(v) { ST.reportTab = v; },
    get marks() { return ST.marks; },
    get tool() { return ST.tool; },
    get view() { return ST.view; },
  });

  /** Cut list (D24): the linear parts nested into stock lengths; the stock, kerf, trim and keep length are settings. */
  function nestResult() {
    const o = ST.settings.nest;
    return nestBars(o.splice ? piecesFromMarks(ST.marks, ST.built, { keep: o.spliceNot || '' }) : piecesFromMarks(ST.marks), { stock: { ...readStockBy(o.stockBy).by, '*': o.stock }, kerf: o.kerf, trim: o.trim, keep: o.keep, splice: o.splice ? { min: o.spliceMin || 1000 } : null });
  }
  function nestPanel() {
    const o = ST.settings.nest;
    const setN = (patch) => { setSetting('nest', { ...ST.settings.nest, ...patch }); renderReport(); };
    const stock = el('input', { type: 'text', className: 'dc-input', value: o.stock.join(' '), dataset: { nestStock: '' }, size: 18 });
    stock.addEventListener('change', () => { const v = stock.value.split(/[\s,;]+/).map(Number).filter((x) => x >= 100 && x <= 30000).slice(0, 8); if (v.length) setN({ stock: v }); else { stock.value = o.stock.join(' '); print(tr('nest.err.stock')); } });
    const by = el('input', { type: 'text', className: 'dc-input', value: o.stockBy || '', dataset: { nestStockBy: '' }, size: 18, placeholder: 'W*: 12000; HSS*: 6000 9000' });
    by.addEventListener('change', () => { const { bad } = readStockBy(by.value); if (bad.length) { by.setAttribute('aria-invalid', 'true'); print(tr('nest.err.stock-by', { rule: bad[0] })); } else setN({ stockBy: by.value.trim().slice(0, 300) }); });
    const form = el('div', { className: 'dc-props dc-nest-form' }, ...field(tr('nest.stock'), stock), ...field(tr('nest.stock-by'), by),
      ...field(tr('nest.kerf'), numIn(o.kerf, (v) => setN({ kerf: Math.min(20, v) }), { min: 0 })), ...field(tr('nest.trim'), numIn(o.trim, (v) => setN({ trim: Math.min(500, v) }), { min: 0 })),
      ...field(tr('nest.keep-from'), numIn(o.keep, (v) => setN({ keep: v }), { min: 0 })));
    // shop splices: off to start; its two settings show when it is on
    const splice = el('input', { type: 'checkbox', checked: !!o.splice, dataset: { nestSplice: '' }, onchange: () => setN({ splice: splice.checked }) });
    form.append(...field(tr('nest.splice'), splice));
    if (o.splice) {
      const not = el('input', { type: 'text', className: 'dc-input', value: o.spliceNot || '', dataset: { nestSpliceNot: '' }, size: 18, placeholder: 'L* HSS6x6x1/4 br3', onchange: () => setN({ spliceNot: not.value.slice(0, 200) }) });
      form.append(...field(tr('nest.splice.min'), numIn(o.spliceMin || 1000, (v) => setN({ spliceMin: Math.max(100, Math.min(10000, v)) }), { min: 100 })), ...field(tr('nest.splice.not'), not));
    }
    const res = nestResult(), T = cutListTables(res);
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.title', { bars: res.totals.bars, waste: (res.totals.waste * 100).toFixed(1) })),
      el('button', { type: 'button', className: 'dc-linkbtn', dataset: { nestCsv: '' }, onclick: exportNest }, tr('app.rep.csv'))), form];
    const plates = plateCutTable(ST.built, ST.marks);   // FX.852
    const plateBlock = plates.length ? [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.plates'))), table(plates, [1, 3, 4, 6, 7, 8, 9]), el('p', { className: 'dc-note' }, tr('nest.plates.note'))] : [];
    if (plates.length) {   // FX.1358: the blanks laid out on sheets
      const sheet = o.sheet || [3000, 1500];
      const size = el('input', { type: 'text', className: 'dc-input', value: sheet.join(' x '), dataset: { nestSheet: '' }, size: 14 });
      size.addEventListener('change', () => { const v = size.value.split(/[^\d.]+/).filter(Boolean).map(Number); if (v.length === 2 && v.every((x) => x >= 100 && x <= 30000)) setN({ sheet: v }); else { size.value = sheet.join(' x '); print(tr('nest.sheet.err')); } });
      const S = plateSheetTable(ST.built, ST.marks, { sheet, kerf: o.kerf, trim: o.trim });
      plateBlock.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.sheet.title', { n: S.count }))), el('div', { className: 'dc-props dc-nest-form' }, ...field(tr('nest.sheet.f.size'), size)),
        ...(S.table.length ? [table(S.table, [1, 4, 5])] : []), el('p', { className: 'dc-note' }, tr('nest.sheet.note')),
        ...(S.tooBig.length ? [el('p', { className: 'dc-note', dataset: { nestTooBig: '' } }, tr('nest.sheet.too-big', { marks: S.tooBig.join(', ') }))] : []));
    }
    if (!res.groups.length) { out.push(el('p', { className: 'dc-note' }, tr('nest.none')), ...plateBlock); return out; }
    out.push(table(T.summary, [2, 4, 5, 6]), el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.bars'))), table(T.bars, [1, 2, 4]), el('p', { className: 'dc-note' }, tr('nest.note')),
      ...(T.splices.length ? [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.splices', { n: res.totals.splices }))), table(T.splices, [1, 3]), el('p', { className: 'dc-note' }, tr('nest.splices.note'))] : []), ...plateBlock);
    return out;
  }

  let ifcImp = null;   // 0.15 PERF.51: mounted on the first IFC file (the module is read then), once
  const openIfc = async (file) => {
    ifcImp ||= (await import('./ifc-import-ui.js')).mountIfcImport({
      print, setModel, setTool, table, confirmDiscard, bytesOf, restoreFocus, root,
      get lastFocus() { return ST.lastFocus; }, set lastFocus(v) { ST.lastFocus = v; },
    });
    return ifcImp.openIfc(file);
  };

  // ---- drawings dialog: GA plans and elevations + assembly drawings, made from the model on every open ----
  ST.dwgSet = null;
  const { makeDrawings, exportSet, openDrawings, openShop, drawList } = mountDrawings({
    ui, print, fillPaper, setSetting, edit, selectedPart, safeName, download, exportNc, exportIfc, restoreFocus, mm,
    get settings() { return { ...ST.settings, office: blockFields(ST.settings.office, ST.model.state.titleFields).concat(logoField()) }; },   // the office's fields, the model's and the logo, for the title blocks
    get model() { return ST.model; },
    get built() { return ST.built; },
    get marks() { return ST.marks; },
    get lastFocus() { return ST.lastFocus; }, set lastFocus(v) { ST.lastFocus = v; },
    get dwgSet() { return ST.dwgSet; }, set dwgSet(v) { ST.dwgSet = v; },
    // from a dimension to the connection it measures (dim-adjust.js): its name, the parameters its figures match, and opening it
    connName: (id) => { const c = ST.model.connection(id); return c ? [tr('app.props.' + connKind(c)), membersOf(c).map((m) => ST.marks.partMark.get(m) || '').filter(Boolean).join('–'), c.end && hasKey('app.word.' + c.end) ? '(' + tr('app.word.' + c.end) + ')' : ''].filter(Boolean).join(' ') : ''; },
    connParams: (id, figs) => { const c = ST.model.connection(id); if (!c) return []; const p = { ...DEFAULTS_OF[c.type], ...c.params }; return paramsFor(p, figs, new Set(Object.keys(p).filter(notLength))); },
    paramLabel: (k) => PARAM_LABELS[k] || k,
    openConn,
  });
  /** A parameter that is not a length on the steel (a count, a choice, a size of hole, bolt or weld): never what a dimension shows. */
  function notLength(k) { return !!PARAM_CHOICES[k] || /hole|rows|cols|count|grade|weld|bolt|rod|slope|angle|^n$/i.test(k); }
  /** Selects the connection and marks the fields of `keys` in its properties (the first gets the focus); the caller has closed its window. */
  function openConn(id, keys = []) {
    if (ST.tool !== 'select') setTool('select');
    select({ kind: 'conn', id });
    const names = new Set(keys.map((k) => PARAM_LABELS[k] || k));
    setTimeout(() => {   // after the dialog's close, which gives the focus back
      const side = ui.props.closest('[data-sheet-side]')?.getAttribute('data-sheet-side');   // on a phone the properties are a sheet: open it
      if (side && window.ccShellPhone?.on?.()) window.ccShellPhone.open(side);
      const marked = [...ui.props.querySelectorAll('label')].filter((l) => names.has(l.textContent));
      for (const l of marked) { l.classList.add('dc-param-hit'); l.ownerDocument.getElementById(l.htmlFor)?.classList.add('dc-param-hit'); }
      const first = marked[0] && ui.props.ownerDocument.getElementById(marked[0].htmlFor);
      if (first) { first.scrollIntoView({ block: 'center' }); first.focus(); }
    }, 50);
    print(keys.length ? tr('dwg.adj.conn.opened', { list: [...names].join(', ') }) : tr('dwg.adj.conn.opened-none'));
  }

  // ---- in-page question dialog (never window.confirm) ----
  ST.lastFocus = null;
  function restoreFocus() {
    const t = ST.lastFocus && document.contains(ST.lastFocus) && !ST.lastFocus.disabled ? ST.lastFocus : ui.tools.querySelector('[data-act="tool:select"]');
    ST.lastFocus = null;
    if (!t) return;
    if (document.activeElement === t) t.blur();
    t.focus({ preventScroll: true });
  }
  function ask({ title, text, buttons }) {
    return new Promise((done) => {
      ST.lastFocus = document.activeElement;
      const dlg = el('dialog', { className: 'dc-dialog dc-ask', 'aria-labelledby': 'dc-ask-h' },
        el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-ask-h' }, title)),
        el('p', { className: 'dc-ask-text dlg-body-cc' }, text),
        el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, ...buttons.map(([key, label, cls]) => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: { key } }, label))));
      let result = 'cancel';
      dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (b) { result = b.dataset.key; dlg.close(); } });
      dlg.addEventListener('close', () => { dlg.remove(); restoreFocus(); done(result); });
      root.append(dlg);
      dlg.showModal();
      dlg.querySelector('button[data-key="cancel"]')?.focus();
    });
  }

  // ---- keys ----
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const menu = root.querySelector('details.dc-menu[open]');
    if (menu && e.key === 'Escape') { e.preventDefault(); menu.open = false; menu.querySelector('summary').focus(); return; }
    const t = e.target;
    const typing = t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName));
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (e.altKey) return;
      if (e.shiftKey) {
        if (typing) return;
        if (k === 'z') { e.preventDefault(); act('redo'); }
        else if (k === 'v') { e.preventDefault(); act('paste-in-place'); }
        return;
      }
      if (k === 's') { e.preventDefault(); void saveModel(); return; }
      if (k === 'o') { e.preventDefault(); act('open'); return; }
      if (typing) return;
      if (k === 'z') { e.preventDefault(); act('undo'); }
      else if (k === 'y') { e.preventDefault(); act('redo'); }
      else if (k === 'c' || k === 'x') {
        if (!selected().length && String(window.getSelection?.() || '')) return;   // copying text from a panel or the status bar
        e.preventDefault(); act(k === 'c' ? 'copy' : 'cut');
      }
      else if (k === 'v') {
        const area = storedArea();
        if (area && ST.tool !== 'paste' && areaClipNewer(area, currentClip(false))) { keyPasteArea(area); return; }   // D8.15: no preventDefault — the paste event decides
        e.preventDefault(); act('paste');
      }
      else if (k === 'd') { e.preventDefault(); act('duplicate'); }
      else if (k === 'a') { e.preventDefault(); act('select-all'); }
      return;
    }
    if (typing || e.altKey) return;
    if (barUi.key(e)) { e.preventDefault(); return; }   // MW.1513: Enter and Backspace while bars are being placed
    // FX.852: while an outline is being drawn, Enter makes the plate and Backspace takes the last point off
    if (ST.tool === 'shape' && plateUi.sketching()) {
      if (e.key === 'Enter' && !(t instanceof HTMLElement && t.closest('button, summary, a'))) { e.preventDefault(); plateUi.finishShape(); return; }
      if (e.key === 'Backspace') { e.preventDefault(); plateUi.dropPoint(); return; }
    }
    if (e.key === 'Escape') {
      if (ST.view?.cancelWindow()) { print(tr('sel.window.cancel')); return; }
      if (ST.view?.cancelCorner()) return;
      if (ST.view?.cancelDrag()) return;
      if (ST.tool === 'move') { const refs = ST.moveRefs; setTool('select'); setSelection(refs || []); print(tr('xf.move.cancel')); return; }
      if (ST.pending) { ST.pending = null; if (ST.view) { ST.view.rubberFrom = null; ST.view.drawOverlay(); } print(tr('app.place.cancelled')); }
      else if (ST.tool === 'paste') { setTool('select'); print(tr('app.paste.cancelled')); }
      else if (ST.tool !== 'select') setTool('select');
      else if (selected().length) act('select-none');
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (selected().length) { e.preventDefault(); deleteSelection(); } return; }
    const tools = { v: 'select', b: 'beam', c: 'column', r: 'brace', p: 'plate', f: 'footing', s: 'stair', m: 'move' };
    if (tools[k]) { e.preventDefault(); setTool(tools[k]); }
  });

  window.detailcraft = {
    get myObjects() { return ST.myObjects; },
    get exportSet() { return exportSet; },   // Finalize and export in SuperCad Studio (SC.7): the outputs with options, no dialogs
    get model() { return ST.model; }, get built() { return ST.built; }, get marks() { return ST.marks; }, get schedule() { return ST.schedule; },
    get view() { return ST.view; }, get viewMode() { return ST.viewMode; }, get selection() { return ST.sel; }, get selected() { return selected(); }, get tool() { return ST.tool; },
    get settings() { return ST.settings; }, get toolOptions() { return opts; }, clipboard: () => currentClip(),
    get viewCube() { return ST.viewCube; }, get axisIcon() { return ST.axisIcon; }, cubeView: () => ST.cubeOpts?.getView(),
    setTool, select, setSelection, setView, act, nodeScreen: (p) => ST.view?.toScreen(p),
    drawings: () => makeDrawings(), get openDrawingSet() { return ST.dwgSet; },
    print,   // Studio Live (0.5 LV.22, live.js): its messages
    get analysis() { return ST.analysis; },
    get erection() { return ST.erection; },
    get autopilot() { return ST.autopilot; },
    get congestion() { return ST.congestion; },
    get foundation() { return ST.foundation; },
    get corbel() { return ST.corbel; },
    get dapped() { return ST.dapped; },
    get framing() { return ST.framing; },
    get rc() { return ST.rcUi; }, get rcBuild() { return ST.rcb; },   // 0.9 RC.1 (tests)   // 0.8 EG.6 (tests)   // 0.8 EG.5 (tests)   // 0.8 EG.74 (tests)   // 0.8 EG.73 (tests)
  };
  // the menu styles (0.5 IP.3, input-detailcraft.js + the shell's app-input-ui.js): their messages go to the status line, and
  // letters stay DetailCraft's while a placement or a paste is under way
  window.ccInputHooks = { status: (text) => print(text || ''), busy: () => !!ST.pending || ST.tool === 'paste' || ST.tool === 'move' };

  // ---- autosave and crash recovery (0.4 1.2): the open model is the document ----
  const autosave = new Autosave({ app: 'detailcraft' });
  // 0.10 PERF.24: the first copy is the whole model, then only what each edit changed (lib/history; the open model is followed when a file opens)
  // while a teacher looks in on a student's file (live-classroom.js) nothing is written: the copy kept is of the own file
  const openJournal = followJournal(() => ST.model.autosaveJournal());
  let lastEpoch = null;
  const ownJournal = {
    base: () => (globalThis.ccClassLookIn ? null : openJournal.base()), delta: () => (globalThis.ccClassLookIn ? null : openJournal.delta()),
    epoch: () => (globalThis.ccClassLookIn ? lastEpoch : (lastEpoch = openJournal.epoch())),
  };
  const adoc = autosave.doc({ id: 'open', name: ST.model.state.name, journal: ownJournal });
  ST.copyPending = false;
  function refreshAutosave() {
    if (globalThis.ccClassLookIn) return;
    if (ST.model.dirty) { adoc.rename(ST.model.state.name); adoc.changed(); ST.copyPending = true; }
    else if (ST.copyPending) { adoc.clean(); ST.copyPending = false; }
  }
  window.detailcraftAutosave = autosave;
  // automated browsers (tests, which leave edits open mid-run) see "Recover your work?" only when they ask: ?autosave=offer
  if (!navigator.webdriver || new URLSearchParams(location.search).get('autosave') === 'offer') autosave.offer({
    onRecover: async (rec) => {
      const text = rec.data?.kind === 'chunks' ? recoverText(rec) : rec.data?.text;
      if (typeof text !== 'string') throw new Error('This copy is empty.');   // i18n-ignore: shown by the shell's dialog for a damaged copy
      if (!(await confirmDiscard())) throw new Error('Kept the open model.');  // i18n-ignore: the copy stays, the shell says why
      const m = new Model();
      const { warnings } = m.load(text);
      m.takeIdBlock();                      // 0.11 DC.27
      m.savedVersion = -1;                  // recovered work is not saved to a file yet
      setModel(m);
      setTool('select');
      print(tr('file.recovered', { name: m.state.name }) + (warnings.length ? ' ' + warnings.join(' ') : ''));
      refreshAutosave();
      return adoc.save();                   // false = no new copy could be written: the old one is kept
    },
  });

  refresh();
  setView('3d');
  print(tr('app.status.ready'));
  /** The model object an exported IFC element came from (0.7.1 71.25): ifc.js names parts 'part' + id and footings 'footing' + id. */
  ST.guidMap = null;
  ST.guidBuilt = null;
  ST.guidName = null;
  function refOfGuid(g) {
    if (ST.guidBuilt !== ST.built || ST.guidName !== ST.model.state.name) {
      ST.guidBuilt = ST.built; ST.guidName = ST.model.state.name; ST.guidMap = new Map();
      const seed = (k) => guidFor(ST.model.state.name + '|' + k);
      for (const p of ST.built.parts) { const r = p.member ? { kind: 'member', id: p.member } : p.conn ? { kind: 'conn', id: p.conn } : p.stair ? { kind: 'stair', id: p.stair } : null; if (r) ST.guidMap.set(seed('part' + p.id), r); }
      for (const f of ST.model.state.footings) ST.guidMap.set(seed('footing' + f.id), { kind: 'footing', id: f.id });
    }
    return ST.guidMap.get(g) || null;
  }
  // ---- SC.5 (sc-r5-select): the pick is announced to the page (SuperCad Studio hears `cc-pick` and keeps one selection across its panels) and a pick from another
  // panel comes back through window.ccPickers.detailcraft. Both are inert outside Super. Ids are the project's object registry's: a member by its id, `conn:<id>`,
  // `footing:<id>`, `stair:<id>`. Each ref also carries the GlobalIds its parts get in the IFC export (ifc.js: stable), so the same steel in the building model is
  // found; a ref that is a GlobalId is taken back to the member, connection, stair or footing it came from (refOfGuid).
  const PICK_PREFIX = { member: '', conn: 'conn:', footing: 'footing:', stair: 'stair:' };
  const pickRefKey = (r) => r.kind + '\u0001' + r.id;
  function guidsOfRef(r) {
    if (!ST.built) return [];
    refOfGuid('');   // (re)builds the map for the model as built now
    if (ST.pickGuids?.map !== ST.guidMap) { ST.pickGuids = { map: ST.guidMap, by: new Map() }; for (const [g, x] of ST.guidMap) { const k = pickRefKey(x); if (!ST.pickGuids.by.has(k)) ST.pickGuids.by.set(k, []); ST.pickGuids.by.get(k).push(g); } }
    return ST.pickGuids.by.get(pickRefKey(r)) || [];
  }
  function pickRefs() {
    const list = selected().filter((r) => Object.hasOwn(PICK_PREFIX, r.kind)).slice(0, 2000);
    return list.map((r) => { const g = guidsOfRef(r); return { id: PICK_PREFIX[r.kind] + r.id, ...(g.length ? { guid: g[0] } : {}), ...(g.length > 1 ? { aka: g.slice(1, 9) } : {}) }; });
  }
  function announcePick() {
    if (!ST.pickReady) return;
    const refs = pickRefs();
    const key = refs.map((r) => r.id).join(',');
    if (key === ST.pickLast) return;
    ST.pickLast = key;
    try { window.dispatchEvent(new CustomEvent('cc-pick', { detail: { app: 'detailcraft', ids: refs.map((r) => r.id), refs } })); } catch { /* no window */ }
  }
  selListeners.add(announcePick);
  ST.pickReady = true;
  const pickRefOf = (raw) => {
    const id = String(raw ?? '');
    for (const [kind, pre] of Object.entries(PICK_PREFIX)) {
      if (pre ? !id.startsWith(pre) : id.includes(':')) continue;
      const own = id.slice(pre.length), list = kind === 'member' ? ST.model.state.members : kind === 'conn' ? ST.model.state.connections : kind === 'footing' ? ST.model.state.footings : ST.model.state.stairs;
      const o = (list || []).find((x) => String(x.id) === own);
      if (o) return { kind, id: o.id };
    }
    return ST.built && /^[0-9A-Za-z_$]{22}$/.test(id) ? refOfGuid(id) : null;
  };
  /** Show a pick from another panel. → the ids shown, or false */
  function pickApply(refs) {
    const list = (refs || []).slice(0, 5000).map((r) => (r ? pickRefOf(r.id) : null)).filter(Boolean);
    if (!list.length) return false;
    if (ST.tool !== 'select') setTool('select');
    setSelection(list);
    return selected().filter((r) => Object.hasOwn(PICK_PREFIX, r.kind)).map((r) => PICK_PREFIX[r.kind] + r.id);
  }
  (window.ccPickers = window.ccPickers || {}).detailcraft = { apply: pickApply, get: () => { const refs = pickRefs(); return { ids: refs.map((r) => r.id), refs }; }, clear: () => { if (selected().length) setSelection([]); return true; },
    has: (id) => !!pickRefOf(id) };   // has: is this id (or GlobalId) something of the open model? (the same steel in the building model, with no link needed)
  // ---- Problems (0.7.1 → 0.8; docs/0.8-PROBLEMS-SPEC.md): build.js's problems in the shell's ⚠ panel, ⚠ markers in the 3D view and in
  // plan / elevation, accepted problems saved in the file (model.state.problems, one undo step). Only with the shell's module (manifest
  // "problems"); the Problems tab below the view keeps working either way.
  if (document.getElementById('cc-problems')) {
    const go = () => {
      const P = window.ccProblems;
      if (!P) return;
      const src = P.source({ id: 'detailcraft.build', kind: 'check', label: tr('problems.src.build') });
      const label = (r) => { try { return exists(r) ? describeRef(r).replace(/\.$/, '') : ''; } catch (e) { return ''; } };
      ST.problemsSync = () => {
        src.set(dcProblems(ST.built, ST.model.state, { strings: (langStringsOnce ||= langStrings()), labelOf: label }));
        P.store.loadAccepted(ST.model.state.problems?.accepted || []);
      };
      // an IDS problem (0.7.1 71.25) names the exported element by GlobalId: back to the member, connection, stair or footing it came from
      const refs = (p) => p.about.map((r) => (r.kind === 'element' ? refOfGuid(r.id) : r)).filter((r) => r && ['member', 'conn', 'footing', 'stair', 'rc', 'rcbar', 'rchand'].includes(r.kind) && exists(r));
      P.adapter({
        t: tr,
        file: () => ST.model.state.name,
        select: (p) => { if (/^rc\.(dap|corbel)-check$/.test(p.code || '')) { openPlaced(p.code === 'rc.dap-check' ? 'dapped' : 'corbel', p.id.split(':').pop()); return; } if (/^dapped\./.test(p.code || '')) { const id = p.id.split(':').pop(); ST.reportTab = 'dapped'; renderReport(); ui.report.querySelector(`[data-dapped-head="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' }); return; } const r = refs(p); if (!r.length) return; if (ST.tool !== 'select') setTool('select'); setSelection(r); if (r.length === 1) print(describeRef(r[0])); },
        focus: (p) => { const at = refs(p).map((r) => anchorOf(ST.model.state, r) || rcAnchor(ST.model.state, r)).find(Boolean); if (at) ST.view?.focusPoint(at, 2500); },
        saveAccepted: (list) => { edit(tr('problems.undo.accept'), (tx) => tx.setAcceptedProblems(list)); },
      });
      if (ST.view) P.markers({
        stage: ui.stage,
        anchor: (p) => refs(p).filter((r) => !ST.hidden.has(refKey(r))).map((r) => anchorOf(ST.model.state, r) || rcAnchor(ST.model.state, r)).find(Boolean) || null,
        // 0.11 UI.17: view.toScreen is canvas-relative and the markers layer sits on the stage; in a layout that puts a region left of or above the
        // canvas (Toolbox, Vector, Pro) the ⚠ marks landed over the toolbox. Add the canvas's offset inside the stage (0 in the classic page).
        toScreen: (pt) => {
          const s = ST.view.toScreen(pt); if (!s) return s;
          const c = ST.view.canvas?.getBoundingClientRect?.(), st = ui.stage.getBoundingClientRect();
          return c ? { ...s, x: s.x + c.left - st.left - ui.stage.clientLeft, y: s.y + c.top - st.top - ui.stage.clientTop } : s;
        },
        onView: (fn) => { const prev = ST.view.onRender; ST.view.onRender = () => { prev?.(); fn(); }; return () => { ST.view.onRender = prev; }; },
      });
      const frameSrc = P.source({ id: 'detailcraft.frame', kind: 'engine', label: tr('problems.src.frame') });
      const extraSrc = P.source({ id: 'detailcraft.erection', kind: 'engine', label: tr('problems.src.erection') });
      ST.extraSet = (list) => extraSrc.set(list);
      ST.extraSet(ST.erection.problems());
      const autoSrc = P.source({ id: 'detailcraft.autopilot', kind: 'engine', label: tr('problems.src.autopilot') });
      ST.autoSet = (list) => autoSrc.set(list);
      ST.autoSet(ST.autopilot.problems());
      const congSrc = P.source({ id: 'detailcraft.congestion', kind: 'engine', label: tr('problems.src.congestion') });
      ST.congSet = (list) => congSrc.set(list);
      ST.congSet(ST.congestion.problems());
      const rcSrc = P.source({ id: 'detailcraft.rebar', kind: 'check', label: tr('problems.src.rebar') });   // 0.9 RC.1: laps, anchorage, cover, spacing, steel
      ST.rcSet = (list) => rcSrc.set(list);
      ST.rcSet(rcProblems(ST.rcb));
      // 0.10 BK.20: the shared LOD 350 interface rules, read on DetailCraft's walls with openings (framed panels, concrete walls): advisory
      const ifaceSrc = P.source({ id: 'detailcraft.interfaces', kind: 'check', label: tr('problems.src.interfaces') });
      ST.ifaceSet = (list) => ifaceSrc.set(list);
      ST.ifaceSet(dcInterfaces(ST.model.state).problems);
      const fndSrc = P.source({ id: 'detailcraft.foundation', kind: 'engine', label: tr('problems.src.foundation') });
      ST.fndSet = (list) => fndSrc.set(list);
      ST.fndSet(ST.foundation.problems());
      const cbSrc = P.source({ id: 'detailcraft.corbel', kind: 'engine', label: tr('problems.src.corbel') });   // MW.1055
      ST.cbSet = (list) => cbSrc.set(list);
      ST.cbSet(ST.corbel.problems());
      const deSrc = P.source({ id: 'detailcraft.dapped', kind: 'engine', label: tr('problems.src.dapped') });   // MW.1413
      ST.deSet = (list) => deSrc.set(list);
      ST.deSet(ST.dapped.problems());
      const brkSrc = P.source({ id: 'detailcraft.breakit', kind: 'engine', label: tr('problems.src.breakit') });
      ST.breakSet = (list) => brkSrc.set(list);
      ST.breakSet(ST.breakProblems);
      const supSrc = P.source({ id: 'detailcraft.supply', kind: 'engine', label: tr('problems.src.supply') });
      ST.supplySet = (list) => supSrc.set(list);
      ST.supplySet(ST.supply ? ST.supply.problems() : []);
      const frmSrc = P.source({ id: 'detailcraft.framing', kind: 'engine', label: tr('problems.src.framing') });
      ST.frmSet = (list) => frmSrc.set(list);
      ST.frmSet(ST.framing.problems());
      const consSrc = P.source({ id: 'detailcraft.constructability', kind: 'engine', label: tr('problems.src.constructability') });
      ST.consSet = (list) => consSrc.set(list);
      ST.consSet(constructability(ST.model.state, ST.built, { cache: ST.consCache }));
      ST.frameProblemsSet = (list) => frameSrc.set(list);
      if (ST.frameProblems) ST.frameProblemsSet(ST.frameProblems);
      ST.problemsSync();
      renderReport();
    };
    if (window.ccProblems) go(); else document.addEventListener('cc-problems-ready', go, { once: true });
  }
  // ---- Check against IDS (0.7.1 71.25; ids-ui.js, cc-ids in ./ids/): the IFC this model exports (writeIfc, read back by cc-ifc) against the
  // client's IDS, remembered in the file (state.ids, one undo step); failures in the shell's Problems, named by the export's GlobalIds
  // (guidFor(model name | part id): stable, so refOfGuid finds the member, connection, stair or footing a click should select)
  ST.idsUi = mountIds({
    root, el, t: tr, print,
    ifc: async () => {
      if (!ST.built.parts.length && !ST.model.state.footings.length && !ST.rcb.items.length && !ST.rcb.loose.length && !ST.rcb.hand.length) throw new Error(tr('app.export.nothing'));
      const { IfcFile } = await import('./ifc/model.js');
      return IfcFile.open(new TextEncoder().encode(writeIfc(ST.model.state, ST.built, ST.marks, ST.schedule, {})));
    },
    readRecord: () => (ST.model.state.ids ? { ...ST.model.state.ids, text: ST.model.idsText() } : null),
    // the text once in model.idsTexts, the undo step holds only { name, hash } (lead 2026-10-26: no IDS text in the snapshots)
    writeRecord: (rec) => edit(tr(rec ? 'ids.undo.set' : 'ids.undo.clear'), (tx) => tx.setIds(rec ? { name: rec.name, hash: ST.model.idsTexts.put(rec.text) } : null)),
  });
  window.detailcraftIds = ST.idsUi;   // for tests (tools/ids/browser-detailcraft.mjs)
  // workspace layouts (Settings › Global › Layout; 0.7 WS.13): the shell's engine builds the chosen layout, workspace-detailcraft.js fills it
  import('./workspace-detailcraft.js').then((m) => m.mountDetailcraftWorkspace({ root, dc: window.detailcraft })).then((w) => { ST.workspace = w; })
    .catch((err) => { console.warn('DetailCraft: no workspace layouts —', err?.message || err); document.documentElement.removeAttribute('data-cc-ws-boot'); });   // i18n-ignore: a console note
  // desktop: the file the app was started with (double-click, "Open with")
  fileHost.launchFiles().then((files) => { if (files?.[0]) openFile(files[0]); }).catch(() => {});
  // Studio Live from a link (#live=<code> on a host's LAN page, ?live=<ROOM>#<secret> from an invite): join; the model comes from the host
  if (/[#&]live=|[?&]live=/.test(location.hash + location.search)) import('./live.js').then((m) => m.joinFromPage(window.detailcraft, fileHost), (err) => print(err.message));
  // another app handed a file over ("Open in DetailCraft" in BimCraft: ?handoff=<id>, 0.4 1.5 / handoff.js): open it as if dropped
  const hid = handoffParam(location.search);
  if (hid) {
    history.replaceState(null, '', location.pathname);
    print(tr('handoff.wait'));
    takeHandoff(hid).then((got) => {
      if (got?.file) { openFile(got.file); return; }
      print(tr('handoff.gone'));
    }).catch(() => print(tr('handoff.gone')));
  }
}
