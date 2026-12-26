---
title: Detail reinforced concrete beams, columns, slabs and walls
summary: Add concrete beams, columns, slabs and walls by grid, give them bars, stirrups and ties, check laps and anchorage against ACI 318-19 or EN 1992-1-1, and make shop drawings and bar-bending sheets.
section: tasks
order: 91
keywords: welded mesh, mesh sheets, wire mesh, fabric, reinforced concrete, rebar, reinforcement, beam, column, slab, wall, stirrups, ties, links, hooks, laps, lap splice, anchorage, development length, ld, ldh, lbd, cover, spacing, trimmers, openings, mats, bar marks, bending schedule, bar bending schedule, bbs, shop drawing, ACI 318, EN 1992, Eurocode 2, IfcReinforcingBar, IFC import
---

The {{ui:Concrete}} tab below the view details the bars of concrete beams, columns, slabs and walls. You give the sizes and the bars; DetailCraft places every bar, numbers it, checks the laps, the anchorage, the cover and the spacing against the clause they come from, and draws it.

:::warning
DetailCraft details the bars you give it. It does not design them. Every result is for checking by an engineer.
:::

## Open the Concrete tab

Choose the {{ui:Concrete}} tab below the view. In a ribbon layout, {{ui:Concrete}} is in the {{ui:Modeling}} tab beside {{ui:Footing}}. With the drafting style's command line, type {{cmd:CONCRETE}}.

## Add an element by grid

Concrete elements are placed on the model's grid lines and levels, so set those up first (left panel).

1. In {{ui:Add by grid}}, choose the {{ui:Element}}: {{ui:Concrete beam}}, {{ui:Concrete column}}, {{ui:Slab}} or {{ui:Wall}}.
2. Pick the grid lines and levels:
   - a beam runs from one grid intersection to another, its top at the level;
   - a column stands at an intersection, from one level to another;
   - a slab fills the rectangle between two numbered and two lettered grid lines, its top at the level;
   - a wall runs along its center line from one intersection to another, from one level to another.
3. Give the size and choose {{ui:Add}}. The element is selected and its fields open in the {{ui:Properties}} panel.

Each element starts with bars that are starting values, not design: change them to the engineer's.

## Change the bars

Select the element (in the view, or its name in the {{ui:Concrete}} tab). The {{ui:Properties}} panel shows:

