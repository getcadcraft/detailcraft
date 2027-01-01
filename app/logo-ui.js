/* SPDX-License-Identifier: Apache-2.0 */
/**
 * logo-ui.js — the logo of "Your office" in Settings › DetailCraft (settings.inc): choose a picture, see it, take it away. The rules for
 * the picture are in logo.js.
 *
 *   mountLogo({ dlg, print(text) }) → { refresh() }
 *     dlg       the Settings dialog
 *     refresh   the logo changed elsewhere (another tab): show the one that is kept
 */
import { t as tr } from './i18n.js';
import { LOGO_BYTES, LOGO_PIXELS, keptLogo, keepLogo, makeLogo } from './logo.js';

export function mountLogo({ dlg, print }) {
  const box = dlg.querySelector('[data-office-logo]');
  if (!box) return { refresh() {} };
  const q = (name) => box.querySelector('[data-logo-' + name + ']');
  const file = q('file'), shown = q('shown'), remove = q('remove');
  let turn = 0;   // which file was picked last

  const say = (text) => { q('says').textContent = text; };
  function refresh() {
    const logo = keptLogo();
    shown.hidden = remove.hidden = !logo;
    if (logo) { if (shown.src !== logo.src) shown.src = logo.src; shown.alt = tr('set.office.logo.alt', { w: logo.w, h: logo.h }); } else shown.removeAttribute('src');
  }
  q('pick').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0], mine = ++turn;
    file.value = '';
    if (!f) return;
    let logo = null, why = '';
    try { logo = await makeLogo(f); } catch (err) { why = ['big', 'kind', 'large', 'heavy'].includes(err.message) ? err.message : 'read'; }
    if (mine !== turn) return;   // another file, or none any more: the settings were reset
    if (logo && !keepLogo(logo.src)) why = 'nosave';
    if (why) { say(tr('set.office.logo.' + why, { mb: LOGO_BYTES / 2 ** 20, px: LOGO_PIXELS })); return; }
    refresh(); say(tr('set.office.logo.done')); print(tr('set.office.logo.done'));
  });
  function drop() { turn++; keepLogo(''); refresh(); }
  remove.addEventListener('click', () => { drop(); say(tr('set.office.logo.removed')); print(tr('set.office.logo.removed')); q('pick').focus(); });
  dlg.addEventListener('close', () => say(''));
  dlg.addEventListener('cc-settings-reset', () => { drop(); say(''); });
  refresh();
  return { refresh };
}
