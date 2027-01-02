/* SPDX-License-Identifier: Apache-2.0 */
/**
 * model.js — the DetailCraft model and its one edit path. No DOM.
 *
 * state = {
 *   format: 'detailcraft', version: 1, name,
 *   grids: { x: [{label, at}], y: [{label, at}] }   x-grids are lines x = at (labels 1, 2, 3 …),
 *                                                     y-grids are lines y = at (labels A, B, C …)
 *                                                     a grid may carry `depth` (mm): its elevation's own depth (0.12 DC.132)
 *   titleFields: [{ label, value }]   optional: the model's own title block fields, in the order they are printed (title-fields.js); absent = none
 *   elevDepth: mm   optional (0.12 DC.132): the default depth of an elevation, each side of its grid line; absent = 1000 (elevdepth.js)
 *   levels: [{ name, z }]                              sorted by z
 *   members: [{ id, type: beam|column|brace|plate, profile, material, start:[x,y,z], end:[x,y,z],
 *               rotation (deg), position: top|middle|bottom, name,
 *               cuts:  [{ id, kind: 'cope', end: start|end, side: top|bottom, length, depth, depthIn? (depth at the inside corner, when the cut runs at an angle), r? (inside corner radius) } | { id, kind: 'plumb', end, back }
 *                      | { id, kind: 'skew', end, web, flange, back }  an end cut at an angle (geom.js cutFace) ],
 *               holes: [{ id, face: web|top|bottom|plate, x, y, d }] }]   x from the part's cut start, y across
 *               curve { rise, axis: strong|weak }, optional: rolled to an arc over its line (curve.js; the file is then written as
 *               version 5, so an older build refuses it rather than drawing it straight)
 *               FX.852, all optional: outline { pts, inner? } (a plate of any shape, plate.js; the file is then written as version 3,
 *               so an older build refuses it rather than cutting a rectangle) · attach (the id of the member this one is welded to: one
 *               assembly) · weld (that fillet's size, mm) · asmAs beam|column (the assembly mark family of a built-up main part) ·
 *               builtup { d0, d1, bf, tf, tw } on the web of a tapered welded I-beam, and role web|top|bottom on its three plates
 *               bends [{ at, angle, r? }], optional, on a rectangular plate: bent on a press brake across its width (bend.js; the file
 *               is then written as version 5, so an older build refuses it rather than drawing it flat)
 *   connections: [{ id, type: 'endplate', beam, end: start|end, column, params }
 *                 { id, type: 'baseplate', column, params }
 *                 { id, type: 'splice', a, aEnd: start|end, b, params }   (0.4 D21)
 *                 { id, type: 'purlin', purlin, support, params }   a purlin over a beam (purlin.js)
 *                 { id, type: 'gusset', brace, end: start|end, support, params }   (0.4 D22)
 *                 { id, type: 'mitre', a, aEnd: start|end, b, bEnd: start|end, params }]   (0.7.1 71.20; same file version: an
 *                 older build drops it as an unknown connection type, with a warning)
 *   footings: [{ id, x, y, top, L, B, H, rotation, concrete, mat:{…}, starters:{…}, phase }]
 *   bolts: [{ id, d, length, grade, kind: BOLT|ANCHORBOLT, head, axis, phase }]   loose bolts, from an IFC import (0.4 D11):
 *           they stay where they are (connections make their own bolts)
 *   stairs: [{ id, x, y, z, dir, rise, going, width, maxRiser, stringer, tread:{ t, nosing }, material, phase }]   (0.4 D23,
 *           stair.js; built into stringers and treads by build.js; an older file without it opens with none)
 *   plant: [{ id 'w<n>', kind: rack|platform|guard|ladder, rec, phase, detached?: [keys] }]   (0.13 FX.745, plantsteel/plantsteel.js) plant steel records. A rack
 *           or platform makes REAL members, each tagged `gen: '<plant id>:<key>'` (a member's own id stays m<n>: a file reload renumbers any other
 *           form of id, which would orphan its connections); a guard, a ladder and a platform's deck are parts build.js makes from the record.
 *           Optional: an older build drops the key and the `gen` tags (same file version)
 *   profiles: [custom parametric profiles]   (profiles.js cleanCustom; rev: how often one was changed here, see sizesSaid there)
 *   phases: [{ n, name }]            (0.4 D13, format version 2) phase numbers 1–999; name '' = "Phase n"
 *   issues: [{ sheet, number, rev, date, note, hash, parts? }]   drawing issue log (0.4 D17, issues.js; parts 0.4 D19)
 *   keptMarks: [{ id, m, p, s, ids }]   marks that stay as issued (kept-marks.js); optional (absent = none; an older build drops the key, same file version)
 *   dimEdits: [{ id, sheet, key, hide?, shift? }]   dimensions moved or hidden on a drawing (dim-adjust.js); optional, as keptMarks
 *   sheetNotes: [{ id, sheet, text, at, of?, like?, to? }]   notes written on a drawing (sheet-notes.js); optional, as keptMarks
 *   numbering: { perPhase }          marks counted per phase ("2-b1") when more than one phase is used
 *   problems: { accepted: [{ id, by, reason, date, fp }] }   (0.7.1 → 0.8, docs/0.8-PROBLEMS-SPEC.md) the problems accepted as intended;
 *           optional (absent = none; an older build drops the key, same file version)
 *   ids: { name, hash }              (0.7.1 71.25) the client's IDS this model's IFC export is checked against (ids-ui.js); optional,
 *           an older build drops the key. The text is kept once in model.idsTexts (outside the undo snapshots; lead 2026-10-26) and
 *           written into the file as ids.text by toJSON()
 *   pictures: [{ id, name, hash, px, mmPerPx, x, y, z, opacity, size }]   (0.8 D8.15, picture.js) reference pictures (a copied
 *           area of a sheet) lying on a level; optional, an older build drops the key (same file version). The PNG is kept once
 *           in model.pictureSrcs by hash (outside the undo snapshots, as the IDS text) and written into the file as src by toJSON()
 *   rc: { settings, elements: [{ id 'r<n>', kind beam|column|slab|wall, phase, … }], loose: [{ id 'x<n>', bar, db, pts, rc, mark, host? }] }
 *           (0.9 RC.1, rc-detail.js over cc-rc in ./rc/) reinforced concrete elements with their bars, and bars read from an IFC file;
 *           optional, an older build drops the key (same file version)
 *   weldQc: { cls, conn: {id:{cls,treatment}}, asm: {main part id:{…}}, treatments }   (MW.659, weld-list.js) what a person says about the derived welds;
 *   spotWelds: [{ id 'q<n>', p, on, d?, name? }]   (MW.659) spot welds read from a CSV file. Both optional, an older build drops them (same file version)
 *   edgeWelds: [{ id, on, edge, from, length, size, side }]   (FX.1358, edge-weld.js) fillet welds along plate edges; optional
 *   A loose bolt may carry `on` (a plate member's id), as a spot weld does: it then moves with that plate.
 *   seq: next id number
 * }
 * Members and footings carry `phase` (a number in phases; 1 when a version 1 file is opened). A connection is in the
 * phase of its main member (the beam of an end plate, the column of a base plate). A phase a member names that the
 * list lacks is added (a pasted part from another model brings its phase along).
 * Every edit goes through `change(label, fn)` — one undo step (JSON snapshots, 200 deep).
 * `load(json)` checks an untrusted file field by field.
 */
import { cleanDimEdit } from './dim-adjust.js';
import { cleanNote, MAX_NOTES } from './sheet-notes.js';
import { getProfile, cleanCustom, plateName, holeFaces } from './profiles.js';
import { cleanKept } from './kept-marks.js';
import { copeRMax } from './cope.js';
import { cleanSaddle } from './saddle.js';
import { BASEPLATE_DEFAULTS, SIGNED_KEYS, isBeamEnd, DEFAULTS_OF, EN_EXTRA, UNWRITTEN, slimParams, membersOf, mainOf, plateSizeError, COUNT_KEYS, PARAM_LABELS } from './connections.js';
import { lockGuard } from './lock.js';
import { FOOTING_DEFAULTS, cleanFooting } from './rebar.js';
import { settingError } from './connections.js';
import { STAIR_DEFAULTS, cleanStair, stairError } from './stair.js';
import { clean as plantClean } from './plantsteel/plantsteel.js';   // 0.13 FX.745: the plant steel generator (lib/plantsteel)
import { cleanAnalysis } from './analysis.js';
import { readSupply } from './lib-supply/supply.js';   // 0.8 round 3 (EG.51): the supplier stock rows kept in the file
import { cleanFraming } from './framing.js';   // 0.8 EG.6: timber and light-gauge framing panels
import { cleanCorbels, cleanCorbelHost } from './corbel.js';   // MW.1055: corbels checked to ACI 318-19 16.5
import { cleanDappedList, cleanDapHost } from './dapped.js';   // MW.1413: dapped beam ends
import { cleanFoundation } from './foundation.js';   // 0.8 EG.5: soil settings and column loads of the footing checks
import { cleanSetup as cleanErection } from './erection.js';   // 0.8 EG.72: the crane setup of the erection movie
import { cleanAcceptedDc } from './problems-detailcraft.js';
import { cleanIdsRecord, cleanIdsRef, idsHash, idsTextStore } from './ids/record.js';   // 0.7.1 71.25 (cc-ids, lib/ids synced)
import { cleanPicture, readPictures, MAX_PICTURES } from './picture.js';   // 0.8 D8.15: reference pictures (a copied area of a sheet)
import { cleanRc, cleanOne, mergeInto, cleanSettingsRc, MAX_ELEMENTS } from './rc-detail.js';
import { cleanSheetType } from './rc/mesh.js';   // 0.9 RC.1: reinforced concrete detailing
import { cleanSlot } from './slot.js';
import { t } from './i18n.js';
import { cleanTemplate, withTemplate, MAX_TEMPLATES } from './conn-templates.js';   // 0.14 MW.502: connection templates kept in the project
import { badPlateSizes, sameProfile, sameSizes } from './profiles.js';
import { profileKey, profileUsers, usersText, eachSection } from './profile-edit.js';
import { cleanOutline, fitOutline, isRectangle } from './plate.js';
import { cleanEdgeWeld, MAX_EDGE_WELDS } from './edge-weld.js';   // FX.1358   // FX.852: plates with any outline
import { cleanWeldQc, cleanSpot, cleanTreatments, CLASSES, MAX_SPOTS } from './weld-list.js';   // MW.659: execution class, treatment, spot welds
import { cleanPrep, cleanCone, prepProblem, coneProblem, coneWall, MAX_PREPS } from './prep.js';   // FX.1153/FX.1154: weld edge preparation and cone holes
import { cleanBuiltup } from './builtup.js';   // FX.852: the tapered welded I-beam
import { frame, add, mul, voffFor, toWorld, toLocal } from './geom.js';
import { cleanElevDepth, ELEV_DEPTH_MIN, ELEV_DEPTH_MAX } from './elevdepth.js';   // DC.132: how deep an elevation looks
import { cleanTitleFields, TITLE_FIELDS } from './title-fields.js';
import { cleanCurve, riseFits } from './curve.js';   // a member rolled to an arc
import { ChunkHistory, chunkJournal, recoverState, recoverExtras, join, KEYS } from './history/index.js';
import { openBlock, nextNumber, savedCounter, dropBlocks, idNumbers, narrowIds, maxOf, OLD_LIMIT, FILE_IDS } from './history/ids.js';   // 0.11 DC.27: each session's ids from its own random tag   // 0.10 PERF.21 / PERF.24: undo by change records, autosave that writes what changed
import { cleanPlaced, isCurved, hasEnds, MAX_PLACED } from './rc/handbars.js';
import { splitRec } from './rc/barops.js';   // MW.1656
import { tw } from './curved-words.js';   // MW.1645   // MW.1513
import { BARS } from './rebar.js';
import { cleanBends, check as checkBends, MAX_BENDS } from './bend.js';   // a plate bent on a press brake

export const FORMAT = 'detailcraft';
export const VERSION = 2;              // 2: phases (0.4 D13)
export const VERSION_SHAPED = 3;       // FX.852: written only when the model holds a plate with an outline
export const VERSION_RULES = 4;        // MW.586: written only when a concrete element sets its bars out by a rule; an older build says it cannot read the file
export const VERSION_HAND = 5;         // MW.1513: written only when the model holds bars placed by hand; an older build says it cannot read the file
export const VERSION_CURVED = 6;       // MW.1645: written only when a bar curves or leaves its plane; an older build would flatten it, so it says it cannot read the file
export const VERSION_ENDS = 7;         // MW.1656: written only when a placed bar has a hook, fitting, crank, Flip or a split set's places
const usesCurved = (rc) => !!(rc?.placed?.some(isCurved) || rc?.loose?.some((b) => b.radii));
export const VERSION_FORMED = 8;       // (8: 5-7 are the hand-bar versions above) written only when a member is rolled to an arc (curve.js) or a plate is bent (bend.js): an older build would draw it straight or flat, so it says it cannot read the file
export const VERSION_CUT = 9;          // GH.10, GH.31: written only when a cope's long cut runs at an angle, a tube end is saddle cut or an end is cut plumb or at an angle: an older build would cut it level or square, or drop it
const usesRules = (rc) => /"rule":/.test(JSON.stringify((rc && rc.elements) || []));
export const MAX_PHASE = 999;
export const HOLE_D_MAX = 200;   // the widest hole that is taken
export const MEMBER_TYPES = ['beam', 'column', 'brace', 'plate'];
export const MATERIALS = ['A992', 'A36', 'A572 Gr 50', 'A500 Gr C', 'S235', 'S275', 'S355'];
const UNDO_DEPTH = 200;
const UNDO_BYTES = 96e6;
/** How the state is cut into chunks (lib/history): the lists of objects with an id are one chunk per object. */
export const HISTORY_SPEC = Object.freeze({ arrays: { members: 'id', connections: 'id', footings: 'id', stairs: 'id', plant: 'id', bolts: 'id', profiles: 'id', pictures: 'id', issues: 'id', spotWelds: 'id', edgeWelds: 'id', keptMarks: 'id', dimEdits: 'id', sheetNotes: 'id' } });

