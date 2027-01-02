---
title: DetailCraft settings
summary: Start new members as US or European shapes, set how far Duplicate moves a copy, choose whether copies bring their connections, and show or hide bolts in the 3D view.
section: reference
order: 5
keywords: settings, preferences, sheet size, paper size, custom size, upright, title block, drawings, options, steel, aisc, en, european, us shapes, metric shapes, default profile, grade, s355, a992, duplicate offset, paste offset, copy connections, bolts, anchor rods, hide bolts, reset, nc files, part mark, scribing, search settings, find a setting, office name, address, drawn by, logo, sheet set-up, save settings, load settings, export settings, import settings, share settings, colleague, office standard
---

Open {{ui:Settings}} with the gear in the app bar or {{key:Mod+,}}. The first tab, {{ui:DetailCraft}}, holds the settings that belong to this app; {{ui:General}} holds the ones every CadCraft app shares (theme, toolbar, panels). DetailCraft's settings exist only in the app: you change them here, they take effect at once, and this browser remembers them. They are not saved in your model file.

## New members

Which profiles and grades the placing tools start with:

| Tool | US shapes (AISC), A992 | European shapes (EN), S355 |
|---|---|---|
| {{ui:Beam}} | W16x26, A992 | IPE300, S355 |
| {{ui:Column}} | W12x50, A992 | HEB200, S355 |
| {{ui:Brace}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Plate}} | A36 | S355 |

US shapes is the start. The European choice uses an HEA160 for braces because DetailCraft's EN catalog has no hollow sections yet ([Profile catalog](topic:profile-catalog)). You can still pick any profile and grade for the next piece in the {{ui:Properties}} panel while a placing tool is on. Members already in the model keep their own profile and grade.

## Duplicate and paste

- **Offset (mm)**: x, y and z. {{ui:Duplicate}} ({{key:Mod+D}}) puts the copy this far from the original, and the {{ui:Paste by offset (mm, from the original)}} form starts with it. It starts at 6000, 0, 0: one 6 m bay along the numbered grids. Set it to your bay spacing, or to a level height in z to copy a floor up.
- **Copy end plates and base plates with their members** (on at the start): a connection comes along with a copy only when every member it joins is copied. Clear it to copy members and footings without their connections, for example to try a different connection on the copy.

See [Copy, paste and duplicate](topic:copy-paste).

## 3D view

**Show bolts and anchor rods** (on at the start). Clear it to hide them in the view and see the holes and plates of a busy joint. Hidden bolts cannot be clicked; click the plate to select the connection. The bill of materials, drawings and every export still include every bolt and rod.

Seen from near, a bolt has its hexagon head, its washer and its nut, sized from its diameter, and an anchor rod has its washer and nut on the base plate. They show how much room a joint leaves; they are not in the lists, which count bolts as before. From far off, and in a model with more than 25,000 bolts, bolts are plain cylinders so that the view moves as fast as ever.

## Corner indicator

What shows in the corner of the 3D view: **View cube** (the start; top right — click a face, edge or corner to look from there, drag it to orbit, drag its compass ring to turn the model), **Axis icon** (a small X, Y, Z marker at the bottom left that turns with the view: X red, Y green, Z blue) or **None**. Only in {{ui:3D}}; {{ui:Plan}} and {{ui:Elevation}} show neither. See [The view cube](topic:view-cube).

## Reset

