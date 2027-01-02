/* SPDX-License-Identifier: Apache-2.0 */
/**
 * input-detailcraft.js — DetailCraft's command registry for the shell's input engine (0.5 track IP.3; engine
 * assets/js/app-input.js + app-input-ui.js, map docs/apps/app-input.md; manifest "input": "input-detailcraft.js").
 * DOM-free data, plus hooks() which runs only on the page.
 *
 * COMMANDS: every toolbar command (ui.inc $__tools, the Connect / Edit / Output "More" menus) and the stage's view bar
 * (3D / Plan / Elevation, Fit).
 *   id       stable id (people's own styles and .ccinput.json files name it — never rename one)
 *   sel      the app's own button the shell clicks (one code path for every style); the Edit menu repeats Copy and Paste,
 *            so the toolbar's own buttons are found as direct children of their row
 *   defKeys  DetailCraft's own keys (detailcraft.js's keydown handler): the DetailCraft style
 * Labels are text keys `input.cmd.<id>` in lang/en.json.
 *
 * STYLES: DetailCraft (today's toolbar), Drafting classic (a small ribbon and a command line of typed words: DetailCraft has
 * no command line of its own), Steel ribbon (tabs the way steel detailing programs arrange them: Modeling, Detailing, Edit,
 * Drawings, Fabrication, View). Named for a way of working, never for a product.
 *
 * The tabs of both ribbons are there in two orders of the same commands (command-order.js): classic, in STYLES below, and by workflow, in WORK.
 */

import { setMouse } from './input-mouse.js';
import { order } from './command-order.js';

const C = (id, group, icon, sel, more = {}) => ({ id, group, icon, sel, label: 'input.cmd.' + id, defKeys: [], ...more });
const T = (act) => `.dc-tool-row > [data-act="${act}"]`;   // a toolbar button (not its menu's copy)
const M = (menu, act) => `[${menu}] [data-act="${act}"]`;    // an item of a toolbar "More" menu

