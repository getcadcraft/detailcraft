---
title: General-arrangement and assembly drawings
summary: Make plans, elevations and one assembly drawing per assembly mark from the model, on A4 to A0, ANSI B to E or custom sheets, issue them with revision letters, and download them as PDF, DWG or DXF.
section: tasks
order: 62
keywords: note, notes, add a note, leader, arrow, annotation, hidden lines, hidden line removal, dashed, revision cloud, clouds, revision triangle, anchor bolt plan, anchor rods, rod schedule, base plate schedule, setting out, issue, revision, rev, revision table, re-issue, issue log, transmittal, dwg, dxf, cad file, export drawings, drawings, general arrangement, ga, plan, elevation, assembly drawing, sheet size, paper size, a4, a3, a2, a1, a0, ansi b, ansi c, ansi d, ansi e, upright, portrait, custom size, tabloid, 11 x 17, 22 x 34, dimension object, pdf, print, scale, title block, side title block, model ref, office name, address, drawn by
---

Choose {{ui:Drawings}} in the {{ui:Output}} group. DetailCraft makes the whole set from the model as it is now. Nothing is stored: change the model, open {{ui:Drawings}} again, and the set is made again.

## What is in the set

- **Plans**, one per level that has something on it, looking down. Marks here and on elevations keep clear of each other and of the steel around them; where there is no room beside a member, its mark stands a little off with a leader line to it. On a very crowded sheet, choose a larger size.
- **Elevations**, one per grid line with the members within its depth of it: 1 m each side unless you [set another depth](topic:elevation-depth). The sheet says the depth under its title.
- **The anchor bolt plan**, when the model has base plates: every base plate seen from above with its column and anchor rods, the grids with their dimensions, a typical detail of each rod pattern (BP1, BP2 …) with the rod spacing and edge distances, and two schedules: the anchor rods by mark (R1, R2 …: quantity, diameter, length, projection above the plate, embedment, grade) and the base plates by grid (column, pattern, plate, rods, top of plate). A column off the grid is located by its coordinates. With two grids or more each way, every bay shows its two diagonals and their length, where the sheet has room for them, and a note gives the diagonal from corner to corner: measure both ways on site, and equal figures mean the layout is square.
- **Assembly drawings**, one per assembly mark: front, top and end views, chained dimensions to holes and plate edges, the part list, loose bolts and rods, and weld and hole notes. Each welded plate has a fillet weld symbol in the front view (AWS A2.4): the arrow points at the joint, the triangle below the reference line means the arrow side, a second one above it the other side too, the figure to its left is the weld size in mm, and a circle where the arrow meets the line means all around. A groove weld has a bevel in place of the triangle, with a break in its arrow toward the edge that is beveled and CJP, or PJP's S(E), as [End plates](topic:end-plates) and [Flange plates](topic:flange-plates) explain.

**Field connections.** When the model has beam, splice, mitre or gusset connections, the set has one or more sheets with a detail of each kind (D1, D2 …): the joint seen from the side, and a section or a view from above where one view does not say it all. Beside its number each detail has how many joints it stands for and the marks they join; under it, the site bolts with diameter, length and grade, the site weld if there is one, and the plates. A flag on a weld symbol means it is made on site; shop welds are on the assembly drawings, and here too for flange plates. Like joints share a detail when their parts, bolts and plates are the same. Base plates are on the anchor bolt plan. Each plan writes the detail's number (D1, D2 …) beside the joints at its level. Copes are not cut out in these views.

Bolts placed one by one, or read from an IFC file, get a detail too ({{ui:Bolted joint}}) when they hold two assemblies together; bolts that stay within one assembly are put in at the shop and get none. Such bolts are seldom in the same place to the millimeter, so joints that differ by up to 6 mm and 2°, and a joint and its opposite hand, share one detail: read each part's own drawing for its exact holes.