export function emptyState(name = t('model.name.untitled')) {
  return {
    format: FORMAT, version: VERSION, name,
    grids: { x: [], y: [] }, levels: [{ name: t('model.level', { n: 1 }), z: 0 }],
    members: [], connections: [], footings: [], stairs: [], bolts: [], profiles: [], seq: 1,
    phases: [{ n: 1, name: '' }], numbering: { perPhase: true }, issues: [],
  };
}
/** A phase number 1–999, or null. */
export function cleanPhase(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= MAX_PHASE ? n : null;
}
/** The phase list with every phase a member or footing names (sorted). */
function withUsedPhases(phases, state) {
  const out = phases.map((p) => ({ ...p }));
  for (const x of [...state.members, ...state.footings, ...(state.stairs || []), ...(state.plant || []), ...(state.rc?.elements || []), ...(state.bolts || [])]) if (!out.some((p) => p.n === x.phase)) out.push({ n: x.phase, name: '' });
  return out.sort((a, b) => a.n - b.n);
}
/** Which phase a connection is in: its main member's. */
export function connPhase(state, c) {
  const main = state.members.find((m) => m.id === mainOf(c));
  return main?.phase || 1;
}

/** A starter model: 3 × 2 grid bays at 6 m, two levels. */
export function starterState(name = t('model.name.untitled')) {
  const s = emptyState(name);
  s.grids = gridsFromSpacings('1 2 3', '6000 6000', 'A B', '6000');
  s.levels = [{ name: t('model.level', { n: 1 }), z: 0 }, { name: t('model.level', { n: 2 }), z: 4000 }];
  return s;
}

/** Grid lines from labels + spacings ("A B C", "6000 6000"). Returns { x, y } or throws a plain message. */
export function gridsFromSpacings(xLabels, xSpacings, yLabels, ySpacings) {
  const axis = (labels, spacings, which) => {
    const ls = String(labels).split(/[\s,]+/).filter(Boolean);
    const ss = String(spacings).split(/[\s,]+/).filter(Boolean).map(Number);
    if (ls.length > 60) throw new Error(t('model.err.grid-max', { max: 60 }));
    if (ls.length && ss.length !== ls.length - 1) throw new Error(t('model.err.grid-spacings', { which, n: Math.max(0, ls.length - 1) }));
    if (ss.some((v) => !Number.isFinite(v) || v <= 0 || v > 200000)) throw new Error(t('model.err.grid-positive', { which }));
    if (new Set(ls).size !== ls.length) throw new Error(t('model.err.grid-labels', { which }));
    let at = 0;
    return ls.map((label, i) => { if (i) at += ss[i - 1]; return { label: label.slice(0, 8), at }; });
  };
  return { x: axis(xLabels, xSpacings, t('model.grids.numbered')), y: axis(yLabels, ySpacings, t('model.grids.lettered')) };
}
export function spacingsOf(lines) {
  return lines.slice(1).map((g, i) => +(g.at - lines[i].at).toFixed(3)).join(' ');
}

/** All grid intersections × levels: [{ p:[x,y,z], gx, gy, level }]. */
export function nodes(state) {
  const out = [];
  for (const lv of state.levels) for (const gx of state.grids.x) for (const gy of state.grids.y) {
    out.push({ p: [gx.at, gy.at, lv.z], gx: gx.label, gy: gy.label, level: lv.name });
  }
  return out;
}
/** "B/2 at Level 1" for a point on a node, else coordinates. */
export function nodeName(state, p) {
  const gx = state.grids.x.find((g) => Math.abs(g.at - p[0]) < 0.5), gy = state.grids.y.find((g) => Math.abs(g.at - p[1]) < 0.5);
  const lv = state.levels.find((l) => Math.abs(l.z - p[2]) < 0.5);
  const xy = gx && gy ? gy.label + '/' + gx.label : '(' + Math.round(p[0]) + ', ' + Math.round(p[1]) + ')';
  return lv ? t('model.node.at', { xy, level: lv.name }) : t('model.node.atz', { xy, z: Math.round(p[2]) });
}
/** Point from grid labels + level name ("B", "2", "Level 1"); null if any is unknown. */
export function pointAt(state, gy, gx, level) {
  const X = state.grids.x.find((g) => g.label === gx), Y = state.grids.y.find((g) => g.label === gy), L = state.levels.find((l) => l.name === level);
  return X && Y && L ? [X.at, Y.at, L.z] : null;
}

export function defaultsFor(type) {
  switch (type) {
    case 'column': return { profile: 'W12x50', material: 'A992', position: 'middle', rotation: 0 };
    case 'brace': return { profile: 'HSS6x6x1/4', material: 'A500 Gr C', position: 'middle', rotation: 0 };
    case 'plate': return { profile: 'PL20x200', material: 'A36', position: 'middle', rotation: 0 };
    default: return { profile: 'W16x26', material: 'A992', position: 'top', rotation: 0 };
  }
}

/** Where the next model starts counting its versions: no two models share a number, so a panel that keeps a result by version never shows one model's for another. */
let versionBase = 0;

export class Model {
  static verifyHints = typeof process !== 'undefined' && process.env?.HISTORY_VERIFY === '1';   // tests: check every hinted commit against a full look
  constructor(state = starterState()) {
    this.h = new ChunkHistory({ spec: HISTORY_SPEC, limit: UNDO_DEPTH, maxBytes: UNDO_BYTES });
    this.state = state;
    this.version = this.savedVersion = versionBase += 2 ** 24;
    this.listeners = new Set();
    this.idsTexts = idsTextStore();   // 0.7.1 71.25: IDS texts by hash, once, outside the undo snapshots (state.ids is { name, hash })
    this.pictureSrcs = idsTextStore();   // 0.8 D8.15: the pictures' PNGs (data URLs) by hash, the same way (state.pictures[].hash)
  }
  /** The document. Putting a whole new one in starts the history again from it. */
  get state() { return this._state; }
  set state(v) { this._state = v; this.h.reset(v); }
  /** The steps (0.10: change records, see lib/history; `label` on each, `before` the state's JSON before the step, newest step only). */
  get undoStack() { return this.h.undoStack; }
  set undoStack(v) { this.h.undoStack.length = 0; if (v && v.length) throw new Error('The undo stack can only be cleared.'); }   // i18n-ignore (developer error)  cmp-integration
  get redoStack() { return this.h.redoStack; }
  set redoStack(v) { this.h.redoStack.length = 0; if (v && v.length) throw new Error('The redo stack can only be cleared.'); }   // i18n-ignore (developer error)  cmp-integration
  get dirty() { return this.version !== this.savedVersion; }
  /** What a file holds now: this version, or the one that was sent to it (an edit made while it was written is still unsaved). */
  markSaved(version = this.version) { this.savedVersion = version; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(why) { for (const fn of this.listeners) fn(why); }
  /** 0.11 PERF.36: which chunks each version changed (the keys of `lib/history`: `e:members:<id>`, `o:members`, ...; null = unknown, everything). `dirtySince(v)` is what changed after version v,
   *  or null when the log does not reach back to v without a gap (a version bumped from outside, a file opened): the caller then looks at everything. */
  _note(keys) { const log = this._log || (this._log = []); log.push({ v: this.version, keys }); if (log.length > 64) log.shift(); }
  dirtySince(v) {
    if (v === this.version) return new Set();
    const log = this._log || [], need = this.version - v;
    if (!(need > 0) || log.length < need) return null;
    const tail = log.slice(-need), out = new Set();
    for (let i = 0; i < tail.length; i++) { if (tail[i].v !== v + 1 + i || !tail[i].keys) return null; for (const k of tail[i].keys) out.add(k); }
    return out;
  }

  /** One undo step. fn(tx) edits through tx (see Tx). Throws (and changes nothing) if fn throws. */
  change(label, fn) {
    const tx = new Tx(this.state), guard = lockGuard(this.state);   // lock.js: what is locked may not change
    let result;
    try {
      result = fn(hintedTx(tx));
      const n = guard ? guard.broken(this.state) : 0;
      if (n) throw new Error(t('model.err.locked', { n }));
    }
    catch (e) { this.h.rollback(this.state); throw e; }
    // 0.10: an edit made only through the hinted methods names its chunks; anything else (or a closure that edits the state itself) is looked at in full
    const step = this.h.commit(this.state, label, { keys: tx.full || !tx.keys.size ? null : tx.keys, verify: Model.verifyHints });
    if (!step) return result;
    Object.defineProperty(step, 'before', { configurable: true, get: () => this.beforeText(step) });   // live.js reads the newest step's `before`
    if (this.idsTexts.size > 1) this.pruneIds();
    if (this.pictureSrcs.size > (this.state.pictures?.length || 0) + 4) this.prunePictures();   // a few deleted ones kept for undo without searching the snapshots each edit
    this.version++;
    this._note([...step.undo.keys()]);
    this.emit('change');
    return result;
  }
  /** The state's JSON as it was before `step` (the newest step: the chunks it changed put back). */
  beforeText(step) {
    const table = new Map(this.h.cur);
    for (const [k, s] of step.undo) { if (s === null) table.delete(k); else table.set(k, s); }
    return JSON.stringify(join(table, HISTORY_SPEC));
  }
  /** What was put in the state under `names` outside an edit (the shell's calc sheets, reasons and Drawing details) is taken into the history as it is, without a step: it is in the
   *  recovery copy from then on, and no undo and no refused edit takes it away. The list of the state's names goes along each time, also after an undo or redo: a step from before
   *  a name came puts the list back without it, and the recovery copy would leave it out. */
  adopt(...names) { this.h.sync(this.state, { keys: [KEYS, ...names.map((n) => 'k:' + n)] }); }
  get canUndo() { return this.h.canUndo; }
  get canRedo() { return this.h.canRedo; }
  undo() {
    const top = this.undoStack[this.undoStack.length - 1], keys = top && top.undo ? [...top.undo.keys()] : null;
    const label = this.h.undo(this.state);
    if (label === null) return null;
    this.adopt();
    this.version++;
    this._note(keys);
    this.emit('undo');
    return label;
  }
  redo() {
    const top = this.redoStack[this.redoStack.length - 1], keys = top && top.redo ? [...top.redo.keys()] : null;
    const label = this.h.redo(this.state);
    if (label === null) return null;
    this.adopt();
    this.version++;
    this._note(keys);
    this.emit('redo');
    return label;
  }

  /**
   * Autosave that writes what changed (0.10 PERF.24): the journal the shell's Autosave.doc({ journal }) takes. Its base is every chunk of the
   * state (once), then only the chunks each edit changed. The IDS text and the pictures' PNGs live outside the state: they go along as extra chunks.
   */
  autosaveJournal() { return chunkJournal(this.h, { meta: () => ({ name: this.state.name }), prepare: () => this.syncExtras() }); }
  syncExtras() {
    const want = new Map(), ih = this.state.ids?.hash;
    if (ih) { const text = this.idsTexts.get(ih); if (text) want.set('x:ids:' + ih, text); }
    for (const p of this.state.pictures || []) { const src = this.pictureSrcs.get(p.hash); if (src) want.set('x:pic:' + p.hash, src); }
    for (const k of this.h.extraKeys()) if (!want.has(k)) this.h.setExtra(k, null);
    for (const [k, v] of want) this.h.setExtra(k, v);
  }

  /** Every chunk string the steps hold (what an undo or redo could bring back). */
  stepStrings() {
    const out = [];
    for (const st of [...this.undoStack, ...this.redoStack]) { for (const v of st.undo.values()) if (v) out.push(v); for (const v of st.redo.values()) if (v) out.push(v); }
    return out;
  }

  /** IDS texts no state and no undo / redo snapshot refers to any more are let go (0.7.1 71.25). */
  pruneIds() {
    const refs = [JSON.stringify(this.state.ids || null), ...this.stepStrings()];
    this.idsTexts.prune((h) => refs.some((r) => r.includes(h)));
  }
  /** PNGs no state and no snapshot refers to any more are let go (0.8 D8.15); one a redo could bring back stays. */
  prunePictures() {
    const refs = [JSON.stringify(this.state.pictures || null), ...this.stepStrings()];
    this.pictureSrcs.prune((h) => refs.some((r) => r.includes(h)));
  }
  /** The text of the IDS the model refers to now, or null. */
  idsText() { return this.state.ids ? this.idsTexts.get(this.state.ids.hash) : null; }

  toJSON() {
    const text = this.idsText();   // the file carries the IDS text itself; the snapshots only its { name, hash }
    const out = text ? { ...this.state, ids: { ...this.state.ids, text } } : { ...this.state };
    out.seq = savedCounter(this, this.state.seq);   // 0.11 DC.27: the file's own counter while this session handed out nothing from its block
    out.formatVersion = FILE_IDS;                    // 0.11 DC.27 (b): ids from session blocks; older builds ignore it
    if (this.state.members.some((m) => m.outline)) out.version = VERSION_SHAPED;   // FX.852
    if (usesRules(this.state.rc)) out.version = VERSION_RULES;   // MW.586
    if (this.state.rc?.placed?.length) out.version = VERSION_HAND;   // MW.1513
    if (usesCurved(this.state.rc)) out.version = VERSION_CURVED;   // MW.1645
    if (this.state.rc?.placed?.some(hasEnds)) out.version = VERSION_ENDS;   // MW.1656
    if (this.state.members.some((m) => m.curve || m.bends)) out.version = VERSION_FORMED;
    if (this.state.members.some((m) => m.cuts.some((c) => c.kind === 'saddle' || c.kind === 'plumb' || c.kind === 'skew' || c.depthIn > 0))) out.version = VERSION_CUT;
    // the pictures carry their PNG in the file (0.8 D8.15); one whose PNG went missing is left out rather than saved blank
    if (this.state.pictures) out.pictures = this.state.pictures.filter((p) => this.pictureSrcs.has(p.hash)).map((p) => ({ ...p, src: this.pictureSrcs.get(p.hash) }));
    return JSON.stringify(out, null, 1);
  }
  picture(id) { return (this.state.pictures || []).find((p) => p.id === id) || null; }

  /** Replaces the model with a file's contents (untrusted). Returns { warnings, cut } (cut: the file held more than this app opens). Throws a plain message. */
  load(text) {
    const { state, warnings, idsText, pictureSrcs, cut } = readModel(text);
    this.state = state;
    dropBlocks(this);   // 0.11 DC.27: the opener takes a new block (takeIdBlock)
    this.idsTexts = idsTextStore();
    if (idsText) this.idsTexts.put(idsText);
    this.pictureSrcs = idsTextStore();
    for (const src of pictureSrcs || []) this.pictureSrcs.put(src);
    this.undoStack = []; this.redoStack = [];
    this.version++; this.savedVersion = this.version;
    this._note(null);
    this.emit('load');
    return { warnings, cut };
  }
  /** 0.11 DC.27: a file was opened: this session hands out its new ids from a random tag of its own (history/ids.js), so two people
   *  adding members to the same file do not make the same id. `seq` is the next number; the raise is not an undo step. */
  takeIdBlock() {
    const s = this.state;
    s.seq = openBlock(this, s.seq || 1, idNumbers(s));
    this.h.sync(s, { keys: ['k:seq'] });
    return s.seq;
  }
  reset(state) {
    this.state = state;
    dropBlocks(this);
    this.undoStack = []; this.redoStack = [];
    this.version++; this.savedVersion = this.version;
    this._note(null);
    this.emit('load');
  }

  member(id) { return this.state.members.find((m) => m.id === id) || null; }
  connection(id) { return this.state.connections.find((c) => c.id === id) || null; }
  footing(id) { return this.state.footings.find((f) => f.id === id) || null; }
  stair(id) { return (this.state.stairs || []).find((x) => x.id === id) || null; }
  plant(id) { return (this.state.plant || []).find((x) => x.id === id) || null; }   // 0.13 FX.745
}

/** The Tx methods that say which chunks they touch (`keys`); a call to any other method, or to `tx.s`, makes the history look at everything. */
const HINTED = new Set(['setLocked', 'nextId', 'ensurePhase', 'addMember', 'updateMember', 'removeMembers', 'addConnection', 'addHole', 'removeHole', 'addPrep', 'removePrep', 'setHoleCone', 'addCut', 'removeCut', 'setAttach', 'dropBuiltup', 'moveTied']);
function hintedTx(tx) {
  return new Proxy(tx, { get(target, k) {
    const v = target[k];
    if (typeof v !== 'function' || HINTED.has(k)) return typeof v === 'function' ? v.bind(target) : v;
    return (...a) => { target.full = true; return v.apply(target, a); };
  } });
}

/** The file text of a model an autosave journal (base + changes) holds: the app opens it with Model.load, like any file, so it is checked the same way. */
export function recoverText(rec) {
  const tmp = new Model(recoverState(rec, HISTORY_SPEC));
  for (const [k, v] of recoverExtras(rec)) { if (k.startsWith('x:ids:')) tmp.idsTexts.put(v); else if (k.startsWith('x:pic:')) tmp.pictureSrcs.put(v); }
  return tmp.toJSON();
}

/** A count typed or sent with a fraction (starter bars, bars of a concrete element) is refused, never rounded to another count. */
const wholeCount = (v, label) => { if (v !== undefined && !Number.isInteger(Number(v))) throw new Error(t('model.err.count', { name: t(label) })); };
const wholeStarters = (s) => { wholeCount(s?.nx, 'app.foot.nx'); wholeCount(s?.ny, 'app.foot.ny'); };
const BAR_COUNT_LABELS = { 'top.n': 'rc.f.top.n', 'bot.n': 'rc.f.bot.n', 'skin.n': 'rc.f.skin.n', 'long.nw': 'rc.f.long.nw', 'long.nd': 'rc.f.long.nd' };
/** The counts anywhere in a concrete element's patch; the other n's are those of set-out rules. */
function wholeBarCounts(patch, at = '') {
  for (const [k, v] of Object.entries(patch)) {
    const where = at ? at + '.' + k : k;
    if (v && typeof v === 'object') wholeBarCounts(v, where);
    else if (k === 'n' || k === 'nw' || k === 'nd') wholeCount(v, BAR_COUNT_LABELS[where] || 'rc.rule.n');
  }
}

/** The edit vocabulary; each checks its input so a bad edit throws before anything is kept. */
class Tx {
  constructor(state) { this._s = state; this.keys = new Set(); this.full = false; }
  /** 0.11 PERF.36: member and connection lookups by id, and the "is this end / column taken" checks, through tables made once per change instead of a scan of the list per call
   *  (a 10x paste called addHole and addConnection 29,000 times each). A table is rebuilt when the list was replaced or changed length behind its back (tx.s). */
  _mem(id) {
    const a = this._s.members;
    if (this._mi?.a !== a || this._mi.n !== a.length) { const m = new Map(); for (const x of a) m.set(x.id, x); this._mi = { a, n: a.length, m }; }
    return this._mi.m.get(id);
  }
  _conTable() {
    const a = this._s.connections;
    if (this._ci?.a !== a || this._ci.n !== a.length) {
      const ends = new Set(), bases = new Set();
      for (const x of a) { if (isBeamEnd(x)) ends.add(x.beam + ':' + x.end); else if (x.type === 'baseplate') bases.add(x.column); }
      this._ci = { a, n: a.length, ends, bases };
    }
    return this._ci;
  }
  _conPushed(c) {
    const t = this._ci; if (!t) return;
    t.n = this._s.connections.length;
    if (isBeamEnd(c)) t.ends.add(c.beam + ':' + c.end); else if (c.type === 'baseplate') t.bases.add(c.column);
  }
  _memPushed(m) { const t = this._mi; if (t) { t.n = this._s.members.length; t.m.set(m.id, m); } }
  /** The raw state, for an edit that is not one of the hinted methods below: the history then looks at everything (0.10 PERF.21). */
  get s() { this.full = true; return this._s; }
  nextId(prefix) { this.keys.add('k:seq'); const n = nextNumber(this._s.seq || 1); this._s.seq = n + 1; return prefix + n; }   // 0.11 DC.27: past its tag's last number, a new tag

