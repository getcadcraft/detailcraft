---
title: Send NC files to the shop
summary: Export DSTV NC files for every part mark (I-shapes, channels, angles, HSS, plates), zipped, and check them before they reach a machine.
section: tasks
order: 120
keywords: nc, nc1, dstv, cnc, machine, beam line, drill line, plate cutting, export, fabrication, zip, part mark, scribing, marking, layout, SI, KO
---

DetailCraft writes one DSTV NC file (`.nc1`) per part mark, for I-shapes, channels, angles, rectangular and round HSS, and plates, and zips them together. Beam lines and plate machines read these files to saw, drill and cut.

## Export

1. Clear the {{ui:Problems}} tab first: a connection that could not be built adds no holes.
2. Save the model ({{key:Mod+S}}), so the NC files match a saved model.
3. Choose {{ui:NC files}} in the {{ui:Output}} group.
4. The browser downloads `<name> NC.zip`. The status bar says how many files it holds, and lists any marks it did not write (an angle or a round tube with a cope, or a part with a hole or a cope that cannot be made as drawn).

Inside the zip each file is named by its part mark: `b1.nc1`, `c1.nc1`, `p1.nc1` … The zip is uncompressed and opens with any zip tool.

If the model has no parts, the status bar says so.

## What each file contains

- **Header (ST):** the model name as the order, the part mark as drawing and piece, phase 1, the material grade, the quantity, the profile and its dimensions, mass per meter and paint surface per meter. Saw cuts are square, or carry the saw angles of an I-shape whose end is [cut at an angle](topic:end-cuts).
- **Outer contours (AK):** the web outline with any copes notched out, and each flange outline shortened where a cope removes it.
- **Holes (BO):** every hole with its face, position and diameter, including the holes made by end plates and base plates.
- **Curved (rolled) members:** the straight bar the saw cuts, at its developed length; the radius, the axis and the face outside or inside the bend are header text.
- **Bent plates:** the flat plate, with its bend lines in a KA block (the two ends of each line, the angle and the inside radius) and in header text lines: place along the plate, angle (+ up, - down) and inside radius.

The machine can also mark the part mark and the places of the welded plates on the steel: see [Markings for the machine](topic:nc-export#markings-for-the-machine).

Field by field, with the face and coordinate rules: [NC file fields](topic:nc1-fields).

## Markings for the machine

For a machine that scribes or prints on the steel, turn on {{ui:Settings}} › {{ui:DetailCraft}} › {{ui:Write the part mark and the outlines of welded plates}}. It is off at the start, and the files are then the same as ever. With it on, {{ui:NC files}} adds to each file:

- **Part mark (SI):** the part mark, 10 mm high, on the front face (the web of an I-shape, the face of a plate), where it is on the steel and clear of holes and marked outlines, flagged to turn with the piece. A piece with no such place gets none, and the status bar lists it.
- **Marked outlines (KO):** on an I-shape, where each plate welded to it sits on the web, front or back, or on the outside of a flange: the footprint of a plate that stands on it, such as a stiffener or a shear tab, and the outline of one that lies flat on it. One closed contour each.

Pieces with the same part mark share one file. When they do not all have their welded plates at the same places, no outline is right for all of them: the file has none, and the status bar lists the mark. Set those plates from the assembly drawings.

A machine that cannot mark should skip these blocks; try one file on yours first.

## What is not written

- Angles and round tubes with a cope: no NC file. Their marks are listed in the status bar.
- Holes in round tubes (DetailCraft does not make any).
- A part with a hole on a face its section does not have, for example a top flange hole left on a beam whose profile was changed to an angle: no NC file, so the hole is never drilled in another face. The {{ui:Problems}} tab says which part; remove the hole and add it again.
- A part with a hole that is not wholly on its steel, or a cope that leaves none, typed or read from an IFC file: no NC file, shop drawing or DXF cutting file. One made by a connection or a stair is written as it is and listed in {{ui:Problems}}. See [Holes and copes that are not on the steel](topic:holes-and-copes).
- Marked outlines on anything but an I-shape, and saw angles other than square. A plate's weld edge preparation is written as the standard's angle and distance and as header text; a countersunk hole is a plain hole with a header text line ([Weld edge preparation](topic:weld-preparation)).
- Grating decks, treads and landings: they are bought to size, not cut from plate. Their marks are listed in the status bar, here and with the DXF cutting files.
- Slotted holes (DetailCraft has round holes only).

## Check before machining

DetailCraft's NC files are read back by its own test suite, but they have not been run on your shop's machines.

1. Open the files in your shop's NC viewer or the machine software and compare them with the shop drawings.
2. Check one part of each kind on the machine before running a batch.
3. Check how your software reads the flange y-coordinates and the faces of channels: DetailCraft measures flange y from the behind edge, and lays channels on their back as the standard draws them (see [NC file fields](topic:nc1-fields#faces-and-coordinates)).
