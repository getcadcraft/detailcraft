---
title: Joints from an imported model
summary: Turn the loose plates, holes and bolts of an IFC model into connections you can edit, checked to be exactly the same steel.
section: tasks
order: 33
keywords: import, ifc, imported, loose bolts, loose plates, recognize, convert, connection, joint, make connections, edit, shear tab, end plate, flange plates, gusset
---

An IFC file carries the plates, the holes and the bolts of a joint, but not the rule that made them. So after an import each one is a loose part: to change a bolt pitch you would have to move every hole and bolt by hand. **Make connections** finds the joints that are exactly what one of DetailCraft's connections makes, and puts that connection in their place.

## Do it

1. Import or open the model, with nothing selected.
2. In the {{ui:Properties}} panel, under the count of loose bolts, choose {{ui:Make connections}}.
3. The status bar says how many joints of each kind were made. The panel lists what stayed loose, and why.

It is one undo step.

## What it finds

| Connection | Joint |
|---|---|
| [End plate](topic:end-plates) | A plate on the end of a level beam, bolted to a column: rows evenly spaced, or in two like halves |
| [Shear tab](topic:shear-tabs) | One plate on a column or a girder, one row of bolts through the beam's web |
| [Flange plates](topic:flange-plates) | A plate on each flange and one on the web, on a column |
| [Brace gusset](topic:brace-gussets) | A tube with a plate in its end, bolted to a gusset plate |

## How sure it is

Nothing is guessed. Each connection is made with the sizes read off the joint, then compared with it: the plate corner by corner, the thickness, every hole and bolt, the bolt's size, length and grade, and where the beam stops. If anything is more than 1 mm off, the joint stays as it was.

What can differ:

- A bolt drawn a little off the steel sits against it, and its head can be on the other side.
- A hole that a bolt went through without one is drilled.
- A beam that stopped short of its column or girder is drawn to that member's line. The connection cuts it back to where it was, so the part is the same length.
- Marks can change. Keep the marks of what you issued first: [Keep the marks of what you issued](topic:marks-and-bom#keep-the-marks-of-what-you-issued).

## What stays loose

Joints that are none of the four above (clip angles, splices, end plates on sloped or skewed beams, a shear tab that reaches past a column's flanges), joints of more than two members, a plate that has something else welded to it, and any joint that is not exactly what the connection would make. They are drawn and listed as before: see [Single bolts and welds](topic:single-bolts-and-welds). The note under the loose bolts says how many stayed, and why.

The sizes of a connection made this way are what the file held, not a design. The designer confirms them.