  setName(name) { this._s.name = cleanText(name, 80) || t('model.name.untitled'); }
  /** The model's own title block fields, [{ label, value }]; one without a value is left out. */
  setTitleFields(list) { const f = cleanTitleFields(list); if (f.length) this._s.titleFields = f; else delete this._s.titleFields; }
  setGrids(grids) {
    // DC.132: a grid keeps the elevation depth it had when it is made again under the same label
    const had = (axis, g) => (this._s.grids?.[axis] || []).find((o) => o.label === g.label)?.depth;
    const one = (axis) => (g) => { const d = g.depth ?? had(axis, g); return d === undefined ? { ...g } : { ...g, depth: d }; };
    this._s.grids = { x: grids.x.map(one('x')), y: grids.y.map(one('y')) };
  }
  /** DC.132: the project's default elevation depth (mm each side of the grid line; null or '' = back to 1000). */
  setElevDepth(v) {
    const d = cleanElevDepth(v);
    if (d === null && v !== null && v !== undefined && v !== '') throw new Error(t('model.err.elevdepth', { min: ELEV_DEPTH_MIN, max: ELEV_DEPTH_MAX }));
    if (d === null) delete this._s.elevDepth; else this._s.elevDepth = d;
    this.keys.add('k:elevDepth');
  }
  /** DC.132: one elevation's own depth (axis 'x' = numbered line, 'y' = lettered line; null or '' = use the project default). */
  setGridDepth(axis, label, v) {
    const g = (this._s.grids[axis] || []).find((x) => x.label === label);
    if (!g) throw new Error(t('model.err.elevdepth-grid', { label }));
    const d = cleanElevDepth(v);
    if (d === null && v !== null && v !== undefined && v !== '') throw new Error(t('model.err.elevdepth', { min: ELEV_DEPTH_MIN, max: ELEV_DEPTH_MAX }));
    if (d === null) delete g.depth; else g.depth = d;
    this.keys.add('k:grids');
  }
  setLevels(levels) {
    if (!levels.length) throw new Error(t('model.err.level-keep'));
    const names = new Set();
    const out = levels.map((l) => {
      const name = cleanText(l.name, 40), z = String(l.z ?? '').trim() === '' ? NaN : Number(l.z);   // Number('') is 0: an empty box is refused, not read as 0
      if (!name) throw new Error(t('model.err.level-name'));
      if (names.has(name)) throw new Error(t('model.err.level-twice', { name }));
      if (!Number.isFinite(z) || Math.abs(z) > 1e6) throw new Error(t('model.err.level-z'));
      names.add(name);
      return { name, z };
    });
    this._s.levels = out.sort((a, b) => a.z - b.z);
  }

  // ---- MW.659: weld execution class and treatment, spot welds (weld-list.js) ----
  _weldQc(fn) {
    const q = JSON.parse(JSON.stringify(this._s.weldQc || {}));
    fn(q);
    const c = cleanWeldQc(q);
    if (c) this._s.weldQc = c; else delete this._s.weldQc;
  }
  /** The project's execution class ('' = not said). */
  setWeldClass(cls) { this._weldQc((q) => { if (CLASSES.includes(cls)) q.cls = cls; else delete q.cls; }); }
  /** scope 'conn' (a connection id) or 'asm' (an assembly's main part id); patch { cls?, treatment? }, '' = as above it. */
  setWeldOverride(scope, id, patch) {
    this._weldQc((q) => {
      const all = q[scope === 'asm' ? 'asm' : 'conn'] || (q[scope === 'asm' ? 'asm' : 'conn'] = {});
      all[id] = { ...all[id], ...patch };
    });
  }
  /** MW.705: the same patch on many [{ scope, id }] at once (one pass over the record). */
  setWeldOverrides(list, patch) {
    this._weldQc((q) => {
      for (const { scope, id } of list) {
        const k = scope === 'asm' ? 'asm' : 'conn', all = q[k] || (q[k] = {});
        all[id] = { ...all[id], ...patch };
      }
    });
  }
  /** The project's treatment list; null = the usual ones again. */
  setWeldTreatments(list) { this._weldQc((q) => { if (list) q.treatments = cleanTreatments(list); else delete q.treatments; }); }
  addSpotWelds(list) {
    const out = [...(this._s.spotWelds || [])];
    for (const w of list) { const c = cleanSpot(w); if (c && out.length < MAX_SPOTS) out.push({ id: this.nextId('q'), ...c }); }
    if (out.length) this._s.spotWelds = out;
  }
  /** ids = null: all of them. */
  removeSpotWelds(ids) {
    const out = ids ? (this._s.spotWelds || []).filter((w) => !ids.includes(w.id)) : [];
    if (out.length) this._s.spotWelds = out; else delete this._s.spotWelds;
  }

  // ---- phases (D13) ----
  ensurePhase(n) {
    if (!Array.isArray(this._s.phases)) this._s.phases = [{ n: 1, name: '' }];   // a state made before phases (an IFC import, a test)
    if (!this._s.numbering) this._s.numbering = { perPhase: true };
    if (!this._s.phases.some((p) => p.n === n)) { this._s.phases.push({ n, name: '' }); this._s.phases.sort((a, b) => a.n - b.n); }
    this.keys.add('k:phases').add('k:numbering');
  }
  addPhase(name = '') {
    const n = Math.max(0, ...this._s.phases.map((p) => p.n)) + 1;
    if (n > MAX_PHASE) throw new Error(t('phase.err.max', { max: MAX_PHASE }));
    this._s.phases.push({ n, name: cleanText(name, 40) });
    return n;
  }
  renamePhase(n, name) {
    const p = this._s.phases.find((x) => x.n === n);
    if (!p) throw new Error(t('phase.err.gone'));
    p.name = cleanText(name, 40);
  }
  removePhase(n) {
    const used = [...this._s.members, ...this._s.footings, ...(this._s.stairs || []), ...(this._s.plant || []), ...(this._s.rc?.elements || []), ...(this._s.bolts || [])].filter((x) => x.phase === n).length;
    if (used) throw new Error(t('phase.err.used', { n: used, phase: n }));
    if (this._s.phases.length <= 1) throw new Error(t('phase.err.last'));
    this._s.phases = this._s.phases.filter((p) => p.n !== n);
  }
  setNumbering(o) { this._s.numbering = { perPhase: !!o.perPhase }; }
  /** The problems accepted as intended (the shell's Problems panel; one undo step like any edit). [] removes the key. */
  setAcceptedProblems(list) { const a = cleanAcceptedDc(list); if (a.length) this._s.problems = { accepted: a }; else delete this._s.problems; }
  /** The IDS the IFC export is checked against (0.7.1 71.25): its { name, hash } (put the text in Model.idsTexts first); null forgets it. */
  setIds(ref) { const r = cleanIdsRef(ref); if (r) this._s.ids = { name: r.name, hash: r.hash }; else delete this._s.ids; }   // the text: Model.idsTexts
  /** Keeps these marks as they are (kept-marks.js keptFrom records); one kept before is kept as it is now. */
  keepMarks(list) {
    const by = new Map((this._s.keptMarks || []).map((k) => [k.id, k]));
    for (const x of list) { const c = cleanKept(x); if (c) by.set(c.id, c); }
    if (by.size) this._s.keptMarks = [...by.values()];
  }
  /** Lets every kept mark go: the model is numbered afresh. */
  releaseMarks() { delete this._s.keptMarks; }
  /** Moves or hides one dimension of a drawing ({ sheet, key, hide?, shift? }, dim-adjust.js); neither = back as made. */
  setDimEdit(x) {
    const list = (this._s.dimEdits || []).filter((e) => !(e.sheet === x?.sheet && e.key === x?.key)), c = cleanDimEdit(x);
    if (c) list.push(c);
    if (list.length) this._s.dimEdits = list; else delete this._s.dimEdits;
  }
  /** Puts back as made every dimension of a sheet (null: of every sheet), or only the keys listed. */
  clearDimEdits(sheet = null, keys = null) {
    const list = (this._s.dimEdits || []).filter((e) => (sheet !== null && e.sheet !== sheet) || (keys && !keys.includes(e.key)));
    if (list.length) this._s.dimEdits = list; else delete this._s.dimEdits;
  }
  /** Writes a note on a drawing, or changes the one with this id ({ id?, sheet, text, at, of?, like?, to? }, sheet-notes.js); no text takes it off. Returns its id, or null. */
  setSheetNote(x) {
    const list = [...(this._s.sheetNotes || [])], i = x?.id ? list.findIndex((n) => n.id === x.id) : -1;
    const c = cleanNote({ ...x, id: x?.id || this.nextId('n') });
    if (!c) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) list[i] = c; else if (list.length < MAX_NOTES) list.push(c);
    if (list.length) this._s.sheetNotes = list; else delete this._s.sheetNotes;
    return c && list.includes(c) ? c.id : null;
  }
  /** Adds drawing issues (issues.js planIssue records). */
  addIssues(list) {
    if (!Array.isArray(this._s.issues)) this._s.issues = [];
    for (const x of list) { const c = cleanIssue(x); if (!c) throw new Error(t('issue.err.bad')); this._s.issues.push(c); }
  }
  /** Puts members and footings (refs) in phase n. */
  setPhaseOf(refs, n) {
    const ph = cleanPhase(n);
    if (!ph) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(ph);
    const ids = new Set(refs.map((r) => r.kind + ':' + r.id));
    for (const m of this._s.members) if (ids.has('member:' + m.id)) m.phase = ph;
    for (const f of this._s.footings) if (ids.has('footing:' + f.id)) f.phase = ph;
    for (const x of this._s.rc?.elements || []) if (ids.has('rc:' + x.id)) x.phase = ph;
    for (const x of this._s.stairs || []) if (ids.has('stair:' + x.id)) x.phase = ph;
    for (const x of this._s.rc?.placed || []) if (ids.has('rchand:' + x.id)) x.phase = ph;   // MW.1513
    // a rack or platform goes with the last of its members, so its deck and what it makes later do too; the guard rails and ladders that were in its phase follow
    for (const p of this._s.plant || []) {
      const mine = this._s.members.filter((m) => m.gen && m.gen.startsWith(p.id + ':'));
      if (p.phase === ph || !mine.some((m) => ids.has('member:' + m.id)) || mine.some((m) => m.phase !== ph)) continue;
      for (const h of this._s.plant) if (h.rec.host?.plant === p.id && h.phase === p.phase) h.phase = ph;
      p.phase = ph;
    }
  }