| Element | What you set |
|---|---|
| Beam | Width, depth, clear cover; top and bottom bars (size, number, straight or 90° hook at the ends); side bars; stirrups (size, 135° or 90° hooks, the first one's distance from the support face, the end zone length and spacing, the spacing between); support lengths; lap lengths |
| Column | Width, depth across, rotation, cover; longitudinal bars on each face; ties as for stirrups; cross-ties (none, where the code needs them, or chosen by hand); what the bars do at the top (lap with the column above, hook into the floor, or stop) |
| Slab | Thickness, size, top, covers; bottom mat and top mat each way (size and spacing) or welded mesh sheets in either layer; U-bars round the edges; trimmer bars; openings |
| Wall | Thickness, cover, one or two layers, horizontal and vertical bars (or welded mesh sheets on the near or far face), U-bars at the ends, vertical bars lapped above or not, trimmer bars, openings |

Each change is one undo step. A change that cannot be built is refused and the status bar says why, for example "The opening does not fit inside the element with its cover."

Stirrups and ties are closed, with both hooks at one corner; the closer spacing covers at least the end zone length you type. A beam's bars run into a concrete column at its ends to the column's far face less cover; where no column is there, give the {{ui:Support length at the start (mm)}} and at the end.

### Set out by a rule

Beside each spacing field, **Set out by** says how the bars are placed over the width (or, for stirrups and ties, over an end zone or the middle):

- **Largest spacing**: the fewest bars with the spacing no more than the number you type. This is how bars were always placed, so files saved before this open unchanged.
- **Fixed number**: that many bars, evenly from the first to the last. A mat needs at least two; a zone may have one.
- **Number at a spacing**: that many bars at the typed spacing from the start. If they do not fit, the form says how many do and the typed spacing is used meanwhile.
- **Smallest clear gap**: the most bars that fit with at least that gap between them (the bar's diameter is taken into account). If not even two bars fit, the typed spacing is used and a message says so.

The line **Result** shows the count and the true spacing, for example "7 bars at 183 mm". When the slab or beam changes size, the count follows the rule. The clear-spacing and maximum-spacing checks run on the true spacing, and the schedule shows the weight of each mark. The rule is saved in the file only when it is not the usual largest spacing. Placing bars by hand in 3D or along a 3D path is not built yet.

**Beam main bars.** A beam's top and bottom bars have {{ui:Set out by}} beside the number: **Number typed** (as before) or **Smallest clear gap**. With the gap, the count is the most bars that fit across the width inside the cover and stirrups, the bar diameter counted, and **Result** shows for example "5 bars at 61 mm". Make the beam wider and the count rises; the clear-spacing check, the lap length and the schedule weight all use that count and the true spacing. If not even two bars fit, the typed number is used and a message says so. The rule is saved only when you choose it; older files open as they were. Fixed number and number at a spacing are not offered for beam main bars (the number field is that already).

## Laps and anchorage

Bars longer than the {{ui:Stock bar length (mm)}} (12000 to start with) are cut into pieces, lapped. {{ui:Laps of the bar groups}} below the element's properties sets where the laps go (see "Where the laps go"). The table {{ui:Laps and anchorage}} lists every lap and every anchorage: what is needed, with the clause and its terms, and what the detail has.

- A lap length of 0 means "as needed": the length the code gives, rounded up to 25 mm.
- A wall's horizontal bars are lapped as top-cast bars (ACI 318-19 ψt = 1.3, EN 1992-1-1 poor bond), for they have more than 300 mm of fresh concrete under them.
- In a beam, a lapped piece lies against the other toward the middle of the depth, so it does not run into the next bar or the stirrup.
- Type your own lap length to use it instead. If it is shorter than needed, it is a problem (see below), and it is marked * in the table.
- Anchorage is measured from the support face to the bar's end inside the support. A beam with no known support says so instead of checking it.
- A column standing on a footing laps with the footing's starter bars, and on another column with that column's bars: their lap is checked too.

### Where the laps go

{{ui:Laps on a group of bars}} offers three patterns. They apply to a beam's top and bottom bars, a column's bars, and the bars of a slab or wall.

- {{ui:At equal steps}}: every bar of the group laps at the same sections, spread evenly along the run (how it was before).
- {{ui:Staggered}}: every other bar laps further along, 1.3 lap lengths from its neighbor, so no more than half the bars lap at one section. The lap length is worked out for that share. In EN 1992-1-1 that is ρ1 and α6 of 8.7.3 (half the bars: α6 = 1.41 instead of 1.5). In ACI 318-19 the share does not change the length: the class set in Settings stays, and Class A is yours to choose only when at most half the bars lap and the steel provided is at least twice what is needed (DetailCraft does not know the steel needed). The schedule then lists the two cut lengths with a mark each, and the weight counts every lap.
- {{ui:At positions}}: type the places of the lap centers, in millimeters along the member from its start (a beam from its start, a column from its base, a slab or wall along the bar from the edge). Every bar laps there. You can also drag a lap: see below. A place outside the bars or closer than one lap to another is not used and is listed under the checks; if the pieces are still longer than the stock length, that is listed too.

**Drag a lap in the view.** Select a beam; each lap shows a grip (an orange ball on the bar). Press it and drag along the bar: the lap keeps its length and moves with the pointer, in 5 mm steps. It stops, and the status line says why, at a zone with no laps (for that layer), at the end of the bar, or one lap length from the next lap. On release the lap plan changes to {{ui:At positions}} with the new place typed in the list, in one undo step. The list holds the places of the laps of that layer and applies to every bar of the beam, so dragging one lap of a staggered group makes all the bars lap at those places. Beams only; columns, slabs and walls are changed by typing the places. The grip needs a view that is not looking straight along the bar.

{{ui:Mark a zone with no laps}} adds a zone (from, to, and the bars it covers: all, top or bottom), for the middle of a beam's bottom bars or the ends of a column. Laps keep out of it: a lap that touches a zone moves to the nearest place, in 25 mm steps, where every piece is still within the stock length. A lap that cannot is listed under the checks with its place, and stays where it was. A zone can bring the laps of two neighbors closer than the stagger distance.

{{ui:Lapped bars are drawn}} chooses {{ui:Side by side}} (the lapped piece sits one bar diameter beside the other), {{ui:One line, a tick at each end of the lap}} or {{ui:One line, a lap mark}}. This also sets where the bars sit in the 3-D view and the IFC file, and the marks are drawn in the view and on the shop drawing; cut lengths and weights do not change.

Not covered: bars cranked into a lap, mechanical couplers and welded splices, laps in bars that follow a curve or a free shape.

**ACI 318-19** (SI): straight bars in tension 25.4.2.3 (the table, with ψt, ψe, ψg, λ), standard hooks 25.4.3.1 (ψr 1.6 and ψo 1.25 taken unless known otherwise), bars in compression 25.4.9.2, tension laps 25.5.2.1 (Class B, or Class A in the settings), compression laps 25.5.5.1 (over fy 550 MPa, not less than the tension lap).

**EN 1992-1-1**: anchorage 8.4.4 with fbd from 8.4.2 (good or poor bond), laps 8.7.3 with α6 for every bar lapped at one section. γc, γs and αct start at the recommended values; set your national annex's.

## The checks

Every check that fails is in the shell's Problems panel (source {{ui:Reinforcement checks}}), and in the element's {{ui:Checks}} list:

| Check | ACI 318-19 | EN 1992-1-1 |
|---|---|---|
| Cover | Table 20.5.1.3.1, by exposure | Bond minimum, Table 4.2 (durability cover is yours to give) |
| Clear spacing of bars | 25.2.1 (beams, slabs, walls), 25.2.3 (columns) | 8.2 (2) |
| Stirrup spacing | 9.7.6.2.2 | 9.2.2 (6) |
| Beam minimum steel | 9.6.1.2 | 9.2.1.1 (1) |
| Beam side bars over 900 mm deep | 9.7.2.3 | not checked |
| Column steel ratio, number of bars | 10.6.1.1, 10.7.3.1 | 9.5.2 |
| Ties: spacing, size, cross-ties | 25.7.2.1, 25.7.2.2, 25.7.2.3 | 9.5.3 (1), (3), (4), (6) |
| Slab spacing, minimum steel | 7.7.2.3, 24.4.3.2 | 9.3.1.1 |
| Wall spacing, minimum steel, two layers | 11.7.2.1, 11.7.3.1, 11.6.1, 11.7.2.3 | 9.6.2, 9.6.3 |
| Laps, anchorage | as above | as above |

The aggregate size is not known, so the clear spacing is checked without it.

## Openings, trimmers and edge bars

Choose {{ui:Add an opening}} under a selected slab or wall and set where it is and its size. Bars it crosses stop at cover from its edge. Trimmer bars are added each side, in the same layer, carrying half the area of the bars cut, one anchorage length past the opening. That is DetailCraft's starting rule, not a code clause: change the {{ui:Trimmer bars}} to the engineer's. Corner bars are not added. When the edge of the slab or wall leaves no room for a trimmer, or cuts its length past the opening, the checks say so.

U-bars round a slab's free edges and at a wall's ends have legs one lap length long. At a wall's ends they stand at the spacing of the horizontal bars they close.

## Mesh sheets

A slab's bottom or top layer, and a wall's near or far face, can hold welded mesh sheets instead of bars. Under the selected element, choose {{ui:Mesh}} in {{ui:Reinforcement}} for the layer. The layer's bars are not made while the mesh is there; choose {{ui:Bars}} again and they come back.

Type the sheet: the diameter and pitch of the wires along its length and across it, its length and width, how far each set of wires sticks out past the last wire of the other set, and which wires lie nearest the face. The values start as plain examples (8 mm wires at 200 mm both ways, a sheet 4800 by 2400 mm, laps of 250 mm). Set them to the sheet and the laps your engineer chose: DetailCraft has no table of standard sheets and applies no code rule for the lap, so what you type is what is laid. {{ui:Save as}} keeps a sheet type with the structure for the next layer; {{ui:Delete}} takes it away.

The sheets are laid from the {{ui:Start corner}} in rows, each lapped over the last by the lap along the length and across. They are cut at the concrete's edge less the cover. An opening inside a sheet is cut out of it and the sheet stays in one piece; one right across a sheet leaves two pieces, and a piece narrower than one wire pitch is left out (the tab says how many). {{ui:Every second row starts with a half sheet}} staggers the joints; {{ui:Shift of all sheets}} moves every sheet, and the edges are cut again. The outer wire's centre lies the cover plus half its diameter from the face, and the inner wire sits against it.

The plan under the form shows each sheet's outline, a diagonal and its mark: M1 for a full sheet, M1a, M1b for the cut sizes. Click a sheet to {{ui:Move}} it by a typed distance or {{ui:Take out}}; {{ui:Put back}} brings a sheet taken out back. Each change is one undo step. The 3D view draws every wire as a thin line, or only each sheet's outline above 500 sheets.

{{ui:Mesh sheets to order}} lists the full sheets and the cut pieces by size with the number, the area laid, the area bought (each piece comes from one whole sheet; offcuts are not reused) and the weight of the wires laid at 7,850 kg/m³. {{ui:Mesh list as CSV}} or {{ui:Output}} › {{ui:More}} › {{ui:Mesh list (CSV)}} saves it as a spreadsheet file. The slab's or wall's shop drawing shows the sheets with their marks, the laps dimensioned once along and once across, and the cover. The bending schedule does not list mesh.

The cover check reads the mesh at its face and at the edges and names the layer. The spacing and lap checks of the design code are not applied to mesh: the laps are as typed. Not covered: slabs that are not rectangles, sloped slabs, bent mesh and cages, mesh in beams, columns and footings, mesh in the IFC export (the sheets are left out of it).

## Bar marks and the bending schedule

Identical bars share one mark: footings keep F marks (5F1), beams get B, columns C, slabs S and walls W (7B1, 8C1, 4S2). The {{ui:Bending schedule}} tab and its CSV now list every bar of the structure, footings first. {{ui:Output}} › {{ui:More}} › {{ui:Bending}} downloads it.

## Shop drawings

Choose {{ui:Output}} › {{ui:More}} › {{ui:Reinforcement drawings}}, {{ui:Reinforcement drawings}} in the {{ui:Concrete}} tab, or {{ui:Shop drawing}} beside one element. Each element gets a sheet with an elevation (a plan for a slab) showing every bar and its mark, the stirrup or tie zones and the laps dimensioned, and a section at the middle; then bar-bending sheets list every mark with a sketch of its shape, its dimensions, the number, the cut length and the weight.

The sheets are made from the model each time, and again after every change while the window is open: the title block carries the model ref. Save {{ui:This sheet as PDF}} or {{ui:All sheets as PDF}}.

## Bars from an IFC file

{{ui:File}} › {{ui:Import IFC}} now reads IfcReinforcingBar: the swept disk along its center line comes back as straight legs and bends, with its diameter, its mark and the element that holds it. The bars are kept as they were read (they are not turned into a beam's or a slab's rules), shown in the view, listed in the bending schedule and written out again with the IFC export. The import report says how many bars were read, of which sizes, in how many elements, and what was left out and why. Bars whose legs are equal but whose bends are not get different marks, and the schedule gives the angle of each bend of a bar with no standard shape (a minus sign: it bends back the other way).

A beam, column, slab or wall of that file that holds bars or whose material is concrete is not taken for steel; the report says so. DetailCraft's own IFC export carries each concrete element's definition, so it comes back as itself, and its bars are made again from it.

:::note
Reading a structural design program's own files (not IFC) is not built: export IFC from it.
:::

## The IFC export

Concrete beams, columns, slabs (with openings) and walls go out as IfcBeam, IfcColumn, IfcSlab and IfcWall, each with its bars as IfcReinforcingBar (main bars, ligatures for stirrups and ties, edge bars) aggregated to it, each bar a swept disk along its center line with true arcs at the bends, its mark and its cut length.