{{ui:Reset DetailCraft settings}} at the bottom of the dialog puts these back to the start (US shapes, offset 6000, 0, 0, connections copied, bolts shown, your office's boxes empty and its logo removed), along with the {{ui:General}} ones.

## Drawings

**Sheet size**: the sheet drawings and shop drawings are made on: A4, A3 (the start), A2, A1, A0, ANSI B, ANSI C, ANSI D or ANSI E, landscape, and from A3 and ANSI C up also upright. The {{ui:Drawings}} and shop drawing windows have the same list. See [General-arrangement and assembly drawings](topic:drawings).

**Custom size (mm)**: type a width and a height, or pick {{ui:Custom size (the boxes below)}} in the list, and the drawings go on that sheet. It can be 297 to 2000 mm wide and 210 to 2000 mm high: on a narrower sheet the notes and tables of the drawings do not fit, so A4 and ANSI B are not offered upright either. On an upright or tall sheet the views are laid out as on a landscape one, at the scale its width allows; the rest of the height stays free. On a long, low one it is the width that stays free.

**Title block**: in the lower right corner (the start), or down the right side with the project, the status, the revisions and boxes to sign. See [General-arrangement and assembly drawings](topic:drawings#put-the-title-block-down-the-side).

**How shop and assembly drawings are dimensioned**: chained, from one end or both, the figure height, equal spaces as one figure, and which groups are dimensioned (holes, edges of the welded parts, heights, overall). See [Choose how dimensions are made](topic:drawings#choose-how-dimensions-are-made).

## Your office

**Office name**, **Address** (three lines) and **Drawn by**: printed in the title block of general-arrangement, assembly and shop drawings. Fill in the ones you want; the others are left out. See [General-arrangement and assembly drawings](topic:drawings#put-your-office-on-the-title-block). A job number, a client and other words of one job are not settings: they go into the model ([Add a job number, a client or a field of your own](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own)).

**Logo**: a PNG or JPEG picture for the same title blocks. Choose {{ui:Choose a logo…}}, and look at the picture that then shows: that is what prints. {{ui:Remove the logo}} takes it away.

- The file may have 5 MB, and the picture 6000 pixels a side. A picture larger than a title block needs (1000 pixels a side) is made smaller, and one with very much detail smaller still, so that it takes little room in the browser. An SVG or another kind of file is refused with a message, and the logo you had stays.
- A PNG may be transparent: the paper shows through.
- It is kept in this browser and is never sent anywhere. It is not in the model, so a colleague who opens your model prints their own logo or none.

## Give your sheet set-up to a colleague

{{ui:Sheet set-up file}} puts the settings about your sheets in one small file, so that an office does not type them again on every computer.

1. Choose {{ui:Save sheet set-up}}. The file is named `DetailCraft sheet set-up.json`. Rename it if you like, and send it as you send any file.
2. On the other computer, open {{ui:Settings}}, tab {{ui:DetailCraft}}, and choose {{ui:Load sheet set-up…}}. ({{ui:Open}} is for models and does not take this file.)
3. Read the list: each setting that differs, with its value now and the value in the file. Nothing has changed yet. Choose {{ui:Use this set-up}} to take all of it, or {{ui:Cancel}}. Closing Settings is a no as well.

In the file are the sheet size, the place of the title block, all the settings of how drawings are dimensioned, the units on the drawings and lists, the layer names of the DWG and DXF files, the names of ASTM bars, the shape codes of the bending schedule, and your office's name and address.

Not in the file:

- **Drawn by**. Each person types their own, and loading a file leaves it alone.
- The **logo**. Send the picture along, and your colleague chooses it once.
- Anything about the open model: its name, its parts, its sheet issues or the dimensions you moved on one drawing.
- The other settings of this page, such as the steel of new members, the 3D view, KISS and NC files, and the stock lengths of the cut list.

To go back, choose {{ui:Put the earlier set-up back}}. It goes back one file, and is there until you close or reload the app or reset the settings. A setting you have changed by hand since then keeps your change. To keep your own set-up for longer, save it to a file before you load another.

The office's name and address go together: a file that has them replaces all four lines, and a file without them leaves yours. A value this version does not know is left as it is on your computer and named, and an entry that is not a sheet setting is left out and counted. A file that is not a sheet set-up, or that comes from a newer version of the format, is refused and changes nothing.

Sheets are made again with the new settings, so sheets you have already issued can show as changed, as after any change to these settings by hand.

## Rebar

- **ASTM bar names**: #3 to #11, or the soft-metric #10 to #36 for the same bars.
- **Bending schedule shape codes**: DetailCraft's S, L, U; ACI 315 types; or BS 8666 shape codes. See [Rebar reference](topic:rebar-reference).

## Markings in NC files

**Write the part mark and the outlines of welded plates** (off at the start): each NC file also carries its part mark and, on an I-shape, where each plate welded to it sits, for a machine that scribes or prints them. See [Send NC files to the shop](topic:nc-export#markings-for-the-machine).

## Order of the commands

Where each command is in the toolbar, in the ribbons and in the report tabs. The commands, their keys and the words you type are the same in both orders, and your model, your selection and the tool in use stay as they are.

- {{ui:Classic}} (the start, and after a reset of the settings): the order DetailCraft has always had.
- {{ui:By workflow}}: the order of the work. The toolbar goes from {{ui:File}} and {{ui:Place}} to {{ui:Connect}}, {{ui:Edit}} and {{ui:Output}}, with columns before beams and drawings before exports. {{ui:Steel ribbon}} opens with a {{ui:Home}} tab that has the most used tools for modeling, detailing, changing and drawing side by side; the rest of each group is under its arrow. The report tabs go from the model to the connections, the concrete, the checks and the lists.

What you arranged yourself stays as you made it, in both orders:

- The groups and the rows of a toolbar you arranged. Only its {{ui:More}} menus follow the order. To see all of it in the order you choose here, choose {{ui:Reset the toolbar}} in its right-click menu.
- The tabs, groups and tools in the ribbon of a layout, once you changed that ribbon. To see it in the order you choose here, right-click one of its tools and choose {{ui:Reset this block}}; your changes to that ribbon go.
- A menu style of your own with its own ribbon tabs. One that only changes keys or the mouse follows the order, because it shows the tabs of the style it started from.

## Dragging to select

**Rectangle** (as before) or **Lasso**: a freehand line, with {{key:Space}} switching between inside, touching and fence while you drag. See [Select with a window](topic:select-and-change#select-with-a-window).

## Search the settings

Type in the **Search settings** box at the top of {{ui:Settings}} (or press {{key:Ctrl+F}} while Settings is open) to find a setting without knowing which tab or section it is in. The search looks at the setting's name, its help text and the name of the section it sits in, on both tabs. Each word you type narrows the list; a section whose own name matches shows everything in it. While you search, the list of sections steps aside and every match is shown one after the other, with folded parts that hold a match opened. If nothing matches, Settings says "No settings match". Press {{key:Esc}} to clear the box (press it again to close Settings), or pick a tab to go back to the normal view.