  addMember(m) {
    const type = MEMBER_TYPES.includes(m.type) ? m.type : 'beam';
    const d = defaultsFor(type);
    const mem = {
      id: this.nextId('m'), type,
      profile: m.profile || d.profile, material: m.material || d.material,
      start: vec(m.start), end: vec(m.end),
      rotation: Number(m.rotation ?? d.rotation) || 0, position: m.position || d.position,
      name: cleanText(m.name ?? '', 40), cuts: [], holes: [], phase: cleanPhase(m.phase) || 1,
    };
    if (m.panel) mem.panel = cleanText(m.panel, 40);   // 0.8 round 3 (EG.6): a piece of a placed framing panel
    if (m.gen) mem.gen = cleanText(m.gen, 60);   // 0.13 FX.745: '<plant id>:<key>', a member a plant steel record made
    shapeFields(mem, m, this._s.profiles);   // FX.852
    if (mem.attach && !this._mem(mem.attach)) delete mem.attach;
    checkMember(mem, this._s.profiles);
    this.ensurePhase(mem.phase);
    this._s.members.push(mem);
    this._memPushed(mem);
    this.keys.add('o:members').add('e:members:' + mem.id);
    return mem.id;
  }
  updateMember(id, patch) {
    const m = this._mem(id);
    if (!m) throw new Error(t('model.err.member-gone'));
    const next = { ...m, ...patch };
    delete next.rigid;
    if (next.holes && patch.outline !== undefined) next.holes = next.holes.map((h) => ({ ...h }));
    if (patch.start) next.start = vec(patch.start);
    if (patch.end) next.end = vec(patch.end);
    if (patch.name !== undefined) next.name = cleanText(patch.name, 40);
    if (patch.rotation !== undefined) next.rotation = Number(patch.rotation);
    if (patch.noLift !== undefined) next.noLift = patch.noLift === true ? true : undefined;   // FX.1099
    if (patch.curve !== undefined) next.curve = cleanCurve(patch.curve) || undefined;   // curve.js
    if (patch.bends !== undefined) {   // bend.js
      const b = cleanBends(patch.bends);
      if (b.length !== (patch.bends || []).length) throw new Error(t('bend.err.values', { max: MAX_BENDS }));
      next.bends = b.length ? b : undefined;
    }
    if (patch.phase !== undefined) { next.phase = cleanPhase(patch.phase); if (!next.phase) throw new Error(t('phase.err.number', { max: MAX_PHASE })); this.ensurePhase(next.phase); }
    checkMember(next, this._s.profiles);
    // FX.1358: bolts and spot welds tied to a plate keep their place on it when it is moved or turned (a reshape leaves them)
    const moved = !patch.rigid && patch.outline === undefined && m.type === 'plate' && this.hasTied(id)
      && ['start', 'end', 'rotation', 'position', 'profile'].some((k) => patch[k] !== undefined);
    const was = moved ? tiedFrame(m, this._s.profiles) : null;
    // FX.852: a built-up beam stops following its sizes once one of its plates is reshaped or resized by hand (a move keeps them)
    const reshaped = !patch.rigid && (patch.outline !== undefined || (patch.profile !== undefined && patch.profile !== m.profile));
    Object.assign(m, next);
    for (const k of ['outline', 'attach', 'weld', 'builtup', 'role', 'asmAs', 'noLift', 'curve', 'bends']) if (next[k] === undefined || next[k] === null) delete m[k];
    this.keys.add('e:members:' + id);
    if (was) this.carryTied(id, was, tiedFrame(m, this._s.profiles));
    if (reshaped && m.role) this.dropBuiltup(m.attach || m.id);
  }
  /** FX.1358: is any loose bolt or spot weld tied to this member? */
  hasTied(id) { return !!(this._s.bolts?.some((b) => b.on === id) || this._s.spotWelds?.some((w) => w.on === id)); }
  /** FX.1358: the tied bolts and welds of a plate go from its old frame to its new one; one on a face stays on that face. */
  carryTied(id, a, b) {
    const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
    const across = (p) => {
      const l = toLocal(a.f, p, a.voff);
      const v = Math.abs(Math.abs(l.v) - a.t / 2) < 0.6 ? Math.sign(l.v) * b.t / 2 : l.v;
      return toWorld(b.f, l.x, l.u, v, b.voff).map(r3);
    };
    const turn = (d) => {
      const c = [a.f.x, a.f.u, a.f.v].map((e) => d[0] * e[0] + d[1] * e[1] + d[2] * e[2]);
      return [0, 1, 2].map((i) => Math.round((c[0] * b.f.x[i] + c[1] * b.f.u[i] + c[2] * b.f.v[i]) * 1e6) / 1e6 + 0);
    };
    this.moveTied(new Set([id]), across, turn);
  }
  /** FX.1358: every bolt and spot weld tied to one of these members goes through point(p) and dir(axis). */
  moveTied(ids, point, dir) {
    for (const b of this._s.bolts || []) if (ids.has(b.on)) { b.head = point(b.head); b.axis = dir(b.axis); this.keys.add('e:bolts:' + b.id); }
    for (const w of this._s.spotWelds || []) if (ids.has(w.on)) { w.p = point(w.p); this.keys.add('e:spotWelds:' + w.id); }
  }
  /** FX.1358: fillet welds along plate edges (edge-weld.js). */
  addEdgeWeld(rec) {
    const c = cleanEdgeWeld(rec);
    if (!c || !this._mem(c.on) || (this._s.edgeWelds?.length || 0) >= MAX_EDGE_WELDS) return null;
    const id = this.nextId('e');
    this._s.edgeWelds = [...(this._s.edgeWelds || []), { id, ...c }];
    return id;
  }
  /** Changes some of one weld's numbers (a mirrored plate). */
  updateEdgeWeld(id, patch) {
    this._s.edgeWelds = (this._s.edgeWelds || []).map((w) => { const c = w.id === id ? cleanEdgeWeld({ ...w, ...patch }) : null; return c ? { id, ...c } : w; });
  }
  removeEdgeWelds(ids) {
    const out = (this._s.edgeWelds || []).filter((w) => !ids.includes(w.id));
    if (out.length) this._s.edgeWelds = out; else delete this._s.edgeWelds;
  }
  /** lock.js: locks members (and the parts welded to them) against every change, or unlocks them (on false). Returns how many changed. */
  setLocked(ids, on) {
    let n = 0;
    for (const id of ids) {
      const m = this._mem(id);
      if (!m || (m.locked === true) === !!on) continue;
      if (on) m.locked = true; else delete m.locked;
      this.keys.add('e:members:' + id); n++;
    }
    return n;
  }
  /** FX.852: the sizes a tapered beam was made from are forgotten; the plates and their assembly stay. */
  dropBuiltup(mainId) {
    const main = this._mem(mainId);
    if (main && main.builtup) { delete main.builtup; this.keys.add('e:members:' + mainId); }
  }
  /** FX.852: welds members to a main one (one assembly), or takes them out of theirs (main null). */
  setAttach(ids, mainId, weld = 0) {
    const main = mainId ? this._mem(mainId) : null;
    if (mainId && !main) throw new Error(t('model.err.member-gone'));
    if (main && main.attach) { delete main.attach; delete main.weld; this.keys.add('e:members:' + mainId); }
    for (const id of ids) {
      const m = this._mem(id);
      if (!m || id === mainId) continue;
      if (main) {
        m.attach = mainId;
        if (weld > 0) m.weld = weld; else delete m.weld;
        for (const o of this._s.members) if (o.attach === id) { o.attach = mainId; this.keys.add('e:members:' + o.id); }   // one level: what was on it moves to the main part
      } else { if (m.attach && m.role) this.dropBuiltup(m.attach); delete m.attach; delete m.weld; delete m.role; delete m.builtup; }
      this.keys.add('e:members:' + id);
    }
  }
  removeMembers(ids) {
    const set = new Set(ids);
    // FX.852: an assembly loses the parts that go; a tapered beam with a part gone is no longer one
    for (const m of this._s.members) {
      if (set.has(m.id) && m.attach && m.role && !set.has(m.attach)) this.dropBuiltup(m.attach);
      if (!set.has(m.id) && m.attach && set.has(m.attach)) { delete m.attach; delete m.weld; delete m.role; this.keys.add('e:members:' + m.id); }
    }
    this._s.members = this._s.members.filter((m) => !set.has(m.id));
    if (this._s.edgeWelds?.some((w) => set.has(w.on))) this.full = true, this.removeEdgeWelds(this._s.edgeWelds.filter((w) => set.has(w.on)).map((w) => w.id));   // FX.1358
    for (const b of this._s.bolts || []) if (set.has(b.on)) { delete b.on; this.keys.add('e:bolts:' + b.id); }
    // a connection without its parts goes too
    const gone = this._s.connections.filter((c) => membersOf(c).some((id) => set.has(id)));
    this._s.connections = this._s.connections.filter((c) => !membersOf(c).some((id) => set.has(id)));
    this.keys.add('o:members').add('o:connections');
    for (const id of set) this.keys.add('e:members:' + id);
    for (const c of gone) this.keys.add('e:connections:' + c.id);
  }
  addHole(memberId, h) {
    const m = this._mem(memberId);
    if (!m) throw new Error(t('model.err.member-gone'));
    const hole = cleanHole(h);
    if (!hole) throw new Error(t('model.err.hole'));
    hole.id = this.nextId('h');
    m.holes.push(hole);
    this.keys.add('e:members:' + memberId);
    return hole.id;
  }
  removeHole(memberId, holeId) {
    const m = this._mem(memberId);
    if (m) { m.holes = m.holes.filter((h) => h.id !== holeId); this.keys.add('e:members:' + memberId); }
  }
  /** FX.1153: an edge preparation on a plate (prep.js). Replaces the one already on that edge. Returns its id. */
  addPrep(memberId, g) {
    const m = this._mem(memberId);
    if (!m) throw new Error(t('model.err.member-gone'));
    const prof = getProfile(m.profile, this._s.profiles);
    if (m.type !== 'plate' || prof?.kind !== 'PL') throw new Error(t('prep.err.not-plate'));
    const rec = cleanPrep(g);
    if (!rec) throw new Error(t('prep.err.values'));
    const o = m.outline?.pts?.length || 4;
    const why = prepProblem(rec, prof.t, o);
    if (why) throw new Error(t(why));
    const list = (m.preps || []).filter((x) => x.edge !== rec.edge);
    if (list.length >= MAX_PREPS) throw new Error(t('prep.err.values'));
    rec.id = this.nextId('g');
    m.preps = [...list, rec];
    this.keys.add('e:members:' + memberId);
    return rec.id;
  }
  removePrep(memberId, prepId) {
    const m = this._mem(memberId);
    if (!m || !m.preps) return;
    m.preps = m.preps.filter((g) => g.id !== prepId);
    if (!m.preps.length) delete m.preps;
    this.keys.add('e:members:' + memberId);
  }
  /** FX.1154: a cone on a hole (cone = { D, angle, side }), or none (cone null). */
  setHoleCone(memberId, holeId, cone) {
    const m = this._mem(memberId);
    const h = m && m.holes.find((x) => x.id === holeId);
    if (!h) throw new Error(t('model.err.member-gone'));
    if (!cone) { delete h.cone; this.keys.add('e:members:' + memberId); return; }
    const c = cleanCone(cone);
    if (!c) throw new Error(t('prep.err.values'));
    const prof = getProfile(m.profile, this._s.profiles);
    const why = prof && coneProblem(h.d, c, coneWall(prof, h.face));
    if (why) throw new Error(t(why));
    h.cone = c;
    this.keys.add('e:members:' + memberId);
  }
  addCut(memberId, c) {
    const m = this._mem(memberId);
    if (!m) throw new Error(t('model.err.member-gone'));
    const cut = cleanCut(c);
    if (!cut) throw new Error(t('model.err.cope'));
    if (cut.kind !== 'cope') m.cuts = m.cuts.filter((x) => x.kind === 'cope' || x.end !== cut.end);   // one to an end
    cut.id = this.nextId('k');
    m.cuts.push(cut);
    this.keys.add('e:members:' + memberId);
    return cut.id;
  }
  removeCut(memberId, cutId) {
    const m = this._mem(memberId);
    if (m) { m.cuts = m.cuts.filter((c) => c.id !== cutId); this.keys.add('e:members:' + memberId); }
  }

