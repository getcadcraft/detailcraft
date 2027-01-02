/* SPDX-License-Identifier: Apache-2.0 */
/**
 * command-order.js: the order of the commands, Classic (as the page comes; what everybody has until they choose) or By workflow (model, connect, edit, output).
 * The same commands in both. No DOM here. The person chooses in Settings › DetailCraft, and the choice is one more field, `order`, of "detailcraft.settings" in localStorage.
 *
 *   order()   'classic' | 'work'      setNow(order)   another one from now on (who keeps it: detailcraft.js)
 *   inOrder(list, table, key)         → list with the items the table names in the table's order; each other item keeps its own place
 *
 * The tables are By workflow; Classic needs none for the toolbar and the report tabs, it is ui.inc. The ribbons of both are in input-detailcraft.js.
 * A new button goes in TOOLBAR, a new report tab in REPORTS: bin/test-detailcraft-command-order.mjs fails until it does.
 */
export const cleanOrder = (v) => (v === 'work' ? 'work' : 'classic');

// read here and not only in detailcraft.js: the ribbons need it before the page starts
function kept() { try { return cleanOrder(JSON.parse(globalThis.localStorage.getItem('detailcraft.settings'))?.order); } catch { return 'classic'; } }
let now = typeof document === 'undefined' ? 'classic' : kept();
export const order = () => now;
export const setNow = (v) => { now = cleanOrder(v); };

/** The groups of the toolbar and, in each, the buttons (data-act) of its row and of its More menu. No button changes group. The More menu of Edit stays as it is. */
export const TOOLBAR = {
  file: { row: ['new', 'open', 'import', 'save', 'save-older', 'close', 'sample'] },
  place: { row: ['tool:select', 'tool:column', 'tool:beam', 'tool:brace', 'tool:plate', 'tool:footing', 'tool:stair', 'plant'], more: ['tool:bolt', 'tool:weld', 'tool:shape', 'tool:taper'] },
  connect: { row: ['baseplate', 'endplates'], more: ['sheartabs', 'clipangles', 'moments', 'splice', 'gusset', 'purlins', 'mitre', 'similar'] },
  edit: { row: ['undo', 'redo', 'copy', 'paste'] },
  output: { row: ['drawings', 'shop', 'bom', 'nc', 'nc-send', 'ifc', 'usd'], more: ['rc-sheets', 'bending', 'rc-mesh', 'weldlist', 'report', 'cutdxf', 'kiss', 'ids'] },
};

/** The report tabs: what is wrong, the steel and its connections, the concrete and its bars, the checks of the whole, the lists and the site. */
export const REPORTS = ['problems', 'framing', 'analysis', 'autopilot', 'welds', 'rc', 'bending', 'foundation', 'corbel', 'dapped', 'congestion', 'clashes', 'bom', 'phases', 'nest', 'supply', 'erection'];

export function inOrder(list, table, key = (x) => x) {
  const at = new Map(list.map((x) => [key(x), x])), sorted = table.filter((k) => at.has(k)).map((k) => at.get(k)), named = new Set(sorted);
  let i = 0;
  return list.map((x) => (named.has(x) ? sorted[i++] : x));
}

/** The toolbox of the layouts ([group, command ids] each, workspace-detailcraft.js) in the order in force: by workflow it goes as the toolbar does then, with View at the end. */
export function toolboxInOrder(box) {
  if (now !== 'work') return box;
  const ids = (g) => Object.values(TOOLBAR[g] || {}).flat().map((act) => g + '.' + act.replace('tool:', ''));
  return inOrder(box, [...Object.keys(TOOLBAR), 'view'], ([g]) => g).map(([g, tools]) => [g, inOrder(tools, ids(g))]);
}
