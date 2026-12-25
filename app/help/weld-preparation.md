---
title: Weld edge preparation and countersunk holes
summary: Give a plate edge a weld preparation (bevel type, angle, root face, root gap, face) and a hole a countersink for welding a rod in, and see them in the shop drawings, the preparation list, the cutting DXF and the NC file.
section: tasks
order: 52
keywords: weld preparation, edge preparation, bevel, single V, double V, single bevel, double bevel, root face, land, root gap, groove, countersink, conical hole, cone, inserted rod, plug weld, NC, DSTV, DXF, shop drawing
---

A plate edge can carry a **weld preparation**: the edge is cut at an angle so the weld can reach the full thickness. This is not a corner cut. A hole can carry a **countersink**: a cone cut into one side so a rod pushed through can be welded in. Both are kept in the model, shown on the drawings, listed, and sent to the shop as far as each file format can hold them.

## Prepare a plate edge

1. Select a plate. In its properties, find **Weld edge preparation**.
2. Pick the **Edge**. Edges follow the plate's outline in order; each is listed with its length and its two end positions measured from the plate's lower left corner. On a shaped plate they are the corner numbers of its drawing (edge 1 runs from corner 1 to corner 2).
3. Choose the **Type**: single V, double V, single bevel or double bevel.
4. Fill in the **Bevel angle** (5 to 75 degrees), the **Root face** (the square part of the edge that is left; 0 is a knife edge), the **Root gap** to the other plate (0 to 40 mm), and the **Cut face**: near (the face the shop drawing looks at) or far (the face behind it).
5. Press **Set preparation on this edge**. Setting another on the same edge replaces the first. The cross (right of a listed preparation) removes it.

What the numbers mean:

- The angle is the bevel of this plate's edge, measured from the face's normal. A 30 degree bevel on each of two plates makes a 60 degree V groove.
- On one plate's edge a single V and a single bevel are cut the same way. The word tells the shop whether the other plate is cut as well (V) or stays square (bevel).
- A double type cuts both faces and leaves the root face in the middle.
- The root face must be smaller than the plate's thickness. A bevel's depth is the thickness less the root face (for a double type, half of that on each face).
- The root gap is a note for the weld; it does not change the plate.

Weights stay as they are: DetailCraft counts a part's weight before holes, copes and bevels are taken off, so a bevel does not change a weight, a mass total or a quantity.

## Countersink a hole

1. Select the member that has the hole. In **Countersunk holes**, pick the **Hole**.
2. Give the **Countersink diameter** (larger than the hole), the **Included angle** (10 to 170 degrees, 90 to start) and the side it **Opens to**.
3. Press **Countersink this hole**.

The depth is worked out from the two diameters and the angle and is shown with the hole. A countersink that would go through the whole thickness is refused.

## Where it shows

- **Shop drawing** of a plate: a dashed line inside each prepared edge with its mark (the part mark and `-G1`, `-G2`), a groove sketch with the angle, root face and gap, and a row for each preparation and each countersunk hole (`-C1`, `-C2`). The large circle of a countersunk hole is drawn in the face view, solid when it opens to the face you look at and dashed when it opens behind. The hole schedule counts countersunk holes on their own lines.
- **Assembly drawings:** a note line for each preparation and countersunk hole, with its mark and the part it is on.
- **Preparation list:** in the Welds tab (see [Weld list](topic:weld-list)), one line for each prepared edge and each countersunk hole, as a table, CSV or JSON. It is a separate list from the weld list.
- **Cutting file (DXF):** a plate with a preparation or countersink gets a `PREP` layer of text notes. Nothing on that layer is a cut, so a cutting program should skip the layer. A plate with neither is written exactly as before.
- **NC file (DSTV):** the standard has a place for a weld preparation after a contour point's radius: the flame cutting angle and a distance. DetailCraft writes them there for a single or double type (plus for the near face, minus for the far face; the distance is the vertical size left on the other side, the root face for one cut face). They were written from the standard's text and sketch; no machine has read them yet, so check the first part on your own software. Each preparation is also written as a plain text line in the header's four free lines.
- **Countersunk holes in the NC file:** the standard's countersink mark carries one diameter and one depth, not the large diameter and the angle. So the hole is written as a plain hole and the countersink as a text line in the header. Check that line against the drawing.
- **IFC:** preparations and countersinks are not written to the IFC file.

## Limits

- Preparations are on plates only (a free plate, a shaped plate or a plate of a built-up beam), not on plates a connection makes; [flange plates](topic:flange-plates) with a penetration weld get theirs from the connection's settings. Countersinks are on holes you add yourself, on any member.
- Mirroring a plate keeps each preparation on the same physical edge. If you change a plate's outline so an edge no longer exists, its preparation is listed as gone and can be removed.
- An edge that is an arc is listed and drawn by its straight chord between the two ends (length and dashed line); the NC angle is written for the edge as a whole.
- Older builds open the file and ignore these values.

See also [NC file fields](topic:nc1-fields), [Plates of any shape](topic:shaped-plates) and [Weld list](topic:weld-list).
