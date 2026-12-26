---
title: General-arrangement and assembly drawings
summary: Make plans, elevations and one assembly drawing per assembly mark from the model, on A4 to A0, ANSI B to E or custom sheets, issue them with revision letters, and download them as PDF, DWG or DXF.
section: tasks
order: 62
keywords: hidden lines, hidden line removal, dashed, revision cloud, clouds, revision triangle, anchor bolt plan, anchor rods, rod schedule, base plate schedule, setting out, issue, revision, rev, revision table, re-issue, issue log, transmittal, dwg, dxf, cad file, export drawings, drawings, general arrangement, ga, plan, elevation, assembly drawing, sheet size, paper size, a4, a3, a2, a1, a0, ansi b, ansi c, ansi d, ansi e, upright, portrait, custom size, tabloid, 11 x 17, 22 x 34, dimension object, pdf, print, scale, title block, side title block, model ref, office name, address, drawn by
---

Choose {{ui:Drawings}} in the {{ui:Output}} group. DetailCraft makes the whole set from the model as it is now. Nothing is stored: change the model, open {{ui:Drawings}} again, and the set is made again.

## What is in the set

- **Plans**, one per level that has something on it, looking down. Marks here and on elevations keep clear of each other and of the steel around them; where there is no room beside a member, its mark stands a little off with a leader line to it. On a very crowded sheet, choose a larger size.
- **Elevations**, one per grid line with the members within its depth of it: 1 m each side unless you [set another depth](topic:elevation-depth). The sheet says the depth under its title.
- **The anchor bolt plan**, when the model has base plates: every base plate seen from above with its column and anchor rods, the grids with their dimensions, a typical detail of each rod pattern (BP1, BP2 …) with the rod spacing and edge distances, and two schedules: the anchor rods by mark (R1, R2 …: quantity, diameter, length, projection above the plate, embedment, grade) and the base plates by grid (column, pattern, plate, rods, top of plate). A column off the grid is located by its coordinates. With two grids or more each way, every bay shows its two diagonals and their length, where the sheet has room for them, and a note gives the diagonal from corner to corner: measure both ways on site, and equal figures mean the layout is square.
- **Assembly drawings**, one per assembly mark: front, top and end views, chained dimensions to holes and plate edges, the part list, loose bolts and rods, and weld and hole notes. Each welded plate has a fillet weld symbol in the front view (AWS A2.4): the arrow points at the joint, the triangle below the reference line means the arrow side, the figure to its left is the weld size in mm, and a circle where the arrow meets the line means all around. A groove weld has a bevel in place of the triangle, with a break in its arrow toward the edge that is beveled and CJP, or PJP's S(E), as [End plates](topic:end-plates) and [Flange plates](topic:flange-plates) explain.

**Field connections.** When the model has beam, splice, mitre or gusset connections, the set has one or more sheets with a detail of each kind (D1, D2 …): the joint seen from the side, and a section or a view from above where one view does not say it all. Beside its number each detail has how many joints it stands for and the marks they join; under it, the site bolts with diameter, length and grade, the site weld if there is one, and the plates. A flag on a weld symbol means it is made on site; shop welds are on the assembly drawings, and here too for flange plates. Like joints share a detail when their parts, bolts and plates are the same. Base plates are on the anchor bolt plan. Copes are not cut out in these views, and bolts placed one by one, not by a connection, are not on these sheets.

