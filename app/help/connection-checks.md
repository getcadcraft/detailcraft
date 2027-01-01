---
title: Check a connection to EN 1993-1-8
summary: Type the forces on a shear tab, end plate, base plate or bolted gusset and see its bolts, plates and welds checked, or check every connection at once with the forces from the analysis.
section: tasks
order: 72
keywords: connection check, EN 1993-1-8, Eurocode 3, bolt shear, bearing, block tearing, fin plate, header plate, base plate, anchor rods, weld, JRC, resistance, ratio, engineer
---

:::warning
To be checked by an engineer. This is an aid until one has reviewed it. It follows EN 1993-1-8 as the JRC report EUR 27346 (2015) prints it, and every row names its clause and the report page. It does not check the column or beam a connection is made to: use {{ui:Analysis}} › {{ui:Design checks}} for the members.
:::

## Check one connection with forces you type

1. Choose {{ui:Select}} and click a connection (a shear tab, end plate, base plate or gusset), or any of its plates or bolts.
2. In the {{ui:Properties}} panel, find {{ui:Check to EN 1993-1-8}}.
3. Type the shear {{ui:Shear VEd (kN)}}. A base plate and a gusset also take an axial force, with tension or compression, and a base plate a moment {{ui:Moment MEd (kNm)}}.
4. Read the table: each component with its clause, the report page, the force on it (Ed), its resistance (Rd) and the ratio Ed / Rd. A row over 1 is marked, and the connection appears in {{ui:Problems}}.

For a shear tab the table starts with the bolt group resistance VRd: the number of bolts times the smaller of the bolt's single shear and its bearing on the plate and on the beam web.

### What is checked

| Connection | Checked |
|---|---|
| Shear tab (fin plate) | bolts in shear, bearing on the plate and the beam web, block tearing of both, shear and bending of the plate (the moment is V times the distance from the column face to the bolt line), and the welds |
| End plate, shear only | shear of the beam web, bolts in shear, bearing on the plate and on the column, the web welds |
| Base plate | concrete in bearing, and with a moment the T-stub and the concrete together; in uplift, the anchor rods in tension and the bending of the plate; base shear by friction and the rods |
| Gusset with a bolted angle or flat bar | bolts, bearing on the brace and the gusset, gross and net section of the brace, the weld to the support as a force over its length |
| Gusset with a tube slotted over it and welded | gross and net section of the tube, the welds along its slots and the weld to the support, each as a force over its length; not the gusset plate itself |

### What is not checked

- An end plate that carries moment (it needs the component method). It says "not checked".
- The angle of a beam that meets its support on a skew or a slope. Its shear tab or end plate is worked out as if the beam were square and level, and the table does not say so: have your engineer check that joint.
- A shear tab on the web of another beam. It says "not checked".
- [Flange plates](topic:flange-plates), splices and miters. They say "not checked".
- Preloaded bolts, long joints, packing, oversized holes, slotted holes (a shear tab with them is not checked), prying, and the column or beam the connection is made to.
- In uplift, the weld of the column to the base plate, how the anchor rods hold in the concrete, and the rods in tension and shear at once.
- A single angle bolted through one leg loses strength by its eccentricity; that reduction is not built.
- A tube bolted to its gusset through a plate in its end. It says "not checked".
- A joint with a bolt or rod diameter of 0, a hole smaller than its bolt or rod, two of them closer together than the diameter of one or its hole, or a weld with no size (0 or PENDING); and a joint that could not be made at all. It says "not checked" and names what was not checked; a row over 1 still fails.
- A joint at the end of a member that is [too short for its connections](topic:troubleshooting#this-member-is-too-short-for-its-connections), when its own welds, bolts or plates are among those that have no room; and every joint of a member of which nothing is left. It says "not checked" and why; a row over 1 still fails. The member's other joints are checked as before.

## EN values

The check needs an EN bolt class and an EN plate grade. A connection with US grades (A325, A36) is never converted: it says "EN check needs an EN bolt class and plate grade". Press {{ui:Use EN values}} to set bolt class 8.8 and plate grade S355, or type them in the parameters {{ui:Bolt class (EN)}} and {{ui:Plate material}} (S235, S275, S355 or S450). An empty bolt class reads 8.8 when the project designs to EN (Analysis › Design checks).

The beam, column or brace grade is the member's own material when it is an EN grade, else the project's EN design grade.

A base plate also needs a concrete class (C12/15 to C50/60). {{ui:Concrete beyond the plate (mm)}} and {{ui:Concrete depth (mm)}} are 0 by default, which counts no confinement of the concrete: the safe reading. Anchor rods use the bolt class, or a strength you type in {{ui:Anchor rod fuk (MPa)}}.

The partial factors are the editable National Annex values of Analysis › Design checks. The new ones are the concrete factor γc (1.5) and βj (2/3).

## Check every connection from the analysis

1. Put loads on the members, run the analysis and make the strength combinations ({{ui:Analysis}} › {{ui:Design checks}}).
2. Press {{ui:Check connections}} in the Analysis tab.
3. Each connection gets one row: the worst strength combination, its ratio, and the check that governs. A connection over 1 is listed in {{ui:Problems}}.

The forces come from the end of the member the connection is on. A shear tab is checked for the shear only; its own moment is V times e. If that beam or one with an end plate also carries an axial force that counts, the connection says "not checked", and so does a base plate with a moment the method does not cover. A connection that is not in the analysis, or has no EN values, says so.

## The autopilot

In the {{ui:Autopilot}} tab, {{ui:Count the bolts by}} {{ui:EN 1993-1-8}} gives the number of bolts from the smaller of one bolt's single shear and its bearing, class 8.8 and S355 plates. The connections it adds carry those EN values. It still sizes bolts only: check the result, which may flag the weld.