  addConnection(c) {
    const id = this.nextId('j');
    if (isBeamEnd(c)) {
      if (this._conTable().ends.has(c.beam + ':' + c.end)) throw new Error(t('model.err.end-taken'));
      const row = { id, type: c.type, beam: c.beam, end: c.end === 'start' ? 'start' : 'end', column: c.column, params: slimParams(c.type, { ...DEFAULTS_OF[c.type], ...(c.params || {}) }) };
      this._s.connections.push(row); this._conPushed(row);
    } else if (c.type === 'baseplate') {
      if (this._conTable().bases.has(c.column)) throw new Error(t('model.err.base-taken'));
      const row = { id, type: 'baseplate', column: c.column, params: { ...BASEPLATE_DEFAULTS, ...(c.params || {}) } };
      this._s.connections.push(row); this._conPushed(row);
    } else if (c.type === 'splice') {
      if (!this._s.members.some((m) => m.id === c.a) || !this._s.members.some((m) => m.id === c.b) || c.a === c.b) throw new Error(t('model.err.conn-gone'));
      const aEnd = c.aEnd === 'start' ? 'start' : 'end';
      if (this._s.connections.some((x) => x.type === 'splice' && ((x.a === c.a && x.aEnd === aEnd) || (x.a === c.b && x.b === c.a) || (x.a === c.a && x.b === c.b)))) throw new Error(t('model.err.splice-taken'));
      this._s.connections.push({ id, type: 'splice', a: c.a, aEnd, b: c.b, params: { ...DEFAULTS_OF.splice, ...(c.params || {}) } });
    } else if (c.type === 'gusset') {
      const br = this._s.members.find((m) => m.id === c.brace);
      if (!br || br.type !== 'brace' || !this._s.members.some((m) => m.id === c.support) || c.brace === c.support) throw new Error(t('model.err.conn-gone'));
      const end = c.end === 'start' ? 'start' : 'end';
      if (this._s.connections.some((x) => x.type === 'gusset' && x.brace === c.brace && x.end === end)) throw new Error(t('model.err.end-taken'));
      this._s.connections.push({ id, type: 'gusset', brace: c.brace, end, support: c.support, params: { ...DEFAULTS_OF.gusset, ...(c.params || {}) } });
    } else if (c.type === 'purlin') {
      if (!this._mem(c.purlin) || !this._mem(c.support) || c.purlin === c.support) throw new Error(t('model.err.conn-gone'));
      if (this._s.connections.some((x) => x.type === 'purlin' && x.purlin === c.purlin && x.support === c.support)) throw new Error(t('model.err.purlin-taken'));
      this._s.connections.push({ id, type: 'purlin', purlin: c.purlin, support: c.support, params: { ...DEFAULTS_OF.purlin, ...(c.params || {}) } });
    } else if (c.type === 'mitre') {
      if (!this._s.members.some((m) => m.id === c.a) || !this._s.members.some((m) => m.id === c.b) || c.a === c.b) throw new Error(t('model.err.conn-gone'));
      const aEnd = c.aEnd === 'start' ? 'start' : 'end', bEnd = c.bEnd === 'start' ? 'start' : 'end';
      const ends = new Set(this._s.connections.filter((x) => x.type === 'mitre').flatMap((x) => [x.a + ':' + x.aEnd, x.b + ':' + x.bEnd]));
      if (ends.has(c.a + ':' + aEnd) || ends.has(c.b + ':' + bEnd)) throw new Error(t('model.err.end-taken'));
      this._s.connections.push({ id, type: 'mitre', a: c.a, aEnd, b: c.b, bEnd, params: { ...DEFAULTS_OF.mitre, ...(c.params || {}) } });
    } else throw new Error(t('model.err.conn-unknown'));
    this.keys.add('o:connections').add('e:connections:' + id);
    return id;
  }
  updateConnection(id, params) {
    const c = this._s.connections.find((x) => x.id === id);
    if (!c) throw new Error(t('model.err.conn-gone'));
    const next = { ...c.params };
    for (const [k, v] of Object.entries(params)) {
      if (!(k in next) && k in (EN_EXTRA[c.type] || {})) next[k] = EN_EXTRA[c.type][k];   // 0.13 FX.745: an EN check parameter is written only once it is set
      if (!(k in next) && UNWRITTEN[c.type]?.includes(k)) next[k] = DEFAULTS_OF[c.type][k];
      if (typeof next[k] === 'number') { const why = settingError(c.type, k, Number(v)); if (why) throw new Error(why); }
      if (!Object.hasOwn(next, k)) continue;   // own names only: 'constructor' or 'toString' from an assistant is not a parameter
      // a count that is not whole and 1 or more is refused; the value the joint already holds (an older file, or a template of it) passes
      if (COUNT_KEYS.has(k) && Number(v) !== c.params[k] && !(Number.isInteger(Number(v)) && Number(v) >= 1)) throw new Error(t('model.err.count-1', { name: PARAM_LABELS[k] || k }));
      if (typeof next[k] === 'number') { const n = Number(v), no = plateSizeError(k, n); if (no) throw new Error(no); if (!Number.isFinite(n) || n < ((c.type === 'moment' || c.type === 'sheartab') && SIGNED_KEYS.has(k) ? -10000 : 0) || n > 10000) throw new Error(t('model.err.param-mm', { name: k })); next[k] = n; }
      else next[k] = cleanText(v, 30);
    }
    c.params = slimParams(c.type, next);
  }
  /** 0.14 MW.502: keeps a connection's settings under a name in the project (same type and name: replaced). Returns the template's id. */
  addTemplate(tpl) {
    const c = cleanTemplate(tpl);
    if (!c) throw new Error(t('model.err.template'));
    const list = this._s.connTemplates || [];
    const had = list.find((x) => x.type === c.type && x.name.toLowerCase() === c.name.toLowerCase());
    if (!had && list.length >= MAX_TEMPLATES) throw new Error(t('model.err.template'));
    const id = had ? had.id : this.nextId('t');
    this._s.connTemplates = withTemplate(list, { ...c, id });
    return id;
  }
  removeTemplate(id) { this._s.connTemplates = (this._s.connTemplates || []).filter((x) => x.id !== id); }
  swapConnectionEnd(id) { const c = this._s.connections.find((x) => x.id === id); if (c) c.end = c.end === 'start' ? 'end' : 'start'; }
  removeConnections(ids) { const set = new Set(ids); this._s.connections = this._s.connections.filter((c) => !set.has(c.id)); }

