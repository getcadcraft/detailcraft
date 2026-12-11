---
title: Tapered welded beam
summary: Make a welded I-beam whose web depth changes along it, as a web and two flange plates in one assembly.
section: tasks
order: 52
keywords: tapered beam, tapered web, built-up beam, welded beam, plate girder, variable depth, haunch, rafter, web plate, flange plate, assembly
---

A tapered beam is three plates welded together: a web that goes from one depth to another, a flat bottom flange, and a top flange that follows the slope. It is one assembly (mark B1, B2 …) of ordinary plates, each with its own part mark, shop drawing, NC file and cutting file.

## Place one

1. In the {{ui:Place}} group, open {{ui:More}} and choose {{ui:Tapered beam}}.
2. Set the sizes in the {{ui:Properties}} panel:
   - {{ui:Web depth at start (mm)}} and {{ui:Web depth at end (mm)}}, measured between the flanges;
   - {{ui:Length (mm)}}, {{ui:Flange width (mm)}}, {{ui:Flange thickness (mm)}}, {{ui:Web thickness (mm)}};
   - {{ui:Fillet weld (mm)}}, {{ui:Material}} and {{ui:Direction in plan (°)}} (0 runs along X, 90 along Y).
3. Click a grid intersection, or use {{ui:Add by grid}}. The point is the underside of the bottom flange at the start.

The starting sizes are a 1000 mm beam with a web from 100 to 200 mm and 12 x 120 flanges.

## Change it

Select any of its three plates. Under {{ui:Tapered beam}} change the sizes and choose {{ui:Apply sizes}}. The three plates are made again on the same line; their holes stay.

To move, turn, mirror or copy the whole beam, choose {{ui:Select the whole assembly}} first.

If you reshape or resize one plate by hand, the beam forgets its sizes: the plates and the assembly stay, and you edit them one by one.

## Drawings and files

The assembly drawing shows the beam from the side with both web depths, from above, and from each end. The top flange is cut square to its own slope, so it is a little longer than the beam and its square end reaches slightly past the web.

[IFC export](topic:ifc-export) writes the three plates in an assembly; DetailCraft reads its own export back as a tapered beam with the same sizes and welds.

DetailCraft does not design the beam or its welds, and the [frame analysis](topic:frame-analysis) does not analyze plates.
