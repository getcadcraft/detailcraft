---
title: Ends cut plumb, at an angle or to sit on a tube
summary: Cut a member's end plumb, or at an angle in the plane of the web, across the flanges or both at once, and see it in the drawings, the NC file and the IFC file.
section: tasks
order: 46
keywords: saddle cut, fish mouth, pipe cope, tube notch, template, end cut, plumb cut, bevel cut, skew cut, angle cut, compound cut, miter, mitre, saw cut, sloped beam, rafter, cope
---

An end is square unless you, or a connection, say otherwise.

## Cut an end

1. Select a beam, a column or a brace.
2. Under {{ui:End cuts}} in its properties, choose for each end:
   - {{ui:Square}}
   - {{ui:Plumb}}: a vertical face, for a sloped member against a column or a vertical plate. It follows the slope when the member changes.
   - {{ui:At an angle}}: your own angles from square, up to 75°.

## Both ways at once

An end at an angle has two numbers, and both can be used together for a compound cut:

- {{ui:In the web's plane (°)}}: over 0 the top is the shorter side, under 0 the bottom.
- {{ui:Across the flanges (°)}}: over 0 the back is the shorter side, under 0 the front. The back is the upper side of the top view.

A cut only takes steel off. Its longest point stays where the square end was, or {{ui:Cut back more (mm)}} short of it.

## Saddle cut on a round tube

A round tube that sits on another is cut to its wall (a fish mouth).

1. Draw the tube to the center line of the one it sits on, and select it.
2. Under {{ui:End cuts}}, choose {{ui:Saddle on a round tube (fish mouth)}} for that end. The cut is fitted to the round tube the end is drawn to; {{ui:Fit to the tube it meets}} does it again after something moves.
3. Check the numbers: the other tube's diameter, the angle between the tubes, which way it runs, the offset between the axes, where the axes cross and the {{ui:Gap for the weld (mm)}}.

Its shop drawing draws the end as cut, says what it sits on, and gives the cut unrolled round the outside of the tube with its distance from the end every 15°. {{ui:Shop drawing}} also adds full-size template sheets for each cut end: print them at 100%, check the 100 mm line with a ruler, tape them edge to edge on the join lines and wrap the band round the tube.

The part's length is to its long point. No hole is cut in the supporting tube, no bevel is given, the NC file is refused and the IFC file has the tube to its long point.

## Where it shows

- **Shop drawing:** the end as it is cut, with each corner's distance from the part's end. With an angle across the flanges there is also a view from above. A note gives both angles and the corners.
- **Assembly drawing:** the same note.
- **NC file (DSTV):** the saw angles, on I-shapes. Other sections with a cut end are refused with the reason; send the drawing instead.
- **IFC:** goes out as a clipping, and cut ends in a file you bring in come back as these cuts.
- The [clash check](topic:clash-check) sees the end as it is cut.

## Good to know

- The length of a part is over all, from its longest point. Weights count the part uncut.
- A mitre connection, or an end plate at a skewed beam, cuts the end on its own plane, and that one counts.
- A cut that takes off only one corner is not made this way: use a [cope](topic:holes-and-copes) where it fits.