  addFooting(f) {
    wholeStarters(f.starters);
    const id = this.nextId('f');
    const r = cleanFooting({ ...FOOTING_DEFAULTS, ...f, mat: { ...FOOTING_DEFAULTS.mat, ...(f.mat || {}) }, starters: { ...FOOTING_DEFAULTS.starters, ...(f.starters || {}) } });
    if (!r.ok) throw new Error(r.error);
    const phase = cleanPhase(f.phase) || 1;
    this.ensurePhase(phase);
    this._s.footings.push({ id, ...r.footing, phase });
    return id;
  }
  updateFooting(id, patch) {
    const i = this._s.footings.findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('model.err.footing-gone'));
    wholeStarters(patch.starters);
    const f = this._s.footings[i];
    const r = cleanFooting({ ...f, ...patch, mat: { ...f.mat, ...(patch.mat || {}) }, starters: { ...f.starters, ...(patch.starters || {}) } });
    if (!r.ok) throw new Error(r.error);
    const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : f.phase || 1;
    if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(phase);
    this._s.footings[i] = { id, ...r.footing, phase };
  }
  removeFootings(ids) { const set = new Set(ids); this._s.footings = this._s.footings.filter((f) => !set.has(f.id)); }

  // ---- reinforced concrete (0.9 RC.1, rc-detail.js) ----
  rcState() { if (!this._s.rc) this._s.rc = { settings: cleanSettingsRc({}), elements: [], loose: [] }; return this._s.rc; }
  dropRcIfEmpty() { const r = this._s.rc; if (r && !r.elements.length && !r.loose.length && !r.placed?.length && !r.touched) delete this._s.rc; }
  // MW.1513: bars placed by hand, one bar or a set along a path (records: rc/handbars.js)
  addPlaced(rec) {
    const rc = this.rcState();
    if ((rc.placed?.length || 0) >= MAX_PLACED) throw new Error(t('rc.hand.err.too-many', { n: MAX_PLACED }));
    const r = cleanPlaced(rec, BARS);
    if (!r.ok) throw new Error(tw('rc.hand.err.' + r.code, r.vars));
    const phase = cleanPhase(rec.phase) || 1;
    this.ensurePhase(phase);
    const id = this.nextId('b');
    rc.placed = [...(rc.placed || []), { id, phase, ...r.rec }];
    return id;
  }
  /** patch: any of the record's fields; dims and frame merge, set: null takes the set away. */
  updatePlaced(id, patch) {
    const cur = this._s.rc?.placed?.find((x) => x.id === id);
    if (!cur) throw new Error(t('rc.err.gone'));
    const next = { ...cur, ...patch, dims: { ...cur.dims, ...(patch.dims || {}) } };
    const r = cleanPlaced(next, BARS);
    if (!r.ok) throw new Error(tw('rc.hand.err.' + r.code, r.vars));
    const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : cur.phase || 1;
    if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(phase);
    this._s.rc.placed = this._s.rc.placed.map((x) => (x.id === id ? { id, phase, ...r.rec } : x));
  }
  /** MW.1656: bars 0 … k-1 of a set stay as record `id`, the rest become a set of their own. → the new record's id */
  splitPlaced(id, k) {
    const cur = this._s.rc?.placed?.find((x) => x.id === id);
    if (!cur) throw new Error(t('rc.err.gone'));
    const res = splitRec(cur, BARS.get(cur.bar), k, this._s.rc.settings);
    if (!res.ok) throw new Error(tw('rc.hand.err.' + res.code, res.vars));
    const [a, b] = res.recs;
    this.updatePlaced(id, { ...a, lapPlan: a.lapPlan, set: a.set, frame: a.frame });
    return this.addPlaced({ ...b, phase: cur.phase || 1 });
  }
  removePlaced(ids) {
    if (!this._s.rc?.placed || !ids.length) return;
    const set = new Set(ids);
    this._s.rc.placed = this._s.rc.placed.filter((x) => !set.has(x.id));
    if (!this._s.rc.placed.length) delete this._s.rc.placed;
    this.dropRcIfEmpty();
  }
  addRc(e) {
    const rc = this.rcState();
    if (rc.elements.length >= MAX_ELEMENTS) throw new Error(t('rc.err.too-many', { n: MAX_ELEMENTS }));
    const el = cleanOne(e);
    const phase = cleanPhase(e.phase) || 1;
    this.ensurePhase(phase);
    const id = this.nextId('r');
    rc.elements.push({ id, phase, ...el });
    return id;
  }
  updateRc(id, patch) {
    const rc = this.rcState(), i = rc.elements.findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('rc.err.gone'));
    wholeBarCounts(patch);
    const cur = rc.elements[i];
    const el = cleanOne(mergeInto(cur, patch));
    const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : cur.phase || 1;
    if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(phase);
    rc.elements[i] = { id, phase, ...el };
  }
  removeRc(ids) {
    if (!this._s.rc || !ids.length) return;
    const set = new Set(ids);
    this._s.rc.elements = this._s.rc.elements.filter((x) => !set.has(x.id));
    // MW.1506: a deleted member lets go of its dapped ends and corbels; the tabs keep their records
    for (const k of ['dappedEnds', 'corbels']) if (this._s[k]?.some((r) => set.has(r.host?.el))) this._s[k] = this._s[k].map((r) => { if (!set.has(r.host?.el)) return r; const { host, ...rest } = r; return rest; });
    this.dropRcIfEmpty();
  }
  /** MW.1506: a dapped end on a beam end, a corbel on a column face (or, with host null, taken off the model; the tab keeps its record). */
  placeDetail(kind, id, host) {
    const key = kind === 'dap' ? 'dappedEnds' : 'corbels', list = this._s[key] || [], rec = list.find((r) => r.id === id);
    if (!rec) throw new Error(t('rc.place.err.gone'));
    let next = null;
    if (host) {
      next = kind === 'dap' ? cleanDapHost(host) : cleanCorbelHost(host);
      const el = next && this._s.rc?.elements.find((x) => x.id === next.el);
      if (!el || el.kind !== (kind === 'dap' ? 'beam' : 'column')) throw new Error(t(kind === 'dap' ? 'rc.place.err.beam' : 'rc.place.err.column'));
      if (kind === 'dap' && list.some((r) => r.id !== id && r.host?.el === next.el && r.host.end === next.end)) throw new Error(t('rc.place.err.taken', { end: t('rc.end.' + next.end) }));
    }
    this._s[key] = list.map((r) => { if (r.id !== id) return r; const { host: old, ...rest } = r; return next ? { ...rest, host: next } : (kind === 'dap' && rest.dn >= rest.h ? { ...rest, dn: rest.h - 25 } : rest); });
  }
  /** MW.407: a mesh sheet type saved with the structure (same name replaces), or taken away. */
  saveMeshType(type) { const rc = this.rcState(); const r = cleanSheetType(type); if (!r.ok || !r.type.name) throw new Error(t('rc.err.' + (r.code || 'mesh-type'), r.vars || {})); rc.meshTypes = [...(rc.meshTypes || []).filter((x) => x.name !== r.type.name), r.type].slice(0, 100); rc.touched = true; }
  deleteMeshType(name) { const rc = this.rcState(); rc.meshTypes = (rc.meshTypes || []).filter((x) => x.name !== name); if (!rc.meshTypes.length) delete rc.meshTypes; rc.touched = true; }
  setRcSettings(patch) { const rc = this.rcState(); rc.settings = cleanSettingsRc({ ...rc.settings, ...patch }); rc.touched = true; }
  /** Bars read from a file (already checked by cleanRc / the importer). */
  addLoose(list) { const rc = this.rcState(); const ids = []; for (const b of list) { const id = this.nextId('x'); rc.loose.push({ id, ...b }); ids.push(id); } return ids; }
  removeLoose(ids = null) { if (!this._s.rc) return; const set = ids && new Set(ids); this._s.rc.loose = set ? this._s.rc.loose.filter((b) => !set.has(b.id)) : []; this.dropRcIfEmpty(); }

  addStair(x) {
    const id = this.nextId('s');
    const r = cleanStair({ ...STAIR_DEFAULTS, ...x, tread: { ...STAIR_DEFAULTS.tread, ...(x.tread || {}) } });
    if (!r.ok) throw new Error(stairError(r));
    const phase = cleanPhase(x.phase) || 1;
    this.ensurePhase(phase);
    if (!Array.isArray(this._s.stairs)) this._s.stairs = [];
    this._s.stairs.push({ id, ...r.stair, phase });
    return id;
  }
  updateStair(id, patch) {
    const i = (this._s.stairs || []).findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('stair.err.gone'));
    const x = this._s.stairs[i];
    const r = cleanStair({ ...x, ...patch, tread: { ...x.tread, ...(patch.tread || {}) } });
    if (!r.ok) throw new Error(stairError(r));
    const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : x.phase || 1;
    if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(phase);
    this._s.stairs[i] = { id, ...r.stair, phase };
  }
  // ---- plant steel (0.13 FX.745) ----
  /**
   * Makes the members of plant record `id` from the generator's `gens` ([{ key, type, profile, material, start, end, rotation, position, role }]): a member that
   * carries the tag '<id>:<key>' is changed in place (same id, so its connections stay), a new key adds a member, a key that is gone takes its member and that
   * member's connections away. A key the person detached (plant entry `detached`) is left alone. -> { added, updated, removed, lostConnections }.
   */
  syncPlant(id, gens) {
    const entry = (this._s.plant || []).find((x) => x.id === id);
    if (!entry) throw new Error(t('plant.err.gone'));
    const pre = id + ':', det = new Set(entry.detached || []), have = new Map();
    for (const m of this._s.members) if (m.gen && m.gen.startsWith(pre)) have.set(m.gen, m);
    const keep = new Set();
    let added = 0, updated = 0;
    for (const g of gens) {
      const tag = pre + g.key;
      if (det.has(g.key)) continue;
      keep.add(tag);
      const body = { profile: g.profile, material: g.material, start: g.start, end: g.end, rotation: g.rotation, position: g.position };
      const m = have.get(tag);
      if (m) { this.updateMember(m.id, body); updated++; } else { this.addMember({ ...body, type: g.type, name: cleanText(g.role || '', 40), gen: tag, phase: entry.phase }); added++; }   // a name the person typed stays
    }
    const gone = [...have.values()].filter((m) => !keep.has(m.gen)).map((m) => m.id), goneSet = new Set(gone);
    const lostConnections = this._s.connections.filter((c) => membersOf(c).some((mid) => goneSet.has(mid))).length;
    if (gone.length) this.removeMembers(gone);
    return { added, updated, removed: gone.length, lostConnections };
  }
  /** A new plant record (rec: plantsteel clean() shape) and its members. -> { id, ...syncPlant result }. */
  addPlant(p, gens = []) {
    const rec = plantClean(p.rec);
    if (!rec) throw new Error(t('plant.err.record'));
    const id = this.nextId('w'), phase = cleanPhase(p.phase) || 1;
    this.ensurePhase(phase);
    if (!Array.isArray(this._s.plant)) this._s.plant = [];
    this._s.plant.push({ id, kind: rec.kind, rec, phase });
    return { id, ...this.syncPlant(id, gens) };
  }
  /** Replaces a plant record and makes its members again (see syncPlant). */
  updatePlant(id, recIn, gens = []) {
    const i = (this._s.plant || []).findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('plant.err.gone'));
    const rec = plantClean(recIn);
    if (!rec || rec.kind !== this._s.plant[i].kind) throw new Error(t('plant.err.record'));
    this._s.plant[i] = { ...this._s.plant[i], rec };
    return this.syncPlant(id, gens);
  }
  /** Takes a plant record, its members (and their connections) away. */
  removePlant(id) {
    const pre = id + ':', gone = this._s.members.filter((m) => m.gen && m.gen.startsWith(pre)).map((m) => m.id);
    if (gone.length) this.removeMembers(gone);
    this._s.plant = (this._s.plant || []).filter((x) => x.id !== id);
  }
  /** Detach one generated member from its record: it stays as an ordinary member the person owns; regeneration no longer touches that key. */
  detachMember(memberId) {
    const m = this._mem(memberId);
    if (!m || !m.gen) return false;
    const [pid, key] = [m.gen.slice(0, m.gen.indexOf(':')), m.gen.slice(m.gen.indexOf(':') + 1)];
    const e = (this._s.plant || []).find((x) => x.id === pid);
    if (e) e.detached = [...new Set([...(e.detached || []), key])];
    delete m.gen;
    this.keys.add('e:members:' + memberId);
    return true;
  }

  addBolt(b) {
    const c = cleanBolt(b);
    if (!c) throw new Error(t('model.err.bolt'));
    if (!Array.isArray(this._s.bolts)) this._s.bolts = [];
    const id = this.nextId('k');
    this._s.bolts.push({ id, ...c });
    return id;
  }
  /** Removes loose bolts (ids), or all of them (null). */
  removeBolts(ids = null) { const set = ids && new Set(ids); this._s.bolts = set ? (this._s.bolts || []).filter((b) => !set.has(b.id)) : []; }
  removeStairs(ids) { const set = new Set(ids); this._s.stairs = (this._s.stairs || []).filter((x) => !set.has(x.id)); }

  // ---- reference pictures (0.8 D8.15, picture.js): put the PNG in Model.pictureSrcs first, then add it by its hash ----
  addPicture(p) {
    const c = cleanPicture(p);
    if (!c || !c.hash) throw new Error(t('pic.err.bad'));
    if (!Array.isArray(this._s.pictures)) this._s.pictures = [];
    if (this._s.pictures.length >= MAX_PICTURES) throw new Error(t('pic.err.max', { max: MAX_PICTURES }));
    const id = this.nextId('g');
    this._s.pictures.push({ id, ...c });
    return id;
  }
  /** Changes x, y, z, opacity or mmPerPx (checked as a whole picture; the PNG stays). */
  updatePicture(id, patch) {
    const i = (this._s.pictures || []).findIndex((p) => p.id === id);
    if (i < 0) throw new Error(t('pic.err.gone'));
    const keep = this._s.pictures[i], next = { ...keep };
    for (const k of ['x', 'y', 'z', 'opacity', 'mmPerPx']) if (patch[k] !== undefined) next[k] = Number(patch[k]);
    const c = cleanPicture(next);
    if (!c) throw new Error(t('pic.err.value'));
    this._s.pictures[i] = { id, ...c, hash: keep.hash };
  }
  movePictures(ids, d) {
    const set = new Set(ids);
    for (const p of this._s.pictures || []) if (set.has(p.id)) this.updatePicture(p.id, { x: p.x + d[0], y: p.y + d[1], z: p.z + d[2] });
  }
  removePictures(ids) {
    const set = new Set(ids);
    if (!this._s.pictures) return;
    this._s.pictures = this._s.pictures.filter((p) => !set.has(p.id));
    if (!this._s.pictures.length) delete this._s.pictures;
  }

  addProfile(p) {
    const r = cleanCustom(p);
    if (!r.ok) throw new Error(r.error);
    if (this._s.profiles.some((x) => x.name.toUpperCase() === r.profile.name.toUpperCase())) throw new Error(t('model.err.profile-taken', { name: r.profile.name }));
    if (this._s.issues?.length || this._s.keptMarks?.length) r.profile.rev = 1;   // the name may have been another section's on a drawing that was issued (profiles.js sizesSaid)
    this._s.profiles.push(r.profile);
  }
  /** A profile that comes along with something placed (a framing panel): added, or the model's own of that name when the sizes are the same. */
  shareProfile(p) {
    const own = this._s.profiles.find((x) => profileKey(x.name) === profileKey(p.name));
    if (!own) this.addProfile(p); else if (!sameSizes(own, p)) throw new Error(t('model.err.profile-other', { name: own.name }));
  }
  _profileAt(name) {
    const i = this._s.profiles.findIndex((x) => profileKey(x.name) === profileKey(name));
    if (i < 0) throw new Error(t('model.err.profile-gone', { name }));
    return i;
  }
  /**
   * Changes a profile of the model's own: its sizes, its name, or both. Every member, stair and plant steel record that has it follows; its shape
   * stays as long as anything does. Returns { profile, users } (users: see profileUsers; undefined when nothing has it), or null when nothing changed.
   */
  updateProfile(name, p) {
    const list = this._s.profiles, i = this._profileAt(name), was = list[i], r = cleanCustom({ density: was.density, ...p }, { saved: profileKey(p.name) === profileKey(was.name) });
    if (!r.ok) throw new Error(r.error);
    const next = r.profile, key = profileKey(was.name), users = profileUsers(this._s).get(key);
    if (list.some((x, n) => n !== i && profileKey(x.name) === profileKey(next.name))) throw new Error(t('model.err.profile-taken', { name: next.name }));
    if (users && next.kind !== was.kind) throw new Error(t('model.err.profile-shape', { name: was.name, what: usersText(users) }));
    if (next.name === was.name && sameProfile(next, was)) return null;
    next.rev = (was.rev || 0) + 1;   // the prints of its parts say their sizes from now on (profiles.js sizesSaid)
    const members = (users?.members || []).map((id) => this._mem(id)), tied = new Map(members.filter((m) => m.type === 'plate' && this.hasTied(m.id)).map((m) => [m, tiedFrame(m, list)]));
    list[i] = next;
    for (const m of members) {
      m.profile = next.name;
      checkMember({ ...m }, list);   // a bent plate whose bends no longer fit: refused, as when its thickness is typed
      if (tied.has(m)) this.carryTied(m.id, tied.get(m), tiedFrame(m, list));
    }
    for (const x of [...(this._s.stairs || []), ...(this._s.plant || []).map((w) => w.rec)]) eachSection(x, (rec, k) => { if (profileKey(rec[k]) === key) rec[k] = next.name; });
    return { profile: next, users };
  }
  /** Takes a profile nothing uses out of the model. */
  removeProfile(name) {
    const i = this._profileAt(name), own = this._s.profiles[i], users = profileUsers(this._s).get(profileKey(own.name));
    if (users) throw new Error(t('model.err.profile-used', { name: own.name, what: usersText(users) }));
    this._s.profiles.splice(i, 1);
  }
}

function vec(p) {
  if (!Array.isArray(p) || p.length !== 3) throw new Error(t('model.err.point'));
  const v = p.map(Number);
  if (v.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e7)) throw new Error(t('model.err.coords'));
  return v;
}
/** FX.1358: the frame a plate's tied bolts and welds are measured in. */
function tiedFrame(m, custom) {
  const prof = getProfile(m.profile, custom);
  return { f: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, prof.depth), t: prof.t };
}
/** Why a member cannot have its profile: a plate of a size that is no plate names the size and its range; any other name is unknown. */
function profileError(m) {
  const bad = badPlateSizes(m.profile), keys = Object.keys(bad);
  if (!keys.length) return t('model.err.profile-unknown', { name: m.profile });
  if (m.outline && !('tp' in bad)) return t('plate.err.size');   // a shaped plate's width is its outline's: it has no box
  return keys.map((k) => plateSizeError(k, bad[k])).join(' ');
}
function checkMember(m, custom) {
  if (!getProfile(m.profile, custom)) throw new Error(profileError(m));
  if (!MATERIALS.includes(m.material) && !cleanText(m.material, 30)) throw new Error(t('model.err.material'));
  m.material = cleanText(m.material, 30);
  if (!['top', 'middle', 'bottom'].includes(m.position)) throw new Error(t('model.err.position'));
  if (!Number.isFinite(m.rotation)) throw new Error(t('model.err.rotation'));
  m.rotation = ((m.rotation % 360) + 360) % 360;
  const dx = m.end[0] - m.start[0], dy = m.end[1] - m.start[1], dz = m.end[2] - m.start[2];
  if (Math.hypot(dx, dy, dz) < 1) throw new Error(t('model.err.same-points'));
  if (m.outline) shapeMember(m, custom);
  if (m.curve && m.type === 'plate') delete m.curve;
  if (m.curve && !riseFits(Math.hypot(dx, dy, dz), m.curve.rise)) throw new Error(t('model.err.curve-rise'));
  if (m.bends) {   // bend.js: across a rectangular plate only
    const pl = getProfile(m.profile, custom);
    if (m.type !== 'plate' || pl.kind !== 'PL') delete m.bends;
    else { const why = m.outline ? 'outline' : checkBends(m.bends, Math.hypot(dx, dy, dz), pl.t); if (why) throw new Error(t('bend.err.' + why)); }
  }
}
/** FX.852: the optional shaped-plate and assembly fields of an untrusted member. */
function shapeFields(mem, src, custom) {
  if (src.outline && mem.type === 'plate') mem.outline = src.outline;
  if (typeof src.attach === 'string' && /^[a-z]\d+$/.test(src.attach) && src.attach !== mem.id) mem.attach = src.attach;
  const w = Number(src.weld);
  if (w > 0 && w <= 100) mem.weld = w;
  if (src.asmAs === 'beam' || src.asmAs === 'column') mem.asmAs = src.asmAs;
  if (['web', 'top', 'bottom'].includes(src.role)) mem.role = src.role;
  if (src.noLift === true) mem.noLift = true;   // FX.1099: left out of the erection plan
  const b = src.builtup && cleanBuiltup(src.builtup);
  if (b && b.ok) mem.builtup = b.spec;
  const cv = mem.type !== 'plate' && cleanCurve(src.curve);   // rolled to an arc (curve.js); one that does not fit its chord is let go
  if (cv && riseFits(Math.hypot(...[0, 1, 2].map((i) => mem.end[i] - mem.start[i])), cv.rise)) mem.curve = cv;
  const bends = mem.type === 'plate' && !mem.outline ? cleanBends(src.bends) : [], pl = bends.length && getProfile(mem.profile, custom);   // bend.js; bends that do not fit the plate are let go
  if (pl && pl.kind === 'PL' && !checkBends(bends, Math.hypot(...[0, 1, 2].map((i) => mem.end[i] - mem.start[i])), pl.t)) mem.bends = bends;
}
/**
 * FX.852: a plate with an outline is checked and its line and width are made the outline's box (holes keep their place on the
 * steel). A rectangle that fills the box is stored as an ordinary plate.
 */
