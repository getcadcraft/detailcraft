---
title: Check steel members to a design code
summary: Make load combinations from ASCE 7 or EN 1990, check each steel I-shape and tube against AISC 360 or EN 1993-1-1, and see how much of its capacity every member uses. An aid until an engineer has reviewed it.
section: tasks
order: 41
keywords: design, design check, steel design, utilisation, utilization, capacity, AISC 360, ASCE 7, EN 1990, EN 1993-1-1, Eurocode, load combinations, LRFD, National Annex, buckling, lateral-torsional buckling, shear, bending, interaction, structural, students, engineer
---

After you run the analysis, the {{ui:Design checks}} block in the {{ui:Analysis}} tab turns its forces into a verdict for every steel member: how much of its capacity the worst combination uses.

:::warning
It is an **aid until an engineer has reviewed it**. It uses first-order forces unless you tick Second order (P-Delta) in the analysis, checks no torsion, no slender parts in bending, no slender tube walls, no class 4 parts and no connections, and it leaves out what it cannot check and says so. It does not replace an engineer's check, and its results are not a stamp.
:::

## Choose a code

{{ui:Design code}} is saved with the model; pick one of two families:

- **ASCE 7 + AISC 360** (US, LRFD): the load combinations of ASCE 7-16 §2.3.1 and §2.3.6 and the member checks of ANSI/AISC 360-16.
- **EN 1990 + EN 1993-1-1** (Eurocode): the combinations of EN 1990 (Eq. 6.10, or 6.10a and 6.10b) and the member checks of EN 1993-1-1.

Then pick the {{ui:Steel grade}} (A992, A36 and others; or S235 to S450, with the lower yield strength above 40 mm). It is for the members whose material names no steel: a member drawn in A36 is checked as A36, and one whose material is not a steel of the code you picked reads *not checked*. Tubes can be A500 Gr B (Fy 315 MPa) or Gr C (345 MPa); a **round** one is checked with the lower yield strength of the older A500, 290 or 315 MPa. When the material of a tube names a steel tubes are not made of, such as the A992 a column starts with, a Pipe is checked as **A53 Gr B** (Fy 240 MPa) and an HSS as A500 Gr C, or with the steel named when that is weaker. With the Eurocode, a Pipe whose material names no steel reads *not checked*.

## Make the combinations

Give each load case its **kind** (dead, live, roof live, snow, wind, seismic) in the case list, then press {{ui:Make combinations}}. DetailCraft writes the code's combinations as combinations of your cases: every strength combination the code lists for the kinds you have, and serviceability combinations for deflection. The ones you typed yourself stay; they are not checked against the code. A case of kind {{ui:Other}} is not combined.

For the Eurocode the factors are the **recommended values** of EN 1990 Annex A1 (γG 1.35, γQ 1.5, the ψ values of imposed, snow and wind loads) and EN 1993-1-1 (γM0 = γM1 = 1.0). Your country's National Annex changes some of them: open {{ui:National Annex values}}, type yours, and make the combinations again. They are saved in the model. A load beside the leading one is also left out, for where it helps: a live load that holds a roof down against the wind. Of two live cases each also goes alone; three or more go all together or not at all.

## Check the members

Press {{ui:Check members}}. For each steel I-shape and tube the table shows its **utilization** (demand over capacity: 100 % is the limit), whether it passes, which check governs, and which combination. Members are colored on the model: blue little used, green about half, ochre near the limit, red over it, gray not checked. Click a member's name to select it.

The checks, with the clause each one follows (they are listed in the report):

- tension, compression with flexural and torsional buckling, bending about both axes with lateral-torsional buckling, shear, and bending with axial force;
- deflection of the serviceability combinations against the {{ui:Deflection limit}} you set (L/360 to start; a project value, not a code value).

**Lengths.** A member is held where a support, a floor or another member that runs across it (within 60° of square) and is itself held or joined further on is there, and **only in that direction**: a beam that reaches a column at mid height from one side shortens its buckling length that way, not the other. A point where only a load acts holds nothing. The braced length is a share of the length between two held points (1 = no other braces); braces are taken equally spaced from the first. K factors multiply the length for buckling. The table and the report show the lengths used. Whether those members really hold it is not verified: an engineer must confirm the lengths and K. A column top that a beam reaches is not taken as free, even when nothing holds it the other way, and neither is a frame that can sway: type K for them.

## What is not checked

A member shows **not checked**, with the reason, instead of a number when its section is not a shape the checks know (angles, channels; rectangular and round tubes are checked when their walls are compact), when it is a custom (welded) shape and the code is the Eurocode, or when a part is slender (AISC) or class 4 (Eurocode) in bending.

**Welded I-shapes** (a custom I-shape: three plates, two equal flanges, no stiffeners) are checked to AISC 360: the flange limits with kc, webs that are not compact (F4) or slender (F5), and shear without stiffeners (G2.1). The weld between the web and the flanges is not checked, so they read *passes, partly checked* at best; a web thinner than F13.2 allows without stiffeners reads *not checked* in bending.

It also shows **not checked** when its main force has no check here:

- torsion that uses the member more than everything that was checked, or over a fifth of its shear yield strength;
- compression in a tube with a slender wall (AISC) or a section with a class 4 part (Eurocode), over 1 % of its yield strength, over 5 % of its buckling strength, or more than everything that was checked;
- compression with an end free to sway, when the member passes with your K and would not with K = 2. Type K = 2 or more.

A member reads *passes, partly checked*, with the reason, when such a force is smaller: torsion over 1 % of the shear yield strength, any compression in such a tube or section, compression with a free end and K below 2, over 1 % of the buckling strength with K = 2. So does one that ends at a joint where the next piece goes on in line and nothing holds the joint in one direction: its true buckling length is longer than the one used. The percentage and the color of the member are of what was checked.

The welds at the joints have [their own check](topic:weld-checks). Some connections have [a check to EN 1993-1-8](topic:connection-checks). Also not built: torsion, shear buckling together with bending, a check of bolted connections to AISC 360, fatigue, fire and seismic detailing. Concrete members and seismic loads have [their own checks](topic:concrete-and-seismic). See [Not built yet](topic:not-built-yet).

## The report

{{ui:Report (PDF)}} and {{ui:Report (CSV)}} gain the design tables once you have checked: the code editions, the settings and National Annex values, utilization by member, every clause used, and for each member the demand, capacity and utilization of each check in its governing combination.
