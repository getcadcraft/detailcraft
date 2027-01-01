<?php
// SPDX-License-Identifier: Apache-2.0
/**
 * settings.inc — DetailCraft's own panel of the Settings dialog (core/components/app-settings.inc includes it as
 * the "DetailCraft" tab). detailcraft.js reads and stores the fields (localStorage detailcraft.settings), fills them
 * again each time the dialog opens, and resets them on "cc-settings-reset".
 *   steel    us (default): W16x26 / W12x50 / HSS6x6x1/4, A992 (plates A36) · eu: IPE300 / HEB200 / HEA160, S355 —
 *            the profile and grade the placing tools start with; members already placed keep theirs
 *   offset   x, y, z mm (default 6000, 0, 0): how far Duplicate puts the copy, and where typed pastes start
 *   conns    copy end plates and base plates along with their members (default on)
 *   bolts    show bolts and anchor rods in the 3D view (default on)
 *   corner   corner indicator in the 3D view: view cube (default) / axis icon / none (viewcube.js)
 *   order    classic (default) / work: where each command is in the toolbar, the ribbons and the report tabs (command-order.js)
 *   kiss     KISS file sizes: auto (imperial when every shape is AISC) / imperial / metric
 *   ncMarks  part marks (SI) and the outlines of welded plates (KO) in the NC files (default off)
 *   [data-assistants-settings]   Settings › Assistants (0.4 X.12): host.js mounts it (AGENTS-SPEC §7)
 *   barNames ASTM bars as #5 (imperial) or #16 (soft metric) · shapeCodes bending schedule codes dc / aci / bs8666 (D9)
 *   paper    sheet size for drawings and shop drawings (paper.js keys; default A3; the select is filled by detailcraft.js)
 *   [data-sheet-setup]   the settings about sheets saved to a file and loaded from one (sheet-setup-ui.js)
 */
?>
<fieldset data-sec-group="edit" data-sec-group-label="<?= Lang::e('set.group.edit') ?>" class="shell-set" data-dc-settings>
  <legend><?= Lang::e('settings.steel.legend') ?></legend>
  <div class="shell-seg dc-set-seg2" role="radiogroup" aria-label="<?= Lang::e('settings.steel.label') ?>">
    <label><input type="radio" name="dcSteel" value="us"> <i class="bi bi-rulers" aria-hidden="true"></i> <?= Lang::e('settings.steel.us') ?></label>
    <label><input type="radio" name="dcSteel" value="eu"> <i class="bi bi-rulers" aria-hidden="true"></i> <?= Lang::e('settings.steel.eu') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('settings.steel.hint') ?></p>
</fieldset>
<fieldset data-sec-group="edit" class="shell-set">
  <legend><?= Lang::e('settings.offset.legend') ?></legend>
  <div class="shell-row">
    <span id="dc-set-off-h"><?= Lang::e('settings.offset.label') ?></span>
    <span class="dc-set-xyz" role="group" aria-labelledby="dc-set-off-h">
      <label>x <input type="number" class="field-cc" name="dcOffX" step="any" inputmode="decimal"></label>
      <label>y <input type="number" class="field-cc" name="dcOffY" step="any" inputmode="decimal"></label>
      <label>z <input type="number" class="field-cc" name="dcOffZ" step="any" inputmode="decimal"></label>
    </span>
  </div>
  <p class="shell-hint-text"><?= Lang::e('settings.offset.hint', ['key' => 'Ctrl+D']) ?></p>
  <label class="shell-check"><input type="checkbox" name="dcConns"> <?= Lang::e('settings.conns.label') ?></label>
  <p class="shell-hint-text"><?= Lang::e('settings.conns.hint') ?></p>
</fieldset>
<fieldset data-sec-group="edit" class="shell-set">
  <legend><?= Lang::e('set.drag.legend') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.drag.legend') ?>">
    <label><input type="radio" name="dcDragSel" value="rect"> <i class="bi bi-bounding-box" aria-hidden="true"></i> <?= Lang::e('set.drag.rect') ?></label>
    <label><input type="radio" name="dcDragSel" value="lasso"> <i class="bi bi-lasso" aria-hidden="true"></i> <?= Lang::e('set.drag.lasso') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.drag.hint') ?></p>