function shapeMember(m, custom) {
  if (m.type !== 'plate') { delete m.outline; return; }
  const c = cleanOutline(m.outline);
  if (c.error) throw new Error(t('plate.err.' + c.error));
  const prof = getProfile(m.profile, custom);
  if (!prof || prof.kind !== 'PL') throw new Error(t('plate.err.profile'));
  const fit = fitOutline(c.outline);
  const f = frame(m.start, m.end, m.rotation);
  const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
  const start = add(add(m.start, mul(f.x, fit.dx)), mul(f.u, fit.dy)), end = add(start, mul(f.x, fit.L));
  const name = plateName(prof.t, fit.w);
  if (!(fit.L >= 1) || !getProfile(name, custom)) throw new Error(t('plate.err.size'));
  const moved = Math.abs(fit.dx) > 0 || Math.abs(fit.dy) > 0 || Math.abs(f.len - fit.L) > 0.002;
  if (moved) { m.start = start.map(r3); m.end = end.map(r3); }
  if ((fit.dx || fit.dy) && m.holes) m.holes = m.holes.map((h) => ({ ...h, x: r3(h.x - fit.dx), y: r3(h.y - fit.dy) }));
  m.profile = name;
  m.position = m.position || 'middle';
  if (isRectangle(fit.outline, fit.L, fit.w)) delete m.outline; else m.outline = fit.outline;
}
export function cleanText(s, max) {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}
/** A loose bolt (untrusted): d 3–100, length 5–5000 mm, head anywhere within 10 km, axis any non-zero direction. */
function cleanBolt(b) {
  if (!b || typeof b !== 'object') return null;
  const d = Number(b.d), L = Number(b.length);
  const head = Array.isArray(b.head) ? b.head.map(Number) : [], ax = Array.isArray(b.axis) ? b.axis.map(Number) : [];
  if (!(d >= 3 && d <= 100) || !(L >= 5 && L <= 5000) || head.length !== 3 || ax.length !== 3 || [...head, ...ax].some((v) => !Number.isFinite(v)) || head.some((v) => Math.abs(v) > 1e7)) return null;
  const n = Math.hypot(...ax);
  if (n < 1e-9) return null;
  const r = (v) => Math.round(v * 1000) / 1000;
  return { d: r(d), length: r(L), grade: cleanText(b.grade, 20), kind: b.kind === 'ANCHORBOLT' ? 'ANCHORBOLT' : 'BOLT', head: head.map(r), axis: ax.map((v) => Math.round(v / n * 1e6) / 1e6), phase: cleanPhase(b.phase) || 1,
    ...(/^m\d+$/.test(String(b.on)) ? { on: String(b.on) } : {}) };
}
/** One issue record (untrusted). */
function cleanIssue(x) {
  if (!x || typeof x !== 'object') return null;
  const sheet = cleanText(x.sheet, 120), number = cleanText(x.number, 30), rev = cleanText(x.rev, 5).toUpperCase();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) ? String(x.date) : '';
  const hash = /^[0-9A-F]{8}$/i.test(String(x.hash)) ? String(x.hash).toUpperCase() : '';
  if (!sheet || !number || !/^[A-Z]{1,5}$/.test(rev) || !hash) return null;
  const out = { sheet, number, rev, date, note: cleanText(x.note, 60), hash };
  // what each part drawn on the sheet looked like at this issue (0.4 D19): { 'part:<id>' | 'footing:<id>': 8-hex print }
  if (x.parts && typeof x.parts === 'object' && !Array.isArray(x.parts)) {
    const parts = {};
    for (const [k, v] of Object.entries(x.parts).slice(0, 5000)) if (/^(part|footing):[\w.:-]{1,80}$/.test(k) && /^[0-9A-F]{8}$/i.test(String(v))) parts[k] = String(v).toUpperCase();
    out.parts = parts;
  }
  return out;
}
/**
 * 0.12: a part an add-on importer read (api.files.importer on this app, e.g. Steel shop files; asked from detailcraft.js openFile).
 * got = { name, members: [{ type, profile, fallback?, material, name, length, holes: [{face, x, y, d}], cuts: [cope] }], notes: [text] }.
 * `fallback` is a custom profile (addProfile) for a profile name the catalogue does not know. The members stand end to end along x, 1 m apart.
 * → { model, dropped, losses } with `dropped` = how many holes and cuts the model refused, and `losses` = what was not kept as the file
 * had it, by reason: [{ code, n }] (importLossCode; nothing dropped or changed silently). Throws a plain message when a member cannot be made.
 */
export function modelFromImport(got) {
  const m = new Model(emptyState(cleanText(got && got.name, 60) || undefined));
  let dropped = 0, x0 = 0;
  const drawn = new Set();
  const lost = new Map();
  const lose = (code) => lost.set(code, (lost.get(code) || 0) + 1);
  m.change('import', (tx) => {
    for (const p of (got && got.members) || []) {
      let profile = String(p.profile || '');
      if (!getProfile(profile, m.state.profiles)) {
        if (!p.fallback) throw new Error(t('model.err.profile-unknown', { name: profile }));
        tx.addProfile(p.fallback);
        profile = p.fallback.name;
      }
      // FX.852: a plate with its true contour: the outline's box is the part; holes keep their place on the steel
      let length = Number(p.length), outline = null, off = [0, 0];
      const pr0 = p.type === 'plate' && p.outline ? getProfile(profile, m.state.profiles) : null;
      if (pr0) {
        const c = cleanOutline(p.outline);
        if (!c.error) { const fit = fitOutline(c.outline); outline = fit.outline; length = fit.L; off = [fit.dx, fit.dy]; profile = plateName(pr0.t, fit.w); drawn.add(p); }
      }
      const id = tx.addMember({ type: p.type, profile, material: p.material, name: p.name, start: [x0, 0, 0], end: [x0 + length, 0, 0], ...(outline ? { outline } : {}) });
      const pr = getProfile(profile, m.state.profiles);
      const faces = holeFaces(pr);
      for (const h of p.holes || []) {
        if (h && !faces.includes(h.face)) { dropped++; lose('hole-face'); continue; }   // e.g. a flange (u, o) hole on a plate: kept, it drew nowhere
        try { tx.addHole(id, { ...h, x: Number(h.x) - off[0], y: Number(h.y) - off[1] }); if (h && (h.slot || h.run) && !cleanSlot(h.slot)) lose('hole-slot'); } catch { dropped++; lose(importLossCode('hole', h)); }
      }
      for (const c of p.cuts || []) { try { tx.addCut(id, c); } catch { dropped++; lose(importLossCode('cut', c)); } }
      x0 += length + 1000;
    }
  });
  m.state = m.state;   // the import is the starting point: no undo step back to an empty model
  // FX.852: the notes that said a contour was lost, for the parts whose contour came in
  const kept = new Set([...drawn].map((p) => p.contourNote).filter(Boolean));
  return { model: m, dropped, notes: ((got && got.notes) || []).filter((n) => !kept.has(n)), losses: [...lost].map(([code, n]) => ({ code, n })) };
}
/**
 * Why an imported hole or cut was not kept (cleanHole / cleanCut said no): the code of its message, 'import.loss.<code>' in the language
 * files. A hole with a slot run is kept as a round hole and reported as 'hole-slot' by modelFromImport, unless it is a slot as slot.js has it.
 */
export function importLossCode(what, v) {
  if (what === 'cut') return v && v.kind && v.kind !== 'cope' ? 'cut-kind' : 'cut-other';
  if (!v || !['web', 'top', 'bottom', 'plate'].includes(v.face)) return 'hole-face';
  const d = Number(v.d);
  if (d === 0) return 'hole-mark';
  return 'hole-size';
}
/** The losses of modelFromImport as one line of text (empty when nothing was lost). */
export function importLossText(losses) {
  return (losses || []).length ? t('import.loss.lead', { list: losses.map((l) => t('import.loss.' + l.code, { n: l.n })).join('; ') }) : '';
}
function cleanHole(h) {
  if (!h || !['web', 'top', 'bottom', 'plate'].includes(h.face)) return null;
  const x = Number(h.x), y = Number(h.y), d = Number(h.d);
  if (![x, y, d].every(Number.isFinite) || d <= 0 || d > HOLE_D_MAX || Math.abs(x) > 1e6 || Math.abs(y) > 1e4) return null;
  const out = { face: h.face, x, y, d };
  const cone = cleanCone(h.cone);   // FX.1154: optional; a cone that does not fit this hole is dropped, never kept
  const slot = cleanSlot(h.slot);
  if (h.face === 'web' && (h.wall === 1 || h.wall === -1)) out.wall = h.wall;
  if (slot) out.slot = slot; else if (cone && cone.D > d) out.cone = cone;   // a slot takes no countersink
  return out;
}
/** FX.1153: a plate's edge preparations from an untrusted file: only on plates, one per edge, ids made unique. */
function cleanMemberPreps(m, uid) {
  if (m.type !== 'plate' || !Array.isArray(m.preps)) return [];
  const seen = new Set(), out = [];
  for (const g of m.preps.slice(0, MAX_PREPS)) { const k = cleanPrep(g); if (k && !seen.has(k.edge)) { seen.add(k.edge); k.id = uid(g.id, 'g'); out.push(k); } }
  return out;
}
function cleanCut(c) {
  if (c && c.kind === 'saddle') return cleanSaddle(c);   // a round tube's end on another round tube (saddle.js)
  if (c && (c.kind === 'plumb' || c.kind === 'skew') && ['start', 'end'].includes(c.end)) {
    const back = Number(c.back ?? 0), web = Number(c.web ?? 0), flange = Number(c.flange ?? 0);
    if (!(back >= 0 && back < 5000)) return null;
    if (c.kind === 'plumb') return { kind: 'plumb', end: c.end, back };
    return Math.abs(web) <= 75 && Math.abs(flange) <= 75 && (web || flange) ? { kind: 'skew', end: c.end, web, flange, back } : null;
  }
  if (!c || c.kind !== 'cope' || !['start', 'end'].includes(c.end) || !['top', 'bottom'].includes(c.side)) return null;
  const length = Number(c.length), depth = Number(c.depth);
  if (!(length > 0 && length < 1e5 && depth > 0 && depth < 5000)) return null;
  const di = Number(c.depthIn), depthIn = di > 0 && di < 5000 && Math.abs(di - depth) > 0.05 ? di : 0;   // its depth at the inside corner (cope.js), when the long cut runs at an angle
  const r = Math.min(Number(c.r) || 0, copeRMax({ length, depth, depthIn }));   // the inside corner's radius (cope.js); 0 = square
  return { kind: 'cope', end: c.end, side: c.side, length, depth, ...(depthIn ? { depthIn } : {}), ...(r > 0 ? { r } : {}) };
}

/**
 * 0.11 DC.27: Save for an older version (0.10 and before): the model file (toJSON text) with every id above 2^31 - 1 numbered again
 * from the lowest free number, every reference rewritten (history/ids.js narrowIds), seq after the highest id, no formatVersion.
 * Throws when the ids do not fit. → the file's text.
 */
