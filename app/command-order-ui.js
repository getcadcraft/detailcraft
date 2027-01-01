/* SPDX-License-Identifier: Apache-2.0 */
/**
 * command-order-ui.js: puts the page in the order of the commands in force (command-order.js). It moves the page's own buttons and never makes a second one, so what each does goes with it.
 *
 *   mountCommandOrder({ root, changed }) → show(order)   the other order, at once; changed() is told after it
 * start() (detailcraft.js) mounts it before it waits for anything, so the shell finds the toolbar already in order. In Classic nothing is touched.
 * The groups and rows of a toolbar the person arranged on the screen (the shell's app-settings.js) stay as they arranged them, in both orders; its More menus, which nobody can arrange, follow.
 */
import { TOOLBAR, REPORTS, order, setNow, inOrder } from './command-order.js';
import { STORE, setOrder, tabsFrom } from './input-detailcraft.js';

const ARRANGED = 'cc-app-settings:detailcraft', RESET = 'cc-layout-reset';   // the shell's own keys: how a person arranged the toolbar, and "reset the layout" asked in another window

export function mountCommandOrder({ root, changed }) {
  const tools = root.querySelector('.dc-tools'), boxes = [];
  /** One box of the page: its children as they came and as they stand by workflow. `arrange`: a person can arrange it. */
  const add = (box, table, key, arrange = false) => { if (box) { const classic = [...box.children]; boxes.push({ box, classic, work: inOrder(classic, table, key), arrange }); } };
  const act = (b) => b.dataset.act, groups = new Map();
  for (const [g, { row }] of Object.entries(TOOLBAR)) groups.set(tools.querySelector('.dc-tool-row > [data-act="' + row[0] + '"]')?.closest('[role="group"]'), g);
  add(tools, Object.keys(TOOLBAR), (b) => groups.get(b), true);
  for (const [group, g] of groups) { add(group?.querySelector('.dc-tool-row'), TOOLBAR[g].row, act, true); if (TOOLBAR[g].more) add(group?.querySelector('.dc-menu-list'), TOOLBAR[g].more, act); }
  add(root.querySelector('.dc-tabs'), REPORTS, (b) => b.dataset.tab);

  const own = () => { try { return !!JSON.parse(localStorage.getItem(ARRANGED))?.order; } catch { return false; } };
  function arrange() {
    const mine = own();
    for (const b of boxes) {
      if (b.arrange && mine) continue;
      const now = [...b.box.children], want = inOrder(now, b[order()]);   // what came later (an add-on's button) keeps its place
      if (want.some((c, i) => c !== now[i])) b.box.append(...want);
    }
  }
  /** The tabs of the built-in ribbons (a person's own style with no tabs shows them too), and the person stays on the tab they were on. */
  function ribbons() {
    const I = window.ccInput, now = I?.current(), from = now && tabsFrom(now, I.state.custom), tabs = from && now.tabs, was = tabs && tabs[I.state.tab]?.label;
    setOrder(order(), I?.styles);
    if (tabs) {
      const next = I.styles[from].tabs, tab = I.state.tab = was ? Math.max(0, next.findIndex((t) => t.label === was)) : next.length;   // no label: the shell's Add-ons tab, after the others
      try { localStorage.setItem(STORE, JSON.stringify({ ...JSON.parse(localStorage.getItem(STORE)), tab })); } catch { /* this visit only */ }
    }
    const mark = document.createComment(''); tools.append(mark); mark.remove();   // the shell draws its ribbon again when something comes to the toolbar
  }
  // the shell's own resets put the buttons back as it found them at the start, which may be the other order
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-tb-order-reset], [data-layout-reset], [data-settings-reset], .shell-arrange-bar [data-a="reset"], [data-tb-menu]')) setTimeout(arrange); }, true);
  window.addEventListener('storage', (e) => { if (e.key === RESET) setTimeout(arrange); });
  arrange();

  return function show(which) {
    if (which === order()) return;
    setNow(which);
    ribbons(); arrange(); changed();
  };
}
