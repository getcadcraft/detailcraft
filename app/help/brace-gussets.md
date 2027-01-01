---
title: Brace gussets
summary: Connect a brace end to a column or beam with a gusset plate: angles and flat bars bolted, tubes slotted and welded, or bolted through a plate in their end.
section: tasks
order: 34
keywords: gusset, gusset plate, brace, bracing, vertical bracing, angle brace, flat bar, strap, hss brace, knife plate, slotted tube, connect
---

A brace gusset is a plate shop-welded to the column (or beam) the brace lands on, in the plane of the brace. DetailCraft cuts the brace back clear of everything at the joint, places and sizes the gusset, and joins the brace to it: an **angle** or a **flat bar** with one line of bolts, a **tube** (square, rectangular or round HSS) slotted over the gusset and welded, or with a plate in its end that is bolted to the gusset.

## Where it works

- The brace's end lies on the line of a column or a beam (within 1 mm), and the brace is not nearly parallel to that line. A column is the support where there is one; otherwise the beam.
- The gusset lies in the plane of the brace and the support's line. An **angle** must have one leg in that plane, and a **flat bar** its face: turn the brace (its {{ui:Rotation (°)}}) until it does. With the angle's legs at 45° to the plane, DetailCraft says so and builds nothing.
- I-shapes and channels as braces are not connected.

## Add gussets

1. Select one or more braces.
2. Choose {{ui:Gusset}} in the {{ui:Connect}} group's {{ui:More}} menu.
3. Every end of the selected braces that lands on a column or beam and has no gusset gets one.

Select a gusset (click the plate) to change its settings. {{ui:Apply to similar (n)}} copies it to every free brace end with the same brace and support profiles.

## What DetailCraft works out

- **Cut back.** The brace is shortened at that end until its corners clear, by {{ui:Brace clearance}} (25), every member at the joint (beside it, or past its end when the member ends there) and a base plate under the column.
- **Bolts (angles, flats).** {{ui:Bolts}} (3) in one line along the brace, the first {{ui:Bolt end distance}} (40) from the cut end, at {{ui:Bolt pitch}} (75). On an angle they go through the leg in the gusset's plane, {{ui:Bolt gauge}} from the heel (0 = the middle of the leg); on a flat bar on its center line (or off it by the gauge). Bolt grip = the leg or flat + the gusset.
- **The gusset.** A rectangle: from the support's face out past the last bolt by the end distance, and along the support as far as the bolts need. It sits against the back of the angle's leg (or the flat's face). For a tube it runs through the tube's middle, under {{ui:Tube lap on the gusset}} (200) of the tube, with room for the welds.
- **Joints.** At a column base the gusset is carried down onto the base plate. Where a beam crosses the joint (a brace up into a beam-column corner), the gusset stays under or over the beam. If that leaves the bolts or the lap without their end distance, DetailCraft warns.
- **Welds.** The gusset to its support, both sides. A tube to the gusset, four lines along the lap.

## A tube bolted to its gusset

Select the gusset and set {{ui:Tube's end}} to {{ui:A plate in the tube, bolted to the gusset}}. No weld is then left for the site:

- **The plate** is slotted into the tube's end in the shop, as deep as {{ui:Tube lap on the gusset}} (200), and welded there with {{ui:Plate in the tube: fillet weld}} (6). It passes through both walls: at {{ui:Plate in the tube: width}} 0 it is as wide as its bolts need, and at least the tube and its welds.
- **The bolts.** {{ui:Bolts}} (3) rows along the brace at {{ui:Bolt pitch}}, {{ui:Bolts across the brace}} (2) in each, and {{ui:Last bolts to the tube's end}} (50) from the last row to the tube.
- **The gusset** lies beside the plate, on either {{ui:Side of the gusset}}. Its corner is cut square to the brace, so it stops short of the tube.
- **The brace** is cut back until the plate clears everything at the joint. The plate belongs to the brace's assembly, and the brace's assembly drawing says how to slot the tube.

### On a gusset that is already there

For a gusset drawn as a plate, one that came with an imported model, or one that two braces share: select the tubes and that one plate, then choose {{ui:Gusset}}. Each tube's nearer end is bolted to it. The plate is only drilled, and the tube keeps its length, so end it where the plate stops.

The tube has to run beside the plate, with a wall square to it: with two 12 mm plates its axis is 12 mm from the middle of the gusset's thickness. DetailCraft says the distance when it is another one, and warns when a bolt is too near the plate's edge or the plate runs into the tube.

## Good to know

- The gusset belongs to the support's assembly (shop-welded). The brace ships with its holes drilled, and goes to its own NC file.
- A tube's slot is not cut in the model; the [clash check](topic:clash-check) leaves the brace and its gusset alone.
- The gusset is not welded to a beam it touches, and corner gussets welded to both beam and column, chamfered corners and the work-point layout of a Uniform Force Method connection are not made yet.
- A file with a bolted tube opens in an older version of DetailCraft as a tube slotted over its gusset and welded; one bolted to a plate that was already there is not made in it.
- DetailCraft does not design the gusset or the bolts; the warnings are spacing and fit. An angle or flat bar bolted to its gusset, or a tube slotted over it, has a separate [check to EN 1993-1-8](topic:connection-checks).