**Hidden lines.** Plans and elevations leave out the lines of a part where a part wholly in front of it covers it (a beam seen end-on behind a column). Assembly drawings draw a plate dashed where the main part covers it: behind the web in the front view (seen from the part's −u side), under the top flange in the top view. Parts that sit at the same depth, or overlap in depth, are both drawn in full.

**Loose bolts.** Assembly marks do not look at bolts, so pieces with one mark can need different ones: another grade, or a longer bolt at a thicker flange. The sheet then says so and lists the bolts of each group of pieces, with the grids and the elevation where they stand.

**One label for a pair.** On an assembly drawing, plates that stand at the same place, such as a stiffener on each side of the web, share one label and one weld symbol; the notes count the places.

Each sheet has a title block with the drawing number, the scale, the model name, the date, the sheet number with the sheet size, and the model ref: a code made from the saved model, so a print can be matched to the model it came from. The date is the day the drawings are made, by your computer's clock and time zone; the revision table keeps the day of each issue. Shop drawings, concrete drawings, PDF reports and the headers of DWG, IFC and KISS files go by the same clock.

## How the dimensions are written

Assembly and part drawings give the length in rows under the view:

- Three or more equal spaces are one figure: 3 @ 75 = 225. A space that is not a whole number keeps one decimal: 3 @ 63.5 = 190.5.
- A figure with no room between its ticks is left out of the row, not printed over the next one. The running positions under the row, measured from the left end, give it.
- On an assembly with many parts, the edges of its plates and the holes of the main part have a row each, named {{ui:Plates}} and {{ui:Holes}}. The holes of a welded plate are on that plate's own drawing, and so are their heights when the view has no room for them.
- On a part drawing, the holes of the web are dimensioned under the elevation and those of the flanges under the flange plan. If the bottom flange has its holes elsewhere, it gets its own row.

The figures of a row add up to the overall length below it.

If your shop drills every part from its own drawing, choose {{ui:Where the plates go}} under {{ui:Dimensions on assembly drawings}} in [DetailCraft settings](topic:settings#drawings). Assembly drawings then dimension the place of each welded part and the overall sizes; the holes stay drawn, and a note sends the reader to the part drawings. The choice changes every assembly sheet, so sheets already issued show as changed.

## The 3D view

An assembly with welded parts also gets a 3D view of it lying as in the front view, seen from its start, front and top. It goes in the largest room left on the sheet and is left out when that room is too small. It is a help to read the sheet, not to measure: the other views have the dimensions.

## Choose how dimensions are made

Under {{ui:How shop and assembly drawings are dimensioned}} in [DetailCraft settings](topic:settings#drawings) you choose, for every assembly and part drawing of the set:

- {{ui:Dimensions}}: {{ui:As before}} (along the member a chain with the positions from its first station under it; across it, the positions only where a figure has no room), {{ui:Chained}} (the positions only where a figure has no room), {{ui:From one end (ordinates)}} (the positions from the first station, no chain) or {{ui:Chained and from one end}}.
- {{ui:Figure height}}: 2.2 (the start), 2.5, 3 or 3.5 mm. Larger figures put the dimension lines farther apart.
- {{ui:Equal spaces as one figure (3 @ 75 = 225)}}: turned off, every space has its own figure.
- Which groups are dimensioned: holes; the edges of the welded parts and a plate's corners; heights across the member; the overall length and height. Holes left out are still drawn, and a sheet that leaves a group out says so in a note, so a missing figure is never taken for a forgotten one.

The figures always come from the model: these settings only choose which are shown and how. Plans and elevations keep their own dimensions, in the figure height chosen here. A change redraws every sheet, so sheets already issued show as changed. The settings are kept in this browser, like the sheet size.

## Move or hide a dimension

In the {{ui:Drawings}} window and the shop drawing window, click a dimension on the sheet: a box shows what you picked, and the bar under the sheet names it. Then:

- **Move it**: drag it across its line, or press the arrow keys (1 mm; with {{key:Shift}}, 5 mm). A chain or a row moves as one, its name with it; the extension lines still start at the steel.
- **Hide it**: {{ui:Hide}}, or {{key:Delete}}. {{ui:Show the hidden ones}} brings back every one hidden on the sheet.
- **Put it back**: {{ui:Back to its place}}.
- **Add one**: {{ui:Add a dimension}}, then click two points of the steel in one view: the blue dots are the hole centres and the corners of the parts. It runs the way the two points are farther apart, horizontal or vertical, and goes outside the view on the nearer side; move it like any other, and {{ui:Remove}} takes it away. {{key:Esc}} stops adding.
- **Go to its connection**: a dimension of a connection's holes or plates has a button for each connection it measures, under the sheet. It closes the window, selects that connection and marks in its properties the parameters whose value is one of the dimension's figures (the 75 of a row of holes: the pitch). Change it there and open the window again: the sheet is made from the model as it is now. When no parameter has that figure, the dimension comes from where the parts are, and the message says so.

Each change can be undone, and it is saved in the model file, so it comes back every time the set is made, in the PDF, DWG and DXF. A dimension is known by what it measures, and an added one by its two points. When the model changes that (a hole added to a row, a length changed, a point no longer there), the dimension is drawn as made (an added one is not drawn) and the bar offers to remove the adjustments that no longer apply; an adjustment is never put on another dimension. The figure is always the model's: you cannot type another.

## Write a note on a drawing

In the {{ui:Drawings}} window and the shop drawing window, {{ui:Add a note}} writes your own words on the sheet shown: GALVANIZE AFTER FABRICATION, FIELD VERIFY, HOLD FOR RFI.

- Type the note (up to 200 characters), then click where the words go. {{key:Enter}} puts it in an empty part of the sheet instead, where there is one.
- **An arrow**: on an assembly or part drawing, click one of the blue dots first (a hole centre or a corner of a part), then where the words go. Plans and elevations have no such points, so a note there has no arrow.
- **Change it**: click the note. Drag it, or press the arrow keys (1 mm; with {{key:Shift}}, 5 mm). To change the words, click in the box under the sheet, type and press {{key:Enter}}. {{ui:Remove the note}}, or {{key:Delete}}, takes it off.

A note that would land on the title block, on the revision table's place beside it or on another note is moved up or down clear of it.

Each change can be undone, and notes are saved in the model file, so they come back every time the set is made: in the PDF, and from the {{ui:Drawings}} window also in the DWG and DXF. A note added to an issued sheet makes it show as changed. Revision clouds do not ring notes.

**When the model changes**, a note on a part drawing stays with that drawing's parts, and one on an assembly drawing with its main parts, not with the mark: if the marks are numbered again it moves to the new mark's drawing, and if one mark splits in two, both drawings carry it (changing or removing it on one changes both). A piece modelled later that matches one as it was when you wrote the note carries it too (in the same phase, when marks are numbered per phase). If a noted piece is later made the same as others, the drawing they share carries the note, and it then reads as meant for all of them: check it before you issue. A note on a plan stays with its level by name, and on an elevation with its grid line.

- When the point an arrow went to is no longer drawn there, or the drawing is now made from another piece of the mark that does not look the same in that view, the words stay and the arrow is left out. The bar under the sheet says so: check the note, then remove it or choose {{ui:Keep it without an arrow}}. An arrow is never moved to another point.
- When the drawing itself is gone (the part deleted, the level renamed), the bar in the same window offers to put the note on the sheet shown.

The field connection sheets take no notes: their details are numbered afresh when the model changes. A version of DetailCraft from before notes opens the model without them, and saving there drops them.

## Choose the sheet size

Pick the size in the list at the top of the {{ui:Drawings}} window: {{ui:A4}}, {{ui:A3}}, {{ui:A2}}, {{ui:A1}}, {{ui:A0}}, {{ui:ANSI B}} (11 × 17 in), {{ui:ANSI C}} (17 × 22 in), {{ui:ANSI D}} (22 × 34 in) or {{ui:ANSI E}} (34 × 44 in). From A3 and ANSI C up, each is in the list upright too, and a size of your own can be typed in [DetailCraft settings](topic:settings#drawings). The set is made again on the new size at once, and the same size is used for shop drawings. The list is also in the settings, and this browser remembers your choice.

- A bigger sheet draws at a larger scale. Scales are always standard ones (1:10, 1:20, 1:25, 1:50, 1:100 and so on).
- Text stays the same size on every sheet, so it stays readable when printed.
- On a small sheet a long, thin assembly can get a larger scale across its depth than along its length. The view title then says both scales, and the dimensions govern.

## Weight and paint area

The part list of an assembly drawing gives the weight and the surface to paint of each part, and their totals for one assembly. Both are gross, as in the phase report: holes, copes and the faces that touch in a joint are not taken off, and a tube counts its outside only.

## Put your office on the title block

Type your office's name, up to three address lines and who draws under {{ui:Your office}} in [DetailCraft settings](topic:settings#your-office). General-arrangement, assembly and shop drawings then carry them. With the title block in the corner, the name and address take a box at its right end, and who drew goes beside the date (on a shop drawing with that box, at its foot). With the block down the side, the name and address head the strip and who drew goes in its {{ui:Drawn}} box. The block stays the same size, so long text is wrapped, written smaller or, at the very longest, cut short. With the boxes empty the sheets are as before. Filling them in does not make an issued sheet show as changed. The reinforcement drawings of concrete elements and the framing panel sheets do not carry them yet.

Your logo goes with them: choose a PNG or JPEG picture beside {{ui:Logo}} in the same settings. It stands above the name and address, in the box at the block's right end or at the head of the strip down the side. Without a name and address it has that box to itself.

- It keeps its own proportions and never covers a word or a line. A wide logo prints larger than a tall one, because in the corner it shares a box 48 mm wide with the words: they are written smaller when both do not fit.
- It is in the previews and the PDF files. A DWG or DXF file has no picture: the name and address are there, and the logo's place is empty.
- Like the words, it does not make an issued sheet show as changed, so issue the sheet again yourself if it matters.

## Add a job number, a client or a field of your own

Open {{ui:Title block fields}} in the {{ui:Model}} panel, under the model's {{ui:Name}}. Each row is a label and its value. The first three labels are {{ui:Job no.}}, {{ui:Client}} and {{ui:Location}}: type a value beside the ones you want, type over a label to change it, or use the empty row for one more, such as "Contract" or "Your ref.". A model has room for six fields.

Every general-arrangement, assembly and shop drawing of the model then prints them, for example "Job no.: 2417-A   Client: Sample Steel". A label without a value is not printed, and a value without a label is printed alone. With the title block in the corner they go under the sheet's title (on a shop drawing, at the foot of the block). With the block down the side they go under the model's name. The PDF, DWG and DXF files carry them all.

- The values are saved in the model, so each job keeps its own. Changing one is one undo step.
- The labels are kept in this browser and offered, empty, in your other models. Clear a label to drop it.
- The block stays the same size, so many or long fields are written smaller, on two lines or, at the very longest, cut short. Look at a sheet before you send the set.
- They do not make an issued sheet show as changed, so issue it again yourself if the new words matter. Like any change to the model, they give it a new model reference.
- The reinforcement drawings of concrete elements and the framing panel sheets do not carry them yet. The KISS and NC files take their job number from the model's name.

## Put the title block down the side

Under {{ui:Title block}} in [DetailCraft settings](topic:settings#drawings), choose {{ui:Down the right side}} for the layout of the U.S. National CAD Standard. The strip has, from the top: the project, the sheet's title, its status, its revisions, boxes to sign for who drew, checked and approved it, and the drawing number. The boxes for who checked and approved are always left blank for people to sign.

The status is the description of the sheet's last issue, for example "For approval" or "Issued for fabrication". A sheet never issued says so, and so does one that has changed since. Part drawings have no issues, so their strip has no status or revisions. Sheets less than 400 mm wide (such as A4) have no room for the strip and keep the block in the corner, and so do the drawings of concrete elements. The drawing has less width, so a long assembly may get a smaller scale, and sheets already issued show as changed.

## Lay out the title block yourself

An office with a title block of its own can have the same rows here. Under {{ui:Title block content}} in [DetailCraft settings](topic:settings#drawings), choose {{ui:Your own layout}}. It starts as a copy of the standard block, with a preview over it, so you change what you want and leave the rest.

1. Under {{ui:Layout of}}, choose general-arrangement and assembly drawings, or shop drawings. Each has a layout of its own, because a shop drawing names a part, its material and how many to make. The block in the corner and the block down the side each have their own too: you see the one for the place chosen under {{ui:Title block}}.
2. The rows go from the top down. Type a row's height in mm, move it with the arrows, take it out, or choose {{ui:Add a row}} and {{ui:Add a cell}}. A row has one to four cells.
3. For each cell choose what it holds: the drawing title, the number with its revision, the scale, the sheet number, the date, the model's name, your logo, office name and address, one of the model's [title block fields](#add-a-job-number-a-client-or-a-field-of-your-own) or all the others together, boxes to sign, the sheet's status, the revision table (down the side), words of your own, or nothing. Type how many parts of the row's width it takes: 2 and 1 make one cell twice as wide as the other, and so do 50 and 25.
4. {{ui:Joined to the cell above}} makes one tall cell of two or more. The cell above must have the same place and width in its row.
5. {{ui:Label}} prints the small name over the words, such as "Scale". In a row lower than 6.5 mm it stands before them.

Every general-arrangement, assembly and shop drawing then prints it, in the previews and in the PDF, DWG and DXF files. The logo is the exception: DWG and DXF files leave its cell without a picture. Good to know:

- The block takes exactly the room of the standard one, so no drawing moves or gets another scale for it. In the corner the rows have 38 mm together on general-arrangement and assembly drawings and 50 mm on shop drawings; down the side they have 180 mm, which every sheet with a strip has. Room you leave over goes to the revision table, else to a row with nothing in it, else it stays empty above the last row.
- Rows that are too high, or a joined cell with nothing to join, are not squeezed in: a message says what is wrong, and your drawings keep the rows from before until it is right. {{ui:Undo}} goes back one change at a time until you close Settings.
- If a layout leaves out what people look for, such as the drawing number with its revision or the scale, Settings says so. So it does for a field of the open model that is not printed. You can still use it.
- Long words are wrapped and written smaller, down to 1.5 mm. What still does not fit is cut short and ends in "…". Look at a sheet before you send the set.
- With the block in the corner, the revision table stays beside it. The line at the foot that names DetailCraft and the units is always there.
- A new layout does not make an issued sheet show as changed, as with your office's other words. Issue it again yourself if it matters.
- {{ui:Start again from the standard block}} puts the standard rows back, and {{ui:Standard}} under {{ui:Title block content}} prints the standard block again and keeps your rows for later.
- It is kept in this browser. Give it to a colleague with the [sheet set-up file](topic:settings#give-your-sheet-set-up-to-a-colleague).
- The reinforcement drawings of concrete elements and the framing panel sheets keep their own title block.

## Feet and inches

{{ui:Units on the drawings and lists}} in [DetailCraft settings](topic:settings#drawings) is {{ui:Millimeters}} to start. Choose {{ui:Feet and inches (to 1/16 in.)}} and every length on the part, assembly, plan, elevation, stair, anchor and field sheets is written to the nearest 1/16 in.: under a foot in inches (5 5/8"), from a foot in feet and inches (14'-9 3/16"). Weld sizes, hole diameters and plate sizes (PL3/8"x5 9/16") follow, and weights are in pounds. The material list, the cut list and the plate list, on screen and as CSV, follow the same choice.

The model stays in millimeters, and a DWG or DXF dimension keeps the measured value and carries the figure as its text. The phase report, the weld list, paint areas (m²), beam slopes (mm per m) and the NC, IFC and KISS files stay metric.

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
- Each sheet clouds only changes it shows. Plans and elevations draw no holes or copes, so they cloud a member that moved, was turned or resized, or whose mark changed. Assembly drawings and the anchor bolt plan also cloud new or moved holes and copes. Assembly drawings cloud a plate whose weld changed (kind, size, sides or groove), and site details one whose site weld changed; a sheet issued before DetailCraft compared welds does so from its next issue.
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
