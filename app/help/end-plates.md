---
title: Connect beams to columns with end plates
summary: Add bolted end plates where a beam meets a column flange or web, set the plate, bolts and weld, and copy the connection to every similar joint.
section: tasks
order: 60
keywords: end plate, endplate, moment connection, bolted connection, joint, bolts, weld, extended end plate, flush, similar, copy connection, component
---

An end plate connection welds a plate to the beam end and bolts it to the column flange or web. DetailCraft places the plate, cuts the beam back, drills matching holes in the plate and the column flange, adds the bolts and the weld, and checks edge distances and spacing.

:::warning
DetailCraft does not design connections. The settings are starting values for you to change; strength is looked at only in the separate [check to EN 1993-1-8](topic:connection-checks), only for shear and as if the beam met the column square. The edge and spacing warnings follow AISC 360-22 where AISC applies and EN 1993-1-8 Table 3.3 otherwise (see [Troubleshooting](topic:troubleshooting)).
:::

## What it can connect

- A **level** beam (both ends at the same height), upright (rotation 0), with an I-shape profile.
- Into the **flange** or the **web** of a **vertical** I-shape column, square to it or at an angle in plan. At an angle the plate lies flat on the flange or the web, whichever the beam is nearer to square to, and the beam's end is cut to the plate.
- The beam end must sit on the column's line, between the column's bottom and top.

Sloped beams and non-I sections are refused with a reason. For a sloped beam or a channel use [shear tabs](topic:shear-tabs); for a simple bolted joint to a square beam, see [Clip angles](topic:clip-angles). On a web the plate and the beam flanges must fit between the column flanges; DetailCraft warns when they do not.

:::tip
At rotation 0 a column's flanges face along the numbered grid direction (x). A beam running from A to B meets the web, and gets an end plate on the web.
:::

## Add end plates to a beam

1. Choose {{ui:Select}} ({{key:V}}) and click the beam.
2. Choose {{ui:End plates}} in the {{ui:Connect}} group, or {{ui:Add end plates}} in the {{ui:Properties}} panel.
3. Every free end of the beam that meets a column flange or web gets a plate. The status bar says "2 end plates added. Select one to change its plate, bolts and weld; Similar copies it to joints like it."
4. The first new end plate is selected and its settings are in the {{ui:Properties}} panel.

If nothing happens, read the status bar:

- "This beam does not end on a column line. End plates go where a beam end meets a vertical column."
- "Both ends already have connections."

## Change the plate, bolts and weld

Click the end plate (or one of its bolts) to select the connection. Under {{ui:Plate, bolts and weld (mm)}}:

| Setting | Default | What it does |
|---|---|---|
| Plate thickness | 20 | The plate's thickness; also how far the beam is cut back past the flange |
| Plate width | 180 | Across the joint |
| Extension above beam | 0 | Above the top flange; above 0 makes an extended end plate |
| Extension below beam | 0 | Below the bottom flange |
| Bolt diameter | 20 | Nominal bolt size |
| Hole diameter | 22 | Your clearance hole in the plate and the column flange |
| Bolt grade | A325 | Text; printed in the bill of materials |
| Bolt rows | 4 | Rows of two bolts, centered on the plate height |
| Row pitch | 75 | Vertical spacing between rows |
| Gauge | 100 | Horizontal spacing between the two bolts of a row |
| Bolt length allowance | 30 | Added to the grip for the nut, washer and thread; see below |
| Fillet weld size | 8 | All around the beam end |
| Plate material | A36 | Text |

Type a new value and press {{key:Enter}} or {{key:Tab}}. The plate, holes, bolts and the beam's cut length update at once. Each change is one undo step.

Below the settings you see what the connection makes:

- {{ui:Bolts}}: for example "8 × 20 × 70 A325 (grip 36.2)".
- {{ui:Weld}}: size, where, and its length.
- {{ui:Plate}}: its size and its part mark.

### How the numbers are worked out

- The beam is cut back by half the column depth (on a web: half the web thickness) plus the plate thickness, so the plate sits on the face.
- The plate height is the beam depth plus the two extensions.
- Bolt length = grip (plate thickness + column flange or web thickness) + allowance, rounded up to the next 5 mm, unless you type {{ui:Bolt length}}.
- {{ui:Space between the two halves of the rows}}: typed, an even number of rows is set in two halves, for example round the two flanges; 0 spaces them all evenly. The EN check does not cover rows in two groups.
- The weld length shown is the perimeter of the beam section.

### Warnings

The connection still builds, but these appear under it and in the {{ui:Problems}} tab:

- Bolt rows or bolts closer to the plate edge than 1.2 × the hole diameter.
- Row pitch under 2.2 × the hole diameter, or gauge under 2.4 × the hole diameter.
- Holes that run into the column web or its fillet, or off the column flange.
- A plate wider than the column flange, or (on a web) wider than the space between the flanges; beam flanges that do not fit between them.
- A bolt row too close to a beam flange, or a gauge too tight for the beam web and its weld.
- A bolt diameter of 0, a hole smaller than its bolt, bolts closer together than the diameter of a bolt or its hole, or a fillet weld of 0 (see [Troubleshooting](topic:troubleshooting)).

## Groove welds at the beam flanges

By default the beam is welded to the plate with fillets all round. {{ui:Flanges: weld}} can instead weld its two flanges with a groove weld:

- {{ui:Complete penetration (CJP)}}: with {{ui:CJP/PJP: bevel angle (°)}} at 0 the preparation is left to the shop's WPS and the symbol says CJP and nothing more. With an angle, set {{ui:CJP/PJP: root opening}} and {{ui:CJP: back of the weld}}: back gouged and welded from the other side, or on a steel backing bar. The bar is on the symbol and in the notes, but it is not a part of the model.
- {{ui:Partial penetration (PJP)}}: give the bevel angle, {{ui:PJP: bevel depth S}} and {{ui:PJP: effective throat E}} as the engineer gives it. The symbol has S(E) beside the bevel, for example 8(6). While one of the three is 0, the drawings say PENDING and a warning asks for it.
- {{ui:CJP/PJP: faces beveled}} chooses a bevel on one face or on both, once there is an angle. For PJP, S is cut on each face.
- The web keeps fillets on both sides, of the {{ui:Fillet weld size}}.
- The bevel is cut on the beam's flanges, not on the plate. The root opening is a note for the weld: the beam is not cut shorter by it. S must be less than the flange's thickness (half of it with both faces beveled).
- The beam's shop drawing notes its beveled flanges at that end, for example "Flanges at x = 0: 45° bevel, S = 8 mm", and the beam gets its own part mark: it is not the piece a square-cut beam is.
- The beam's assembly drawing has one symbol for the two flanges, with TYP. in its tail, and one for the web.
- An older DetailCraft opens the file with the fillets all round again and does not say so.

## A haunch under the beam

{{ui:Haunch depth at the plate}} above 0 adds a haunch under the beam's end, as in a portal frame's knee:

- A sloped **flange** ({{ui:Haunch flange thickness}}, {{ui:Haunch flange width}}: 0 = the beam's) from the plate's foot, {{ui:Haunch depth at the plate}} under the bottom flange, to the bottom flange {{ui:Haunch length}} out (0 = twice the depth). It is cut square to its slope, as short as it must be not to run into the plate or the flange; the welds fill the rest.
- A triangular **web** ({{ui:Haunch web thickness}}) in the beam's web plane, between the beam's bottom flange, the plate and the haunch's flange.
- The plate reaches down to the haunch's foot (or further, with {{ui:Extension below beam}}). The bolt rows are spread over the whole plate as before: give them the rows and pitch the haunched joint needs.
- The haunch is in the beam's assembly, welded with fillets of the joint's {{ui:Fillet weld size}}: the web to the beam, the flange and the plate, both sides; the flange to the plate and to the beam's flange.
- It is made on a level beam that meets the column square; elsewhere a warning says it was left out. A haunch deeper than it is long is warned of.

## Stiffeners in the column, in line with the beam flanges

An end plate on a column flange can add stiffeners inside the column, between its flanges, at the levels of the beam's top and bottom flanges. In the Details panel set **Column stiffeners** to one side or both sides of the web.

| Setting | Starting value | What it does |
|---|---|---|
| Column stiffeners | None | None, one side of the web, or both sides |
| Column stiffener thickness | 12 | Plate thickness, centered on the beam flange |
| Column stiffener width | 0 (full) | How far each plate reaches from the web, in mm. 0 = out to the flange tip |
| Column stiffener corner clip | 20 | Corners cut off where the plate meets the web and the flange fillet |
| Column stiffener weld | 6 | Fillet size, both sides of the plate |

A stiffener is as long as the clear distance between the column flanges. It belongs to the column's assembly, so it shows in the parts list, the welds, the drawings, the shop drawing of the column, the IFC and NC files, and the clash check. A number that does not fit is changed to the nearest that does and listed in the Problems tab: a width past the flange tip is cut back to it, a clip smaller than the column's fillet is raised to the fillet, a clip larger than half the width or a quarter of the length is cut back.

Stiffeners are for a beam into a column flange. At a joint to a column web none are added, and the Problems tab says so. If two beams frame into the column at one level, turn the stiffeners on at one of the two joints only. DetailCraft does not check the strength of the stiffened column.

## Keep a connection's settings as a template

Select a connection and use the **Templates** block in the Details panel. The full steps are in [Connection templates](topic:connection-templates).

1. Type a name, choose where to keep it, and select {{ui:Save as template}}. **This project** saves it with the file and it can be undone. **My list on this computer** stays in this browser, for every project. A template of the same kind and name is replaced.
2. To use one, pick it under **Use a template** and select {{ui:Use on this joint}}. To put it on several joints, select them all (they must be the same kind of connection) and use the Templates block that shows for the selection.
3. {{ui:Save templates to file}} writes the project's list and your own list to one file; {{ui:Load templates from file}} adds the file's templates to the project.

A template keeps every number and choice of its kind of connection. At each joint the numbers are fitted to the members there. A number that does not fit (a plate wider than the flange, a bolt gauge that puts the holes off the flange) is changed to the nearest that fits and listed under the block. If no value fits, that joint is skipped and named. For end plates the fit covers the plate width, the bolt gauge and the stiffeners; other kinds of connection take the numbers as they are.

## Copy it to every similar joint

1. Select the connection you have set up.
2. Choose {{ui:Apply to similar (n)}} in the {{ui:Properties}} panel, or {{ui:Similar}} in the {{ui:Connect}} group's {{ui:More}} menu. The number in brackets is how many joints will get it.
3. Every joint with the same beam profile and column profile, beam into the same kind of face, that has no connection yet gets a copy with the same settings. The status bar says how many.

Copies are independent: changing one later does not change the others. Joints that already have a connection are left alone; delete those first if you want them replaced.

## Moving and deleting

Connections are remade from their settings every time the model changes, so moving or resizing a beam or column carries its end plates along. If a change means the joint no longer fits, the connection stays in the model and the {{ui:Problems}} tab says why, for example "The beam end is not on the column line any more."

To delete a connection, select it and press {{key:Delete}}. Deleting the beam or the column deletes its connections too.

Next: [Add base plates and anchor rods](topic:base-plates).