export const COMMANDS = [
  C('file.new', 'file', 'bi-file-earmark-plus', T('new')),
  C('file.open', 'file', 'bi-folder2-open', T('open'), { defKeys: ['Ctrl+O'] }),
  C('file.import', 'file', 'bi-box-arrow-in-down', T('import')),
  C('file.save', 'file', 'bi-download', T('save'), { defKeys: ['Ctrl+S'] }),
  C('file.close', 'file', 'bi-x-square', T('close')),   // 0.12 FX.666 (m-1711): close the open model
  C('file.save-older', 'file', 'bi-clock-history', T('save-older')),   // 0.11 DC.27
  C('file.sample', 'file', 'bi-buildings', T('sample')),

  C('place.select', 'place', 'bi-cursor', T('tool:select'), { defKeys: ['V'] }),
  C('place.beam', 'place', 'bi-dash-lg', T('tool:beam'), { defKeys: ['B'] }),
  C('place.column', 'place', 'bi-grip-vertical', T('tool:column'), { defKeys: ['C'] }),
  C('place.brace', 'place', 'bi-slash-lg', T('tool:brace'), { defKeys: ['R'] }),
  C('place.plate', 'place', 'bi-square', T('tool:plate'), { defKeys: ['P'] }),
  C('place.shape', 'place', 'bi-pentagon', M('data-place-menu', 'tool:shape')),   // FX.852: a plate by its outline
  C('place.taper', 'place', 'bi-triangle-half', M('data-place-menu', 'tool:taper')),   // FX.852: tapered welded I-beam
  C('place.bolt', 'place', 'bi-record-circle', M('data-place-menu', 'tool:bolt')),   // FX.852: one bolt placed freely
  C('place.weld', 'place', 'bi-lightning-charge', M('data-place-menu', 'tool:weld')),   // FX.852: one spot weld placed freely
  C('place.footing', 'place', 'bi-bricks', T('tool:footing'), { defKeys: ['F'] }),
  C('place.stair', 'place', 'bi-bar-chart-steps', T('tool:stair'), { defKeys: ['S'] }),
  C('place.wall', 'place', 'bi-bricks', M('data-place-menu', 'tool:wall')),   // concrete walls and slabs by clicks (rc-place-ui.js)
  C('place.slab', 'place', 'bi-layers-half', M('data-place-menu', 'tool:slab')),
  C('place.plant', 'place', 'bi-diagram-3', T('plant')),   // 0.13 FX.745: Plant steel (pipe racks, platforms, guard rails, ladders)
  C('place.concrete', 'place', 'bi-grid-1x2', '[data-tab="rc"]'),   // 0.9 RC.1: the Concrete tab (beams, columns, slabs, walls and their bars)

  C('connect.endplates', 'connect', 'bi-layout-sidebar-inset', T('endplates')),
  C('connect.baseplate', 'connect', 'bi-border-bottom', T('baseplate')),
  C('connect.sheartabs', 'connect', 'bi-layout-three-columns', M('data-connect-menu', 'sheartabs')),
  C('connect.clipangles', 'connect', 'bi-textarea', M('data-connect-menu', 'clipangles')),
  C('connect.purlins', 'connect', 'bi-hdd-stack', M('data-connect-menu', 'purlins')),
  C('connect.moments', 'connect', 'bi-distribute-vertical', M('data-connect-menu', 'moments')),
  C('connect.splice', 'connect', 'bi-distribute-horizontal', M('data-connect-menu', 'splice')),
  C('connect.gusset', 'connect', 'bi-triangle', M('data-connect-menu', 'gusset')),
  C('connect.mitre', 'connect', 'bi-chevron-bar-right', M('data-connect-menu', 'mitre')),   // 0.7.1 71.20
  C('connect.similar', 'connect', 'bi-files', M('data-connect-menu', 'similar')),

  C('edit.undo', 'edit', 'bi-arrow-counterclockwise', T('undo'), { defKeys: ['Ctrl+Z'] }),
  C('edit.redo', 'edit', 'bi-arrow-clockwise', T('redo'), { defKeys: ['Ctrl+Y', 'Ctrl+Shift+Z'] }),
  C('edit.copy', 'edit', 'bi-copy', T('copy'), { defKeys: ['Ctrl+C'] }),
  C('edit.paste', 'edit', 'bi-clipboard-plus', T('paste'), { defKeys: ['Ctrl+V'] }),
  C('edit.cut', 'edit', 'bi-scissors', M('data-edit-menu', 'cut'), { defKeys: ['Ctrl+X'] }),
  C('edit.paste-in-place', 'edit', 'bi-clipboard-check', M('data-edit-menu', 'paste-in-place'), { defKeys: ['Ctrl+Shift+V'] }),
  C('edit.duplicate', 'edit', 'bi-files', M('data-edit-menu', 'duplicate'), { defKeys: ['Ctrl+D'] }),
  C('edit.move', 'edit', 'bi-arrows-move', M('data-edit-menu', 'move'), { defKeys: ['M'] }),   // the M key (0.5 final sweep: Edit › More › Move)
  C('edit.delete', 'edit', 'bi-trash', M('data-edit-menu', 'delete'), { defKeys: ['Delete'], fixed: true }),
  C('edit.my-objects', 'edit', 'bi-box-seam', M('data-edit-menu', 'my-objects'), { label: 'myobj.title' }),   // 0.12 PO.3: My objects
  C('edit.select-all', 'edit', 'bi-check2-all', M('data-edit-menu', 'select-all'), { defKeys: ['Ctrl+A'] }),
  C('edit.select-similar', 'edit', 'bi-ui-checks', M('data-edit-menu', 'select-similar')),
  C('edit.select-material', 'edit', 'bi-funnel', M('data-edit-menu', 'select-material')),
  C('edit.select-phase', 'edit', 'bi-funnel', M('data-edit-menu', 'select-phase')),
  C('edit.select-mark', 'edit', 'bi-funnel', M('data-edit-menu', 'select-mark')),
  C('edit.select-filter', 'edit', 'bi-funnel-fill', M('data-edit-menu', 'select-filter')),
  C('edit.select-none', 'edit', 'bi-x-square', M('data-edit-menu', 'select-none'), { defKeys: ['Escape'], fixed: true }),
  C('edit.lock', 'edit', 'bi-lock', M('data-edit-menu', 'lock')),
  C('edit.unlock', 'edit', 'bi-unlock', M('data-edit-menu', 'unlock')),

  C('output.ifc', 'output', 'bi-box', T('ifc')),
  C('output.ids', 'output', 'bi-clipboard2-check', M('data-output-menu', 'ids')),   // 0.7.1 71.25: Check against IDS… (ids-ui.js)
  C('output.usd', 'output', 'bi-box-arrow-up-right', T('usd')),   // 0.7 XF.8 (session usd)
  C('output.nc', 'output', 'bi-gear-wide-connected', T('nc')),
  C('output.nc-send', 'output', 'bi-send', T('nc-send')),   // 0.8 round 3 (EG.40)
  C('output.bom', 'output', 'bi-list-columns', T('bom')),
  C('output.shop', 'output', 'bi-file-earmark-ruled', T('shop')),
  C('output.drawings', 'output', 'bi-files', T('drawings')),
  C('output.bending', 'output', 'bi-bezier2', M('data-output-menu', 'bending')),
  C('output.rc-sheets', 'output', 'bi-file-earmark-break', M('data-output-menu', 'rc-sheets')),   // 0.9 RC.1
  C('output.rc-mesh', 'output', 'bi-grid-3x3', M('data-output-menu', 'rc-mesh')),   // MW.407
  C('output.weldlist', 'output', 'bi-lightning-charge', M('data-output-menu', 'weldlist')),   // MW.659: the Welds tab (weld-ui.js)
  C('output.report', 'output', 'bi-clipboard-data', M('data-output-menu', 'report')),
  C('output.kiss', 'output', 'bi-file-earmark-arrow-down', M('data-output-menu', 'kiss')),
  C('output.cutdxf', 'output', 'bi-scissors', M('data-output-menu', 'cutdxf')),   // FX.852

  // the stage's view bar
  C('view.3d', 'view', 'bi-box', '[data-view="3d"]'),
  C('view.plan', 'view', 'bi-grid-3x3', '[data-view="plan"]'),
  C('view.elevation', 'view', 'bi-building', '[data-view="elevation"]'),
  C('view.fit', 'view', 'bi-arrows-fullscreen', '.dc-viewbar [data-act="fit"]'),
  C('view.problems', 'view', 'bi-exclamation-triangle', '[data-problems-open]', { defKeys: ['Ctrl+Shift+M'], keyOnly: true, optional: true }),   // 0.7.1: the shell's Problems panel (rebindable; docs/0.8-PROBLEMS-SPEC.md)

  C('app.settings', 'app', 'bi-gear', '[data-settings-open]', { defKeys: ['Ctrl+,'], keyOnly: true }),
  C('app.palette', 'app', 'bi-search', '[data-palette-open]', { defKeys: ['Ctrl+K'], keyOnly: true }),
  C('app.help', 'app', 'bi-question-circle', '[data-help-open]', { defKeys: ['F1'], keyOnly: true }),
  C('app.about', 'app', 'bi-info-circle', '[data-about-open]', { keyOnly: true }),   // ABT.1: opens the shell's About dialog
];
export const GROUPS = ['file', 'place', 'connect', 'edit', 'output', 'view', 'app'];

