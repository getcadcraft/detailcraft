---
title: Single bolts and welds, placed freely
summary: Put one bolt, anchor rod or spot weld exactly where you want it, by a click or by typing its coordinates, without a connection.
section: tasks
order: 52
keywords: bolt, anchor rod, weld, spot weld, single bolt, single weld, free, place, coordinates, loose bolt, plate, ifc
---

Most bolts and welds come from a connection. When you need one more bolt, an anchor rod, or a spot weld that no connection makes, place it yourself.

## Place a bolt

1. In the {{ui:Place}} group, open {{ui:More}} and choose {{ui:Single bolt}}.
2. In the {{ui:Properties}} panel set the {{ui:Kind}} ({{ui:Bolt}} or {{ui:Anchor rod}}), {{ui:Diameter}}, {{ui:Length}} and {{ui:Grade}}.
3. Choose the plane to pick on ({{ui:Draw on}}: a level, or a lettered or numbered grid line). The view turns to match. A click near a grid intersection takes it exactly; elsewhere the point is rounded to the pick step.
4. Click where the head goes. The bolt runs along the plane's normal. Tick {{ui:Point the other way}} to run it against the normal.

## Type the coordinates

Under {{ui:Bolts by coordinates}}, write one bolt per line: `x, y, z`, or `x, y, z, ax, ay, az` when you also say the direction. Choose {{ui:Add}}. Millimeters, in the model's coordinates. A line that is not a point places nothing and the status line says which.

## Place a spot weld

1. Choose {{ui:Single weld}} in the same {{ui:More}} menu.
2. Click on a plate in the view, or type `x, y, z` lines. The weld goes onto the face of the nearest plate within {{ui:Find a plate within}}. Away from every plate, nothing is welded and the status line says so.
3. Give a {{ui:Spot diameter}} if you want one recorded.

A spot weld placed here is the same record the {{ui:Welds}} tab reads from a CSV file, so it appears in that list and in the weld export.

## Take one away

The list at the end of the panel shows every loose bolt or spot weld; the x beside one removes it. Every placement and removal is one undo step.

## What to know

- A bolt placed through a plate, and a spot weld on a plate, move and turn with that plate. Placed away from a plate, they stay where they are.
- Bolts count in the bolt list, show in 3D and go into the IFC file.

## A fillet weld along a plate edge

Select a plate, open the edge welds section of {{ui:Properties}}, pick the edge, type where the weld starts, its length and its size, and add it. It is drawn in 3D, listed in the {{ui:Welds}} tab, drawn with its weld symbol and a note on the assembly drawing, and written to the IFC file as a welded fastener. Where pieces with one mark carry different edge welds, the drawing says so: check the weld list.
