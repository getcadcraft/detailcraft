---
title: Check for clashes
summary: Find members, plates, footings and bolts that reach into each other, grouped by assembly and cause, and apply the proposals that were tried and clear them.
section: tasks
order: 48
keywords: clash, clash check, collision, interference, overlap, intersect, hard clash, coordination, check model, bolts, no hole, nut, proposal, fix, cut back, crossing braces
---

Open the {{ui:Clashes}} tab under the view and choose {{ui:Check now}}. DetailCraft looks at every pair of parts in the phases shown: steel into steel, steel into a footing, and bolts. What it finds is put together by cause, the gravest first, and **assembly against assembly**. Like places are one line, with how many there are. Each line has:

- the two assemblies, by mark, and the parts of them that meet;
- **Overlap (mm)**: how far a point of one part is inside the other, up to the nearest face;
- **Near**: the grid intersection and level it is at, or its coordinates;
- {{ui:Show}}: selects both parts and brings the place to the middle of the view.

The tab's title shows how many clashes the last check found. The check does not run by itself: after you change the model the list says so, and {{ui:Check now}} runs it again.

## Causes and proposals

| Cause | Proposal |
|---|---|
| {{ui:End with no connection}} | Add the shear tab (at a column) or the gusset that is missing, or cut the member back until it is clear |
| {{ui:Braces that cross}} | Move one of them past the other |
| {{ui:Member into member}} | Add the missing connection, where that clears it |
| {{ui:Bolts}}, {{ui:Plates}}, {{ui:Square end of a sloped beam}}, {{ui:Steel in a footing}} | None: the tab says what to do by hand |

- A proposal is only shown after it was **tried on a copy**: the two assemblies are clear of each other there, and what was cut or moved meets nothing it did not meet before.
- {{ui:Apply}} makes it at every like place; {{ui:Apply these proposals}} makes all of a cause. The check then runs again and tells how many clashes there were and are. It is one undo step.
- A cut back of more than 300 mm is not proposed.
- Nothing is changed until you apply it, and a member with a connection, a plate or a hole at that end, or one welded to another member, is never cut or moved. For a member that a pipe rack or platform made, DetailCraft first asks whether to detach it ([Plant steel](topic:plant-steel)).
- A proposal clears the steel, no more. **Strength is not looked at.** An end that was cut back still needs its connection, and a new connection starts with sizes that are not a design. Have the engineer approve them.

## Bolts

A bolt is a clash when it goes through steel that has no hole for it, when its hole is smaller than the bolt, or when its head or nut is in the steel: an end plate's nuts against a plate between the column's flanges, for example. Bolts put in one by one, or read from an IFC file, are checked the same way: their nut is taken to sit where the steel around their holes ends. A bolt that stands out less than half its diameter past that steel is taken as threaded in, with no nut. Anchor rods are not checked. Room for the wrench is under [Constructability](topic:constructability).

## What is not a clash

- Parts that only touch: a plate against a flange, a base plate on its footing, two members end to end. **Tolerance (mm)** sets how far two parts may run into each other before it counts (1 mm to start; up to 50).
- Parts a connection joins: an end plate with its beam and with the column flange it is bolted to, the beam and the column of that joint, a base plate with its column, a splice's plates with both pieces, a brace with its gusset (a tube's slot is not cut in the model). The connection means them to meet.
- A base plate's shear lug in the footing under it (it sits in a grout pocket).
- A bolt in its own holes, anchor rods and rebar.
- Parts in hidden phases. See [Phases](topic:phases).

A brace or beam that runs into a column with no connection between them **is** a clash: that joint still needs a connection. The sample frame's brace shows this: it has no gusset. Select it and choose {{ui:Gusset}} ([Brace gussets](topic:brace-gussets)) and its clashes go.

## Good to know

- Footings are not checked against each other. Two in the same place are listed in {{ui:Problems}} ([Place footings](topic:footings-and-rebar#change-a-placed-footing)).
- Overlap measures depth into material, so a member run into a column's thin web or flange shows only a few millimeters even when it runs far in.
- Parts are checked as they are cut: copes, ends cut at an angle and the cut-back of a beam at its end plates are taken into account. Holes are not. A bent plate is checked as if it were flat: check it by eye.
- A curved (rolled) member is checked as if it were straight, on the line between its ends ([Curve a member](topic:place-members#curve-a-member-rolled)).