const DEFAULT_KEYS = Object.fromEntries(COMMANDS.filter((c) => c.defKeys.length && !c.fixed).map((c) => [c.id, c.defKeys.slice()]));
const CTRL_KEYS = Object.fromEntries(Object.entries(DEFAULT_KEYS).filter(([, k]) => k.every((x) => /^(Ctrl|F\d)/.test(x))));

const m = (label, items) => ({ label: 'input.m.' + label, items });
// A panel is [name, items, more?]: items are ids or { id, size: 'lg' | 'sm' } / { split: [ids] } (0.7 RIBBON-COMPACT, docs/apps/app-input.md); `more` = the group's extra tools (its arrow).
const tab = (label, panels) => ({ label: 'input.m.' + label, panels: panels.map(([l, items, more]) => ({ label: 'input.m.' + l, items, ...(more ? { more } : {}) })) });
const sm = (id) => ({ id, size: 'sm' }), lg = (id) => ({ id, size: 'lg' });

const FILE_MENU = ['file.new', 'file.open', 'file.import', 'file.sample', '-', 'file.save', 'file.save-older', 'file.close', '-', 'app.settings', 'app.palette', 'app.help', 'app.about'];

export const STYLES = {
  detailcraft: {
    format: 'cadcraft-input', version: 1, id: 'detailcraft', name: 'input.style.detailcraft', builtin: true, layout: 'toolbar',
    keys: DEFAULT_KEYS,
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle', 'right'], orbit3d: null },   // null: the 3D view's own buttons
  },
  drafting: {
    format: 'cadcraft-input', version: 1, id: 'drafting', name: 'input.style.drafting', builtin: true, layout: 'ribbon', commandLine: true,
    menus: [m('file', FILE_MENU)],
    quick: ['file.new', 'file.open', 'file.save', 'output.drawings', 'edit.undo', 'edit.redo'],
    tabs: [
      tab('home', [
        ['draw', ['place.beam', 'place.column', 'place.brace', 'place.plate', 'place.shape', 'place.taper', 'place.bolt', 'place.weld', 'place.footing', 'place.wall', 'place.slab', 'place.stair', 'place.concrete', 'place.plant']],
        ['modify', ['place.select', 'edit.move', 'edit.copy', 'edit.paste', 'edit.duplicate', 'edit.delete']],
        ['connections', ['connect.endplates', 'connect.baseplate', 'connect.sheartabs', 'connect.clipangles', 'connect.purlins', 'connect.moments', 'connect.splice', 'connect.gusset', 'connect.mitre', 'connect.similar']],
        ['clipboard', ['edit.cut', 'edit.paste-in-place', 'edit.my-objects', 'edit.select-all', 'edit.select-similar', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.lock', 'edit.unlock']],
      ]),
      tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation', 'view.fit']]]),
      tab('output', [['plot', ['output.drawings', 'output.shop', 'output.rc-sheets']], ['export', ['output.ifc', 'output.ids', 'output.usd', 'output.nc', 'output.nc-send', 'output.cutdxf', 'output.kiss']], ['reports', ['output.bom', 'output.bending', 'output.rc-mesh', 'output.weldlist', 'output.report']]]),
    ],
    labels: { 'output.drawings': 'input.lbl.drafting.drawings' },
    keys: { ...CTRL_KEYS },
    typed: {
      'place.select': ['SELECT'], 'place.beam': ['BEAM', 'BM'], 'place.column': ['COLUMN', 'COL'], 'place.brace': ['BRACE', 'BR'],
      'place.plate': ['PLATE', 'PL'], 'place.shape': ['PLATEOUTLINE', 'PO'], 'place.taper': ['TAPERBEAM', 'TB'], 'place.bolt': ['BOLT', 'FREEBOLT'], 'place.weld': ['SPOTWELD', 'FREEWELD'], 'place.footing': ['FOOTING', 'FTG'], 'place.wall': ['WALL'], 'place.slab': ['SLAB'], 'place.stair': ['STAIR'], 'place.concrete': ['CONCRETE', 'RCDETAIL'], 'output.rc-sheets': ['RCSHEETS', 'BBS'],
      'connect.endplates': ['ENDPLATE', 'EP'], 'connect.baseplate': ['BASEPLATE', 'BP'], 'connect.sheartabs': ['SHEARTAB', 'ST'], 'connect.clipangles': ['CLIPANGLE', 'CA'], 'connect.purlins': ['PURLINCLEAT', 'PC'], 'connect.moments': ['FLANGEPLATES', 'FP'],
      'connect.splice': ['SPLICE'], 'connect.gusset': ['GUSSET'], 'connect.mitre': ['MITRE', 'MITER'], 'connect.similar': ['SIMILAR', 'MATCH'],
      'edit.undo': ['U', 'UNDO'], 'edit.redo': ['REDO'], 'edit.copy': ['COPYCLIP', 'CP'], 'edit.paste': ['PASTECLIP'], 'edit.cut': ['CUTCLIP'],
      'edit.paste-in-place': ['PASTEORIG'], 'edit.duplicate': ['DUPLICATE', 'DUP'], 'edit.move': ['MOVE', 'M'], 'edit.delete': ['ERASE', 'E'], 'edit.select-all': ['SELECTALL', 'AI_SELALL'], 'edit.select-similar': ['SELECTSIMILAR'], 'edit.select-filter': ['FILTER', 'FI', 'QSELECT'],
      'output.ifc': ['IFCOUT', 'IFC'], 'output.ids': ['IDS', 'IDSCHECK'], 'output.usd': ['USDOUT', 'USD'], 'output.nc': ['NC', 'DSTV'], 'output.bom': ['BOM'], 'output.shop': ['SHOP', 'SHOPDRAWING'],
      'output.drawings': ['DRAWINGS', 'PLOT'], 'output.bending': ['BENDING'], 'output.report': ['REPORT'], 'output.weldlist': ['WELDLIST'], 'output.kiss': ['KISS'], 'output.cutdxf': ['CUTDXF'],
      'view.3d': ['3D'], 'view.plan': ['PLAN'], 'view.elevation': ['ELEVATION', 'ELEV'], 'view.fit': ['ZOOM', 'Z', 'ZE'],
      'file.new': ['NEW'], 'file.open': ['OPEN'], 'file.import': ['IMPORT', 'IFCIN'], 'file.save': ['SAVE', 'QSAVE'], 'file.sample': ['SAMPLE'],
      'app.settings': ['OPTIONS', 'SETTINGS'], 'app.help': ['HELP'],
    },
    // the classic program: the middle button pans the plan and elevations; in 3D the middle button pans, Shift + middle orbits
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle'], orbit3d: { left: 'none', middle: 'pan', right: 'none' } },
  },
  steel: {
    format: 'cadcraft-input', version: 1, id: 'steel', name: 'input.style.steel', builtin: true, layout: 'ribbon',
    menus: [m('file', FILE_MENU)],
    quick: ['file.open', 'file.save', 'edit.undo', 'edit.redo'],
    tabs: [
      tab('modeling', [['select', ['place.select']], ['members', ['place.beam', sm('place.column'), sm('place.brace'), sm('place.plate')]], ['plates', ['place.shape', 'place.taper', 'place.bolt', 'place.weld']], ['concrete', ['place.footing', sm('place.wall'), sm('place.slab'), 'place.concrete']], ['stairs', ['place.stair', 'place.plant']]]),
      tab('detailing', [['connections', ['connect.endplates', sm('connect.baseplate'), sm('connect.sheartabs'), { split: ['connect.clipangles', 'connect.purlins', 'connect.moments', 'connect.splice', 'connect.gusset', 'connect.mitre'], size: 'sm' }]], ['apply', ['connect.similar']]]),
      tab('edit', [['clipboard', ['edit.paste', sm('edit.cut'), sm('edit.copy'), sm('edit.delete')], ['edit.paste-in-place', 'edit.duplicate']], ['transform', ['edit.move']], ['selection', ['edit.select-all', 'edit.select-similar', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.my-objects', 'edit.lock', 'edit.unlock']]]),
      tab('drawings', [['drawings', ['output.drawings', 'output.shop', 'output.rc-sheets']], ['reports', ['output.bom', 'output.bending', 'output.rc-mesh', 'output.weldlist', 'output.report']]]),
      tab('fabrication', [['nc', ['output.nc', 'output.nc-send', 'output.cutdxf', 'output.kiss']], ['exchange', ['output.ifc', 'output.ids', 'output.usd', 'file.import']]]),
      tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation']], ['navigate', ['view.fit']]]),
    ],
    labels: { 'place.select': 'input.lbl.steel.select' },
    keys: { ...DEFAULT_KEYS },
    // steel detailing programs: the middle button pans everywhere, the right button is left for menus
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle'], orbit3d: { left: 'orbit', middle: 'pan', right: 'none' } },
  },
};
/** By workflow. The Steel ribbon opens with Home: modeling, detailing, changing and drawing side by side, what is used most in sight and the rest of each under its arrow; every tool is in its
 *  own tab too. The tabs and groups that are already in the order of the work are the same ones as in classic, so a command added to one of those is in both orders. */
const CLASSIC = { drafting: STYLES.drafting.tabs, steel: STYLES.steel.tabs };
const groupsOf = (t, ...names) => names.map((n) => t.panels.find((p) => p.label === 'input.m.' + n));
const [dHome, dView, dOutput] = CLASSIC.drafting, [sModeling, ...sRest] = CLASSIC.steel;
const WORK = {
  drafting: [
    { ...dHome, panels: [...tab('home', [['draw', ['place.column', 'place.beam', 'place.brace', 'place.plate', 'place.bolt', 'place.weld', 'place.shape', 'place.taper', 'place.footing', 'place.concrete', 'place.stair', 'place.plant']]]).panels, ...groupsOf(dHome, 'connections', 'modify', 'clipboard')] },
    { ...dOutput, panels: groupsOf(dOutput, 'plot', 'reports', 'export') },
    dView,
  ],
  steel: [
    tab('home', [
      ['modeling', [lg('place.column'), lg('place.beam'), lg('place.plate'), sm('place.brace'), sm('place.footing'), sm('place.bolt')], ['place.weld', 'place.shape', 'place.taper', 'place.concrete', 'place.stair', 'place.plant']],
      ['detailing', [lg('connect.baseplate'), lg('connect.endplates'), sm('connect.sheartabs'), sm('connect.clipangles'), sm('connect.gusset')], ['connect.moments', 'connect.splice', 'connect.purlins', 'connect.mitre', 'connect.similar']],
      ['modify', [lg('place.select'), lg('edit.move'), lg('edit.duplicate'), sm('edit.copy'), sm('edit.paste'), sm('edit.delete')], ['edit.cut', 'edit.paste-in-place', 'edit.select-similar', 'edit.select-filter', 'edit.lock', 'edit.unlock']],
      ['drawings', [lg('output.drawings'), lg('output.shop'), sm('output.bom'), sm('output.nc'), sm('output.ifc')], ['output.rc-sheets', 'output.bending', 'output.weldlist', 'output.report']],
    ]),
    { ...sModeling, panels: [...groupsOf(sModeling, 'select'), ...tab('modeling', [['members', [lg('place.column'), lg('place.beam'), sm('place.brace'), sm('place.plate')]]]).panels, ...groupsOf(sModeling, 'plates', 'concrete', 'stairs')] },
    ...sRest,
  ],
};
/** Puts an order in force in this file's styles, or in the ones the page holds (window.ccInput), which the shell reads at every drawing. A person's own style with tabs is a copy and stays as it is. */
export function setOrder(which, styles = STYLES) { for (const s of ['drafting', 'steel']) styles[s].tabs = (which === 'work' ? WORK : CLASSIC)[s]; }
setOrder(order());

/** The id of the built-in style whose tabs `style` shows (window.ccInput.current()): itself, or the one it started from when it is a person's own with no tabs, as an imported set of keys; null: it has its own. */
export const tabsFrom = (style, custom) => (style.builtin ? style.id : custom?.find((c) => c.id === style.id)?.tabs ? null : style.base || null);

/** What a tab of a ribbon, or a group of it, is called in a layout a person changed (workspace-detailcraft.js): its place in classic, in both orders, so what they hid or moved stays that
 *  one; its name when classic has none. `from`: tabsFrom(style). */
export function ribbonId(style, ti, pi, from = style.id) {
  const tabs = CLASSIC[from]; if (!tabs) return pi === undefined ? String(ti) : ti + '-' + pi;
  const at = (list, x, i) => { const n = list ? list.findIndex((y) => y.label === x.label) : i; return n < 0 ? x.label.slice(8) : n; };
  const t = style.tabs[ti], n = at(tabs, t, ti);
  return pi === undefined ? String(n) : n + '-' + at(tabs[n]?.panels, t.panels[pi], pi);
}
export const STYLE_ORDER = ['detailcraft', 'drafting', 'steel'];

/** IP.4: each style's family ("use this style in every app"). No menu-bar style: that family keeps DetailCraft's own. */
export const FAMILY = { detailcraft: 'own', drafting: 'classic', steel: 'ribbon' };
export const STORE = 'detailcraft.input';

/** The page side (app-input-ui.js): the mouse goes to the view (input-mouse.js → view3d.js). detailcraft.js sets
 *  window.ccInputHooks = { status, busy }. */
export function hooks() {
  return {
    mouse: (mm) => setMouse(mm),
    why: (c, b, generic) => (c.id === 'app.about' && !b && document.querySelector('[data-about]') ? '' : generic(c, b)),   // ABT.1: the shell's About button exists only inside the Help panel; the event opens the same dialog
    prepare: (c) => { if (c.id === 'app.about' && !document.querySelector('[data-about-open]')) window.dispatchEvent(new CustomEvent('cc-about-open')); return ''; },
  };
}
