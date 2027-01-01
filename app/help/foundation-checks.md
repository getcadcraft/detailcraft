---
title: Foundation checks
summary: Check footings, combined footings and mats on the soil you describe, settlement, a flexible mat on springs, pile groups and retaining walls. An aid for an engineer to check.
section: tasks
order: 49
keywords: foundation, footing, combined footing, mat, settlement, subgrade modulus, springs, edge column, corner column, bearing, sliding, overturning, punching, one-way shear, flexure, development, minimum steel, pile group, retaining wall, ACI 318-19
---

:::warning
These are first-order checks for an engineer to review, not a design sign-off. The allowable bearing pressure and the friction coefficient are yours: DetailCraft does not know your soil.
:::

The {{ui:Foundation}} tab checks the footings in the model against the column loads you give them.

## Describe the soil

Type the {{ui:Allowable bearing pressure}} and the {{ui:Base friction coefficient}}. Both start at 0, meaning not entered: the check then shows the pressure as a note and does not say it passes. For settlement, type the soil's modulus {{ui:Es}} (MPa), its Poisson's ratio and the settlement you allow (25 mm to start). For a flexible mat, type a subgrade modulus {{ui:ks}}. The fill over the footing, the soil's unit weight, the factors of safety for sliding and overturning (1.5 to start) and the bar yield strength are there too.

## Give the loads

Each footing has a list of column loads. Use {{ui:Add a column load}} and fill in the service row (for bearing, sliding and overturning) and the factored row (for the strength checks): the vertical load P down, the horizontal forces Vx and Vy on the footing's top, the moments Mx and My, the column's place on the footing and its size.

Or run the {{ui:Analysis}} tab and press {{ui:Take column loads from the Analysis}}: every support that stands on a footing becomes a column load, from the service and the factored sets you choose. Both lists start at {{ui:The worst for each footing}}: each footing keeps the combination its checks go worst with, and the status bar names it, with any that pull the footing up. Take the loads again after you change a footing, the soil or the analysis. With no strength combination made, the factored list starts at **None: no strength checks**. When the factored loads pull a footing up, a warning says that the strength checks do not cover it. A footing whose column size is not known keeps the loads it had, and the status bar names it. The column's width and depth are taken the way it is turned on the footing; at an odd angle, as the largest square that fits inside it. A positive My loads the +x side of the footing more; a positive Mx loads the −y side more.

A load can also be a wall. Change the {{ui:Load type}} of a row from {{ui:Column}} to {{ui:Wall, concrete}} or {{ui:Wall, masonry}}: the row then takes the wall's thickness, where its middle stands across the footing (0 = centered) and the loads per meter of wall (P in kN/m, Vy in kN/m, Mx in kN·m/m). The wall runs the whole length of the footing, and the column's place and size, Vx and My are dropped. Give the footing the wall alone.

## What is checked

From the service loads, with the footing's own weight and the fill added:

