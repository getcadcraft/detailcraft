---
title: What is not built yet
summary: What this early DetailCraft build cannot do, and what to do instead today.
section: trouble
order: 20
keywords: limits, limitations, missing, roadmap, not supported, coming, planned, workaround, todo
---

DetailCraft is an early build. This page lists what it does not do yet, so you can plan around it. Nothing here is a promise of a date.

## Modeling

| Not yet | Instead, today |
|---|---|
| Mirroring in a sloped plane; picking a rotation's line with the pointer; arrays along a path or in two directions at once | Mirror works in plan, rotate in plan or about a line you type; an array makes copies in a line or turning in plan ([Array a selection](topic:select-and-change#array-a-selection)): array the first row, then array the whole row ([Select by window, move, rotate, mirror, change many](topic:select-and-change)) |
| Points off the grid while clicking | Place on the grid, then type the end coordinates |
| Elevations along numbered grid lines; saved views; work planes | Use {{ui:3D}}, or {{ui:Add by grid}} |
| Holes drawn as real cuts in the 3D view | Holes show as dark plugs; they are real in every export |
| Rounded or angled copes, other cuts and fittings | Square copes on I-shapes only |
| Copes at an angle in plan, copes on angles and round tubes, other cuts and fittings | Copes on I-shapes, channels and rectangular tubes, level or cut at an angle in depth, square or with a radius at the inside corner ([Add holes and copes](topic:holes-and-copes#add-a-cope)) |
| With a saddle cut: the hole in the supporting tube, a bevel, an NC file, the fish-mouth shape in the IFC file, a round tube on a rectangular one | The saddle cut and its full-size template ([Ends cut plumb, at an angle or to sit on a tube](topic:end-cuts#saddle-cut-on-a-round-tube)) |
| Bent plates in the clash check; bending a plate with an outline of its own; folds along the length | Bend a rectangular plate across its width in {{ui:Properties}} ([Bend a plate](topic:plates-and-profiles#bend-a-plate)) |
| The phase report, the weld list, paint areas and the NC, IFC and KISS files in feet and inches; grids, levels and custom profiles typed in feet and inches | Drawings, the material list, the cut list and the plate list can be in feet and inches, with weights in pounds ([Feet and inches](topic:drawings#feet-and-inches)); the rest is in millimeters (25.4 per inch). Most other lengths can be typed in feet and inches ([Lengths in feet and inches](topic:select-and-change#lengths-in-feet-and-inches)) |
| Editing or removing a custom profile | Add a corrected profile under a new name |

## Stairs

| Not yet | Instead, today |
|---|---|
| Handrails, landings, toe plates, grating treads, spiral and dog-leg stairs | Straight flights only; see [Stairs](topic:stairs) |
| Stringer end cuts against the floors | Square-cut stringers; cut them in your shop software |

## Connections

DetailCraft builds eight connections: a brace gusset (see [Brace gussets](topic:brace-gussets)); a bolted splice between two pieces of one I-shape (see [Splices](topic:splices)); a miter between two I-shapes meeting at an angle, cut only or with bolted end plates (see [Miter joints](topic:mitres)); a flush or extended bolted end plate from a level, upright I-shape beam to an I-shape column flange or web; a shear tab from a beam (square, skewed or sloped) to a column flange or web; [clip angles](topic:clip-angles) from a square, level beam to a column flange or web; [flange plates](topic:flange-plates) with a shear tab, a moment connection from an upright I-shape beam square in plan to an I-shape column flange or web; and a column base plate with four anchor rods.

| Not yet | Instead, today |
|---|---|
| Skewed or sloped end plates | Use [shear tabs](topic:shear-tabs), which take skewed and sloped beams |
| Clip angles on a beam skewed to its support, or on a sloped beam that needs a cope; a seat on a sloped beam or on a girder's web | [Shear tabs](topic:shear-tabs) for a skew; detail the rest by hand |
| Splices between sections of different depth series; corner gussets welded to beam and column, chamfered gussets | Detail them in other software, or add plates and holes by hand as loose parts; see [Splices](topic:splices), [Brace gussets](topic:brace-gussets) |
| Chamfered or tapered base stiffeners; grout holes; the footing pocket for a shear lug | Rectangular stiffeners; see [Base plates](topic:base-plates) |
| Haunches other than under a [bolted end plate](topic:end-plates); welded miters with a butt weld; stiffeners at a miter in line with the other member's flanges | A [miter](topic:mitres) with end plates and web stiffeners, or a plain miter cut; add other plates by hand as loose parts |
| Connection design checks (strength) | Check connections with your engineer's calculations; DetailCraft only warns about edge distance and spacing |
| Slotted holes in end plates, base plates, splices and gussets | Round holes there. Shear tabs, [clip angles](topic:clip-angles), seats, [purlin cleats](topic:purlin-cleats) and a member's own holes can be slotted |

## Analysis

| Not yet | Instead, today |
|---|---|
| Design checks beyond steel I-shapes and tubes: angles, channels, welded shapes to the Eurocode or with stiffeners, unequal flanges or a depth that changes, slender parts in bending, slender tube walls, class 4 parts, torsion, connections; concrete: sway slenderness, torsion, seismic detailing, slabs and walls | The {{ui:Analysis}} tab checks steel I-shapes and tubes to AISC 360 or EN 1993-1-1 ([Check steel members to a design code](topic:design-checks)); the rest it leaves marked "not checked"; an engineer reviews it all |
| Buckling analysis, vibration | Second order is P-Delta only (elastic); no buckling analysis (modal, response spectrum, time history and pushover are in the Analysis tab) |
| Design checks that an engineer has reviewed | They are an aid until then: check two or three members by hand or in your engineer's own software before you rely on them |
| Floor, wind and snow loads made for you from areas | Put loads on members by hand, in kN/m or kN |
| Member offsets, eccentric joints, tension-only braces, plates and footings in the frame | Members are analyzed on their work lines; braces carry tension and compression |

## Rebar

| Not yet | Instead, today |
|---|---|
| Round columns, spirals, sloped or curved beams, slabs other than rectangles, walls that are not straight | Rectangular beams, columns, slabs and walls ([Detail reinforced concrete](topic:reinforced-concrete)) |
| Cover and spacing checks for bars placed by hand | Check them yourself; [bars placed by hand](topic:reinforced-concrete#bars-placed-by-hand-and-sets-along-a-path) are scheduled, lapped and exported |
| Cranked laps and couplers in the bars of concrete elements, couplers that place themselves at laps, laps in the curved bars of concrete elements (bars placed by hand take cranks and end fittings, and can be curved and lapped) | Laps staggered, at equal steps or at positions you type (or dragged along the bar of a beam, one bar or a whole layer; columns, slabs and walls keep one list per element), with zones kept free of laps ([Where the laps go](topic:reinforced-concrete#where-the-laps-go)) |
| Corner bars at openings, punching shear reinforcement, seismic detailing (ACI 318-19 chapter 18) | Trimmers each side of an opening; check the rest yourself |
| Reading a structural design program's own files | Export IFC from it: its IfcReinforcingBar come in as bars ([Bars from an IFC file](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Shape codes beyond straight, one bend and a U; ACI 315 types for straight and one-hook bars | The three shapes print as BS 8666 00, 11, 21 or ACI Type 2; see [Rebar reference](topic:rebar-reference) |
| Metric bars other than BS 4449 H8–H40 (e.g. CSA 10M–35M) | ASTM soft-metric names #10–#36, or BS bars |

## Drawings and exports

| Not yet | Instead, today |
|---|---|
| General-arrangement views on skewed grids | Plans and elevations on the straight grids ([General-arrangement and assembly drawings](topic:drawings)) |
| Weld symbols on single-part shop drawings; groove welds other than bevels | Assembly drawings carry fillet, CJP and PJP symbols (single or double bevel); the shop drawing gives the weld as text |
| Editing a drawing in the app beyond moving, hiding and adding dimensions ([Move or hide a dimension](topic:drawings#move-or-hide-a-dimension)) | Change the model and make the drawing again; mark up the PDF in a PDF app such as MarkupCraft |
| The model at full scale in model space with the sheets as layouts | Each sheet is a full-size DWG or DXF of the paper, with dimension objects ([General-arrangement and assembly drawings](topic:drawings#download)) |
| NC holes in round tubes, copes on angles and round tubes in NC files | Not written; see [NC file fields](topic:nc1-fields) |
| Markings in NC files beyond the part mark and the plates welded to an I-shape | Those two are written when you turn them on; see [Markings for the machine](topic:nc-export#markings-for-the-machine). Weld edge preparations on plates are written as the standard's angle and distance and as header text, and countersunk holes as plain holes with header text; see [Weld edge preparation](topic:weld-preparation) |
| Bolt holes, bolts, welds and footings in the USD export | They are in the IFC, NC and BOM outputs; see [Export the steel model as USD](topic:usd) |
| Bringing connections, footings, bent plates, slotted or rectangular holes and holes in round tubes in from an IFC file | {{ui:Import IFC}} brings in beams, columns, members, plates, grids, levels, round holes, copes, bolts and reinforcing bars, and its report lists what it left out |
| Custom report layouts | The three CSV files |
| Your logo in DWG and DXF files, your own title block on reinforcement drawings and framing panel sheets | [Your office's name, address and logo](topic:drawings#put-your-office-on-the-title-block), [fields of your own](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own), the block in the corner or down the side with [rows of your own](topic:drawings#lay-out-the-title-block-yourself), and a [sheet set-up file](topic:settings#give-your-sheet-set-up-to-a-colleague) for a colleague |

## Panels

| Not yet | Instead, today |
|---|---|
| Moving the reports at the bottom ({{ui:Problems}}, {{ui:Bill of materials}}, {{ui:Bending schedule}}) | Only the {{ui:Model}} and {{ui:Properties}} panels move. See [Arrange the panels](common:arrange-panels) |

## Working together and saving

| Not yet | Instead, today |
|---|---|
| Cloud saving and sync between computers | Save `.detailcraft` files and share them like any file. Cloud saving is not available yet |
| Other people's cursors and "is editing" labels in a TeamWork session; grids, levels and phases merged item by item | Edits still merge (grids, levels and phases go whole, the later change wins); see [Detail one structure together, live](topic:work-live) |
| Invite links to a TeamWork session over the internet | Join with a short code on the same network |

## Platforms

- DetailCraft is made for a desktop, laptop or tablet screen. It works on a phone too: the model keeps the screen and the panels and reports open as sheets from a bar at the bottom, but there is little room for the panels.
- Offline use needs DetailCraft saved for offline use first, with {{ui:Save for offline}} in the app bar; once it reads {{ui:Offline ready}}, everything in this build works with no connection. See [Working offline](common:offline).

If one of these gaps blocks your work, tell us through the [support page](https://getcadcraft.com/support); it helps us decide what to build next.
