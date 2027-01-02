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
| Points off the grid while you click a member or a footing into place | Place on the grid, then type the coordinates. The corners of a [drawn plate](topic:shaped-plates), and [single bolts and spot welds](topic:single-bolts-and-welds), can be clicked off the grid |
| In the view: elevations along numbered grid lines, saved views, work planes | Use {{ui:3D}}, or {{ui:Add by grid}}. The [drawings](topic:drawings) have elevations along numbered grid lines too |
| Holes drawn as real cuts in the 3D view | Holes show as dark plugs; they are real holes in the shop drawings, the NC files and the IFC export |
| Curved members in the clash check, the analysis and the IFC and USD files; connections that follow the arc | Roll a member in {{ui:Properties}}: it is drawn on its arc and made from its developed length ([Curve a member](topic:place-members#curve-a-member-rolled)); check its connections by hand |
| Copes at an angle in plan, copes on angles and round tubes, other cuts and fittings | Copes on I-shapes, channels and rectangular tubes, level or cut at an angle in depth, square or with a radius at the inside corner ([Add holes and copes](topic:holes-and-copes#add-a-cope)) |
| With a saddle cut: the hole in the supporting tube, a bevel, an NC file, the fish-mouth shape in the IFC file, a round tube on a rectangular one | The saddle cut and its full-size template ([Ends cut plumb, at an angle or to sit on a tube](topic:end-cuts#saddle-cut-on-a-round-tube)) |
| Bent plates in the clash check; bending a plate with an outline of its own; folds along the length | Bend a rectangular plate across its width in {{ui:Properties}} ([Bend a plate](topic:plates-and-profiles#bend-a-plate)) |
| The phase report, the weld list, paint areas and the NC, IFC and KISS files in feet and inches; grids, levels and custom profiles typed in feet and inches | Drawings, the material list, the cut list and the plate list can be in feet and inches, with weights in pounds ([Feet and inches](topic:drawings#feet-and-inches)); the rest is in millimeters (25.4 per inch). Most other lengths can be typed in feet and inches ([Lengths in feet and inches](topic:select-and-change#lengths-in-feet-and-inches)) |

## Stairs

| Not yet | Instead, today |
|---|---|
| Spiral and dog-leg stairs, toe plates on a stair | The [steel stair generator](topic:steel-stair) makes straight stairs with landings, handrails and chequer plate, folded or grating treads; the plain [stair](topic:stairs) is one flight with plate treads |
| Stringer ends cut to the floors: on the plain stair, and in an NC file | The [steel stair generator](topic:steel-stair) cuts them, level at the foot and plumb at the top, and its shop drawing shows the cut. The plain stair's stringers are square; cut them in your shop software |

## Connections

DetailCraft builds nine connections: a brace gusset (see [Brace gussets](topic:brace-gussets)); a bolted splice between two pieces of one I-shape, or of two sizes of one depth series (see [Splices](topic:splices)); a miter between two I-shapes meeting at an angle, cut only or with bolted end plates (see [Miter joints](topic:mitres)); a flush or extended bolted end plate from a level, upright I-shape beam, square or at an angle in plan, to an I-shape column flange or web; a shear tab from a beam (square, skewed or sloped) to a column flange or web, or to the web of another beam; [clip angles](topic:clip-angles) from a square, level beam to a column flange or web, or to the web of another beam; [flange plates](topic:flange-plates) with a shear tab, a moment connection from an upright I-shape beam square in plan to an I-shape column flange or web; a [purlin cleat](topic:purlin-cleats) that holds a tube or channel purlin on the beam it crosses; and a column base plate with four anchor rods.

| Not yet | Instead, today |
|---|---|
| End plates on a beam that slopes | Use [shear tabs](topic:shear-tabs), which take sloped beams. A level beam that meets the column at an angle in plan can have an [end plate](topic:end-plates) |
| Clip angles on a beam skewed to its support, or on a sloped beam that needs a cope; a seat on a sloped beam or on a girder's web | [Shear tabs](topic:shear-tabs) for a skew; detail the rest by hand |
| Splices between sections of different depth series; corner gussets welded to beam and column, chamfered gussets | Detail them in other software, or add plates and holes by hand as loose parts; see [Splices](topic:splices), [Brace gussets](topic:brace-gussets) |
| Chamfered or tapered base stiffeners; grout holes; the footing pocket for a shear lug | Rectangular stiffeners; see [Base plates](topic:base-plates) |
| Haunches other than under a [bolted end plate](topic:end-plates); welded miters with a butt weld; stiffeners at a miter in line with the other member's flanges | A [miter](topic:mitres) with end plates and web stiffeners, or a plain miter cut; add other plates by hand as loose parts |
| A strength check of connections to AISC 360; to EN 1993-1-8, of end plates that carry moment, clip angles, flange plates, purlin cleats, splices, miters, a tube bolted to its gusset, a shear tab with slotted holes or on another beam, and the effect of a beam at an angle or on a slope | Check those with your engineer's calculations; DetailCraft warns about their edge distances and spacing. Shear tabs, end plates in shear, base plates, and gussets with a bolted angle or flat bar or with a tube slotted over them, have a [check to EN 1993-1-8](topic:connection-checks), which takes every beam as square and level; the weld all round a member where it meets another has [its own check](topic:weld-checks) to either code; an engineer reviews it all |
| Slotted holes in end plates, base plates, splices and gussets | Round holes there. Shear tabs, [clip angles](topic:clip-angles), seats, [purlin cleats](topic:purlin-cleats) and a member's own holes can be slotted |

## Analysis

| Not yet | Instead, today |
|---|---|
| Design checks beyond steel I-shapes and tubes: angles, channels, welded shapes to the Eurocode or with stiffeners, unequal flanges or a depth that changes, slender parts in bending, slender tube walls, class 4 parts, torsion; concrete: sway slenderness, torsion, seismic detailing, slabs and walls | The {{ui:Analysis}} tab checks steel I-shapes and tubes to AISC 360 or EN 1993-1-1 ([Check steel members to a design code](topic:design-checks)); the rest it leaves marked "not checked"; an engineer reviews it all |
| Buckling analysis; a check of floor vibration from walking or machines | Second order is P-Delta only (elastic). Natural frequencies, response spectrum, time history and pushover are in the {{ui:Analysis}} tab ([Analyze the frame](topic:frame-analysis)) |
| Design checks that an engineer has reviewed | They are an aid until then: check two or three members by hand or in your engineer's own software before you rely on them |
| Floor and snow loads made for you from areas; wind on roofs and cladding, and on a flexible building | Put those loads on members by hand, in kN/m or kN. The {{ui:Analysis}} tab makes the wind forces on the floors of an enclosed, rigid building to ASCE 7 ([Wind, seismic site and ASCE 7 combinations](topic:wind-seismic-combinations)) |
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
| Checks of reinforcement to CSA A23.3; Canadian bars 45M and 55M | [Canadian bars 10M–35M](topic:rebar-reference#canadian-metric-bars-csa-g30-18), checked to ACI 318-19 or EN 1992-1-1; check CSA A23.3 yourself |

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
| A title block laid out by your office, your logo in DWG and DXF files | [Your office's name, address and logo](topic:drawings#put-your-office-on-the-title-block), [fields of your own](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own), the block in the corner or down the side, and a [sheet set-up file](topic:settings#give-your-sheet-set-up-to-a-colleague) for a colleague |

## Panels

| Not yet | Instead, today |
|---|---|
| Moving the reports at the bottom ({{ui:Problems}}, {{ui:Bill of materials}}, {{ui:Bending schedule}}) | Only the {{ui:Model}} and {{ui:Properties}} panels move. See [Arrange the panels](common:arrange-panels) |

## Working together and saving

| Not yet | Instead, today |
|---|---|
| Cloud saving and sync between computers | Save `.detailcraft` files and share them like any file. Cloud saving is not available yet |
| Grids, levels and phases merged item by item in a TeamWork session | They go whole, the later change wins; other edits merge, and you see where the others point and what they have selected. See [Detail one structure together, live](topic:work-live) |
| Invite links to a TeamWork session over the internet | Join with a short code on the same network |

## Platforms

- DetailCraft is made for a desktop, laptop or tablet screen. It works on a phone too: the model keeps the screen and the panels and reports open as sheets from a bar at the bottom, but there is little room for the panels.
- Offline use needs DetailCraft saved for offline use first, with {{ui:Save for offline}} in the app bar; once it reads {{ui:Offline ready}}, everything in this build works with no connection. See [Working offline](common:offline).

If one of these gaps blocks your work, tell us through the [support page](https://getcadcraft.com/support); it helps us decide what to build next.