- **Bearing:** the pressure under a rigid footing. Inside the middle third the whole base is in contact; outside it, part of the base lifts off and the peak is higher. A resultant outside the base fails.
- **Sliding:** friction times the vertical load against the horizontal force.
- **Overturning:** the resultant's distance from the edge.
- **Settlement:** the elastic settlement of the average pressure on a half-space with the modulus you gave, at the middle and at a corner (Timoshenko and Goodier's solution for a flexible rectangle), against the limit. It is an upper bound for a stiff footing and leaves out a soil layer of limited depth, relief by the excavated soil and consolidation. With no modulus it shows the pressure as a note.

The strength of the concrete is read from the footing's concrete: `28 MPa`, `4000 psi`, `280 kg/cm2` or `C30/37`. When the text gives none that can be read, bending, shear, punching, development and the mat are not checked, and the table and {{ui:Problems}} say so. The other checks and the least steel are still made.

From the factored column loads alone (ACI 318-19):

- **Flexure** at the column face, with the minimum steel (0.0018 of the section, for bars of any grade) and the bars you drew.
- **One-way shear** at d from the face.
- **Punching shear** at d/2 around each column, with the column's moment. For a column near an edge the critical section is cut off by the footing's edge (three sides at an edge, two at a corner, ACI 318-19 22.6.4.1 and the smaller αs in Table 22.6.5.2), and the moment about the section's own center includes the shift of the load.
- **Development** of the bars past the column face, straight or with their hooks (ACI 318-19 25.4.2.3 and 25.4.3.1). The hook's length takes the spacing the mat's bars are set out at (ψr 1.0 from 6 bar diameters, else 1.6) and the cover (ψo 1.0 from 6 bar diameters of side cover, else 1.25), for bars up to #11. A bar too short either way fails, and the line gives both lengths. A [Canadian bar](topic:rebar-reference#canadian-metric-bars-csa-g30-18) that only its hook could hold reads "not checked".
- **Depth** above the bottom bars (150 mm).

A combined footing or a mat is taken as rigid, and shear and moment come from statics on cuts across the full width. Between the columns the top can be in tension: that moment is checked against the plain concrete, because a footing here has no top bars. A factored vertical load smaller than the service one is pointed out, unless it tilts the footing more.

## A wall footing

With one wall load on a footing, the checks are made on a strip 1 m long across the footing's width, per meter of wall. Bearing, lift-off, sliding and overturning use the strip's share of the footing's own weight and the fill, and the pressure is the footing's pressure in one direction (the eccentricity across the width only). From the factored wall load alone (ACI 318-19):

- **Bending of the strip at the wall,** each side of the wall, the larger governing. The section is at the face of a concrete wall and halfway between the wall's middle and its face for a masonry wall (Table 13.2.7.1), so the same wall gives a larger moment when it is masonry. The cross bars are the footing's {{ui:Bars along B}}, the upper layer, with the least steel as for a column footing.
- **One-way shear** at d beyond that section (13.2.7.2).
- **Steel along the wall:** the bars along the wall against the least shrinkage and temperature steel (0.0018 of the section, for bars of any grade).
- **Development** of the cross bars from the section to the bar's end, on the shorter side; **depth**; **settlement** (the footing's own length and width at its mean pressure).

Not checked: punching (a wall footing has none: a note says so), a wall and a column on one footing (the checks give way to one note asking for the wall alone), a stepped footing, and seismic detailing. A footing with a wall load is not analyzed as a mat, even with the mat switch on. These are first checks for an engineer to review.

## A flexible mat on springs

Tick {{ui:Analyze this footing as a flexible mat on springs}} when the footing carries many columns and the rigid footing is too coarse. The footing becomes a plate of four-node elements on a bed of springs (the {{ui:ks}} you typed, lumped on the nodes), every column's load spread over the nodes of its own footprint. A second table gives the largest soil pressure and settlement (and the difference between the most and the least), the bending moment each way with the steel it needs, tension on top against the plain concrete's strength (a footing has no top bars), the largest one-way shear against the weaker direction without stirrups, and punching on the springs' own pressure. The mesh is refined until a column is three elements wide; a big mat takes a few seconds, and longer when part of it lifts. The soil pressure includes the mat's own weight and the fill; in the bending and shear of the mat they cancel and are left out. A horizontal force on top tilts the mat by its depth. The soil does not pull: springs that would are let go, and the table says how much of the mat lifts. If no contact balances the loads, the check fails and gives no numbers.

Every failed check is in the {{ui:Problems}} panel with its clause.

## Pile groups and retaining walls

{{ui:Add a pile group}} puts a grid of piles under a rigid cap: type the load and moments and what one pile may carry in compression and in tension (the pile design's numbers, not this tab's). Each pile's reaction is P/n plus its share of the moments (the elastic method; a positive My loads the +x side more, a positive Mx the −y side), and the largest compression and any tension are checked.

{{ui:Add a retaining wall}} checks a cantilever wall on level backfill, per meter: Rankine active pressure, overturning about the toe, sliding and the base pressure. Passive pressure in front of the toe is left out. A surcharge pushes the wall, but its weight over the heel does not count as holding it; the base pressure is the worse of with that weight and without it. Your assistant can run the same checks with `pile_group_check` and `retaining_wall_check`.

Pile groups, walls and the mat switch are saved in the model file, and a failed check is in {{ui:Problems}}.