</fieldset>
<fieldset data-sec-group="screen" data-sec-group-label="<?= Lang::e('set.group.screen') ?>" class="shell-set">
  <legend><?= Lang::e('settings.view.legend') ?></legend>
  <label class="shell-check"><input type="checkbox" name="dcBolts"> <?= Lang::e('settings.bolts.label') ?></label>
  <p class="shell-hint-text"><?= Lang::e('settings.bolts.hint') ?></p>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('settings.bars3d.legend') ?>">
    <label><input type="radio" name="dcBars3d" value="show"> <?= Lang::e('settings.bars3d.show') ?></label>
    <label><input type="radio" name="dcBars3d" value="soft"> <?= Lang::e('settings.bars3d.soft') ?></label>
    <label><input type="radio" name="dcBars3d" value="hide"> <?= Lang::e('settings.bars3d.hide') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('settings.bars3d.hint') ?></p>
</fieldset>
<fieldset data-sec-group="screen" class="shell-set">
  <legend><?= Lang::e('settings.corner.legend') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('settings.corner.legend') ?>">
    <label><input type="radio" name="dcCorner" value="cube"> <i class="bi bi-box" aria-hidden="true"></i> <?= Lang::e('settings.corner.cube') ?></label>
    <label><input type="radio" name="dcCorner" value="axes"> <i class="bi bi-arrows-move" aria-hidden="true"></i> <?= Lang::e('settings.corner.axes') ?></label>
    <label><input type="radio" name="dcCorner" value="none"> <i class="bi bi-slash-circle" aria-hidden="true"></i> <?= Lang::e('settings.corner.none') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('settings.corner.hint') ?></p>
</fieldset>
<fieldset data-sec-group="screen" class="shell-set">
  <legend><?= Lang::e('set.order.legend') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.order.legend') ?>">
    <label><input type="radio" name="dcOrder" value="classic"> <?= Lang::e('set.order.classic') ?></label>
    <label><input type="radio" name="dcOrder" value="work"> <?= Lang::e('set.order.work') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.order.hint') ?></p>
</fieldset>
<fieldset data-sec-group="output" data-sec-group-label="<?= Lang::e('set.group.output') ?>" class="shell-set">
  <legend><?= Lang::e('set.paper.legend') ?></legend>
  <div class="shell-row">
    <label for="dc-set-paper"><?= Lang::e('set.paper.label') ?></label>
    <select id="dc-set-paper" class="select-cc" name="dcPaper"></select>
  </div>
  <div class="shell-row">
    <span id="dc-set-paper-c"><?= Lang::e('set.paper.custom') ?></span>
    <span class="dc-set-xyz" role="group" aria-labelledby="dc-set-paper-c">
      <input type="number" class="field-cc" name="dcPaperW" min="297" max="2000" step="1" inputmode="numeric" aria-label="<?= Lang::e('set.paper.custom-w') ?>">
      <label>× <input type="number" class="field-cc" name="dcPaperH" min="210" max="2000" step="1" inputmode="numeric" aria-label="<?= Lang::e('set.paper.custom-h') ?>"></label>
    </span>
  </div>
  <div class="shell-row">
    <label for="dc-set-block"><?= Lang::e('set.block.label') ?></label>
    <select id="dc-set-block" class="select-cc" name="dcBlock">
      <option value="corner"><?= Lang::e('set.block.corner') ?></option>
      <option value="side"><?= Lang::e('set.block.side') ?></option>
    </select>
  </div>
  <div class="shell-row">
    <label for="dc-set-asm-dims"><?= Lang::e('set.asm-dims.label') ?></label>
    <select id="dc-set-asm-dims" class="select-cc" name="dcAsmDims">
      <option value="all"><?= Lang::e('set.asm-dims.all') ?></option>
      <option value="plates"><?= Lang::e('set.asm-dims.plates') ?></option>
    </select>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.asm-dims.hint') ?></p>
  <p class="shell-hint-text"><?= Lang::e('set.paper.hint') ?></p>
  <div class="shell-row">
    <label for="dc-set-units"><?= Lang::e('set.sheet-units.label') ?></label>
    <select id="dc-set-units" class="select-cc" name="dcSheetUnits">
      <option value="mm"><?= Lang::e('set.sheet-units.mm') ?></option>
      <option value="ftin"><?= Lang::e('set.sheet-units.ftin') ?></option>
    </select>
  </div>
