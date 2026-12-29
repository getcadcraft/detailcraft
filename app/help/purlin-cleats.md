---
title: Purlin cleats
summary: Hold a tube or channel purlin on the beam it crosses with a plate welded to the beam's top and bolted to the purlin's side.
section: tasks
order: 32
keywords: purlin, cleat, purlin cleat, girt, rafter, roof, slope, joist, hss, box, channel, clip, plate, connect
---

A purlin cleat is a small plate that stands on the top of a beam, welded to it in the shop. On site the purlin is laid on the beam and bolted to the plate through its side. DetailCraft finds where a purlin rests on a beam, places the plate, drills both and adds the bolts and the weld.

## Where it works

- The **purlin** is a beam with a rectangular tube or channel section. It runs over the support, or ends on it.
- The **support** is a beam with an I, channel or rectangular tube section, level or on a slope.
- The purlin rests on the support's top and stands square to its slope. If it does not, the connection is refused and the message gives the {{ui:Rotation (°)}} to type for the purlin.

## Add cleats

1. Select one or more purlins, or the beams that carry them.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Purlin cleats}}.
3. Every place where they cross and have no cleat gets one.

{{ui:Apply to similar}} copies a cleat's settings to every free crossing of the same two sections.

## Settings

The numbers it starts with are a place to begin, not a design.

| Setting | Starts at | Meaning |
|---|---|---|
| Plate thickness, Plate width, Plate height | 6, 100, 125 | The width runs along the purlin, the height up from the beam |
| Bolt rows, Row pitch | 2, 50 | Up the plate |
| Bolts in a row, Gauge | 2, 50 | Along the purlin |
| Edge distance (top and bottom bolts) | 38 | From the beam's top to the first bolts |
| Slotted holes in the cleat, length | 0 | Overall length of the cleat's holes, slotted along the purlin; the hole diameter is their width. 0 = round. The purlin's holes stay round |
| Bolts in a tube go through | Both walls | Or the near wall only: see below |
| Plate on the purlin's side | Downhill | The purlin leans on the plate. A channel always has it on its back |

## Bolts in a tube

Through both walls, the bolts are long and the nuts are outside. Through {{ui:The near wall only}}, they are short, and only that wall is drilled in the NC file and on the drawing. A nut inside a closed tube can be reached only near an open end: elsewhere it takes a blind bolt or a threaded insert. Settle that with the fabricator before you choose it.

## Good to know

- The plate belongs to the beam's assembly; the purlin only has holes.
- The cleat follows the two members when they move. If the purlin no longer rests on the beam, the problem list says so.
- A purlin more than 3 mm over the beam gets a warning: it needs a packer.
- DetailCraft does not check strength, uplift included. Warnings use the project code's minimums for edge distances and pitch, AISC 360-22 or EN 1993-1-8 ([Bolt spacing and edge distances](topic:constructability#bolt-spacing-and-edge-distances)).
- The [frame analysis](topic:frame-analysis) works on the members' lines and does not carry load from a purlin to the beam under it.
- Two purlins that end on the same beam each get their own plate: give them room, or use one longer purlin.
