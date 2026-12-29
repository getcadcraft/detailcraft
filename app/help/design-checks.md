---
title: Check steel members to a design code
summary: Make load combinations from ASCE 7 or EN 1990, check each steel I-shape against AISC 360 or EN 1993-1-1, and see how much of its capacity every member uses. An aid until an engineer has reviewed it.
section: tasks
order: 41
keywords: design, design check, steel design, utilisation, utilization, capacity, AISC 360, ASCE 7, EN 1990, EN 1993-1-1, Eurocode, load combinations, LRFD, National Annex, buckling, lateral-torsional buckling, shear, bending, interaction, structural, students, engineer
---

After you run the analysis, the {{ui:Design checks}} block in the {{ui:Analysis}} tab turns its forces into a verdict for every steel member: how much of its capacity the worst combination uses.

:::warning
It is an **aid until an engineer has reviewed it**. It uses first-order forces only (no second-order effects), checks no torsion, no slender parts in bending, no slender tube walls, no class 4 parts and no connections, and it leaves out what it cannot check and says so. It does not replace an engineer's check, and its results are not a stamp.
:::

## Choose a code

{{ui:Design code}} is saved with the model; pick one of two families:

- **ASCE 7 + AISC 360** (US, LRFD): the load combinations of ASCE 7-16 §2.3.1 and §2.3.6 and the member checks of ANSI/AISC 360-16.
- **EN 1990 + EN 1993-1-1** (Eurocode): the combinations of EN 1990 (Eq. 6.10, or 6.10a and 6.10b) and the member checks of EN 1993-1-1.

Then pick the {{ui:Steel grade}} (A992, A36 and others; or S235 to S450, with the lower yield strength above 40 mm). It is for the members whose material names no steel: a member drawn in A36 is checked as A36, and one whose material is not a steel of the code you picked reads *not checked*.

## Make the combinations

Give each load case its **kind** (dead, live, roof live, snow, wind, seismic) in the case list, then press {{ui:Make combinations}}. DetailCraft writes the code's combinations as combinations of your cases: every strength combination the code lists for the kinds you have, and serviceability combinations for deflection. The ones you typed yourself stay; they are not checked against the code. A case of kind {{ui:Other}} is not combined.

For the Eurocode the factors are the **recommended values** of EN 1990 Annex A1 (γG 1.35, γQ 1.5, the ψ values of imposed, snow and wind loads) and EN 1993-1-1 (γM0 = γM1 = 1.0). Your country's National Annex changes some of them: open {{ui:National Annex values}}, type yours, and make the combinations again. They are saved in the model. A load beside the leading one is also left out, for where it helps: a live load that holds a roof down against the wind. Of two live cases each also goes alone; three or more go all together or not at all.

## Check the members

Press {{ui:Check members}}. For each steel I-shape the table shows its **utilization** (demand over capacity: 100 % is the limit), whether it passes, which check governs, and which combination. Members are colored on the model: blue little used, green about half, ochre near the limit, red over it, gray not checked. Click a member's name to select it.

The checks, with the clause each one follows (they are listed in the report):

- tension, compression with flexural and torsional buckling, bending about both axes with lateral-torsional buckling, shear, and bending with axial force;
- deflection of the serviceability combinations against the {{ui:Deflection limit}} you set (L/360 to start; a project value, not a code value).

**Lengths.** The braced length is a share of each analyzed piece (1 = unbraced); braces are taken equally spaced from the start. K factors multiply the length for buckling. A joint where another member lands splits a member, and each piece is checked on its own length, as braced there. A point where only a load acts braces nothing.

## What is not checked

A member shows **not checked**, with the reason, instead of a number when its section is not a shape the checks know (angles, channels; rectangular and round tubes are checked when their walls are compact), when it is a custom (welded) shape and the code is the Eurocode, or when a part is slender (AISC) or class 4 (Eurocode) in bending. **Welded I-shapes** (a custom I-shape: three plates, two equal flanges, no stiffeners) are checked to AISC 360: the flange limits with kc, webs that are not compact (F4) or slender (F5), and shear without stiffeners (G2.1). The weld between the web and the flanges is not checked, so they read *passes, partly checked* at best; a web thinner than F13.2 allows without stiffeners reads *not checked* in bending. A slender wall of a tube (AISC) or a class 4 part (Eurocode) in compression leaves the compression checks out and the member reads *passes, partly checked*. The welds at the joints have [their own check](topic:weld-checks). Also not built: second-order effects, torsion, shear buckling together with bending, bolted connections, fatigue, fire and seismic detailing. Concrete members and seismic loads have [their own checks](topic:concrete-and-seismic). See [Not built yet](topic:not-built-yet).

## The report

{{ui:Report (PDF)}} and {{ui:Report (CSV)}} gain the design tables once you have checked: the code editions, the settings and National Annex values, utilization by member, every clause used, and for each member the demand, capacity and utilization of each check in its governing combination.