</fieldset>
<fieldset data-sec-group="output" class="shell-set" data-dim-options>
  <legend><?= Lang::e('set.dims.legend') ?></legend>
  <div class="shell-row">
    <label for="dc-set-dim-style"><?= Lang::e('set.dims.style') ?></label>
    <select id="dc-set-dim-style" class="select-cc" name="dcDimStyle">
      <option value="auto"><?= Lang::e('set.dims.style.auto') ?></option>
      <option value="chain"><?= Lang::e('set.dims.style.chain') ?></option>
      <option value="running"><?= Lang::e('set.dims.style.running') ?></option>
      <option value="both"><?= Lang::e('set.dims.style.both') ?></option>
    </select>
  </div>
  <div class="shell-row">
    <label for="dc-set-dim-h"><?= Lang::e('set.dims.h') ?></label>
    <select id="dc-set-dim-h" class="select-cc" name="dcDimH">
      <option value="2.2">2.2 mm</option>
      <option value="2.5">2.5 mm</option>
      <option value="3">3 mm</option>
      <option value="3.5">3.5 mm</option>
    </select>
  </div>
  <label class="shell-check"><input type="checkbox" name="dcDimGroup"> <?= Lang::e('set.dims.group') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.dims.show') ?></p>
  <label class="shell-check"><input type="checkbox" name="dcDimHoles"> <?= Lang::e('set.dims.holes') ?></label>
  <label class="shell-check"><input type="checkbox" name="dcDimEdges"> <?= Lang::e('set.dims.edges') ?></label>
  <label class="shell-check"><input type="checkbox" name="dcDimHeights"> <?= Lang::e('set.dims.heights') ?></label>
  <label class="shell-check"><input type="checkbox" name="dcDimOverall"> <?= Lang::e('set.dims.overall') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.dims.hint') ?></p>
</fieldset>
<fieldset data-sec-group="output" class="shell-set">
  <legend><?= Lang::e('set.office.legend') ?></legend>
  <div class="shell-row">
    <span id="dc-set-logo"><?= Lang::e('set.office.logo') ?></span>
    <span class="dc-set-lines" role="group" aria-labelledby="dc-set-logo" data-office-logo>
      <img class="dc-set-logo" alt="" data-logo-shown hidden>
      <span class="shell-env-row">
        <button type="button" class="btn-line btn-sm-cc" data-logo-pick><i class="bi bi-image" aria-hidden="true"></i> <?= Lang::e('set.office.logo.pick') ?></button>
        <button type="button" class="btn-line btn-sm-cc" data-logo-remove hidden><?= Lang::e('set.office.logo.remove') ?></button>
        <input type="file" accept="image/png,image/jpeg" data-logo-file hidden>
      </span>
      <span class="shell-hint-text" data-logo-says role="status" aria-live="polite"></span>
    </span>
  </div>
  <div class="shell-row">
    <label for="dc-set-office"><?= Lang::e('set.office.name') ?></label>
    <input type="text" id="dc-set-office" class="field-cc dc-set-text" name="dcOfficeFirm" maxlength="80" autocomplete="off">
  </div>
  <div class="shell-row">
    <span id="dc-set-office-a"><?= Lang::e('set.office.address') ?></span>
    <span class="dc-set-lines" role="group" aria-labelledby="dc-set-office-a">
      <input type="text" class="field-cc dc-set-text" name="dcOfficeAddress1" maxlength="80" autocomplete="off" aria-label="<?= Lang::e('set.office.address-line', ['n' => 1]) ?>">
      <input type="text" class="field-cc dc-set-text" name="dcOfficeAddress2" maxlength="80" autocomplete="off" aria-label="<?= Lang::e('set.office.address-line', ['n' => 2]) ?>">
      <input type="text" class="field-cc dc-set-text" name="dcOfficeAddress3" maxlength="80" autocomplete="off" aria-label="<?= Lang::e('set.office.address-line', ['n' => 3]) ?>">
    </span>
  </div>
  <div class="shell-row">
    <label for="dc-set-drawn"><?= Lang::e('set.office.drawn') ?></label>
    <input type="text" id="dc-set-drawn" class="field-cc dc-set-text" name="dcOfficeDrawn" maxlength="40" autocomplete="off">
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.office.hint') ?></p>
  <p class="shell-hint-text"><?= Lang::e('set.office.logo.hint') ?></p>
