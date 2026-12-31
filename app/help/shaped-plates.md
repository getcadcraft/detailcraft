---
title: Plates of any shape
summary: Draw a plate by its outline, with arcs, holes and cutouts, change its corners afterwards, and send it to the shop.
section: tasks
order: 51
keywords: plate, outline, shape, shaped plate, polygon, trapezoid, gusset, arc, radius, cutout, corner, points, plate by outline, dxf, cutting file, nc
---

A plate can be any closed outline: straight edges and arcs, round holes, and cutouts. Its weight is taken from the true shape, and two plates get the same part mark only when they are the same piece.

## Draw a plate

1. In the {{ui:Place}} group, open {{ui:More}} and choose {{ui:Plate by outline}}.
2. In the {{ui:Properties}} panel set {{ui:Thickness (mm)}} and {{ui:Material}}.
3. Choose what to {{ui:Draw on}}: flat on a level, or upright on a grid line. The view turns to match, and the plate's thickness is centered on that plane.
4. Click the corners in the view. A click near a grid intersection takes it exactly; elsewhere the point is rounded to the {{ui:Pick step (mm)}}. {{key:Backspace}} takes the last point off.
5. Click the first point again, press {{key:Enter}}, or choose {{ui:Make the plate}}.

## Type the corners instead

Under {{ui:Type points}}, write one point per line (or separate them with semicolons), then choose {{ui:Add points}} and {{ui:Make the plate}}.

- `0, 0` is a point on the chosen plane, in model millimeters.
- `@1000, 0` counts from the point before.
- A third number is the radius of an arc from that point to the next: positive bulges outward, negative inward. An arc turns at most half a circle.

A web 1000 mm long that grows from 100 to 200 mm deep is `0, 0; 1000, 0; 1000, 200; 0, 100`.

## Change the corners

Select the plate. Under {{ui:Outline points}} each corner has its {{ui:X}}, {{ui:Y}} and {{ui:Radius}}, measured from the lower left corner of the plate's box; the numbers are also shown on the plate in the view. Type a new value to move a corner, use the plus button to add a point after one, and the cross to remove one. Each change is one undo step. An ordinary rectangular plate has the same list, so you can start from it.

Holes are added under {{ui:Holes}} as on any plate: x from the plate's start, y from its center line.

## Weld plates into one assembly

Select the parts ({{key:Shift}}+click), set {{ui:Fillet weld (mm)}} and choose {{ui:Weld into one assembly}}. The heaviest part leads: the assembly has one mark and one assembly drawing. {{ui:Take the assembly apart}} undoes it. For a welded I-beam with a sloping web, use [Tapered beam](topic:tapered-beam).

## To the shop

- {{ui:Shop drawing}}: the true shape with its corners numbered, dimensions, a point table with radii, and the hole positions.
- {{ui:NC files}}: the DSTV file carries the true contour, arcs by their radius, and cutouts as inner contours.
- {{ui:Output}} › {{ui:More}} › {{ui:Cutting files (DXF)}}: one DXF per plate mark at full size, millimeters, with layers OUTLINE, CUTOUTS and HOLES (and PREP for a beveled edge) and nothing else.
- The {{ui:Cut list}} tab lists the plates under {{ui:Plates to cut}}. {{ui:Plate sheets}}, below it, lays the blank of each plate (the rectangle it fits in) on a sheet, not its true shape.

Check NC and DXF files in your cutting program before you cut.

## From IFC

{{ui:Import IFC}} brings in an IfcPlate with any closed outline (straight, arcs, circles, voids), wherever it is placed, and keeps the parts of an assembly together. A shape that is not one flat extrusion (a bent plate, a faceted solid, a tapered extrusion) is listed with the reason instead.

A model with a shaped plate cannot be opened by DetailCraft 0.13 or older.