**Hidden lines.** Plans and elevations leave out the lines of a part where a part wholly in front of it covers it (a beam seen end-on behind a column). Assembly drawings draw a plate dashed where the main part covers it: behind the web in the front view (seen from the part's −u side), under the top flange in the top view. Parts that sit at the same depth, or overlap in depth, are both drawn in full.

**One label for a pair.** On an assembly drawing, plates that stand at the same place, such as a stiffener on each side of the web, share one label and one weld symbol; the notes count the places.

Each sheet has a title block with the drawing number, the scale, the model name, the date, the sheet number with the sheet size, and the model ref: a code made from the saved model, so a print can be matched to the model it came from.

## How the dimensions are written

Assembly and part drawings give the length in rows under the view:

- Three or more equal spaces are one figure: 3 @ 75 = 225. A space that is not a whole number keeps one decimal: 3 @ 63.5 = 190.5.
- A figure with no room between its ticks is left out of the row, not printed over the next one. The running positions under the row, measured from the left end, give it.
- On an assembly with many parts, the edges of its plates and the holes of the main part have a row each, named {{ui:Plates}} and {{ui:Holes}}. The holes of a welded plate are on that plate's own drawing, and so are their heights when the view has no room for them.
- On a part drawing, the holes of the web are dimensioned under the elevation and those of the flanges under the flange plan. If the bottom flange has its holes elsewhere, it gets its own row.

The figures of a row add up to the overall length below it.

## Choose the sheet size

Pick the size in the list at the top of the {{ui:Drawings}} window: {{ui:A4}}, {{ui:A3}}, {{ui:A2}}, {{ui:A1}}, {{ui:A0}}, {{ui:ANSI B}} (11 × 17 in), {{ui:ANSI C}} (17 × 22 in), {{ui:ANSI D}} (22 × 34 in) or {{ui:ANSI E}} (34 × 44 in). From A3 and ANSI C up, each is in the list upright too, and a size of your own can be typed in [DetailCraft settings](topic:settings#drawings). The set is made again on the new size at once, and the same size is used for shop drawings. The list is also in the settings, and this browser remembers your choice.

- A bigger sheet draws at a larger scale. Scales are always standard ones (1:10, 1:20, 1:25, 1:50, 1:100 and so on).
- Text stays the same size on every sheet, so it stays readable when printed.
- On a small sheet a long, thin assembly can get a larger scale across its depth than along its length. The view title then says both scales, and the dimensions govern.

## Weight and paint area

The part list of an assembly drawing gives the weight and the surface to paint of each part, and their totals for one assembly. Both are gross, as in the phase report: holes, copes and the faces that touch in a joint are not taken off, and a tube counts its outside only.

## Put your office on the title block

Type your office's name, up to three address lines and who draws under {{ui:Your office}} in [DetailCraft settings](topic:settings#your-office). General-arrangement, assembly and shop drawings then carry them. With the title block in the corner, the name and address take a box at its right end, and who drew goes beside the date (on a shop drawing with that box, at its foot). With the block down the side, the name and address head the strip and who drew goes in its {{ui:Drawn}} box. The block stays the same size, so long text is wrapped, written smaller or, at the very longest, cut short. With the boxes empty the sheets are as before. Filling them in does not make an issued sheet show as changed. The reinforcement drawings of concrete elements and the framing panel sheets do not carry them yet.

## Put the title block down the side

Under {{ui:Title block}} in [DetailCraft settings](topic:settings#drawings), choose {{ui:Down the right side}} for the layout of the U.S. National CAD Standard. The strip has, from the top: the project, the sheet's title, its status, its revisions, boxes to sign for who drew, checked and approved it, and the drawing number. The boxes for who checked and approved are always left blank for people to sign.

The status is the description of the sheet's last issue, for example "For approval" or "Issued for fabrication". A sheet never issued says so, and so does one that has changed since. Part drawings have no issues, so their strip has no status or revisions. Sheets less than 400 mm wide (such as A4) have no room for the strip and keep the block in the corner, and so do the drawings of concrete elements. The drawing has less width, so a long assembly may get a smaller scale, and sheets already issued show as changed.

## Issue drawings and revisions

The line above the preview says where the sheet shown stands: **Not issued yet**, **Rev B, issued … ; unchanged since**, or, in red, **Changed since rev B: needs re-issue**. The sheet list marks issued sheets with their revision and the ones that need re-issue.

- Type what the issue is for (it starts as "Issued for fabrication") and choose {{ui:Issue this sheet}}, or {{ui:Issue changed sheets}} for every sheet that is new or has changed since its last issue.
- The first issue of a sheet is revision A, then B, C and so on (I and O are skipped).
- The title block shows the drawing number with its revision ("A-B1  rev B"), and a revision table beside it lists the latest issues: revision, date and description. On a small sheet it shows as many as fit.
- A sheet "changes" when what is drawn on it changes: a moved member, a new hole, a renumbered mark. The date, the sheet count and the revision table itself do not count. Changing the sheet size changes every sheet.
- Issuing a sheet also keeps the marks it shows: they no longer change when the model does ([Keep the marks of what you issued](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
- The issue log is saved in the model file, and issuing is one undo step. The [KISS file](topic:kiss-export) carries each drawing's latest revision.

### Revision clouds

From the second issue of a sheet on, every part or footing that changed is drawn inside a revision cloud with a revision triangle carrying the letter.

- While a sheet has changed since its last issue, the clouds show what changed since then, with the coming revision in the triangle (rev B issued and changed: the triangles say C).
- Once you issue it, the clouds stay on that revision's sheet, as on a printed set, until the sheet changes again.
- Each sheet clouds only changes it shows. Plans and elevations draw no holes or copes, so they cloud a member that moved, was turned or resized, or whose mark changed. Assembly drawings and the anchor bolt plan also cloud new or moved holes and copes.
- A renumbered mark counts: when a change makes a beam a new assembly, the beams whose mark moved up (B1 to B2) are clouded on plans and elevations.
- A part that was deleted leaves nothing to cloud.
- Sheets issued before revision clouds came in (DetailCraft 0.4) start clouding from their next issue.
- Clouds are in the PDF, DXF and DWG downloads, and never count as a change themselves.

## Download

Choose the format in the list beside the buttons, then {{ui:This sheet}} for the sheet shown or {{ui:All sheets}} for the whole set.

- **PDF**: to print or send. {{ui:All sheets}} makes one PDF, one page per sheet, each page the chosen size.
- **DWG**, in the 2018, 2013, 2010, 2007, 2004 or 2000 format: to open the sheets in a CAD program. Pick an older format for an older program.
- **DXF (R12)**: the version almost every CAD program opens.

A DWG or DXF sheet is drawn at full size: one drawing unit is one millimeter on the paper, so it prints at 1:1 and every view keeps the scale its title says. Each pen is its own layer: DC-OUTLINE, DC-THICK, DC-THIN, DC-HIDDEN, DC-CENTER, DC-GRID and so on, with its line weight (DWG) and its dashes. The list beside the format names them after the U.S. National CAD Standard instead, if your office uses it: S-METL, S-DETL-MCUT, S-ANNO-DIMS, S-DETL-HIDD, S-ANNO-CNTR, S-GRID, S-ANNO-TEXT and so on, one for one. The choice is kept in this browser. Words are text in the DetailCraft text style (Arial). Each dimension is a dimension object (DIMENSION) that looks as it does on the PDF. Its dimension style is named after its view's scale (DC-20 for 1:20) and measures the model length, so stretching it in CAD gives the right figure. The diagonals on the anchor bolt plan are plain lines and words. {{ui:All sheets}} puts the DWG or DXF files in one zip, one file per sheet.

:::note
DXF R12 has no line weights and no fills: the layers keep their names, so set the pens by layer when you plot, and filled shapes are left out (the status bar says how many).
:::

Print at 100% (no "fit to page") on paper of the same size if you want the stated scales to hold.