</fieldset>
<fieldset data-sec-group="output" class="shell-set">
  <legend><?= Lang::e('set.setup.legend') ?></legend>
  <div class="shell-env" data-sheet-setup>
    <div class="shell-env-row">
      <button type="button" class="btn-line btn-sm-cc" data-setup-save><i class="bi bi-box-arrow-up" aria-hidden="true"></i> <?= Lang::e('set.setup.save') ?></button>
      <button type="button" class="btn-line btn-sm-cc" data-setup-load><i class="bi bi-box-arrow-in-down" aria-hidden="true"></i> <?= Lang::e('set.setup.load') ?></button>
      <button type="button" class="btn-line btn-sm-cc" data-setup-back hidden><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> <?= Lang::e('set.setup.back') ?></button>
      <input type="file" accept=".json,application/json" data-setup-file hidden>
    </div>
    <p class="shell-hint-text" data-setup-says role="status" aria-live="polite"></p>
    <ul class="dc-msgs" data-setup-list hidden></ul>
    <div class="shell-env-row" data-setup-ask hidden>
      <button type="button" class="btn-plot btn-sm-cc" data-setup-use><?= Lang::e('set.setup.use') ?></button>
      <button type="button" class="btn-line btn-sm-cc" data-setup-cancel><?= Lang::e('set.setup.cancel') ?></button>
    </div>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.setup.hint') ?></p>
</fieldset>
<fieldset data-sec-group="output" class="shell-set">
  <legend><?= Lang::e('set.rebar.legend') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.rebar.names') ?>">
    <label><input type="radio" name="dcBarNames" value="imperial"> <?= Lang::e('set.rebar.names.imperial') ?></label>
    <label><input type="radio" name="dcBarNames" value="metric"> <?= Lang::e('set.rebar.names.metric') ?></label>
  </div>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.rebar.codes') ?>">
    <label><input type="radio" name="dcShapeCodes" value="dc"> <?= Lang::e('app.codes.dc') ?></label>
    <label><input type="radio" name="dcShapeCodes" value="aci"> <?= Lang::e('app.codes.aci') ?></label>
    <label><input type="radio" name="dcShapeCodes" value="bs8666"> <?= Lang::e('app.codes.bs8666') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.rebar.hint') ?></p>
</fieldset>
<fieldset data-sec-group="output" class="shell-set">
  <legend><?= Lang::e('set.kiss.legend') ?></legend>
  <div class="shell-seg" role="radiogroup" aria-label="<?= Lang::e('set.kiss.legend') ?>">
    <label><input type="radio" name="dcKiss" value="auto"> <?= Lang::e('set.kiss.auto') ?></label>
    <label><input type="radio" name="dcKiss" value="imperial"> <?= Lang::e('set.kiss.imperial') ?></label>
    <label><input type="radio" name="dcKiss" value="metric"> <?= Lang::e('set.kiss.metric') ?></label>
  </div>
  <p class="shell-hint-text"><?= Lang::e('set.kiss.hint') ?></p>
</fieldset>
<fieldset data-sec-group="output" class="shell-set">
  <legend><?= Lang::e('set.ncmarks.legend') ?></legend>
  <label class="shell-check"><input type="checkbox" name="dcNcMarks"> <?= Lang::e('set.ncmarks.label') ?></label>
  <p class="shell-hint-text"><?= Lang::e('set.ncmarks.hint') ?></p>
</fieldset>
<div data-assistants-settings data-sec-group="help" data-sec-group-label="<?= Lang::e('set.group.help') ?>"></div>
