---
title: Add holes and copes
summary: Type holes into webs, flanges and plates, and cope the flanges at a beam end, measured from the part's cut end.
section: tasks
order: 80
keywords: hole, holes, bolt hole, cope, notch, cut, coping, drill, punch, web hole, flange hole
---

Holes and copes are typed in by position. They belong to the member and move with it.

Holes made by connections (end plates, base plates) are added for you; you do not type those. They are listed as "… holes from connections (edit the connection)".

## Where positions are measured from

- **x** runs along the part from its **cut start**: the start end after any connection has cut it back. So x = 0 is the real end of the steel, not the grid point.
- **y** is measured across the face from the section's center:
   - on the **web**: up (positive) or down from mid-depth;
   - on a **flange** or a **plate**: across the width, from the center line.
- The member's start is the first point you clicked when you placed it. The {{ui:Ends (x, y, z mm)}} rows show which end is which.

## Add a hole

1. Select the member.
2. In the {{ui:Holes}} box of the {{ui:Properties}} panel, pick the {{ui:Face}}: {{ui:Web}}, {{ui:Top flange}} or {{ui:Bottom flange}} (for an I-shape, channel or tube), {{ui:Leg of the elevation (along v)}} or {{ui:Other leg (along u)}} (for an angle), or {{ui:Plate face}} (for a plate).
3. Type {{ui:x along (mm)}}, {{ui:y across (mm)}} and {{ui:Diameter (mm)}}. The form starts at x 100, y 0, diameter 22.
4. Choose {{ui:Add hole}}.

The status bar says "Hole added. x is from the cut start; y from the section center (web: up, flange/plate: across)." The hole appears in the list, and in the view as a dark plug through the face.

To remove a hole, choose the × beside it in the list.

Holes in a round tube are drawn and counted, but its NC file is refused: unrolled hole positions on a round tube are not written.

:::note
In the 3D view holes are drawn as dark plugs, not cut through the steel. They are real holes in the NC files, the shop drawings and the IFC export.
:::

## Holes and copes that are not on the steel

A hole must lie wholly on the face it is drilled in: inside the ends, inside the depth of the web or the width of the flange or plate, and clear of any cope or cutout. A cope must leave steel behind: it is shallower than the part is deep and shorter than the part is long, counting a cope across from it or at the other end.

- {{ui:Add hole}} adds a hole that runs off and says so; remove it with its ×, or change the section. A diameter over 200 mm adds nothing.
- {{ui:Add cope}} adds nothing for a cope that is too deep or too long, and says the limit.
- The {{ui:Problems}} tab names the part: "a hole is off the end of the part" when the middle of the hole is past an end, "a hole is not wholly on the steel" or "a cope does not fit" otherwise. This also covers a section changed under a hole or a cope.
- Until such a hole or cope of the member itself is put right, one you typed or one read from an IFC file, the part gets no shop drawing, NC file or DXF cutting file. Assembly drawings leave the hole or the cope out and say so in a note.
- A hole or cope made by a connection or a stair is listed too, but the part is still drawn and its files are still written, with the hole where the connection puts it. It happens on a sloped beam: its end is cut square to the slope, and a shear tab's bolts can come over the cut. Put it right before the drawing goes to the shop: for a [shear tab](topic:shear-tabs), make {{ui:Bolt line from the face of the support}} and {{ui:Plate width}} larger by the same amount.

## Add a cope

Copes are for I-shapes, channels and rectangular tubes: they cut away the top or bottom flange (and that depth of web) at one end, so the member clears another one. On a tube the cut takes its top or bottom wall and that depth of both side walls. Angles and round tubes are not coped.

1. Select an I-shape, a channel or a rectangular tube.
2. In the {{ui:Copes}} box, pick {{ui:End}} ({{ui:Start}} or {{ui:End}}) and {{ui:Side}} ({{ui:Top}} or {{ui:Bottom}}).
3. Type {{ui:Length (mm)}} (along the beam from that end) and {{ui:Depth (mm)}} (down from the top, or up from the bottom). The form starts at 100 x 40.
4. Type {{ui:Inside corner radius (mm)}}: the radius the shop cuts at the cope's inside corner, so it has no sharp notch. The form starts at 13 (½ in.); 0 leaves the corner square. It can be up to 50 mm, and no more than the cope's length or depth.
5. Choose {{ui:Add cope}}.

To cut the long side of a cope at an angle, type {{ui:Deeper at the inside corner by (mm; 0 = a level cut)}}: the cope keeps its depth at the member's end and is that much deeper at its inside corner. The list and the drawings give both depths.

The view shows the cope cut out of the steel. The list reads, for example, "Top at the start: 100 x 40, R13". Remove it with its ×.

The radius is drawn on the shop and assembly drawings, written in the cope's note ("cope 100 x 40, inside corner R13") and in the NC file as an arc of the web's outline, and it counts in the part mark. The 3D view, the clash check and the IFC file show the cope square. Copes made by a connection are square.

## How holes and copes affect marks

Two parts get the same part mark only if their holes and copes match within 1 mm, allowing for the part being turned over. Adding a hole to one beam of a group gives it a new mark. See [Mark rules](topic:mark-rules).