export function olderCopy(text) {
  const file = JSON.parse(text);
  const { obj } = narrowIds(file, { limit: OLD_LIMIT });
  delete obj.formatVersion;
  obj.seq = Math.max(Number.isInteger(file.seq) && file.seq <= OLD_LIMIT ? file.seq : 1, maxOf(idNumbers(obj)) + 1);
  return JSON.stringify(obj, null, 1);
}
/** Reads a saved model (untrusted). { state, warnings, cut } or throws a plain message. */
export function readModel(text) {
  let j;
  try { j = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error(t('model.err.not-json')); }
  if (!j || j.format !== FORMAT) throw new Error(t('model.err.not-model'));
  if (!Number.isInteger(j.version) || j.version < 1) throw new Error(t('model.err.no-version'));
  if (j.version > VERSION_CUT) throw new Error(t('model.err.newer', { version: j.version }));
  const warnings = [];
  let over = 0;   // what the file holds past the limits below: said in a warning, and Save does not go over that file (detailcraft.js openFile)
  const first = (list, max) => { const a = Array.isArray(list) ? list : []; over += Math.max(0, a.length - max); return a.slice(0, max); };
  const s = emptyState(cleanText(j.name, 80) || t('model.name.untitled'));
  const gl = (arr) => first(arr, 60).map((g) => { const o = { label: cleanText(g?.label, 8), at: Number(g?.at) }; const dp = cleanElevDepth(g?.depth); if (dp !== null) o.depth = dp; return o; }).filter((g) => g.label && Number.isFinite(g.at));   // DC.132: depth = this elevation's own depth
  { const tf = cleanTitleFields(first(j.titleFields, TITLE_FIELDS)); if (tf.length) s.titleFields = tf; }
  s.grids = { x: gl(j.grids?.x).sort((a, b) => a.at - b.at), y: gl(j.grids?.y).sort((a, b) => a.at - b.at) };
  { const ed = cleanElevDepth(j.elevDepth); if (ed !== null) s.elevDepth = ed; }   // DC.132: the project's default elevation depth; a file without it keeps 1000 (elevdepth.js)
  const lv = first(j.levels, 200).map((l) => ({ name: cleanText(l?.name, 40), z: Number(l?.z) })).filter((l) => l.name && Number.isFinite(l.z));
  s.levels = lv.length ? lv.sort((a, b) => a.z - b.z) : s.levels;
  for (const p of first(j.profiles, 500)) {
    const r = cleanCustom(p, { saved: true });
    if (r.ok && !s.profiles.some((x) => x.name.toUpperCase() === r.profile.name.toUpperCase())) s.profiles.push(r.profile); else warnings.push(t('model.warn.profile'));
  }
  const plantIds = new Set((Array.isArray(j.plant) ? j.plant : []).map((x) => String(x?.id || '')));   // 0.13 FX.745: a member keeps its `gen` tag only while the record it names is in this file (a paste brings none)
  const ids = new Set();
  let twice = 0, inFile = null;   // every id the file has, once a new one is needed: it must not be that of a thing further on
  const uid = (id, prefix) => {
    let v = cleanText(id, 20);
    if (!/^[a-z]\d+$/.test(v) || ids.has(v)) {
      if (ids.has(v)) twice++;
      if (!inFile) { inFile = new Set(); const walk = (x) => { if (!x || typeof x !== 'object') return; if (typeof x.id === 'string') inFile.add(x.id.trim()); for (const k in x) if (typeof x[k] === 'object') walk(x[k]); }; walk(j); }
      let n = 100000 + ids.size;
      while (ids.has(prefix + n) || inFile.has(prefix + n)) n++;
      v = prefix + n;
    }
    ids.add(v);
    return v;
  };
  let dropped = 0, unbent = 0;
  for (const m of first(j.members, 20000)) {
    try {
      const mem = {
        id: uid(m.id, 'm'), type: MEMBER_TYPES.includes(m.type) ? m.type : 'beam', profile: cleanText(m.profile, 40), material: cleanText(m.material, 30) || 'A992',
        start: vec(m.start), end: vec(m.end), rotation: Number(m.rotation) || 0, position: ['top', 'middle', 'bottom'].includes(m.position) ? m.position : 'middle',
        name: cleanText(m.name, 40),
        cuts: first(m.cuts, 50).map((c) => { const k = cleanCut(c); if (k) k.id = uid(c.id, 'k'); return k; }).filter(Boolean),
        holes: first(m.holes, 2000).map((h) => { const k = cleanHole(h); if (k) k.id = uid(h.id, 'h'); return k; }).filter(Boolean),
        phase: cleanPhase(m.phase) || 1,
      };
      const preps = cleanMemberPreps(m, uid);   // FX.1153
      if (preps.length) mem.preps = preps;
      if (m.panel) mem.panel = cleanText(m.panel, 40);
      if (typeof m.gen === 'string' && plantIds.has(m.gen.split(':')[0])) mem.gen = cleanText(m.gen, 60);   // 0.13 FX.745
      shapeFields(mem, m, s.profiles);   // FX.852
      if (m.locked === true) mem.locked = true;   // lock.js; a copy pasted from it (addMember) is not locked
      checkMember(mem, s.profiles);
      s.members.push(mem);
      if (Array.isArray(m.bends) && m.bends.length !== (mem.bends || []).length) unbent++;
    } catch { dropped++; }
  }
  if (dropped) warnings.push(t('model.warn.members', { n: dropped }));
  if (unbent) warnings.push(t('model.warn.bends', { n: unbent }));
  const memberIds = new Set(s.members.map((m) => m.id));
  // FX.852: an assembly link must name a member of this file that is not itself welded to another
  const heads = new Map(s.members.map((m) => [m.id, m]));
  for (const m of s.members) if (m.attach && (!heads.has(m.attach) || heads.get(m.attach).attach)) { delete m.attach; delete m.weld; delete m.role; }
  let droppedC = 0;
  for (const c of first(j.connections, 20000)) {
    const base = DEFAULTS_OF[c?.type] || null;
    if (!base || !membersOf(c).every((id) => memberIds.has(id)) || ((c.type === 'splice' || c.type === 'mitre') && c.a === c.b) || (c.type === 'gusset' && c.brace === c.support) || (c.type === 'purlin' && c.purlin === c.support)) { droppedC++; continue; }
    const params = { ...base };
    for (const k of Object.keys(base)) {
      const v = c.params?.[k];
      if (v === undefined) continue;
      if (typeof base[k] === 'number') { const n = Number(v); if (Number.isFinite(n) && n >= ((c.type === 'moment' || c.type === 'sheartab') && SIGNED_KEYS.has(k) ? -10000 : 0) && n <= 10000) params[k] = n; }
      else params[k] = cleanText(v, 30) || base[k];
    }
    for (const [k, d] of Object.entries(EN_EXTRA[c.type] || {})) {   // 0.13 FX.745: kept only when the file has them
      const v = c.params?.[k];
      if (v === undefined) continue;
      if (typeof d === 'number') { const n = Number(v); if (Number.isFinite(n) && n >= 0 && n <= 10000) params[k] = n; } else params[k] = cleanText(v, 30);
    }
    slimParams(c.type, params);
    const conn = c.type === 'splice' ? { id: uid(c.id, 'j'), type: 'splice', a: c.a, aEnd: c.aEnd === 'start' ? 'start' : 'end', b: c.b, params }
      : c.type === 'gusset' ? { id: uid(c.id, 'j'), type: 'gusset', brace: c.brace, end: c.end === 'start' ? 'start' : 'end', support: c.support, params }
        : c.type === 'purlin' ? { id: uid(c.id, 'j'), type: 'purlin', purlin: c.purlin, support: c.support, params }
        : c.type === 'mitre' ? { id: uid(c.id, 'j'), type: 'mitre', a: c.a, aEnd: c.aEnd === 'start' ? 'start' : 'end', b: c.b, bEnd: c.bEnd === 'start' ? 'start' : 'end', params }
        : { id: uid(c.id, 'j'), type: c.type, column: c.column, params };
    if (isBeamEnd(c)) { conn.beam = c.beam; conn.end = c.end === 'start' ? 'start' : 'end'; }
    s.connections.push(conn);
  }
  if (droppedC) warnings.push(t('model.warn.connections', { n: droppedC }));
  for (const f of first(j.footings, 5000)) {
    const r = cleanFooting(f);
    if (r.ok) s.footings.push({ id: uid(f.id, 'f'), ...r.footing, phase: cleanPhase(f.phase) || 1 }); else warnings.push(t('model.warn.footing', { error: r.error }));
  }
  s.bolts = [];
  for (const b of first(j.bolts, 200000)) { const c = cleanBolt(b); if (c) s.bolts.push({ id: uid(b.id, 'k'), ...c }); }
  s.stairs = [];
  for (const x of first(j.stairs, 2000)) {
    const r = cleanStair(x);
    if (r.ok) s.stairs.push({ id: uid(x.id, 's'), ...r.stair, phase: cleanPhase(x.phase) || 1 }); else warnings.push(t('model.warn.stair', { name: r.box ? t(r.box) : r.error }));
  }
  for (const x of first(j.plant, 2000)) {   // 0.13 FX.745: plant steel records (plantsteel/plantsteel.js checks every field); the key exists only when there is one
    const rec = plantClean(x?.rec);
    if (!rec) { warnings.push(t('model.warn.plant')); continue; }
    const det = first(x.detached, 5000).map((k) => cleanText(k, 40)).filter(Boolean);
    const id = uid(x.id, 'w');
    if (!s.plant) s.plant = [];
    s.plant.push({ id, kind: rec.kind, rec, phase: cleanPhase(x.phase) || 1, ...(det.length ? { detached: det } : {}) });
  }
  const rc = cleanRc(j.rc, uid);   // 0.9 RC.1: reinforced concrete elements and loose bars (rc-detail.js)
  if (rc) { warnings.push(...rc.warnings); delete rc.warnings; if (j.rc?.touched) rc.touched = true; s.rc = rc; }
  // phases: the file's list (numbers 1–999, names ≤ 40, no repeats), plus any a member or footing names
  const ph = [];
  for (const p of first(j.phases, MAX_PHASE)) {
    const n = cleanPhase(p?.n);
    if (n && !ph.some((x) => x.n === n)) ph.push({ n, name: cleanText(p?.name, 40) });
  }
  s.phases = withUsedPhases(ph.length ? ph : [{ n: 1, name: '' }], s);
  s.numbering = { perPhase: j.numbering?.perPhase !== false };
  const keep = new Map(first(j.keptMarks, 50000).map(cleanKept).filter(Boolean).map((k) => [k.id, k]));
  if (keep.size) s.keptMarks = [...keep.values()];
  const dimEd = new Map((Array.isArray(j.dimEdits) ? j.dimEdits : []).slice(0, 50000).map(cleanDimEdit).filter(Boolean).map((e) => [e.id, e]));
  if (dimEd.size) s.dimEdits = [...dimEd.values()];
  const notes = first(j.sheetNotes, MAX_NOTES).map((x) => x && cleanNote({ ...x, id: uid(x.id, 'n') })).filter(Boolean);
  if (notes.length) s.sheetNotes = notes;
  s.connTemplates = [];   // 0.14 MW.502
  for (const x of first(j.connTemplates, MAX_TEMPLATES)) { const c = cleanTemplate(x); if (c) s.connTemplates = withTemplate(s.connTemplates, { ...c, id: uid(x.id, 't') }); }
  if (!s.connTemplates.length) delete s.connTemplates;
  s.issues = first(j.issues, 20000).map(cleanIssue).filter(Boolean);
  if (typeof j.regs === 'string' && j.regs.length < 2e5) s.regs = j.regs;   // 0.8 REG.1 step 4: the model's own regulation ticks (JSON text, add-on regs)
  const pa = cleanAcceptedDc(j.problems?.accepted);   // 0.7.1 → 0.8: accepted problems (docs/0.8-PROBLEMS-SPEC.md § File)
  if (pa.length) s.problems = { accepted: pa };
  const idsRec = cleanIdsRecord(j.ids);   // 0.7.1 71.25: the IDS the IFC export is checked against; its text goes to Model.idsTexts
  if (idsRec) s.ids = { name: idsRec.name, hash: idsHash(idsRec.text) };
  const an = cleanAnalysis(j.analysis);   // 0.6 LC.4: frame analysis settings and loads (optional; analysis.js)
  if (an) s.analysis = an;
  const er = cleanErection(j.erection);   // 0.8 EG.72: cranes and their load charts, as the person entered them (erection.js)
  if (er.cranes.length) s.erection = er;
  const fd = cleanFoundation(j.foundation);   // 0.8 EG.5: soil and column loads for the footing checks (foundation.js)
  if (fd) s.foundation = fd;
  const cbl = cleanCorbels(j.corbels);   // MW.1055: nothing written when there is none, so an older file saves as before
  if (cbl.length) s.corbels = cbl;
  const del = cleanDappedList(j.dappedEnds);   // MW.1413: nothing written when there is none
  if (del.length) s.dappedEnds = del;
  const fr = cleanFraming(j.framing);   // 0.8 EG.6: framing panels (framing.js)
  if (fr) s.framing = fr;
  const sp = readSupply(j.supply);   // 0.8 round 3, EG.51: supplier stock and lead-time rows (lib/supply)
  if (sp) s.supply = sp;
  for (const k of ['calcs', 'reasons', 'docinfo']) {   // 0.9 DI.1 docinfo; 0.8 round 3: the shell's calc sheets and design reasons, kept as saved (the shell's modules clean them on load)
    const v = j[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && v.format === 'cadcraft-' + k && JSON.stringify(v).length <= 2e6) s[k] = v;
  }
  if (j.issuelog && typeof j.issuelog === 'object' && j.issuelog.format === 'cadcraft-issues' && JSON.stringify(j.issuelog).length <= 8e6) s.issuelog = j.issuelog;   // 0.10 BK.48: the shared issue history (issues-detail.js; issuelog/history.js cleans it)
  const wq = cleanWeldQc(j.weldQc);   // MW.659
  if (wq) s.weldQc = wq;
  const spots = [];
  for (const w of first(j.spotWelds, MAX_SPOTS)) { const c = cleanSpot(w); if (c) spots.push({ id: uid(w.id, 'q'), ...c }); }
  if (spots.length) s.spotWelds = spots;
  const edges = [];   // FX.1358
  for (const w of (Array.isArray(j.edgeWelds) ? j.edgeWelds : []).slice(0, MAX_EDGE_WELDS)) { const c = cleanEdgeWeld(w); if (c && s.members.some((x) => x.id === c.on)) edges.push({ id: uid(w.id, 'e'), ...c }); }
  if (edges.length) s.edgeWelds = edges;
  const pics = readPictures(j.pictures);   // 0.8 D8.15: reference pictures, each with its PNG (kept by the Model, outside the state)
  if (pics.pictures.length) s.pictures = pics.pictures.map((p) => ({ ...p, id: uid(p.id, 'g') }));
  if (pics.dropped) warnings.push(t('pic.warn.dropped', { n: pics.dropped }));
  let maxSeq = 0;
  for (const id of ids) maxSeq = Math.max(maxSeq, Number(id.slice(1)) || 0);
  s.seq = Math.max(Number(j.seq) || 1, maxSeq + 1);
  if (twice) warnings.push(t('model.warn.twice', { n: twice }));
  if (over) warnings.unshift(t('model.warn.cut', { n: over }));
  return { state: s, warnings, cut: over > 0, idsText: idsRec ? idsRec.text : null, pictureSrcs: pics.srcs };
}
