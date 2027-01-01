---
title: Check concrete members and make seismic loads
summary: Set up the bars of concrete beams and columns, check them to ACI 318-19, make equivalent lateral forces to ASCE 7-22 on rigid floors, and see storey drift. An aid for an engineer to check.
section: tasks
order: 42
keywords: concrete, reinforced concrete, ACI 318, ACI 318-19, rebar, beam, column, shear, ties, seismic, earthquake, equivalent lateral force, ELF, ASCE 7-22, drift, storey drift, floors, rigid diaphragm, story weight, utilisation, utilization, structural, engineer, prestressed, pretensioned, precast, strand, transfer, hollow core, double tee
---

The {{ui:Concrete members}} and {{ui:Seismic loads}} blocks in the {{ui:Analysis}} tab check reinforced concrete beams and columns, and make the sideways forces of an earthquake on the floors of a frame. Both follow the {{ui:Analysis}} tab's run and are saved with the model.

:::warning
The results are **for checking by an engineer**: an aid until one has reviewed it. Concrete checks use first-order forces, except that a column in a frame you call non-sway is designed for its magnified moment, with no sway magnification, no torsion design, no seismic detailing (ACI chapter 18) and no tie detailing. The seismic loads leave out the redundancy factor, the vertical seismic effect, torsional amplification and P-delta effects. Wind loads have [a block of their own](topic:wind-seismic-combinations).
:::

## Draw the members

Draw concrete members as rectangles: a {{ui:Plate}} profile such as `PL400x400` for a column and `PL300x600` for a beam gives the section. Columns and beams are placed like any other member.

## Set up the sections

The {{ui:Concrete members}} block lists every section the members use. Press {{ui:Set up as concrete…}} on the ones that are concrete. DetailCraft reads the width **b** (along the member's own y axis) and depth **h** (along z) from the drawn profile, then asks for:

- the **cover** to the center of the bars, and the **top**, **bottom** and **side** bars (how many and which diameter) for a beam, or a **column cage** (bars along b and along h, which diameter, spiral ties) for a column;
- the **ties**: legs, diameter and spacing;
- what the member **acts as**: a beam, a column, or decided from its forces (a vertical member, or one carrying more than 0.10 f′c Ag, is a column).

Set f′c, the bar yield fy and the tie yield fyt (420 MPa at most counts for shear), K and whether the frame is sway or non-sway above them. A section set up as concrete is analyzed as concrete: E = 4700 √f′c, 2400 kg/m³, and by default with **cracked sections** (columns 0.70 Ig, beams 0.35 Ig; ACI 318-19 Table 6.6.3.1.1(a)). Choose {{ui:Gross sections}} to turn that off.

## Make combinations and check

Give the load cases their kind, then {{ui:Make combinations}}: ACI 318-19 takes the strength combinations of ASCE 7 (§5.3.1). Press {{ui:Check concrete}} and every member gets a utilization, colored on the model like the steel checks: flexure and minimum steel (22.2, 9.6.1.2), tension-controlled strain (9.3.3.1), shear with the ties (22.5, 9.6.3), tie spacing, and axial load with moment for columns (22.4, with Bresler's method for two-way bending). A member where the drawn section differs from the b × h you typed reads *partly checked*, as does a slender column or torsion above the threshold: those are not designed.

Members over their capacity are listed in {{ui:Problems}}; accept one with a reason, or fix the section.

## Floors and seismic loads

A floor is a level where the frame is held together by a rigid slab (a **rigid diaphragm**). In the {{ui:Seismic loads}} block press {{ui:Find floors}}: it takes the levels where members close at least one bay. Keep only those with a slab or a real diaphragm and remove the others: every point of a rigid floor moves together, so a floor that is not there makes the frame look stiffer than it is. Girts that run round all the walls close a bay too, and are no floor. A sloped roof, or frames that nothing joins, are not taken; if a slab does hold them, choose {{ui:Add a floor}} and type its height. Then give each floor its **seismic weight**, typed or read: {{ui:Take weights from cases}} sums the vertical loads of the cases you give a factor (the dead case is 1; add 0.25 on a storage live case or snow on a flat roof as ASCE 7-22 12.7.2 asks). Each node's vertical load goes to the floor at or above it, so a column between two floors gives half its weight to each.

Fill in the design values: SDS, SD1, S1, R, Ie, Cd, TL, the structural system (for the period) and the risk category. {{ui:Make seismic cases}} then works out the period from the building height (12.8.2.1), the base shear V = Cs W (12.8.1), spreads it up the floors (12.8.3) and writes four load cases, in X and Y with the 5 % accidental torsion each way (12.8.4.2). The storey forces and the storey drift check (12.8.6, Table 12.12-1, the drift Cd δxe / Ie against 0.020 hsx) appear after a run; a drift over its limit is a problem too. Press {{ui:Make combinations}} again to bring the seismic cases into the combinations.

**The period from the analysis.** The approximate period Ta comes from the building's height. When you have run the analysis with the seismic cases, {{ui:Take the period from the analysis}} reads how far each floor moved under the forces and works out the period by Rayleigh's method, T = 2π √(Σ w δ² / (g Σ f δ)), once for X and once for Y; the seismic cases are made again with it. The period used is never more than Cu·Ta (ASCE 7-22 12.8.2), so a soft model cannot lower the base shear below that. Take the period again after the second run: it settles in a step or two. Un-tick {{ui:Period from the analysis}} to go back to Ta.

**Slender columns (ACI 318-19 6.6.4.5).** For a frame you call non-sway, a column whose k·ℓu/r is over 34 + 12·M1/M2 (at most 40) is designed for the magnified moment Mc = δns · M2: δns = Cm / (1 − Pu / 0.75 Pc), Pc = π² (EI)eff / (k ℓu)² with (EI)eff = 0.4 Ec Ig / (1 + βdns), and the minimum moment Pu (15 + 0.03 h). βdns (0.6 to start) is the share of the factored axial load that is sustained: type your own. A column whose Pu reaches 0.75 Pc fails with its own check. The report lists each slender column's numbers. In a **sway** frame a slender column is still "partly checked": its magnification needs a second-order analysis, which is not built.

**Slabs.** When the model has plates, a {{ui:Slab reinforcement}} block takes the plate moments of every strength combination and, by the Wood–Armer rule (bending and twisting together), works out the steel each layer needs per meter: bottom and top, in x and in y. You give the thickness, the cover and the bars; the table shows needed against given and the one-way shear against φVc, and a layer that falls short is a problem with its clause. Where the bars are too many for the slab to be tension-controlled (ACI 318-19 7.3.3.1), more bars add little: that layer is judged by its strength φMn, the bars of the other face left out, and the missing tension control is a problem of its own. Deflection, punching at columns and trimmer bars at openings are not covered, and a moment over a support converges slowly with four-node plates.

Every floor you list becomes a rigid diaphragm in the analysis: its beams carry no axial force from the floor's movement. The CraftScript export is not made for a model with floors.

## The report

{{ui:Report (PDF)}} and {{ui:Report (CSV)}} gain the concrete tables (assumptions, utilization by member, every clause), the seismic parameters and base shear, the forces on the floors and the drift table.

## A pretensioned beam

The {{ui:Pretensioned beam (ACI 318-19)}} block is in the {{ui:Analysis}} tab, with the concrete blocks. It checks one simply supported, pretensioned (precast) beam under uniform load, from figures you type: it does not read the drawn frame, so no member needs to be drawn. It is for members such as precast beams, and rectangular or flanged sections like a hollow core slab or a double tee when you type their properties.

It is in the lab build (0.16). It is an aid: the results are **for checking by an engineer**. The clause numbers and limits are from the SI edition and have not been compared with a printed copy or a published worked example.

### What you type

- **Section**: a {{ui:Rectangle}} (width b, depth h), or {{ui:Typed properties}}: area A, moment of inertia I, centroid above the bottom yb, depth h, width b of the compression face, web width bw and flange thickness hf (0 when there is no flange).
- **Strand**: the area of all strands together, fpu, the kind of steel, the stress at jacking fpi, the eccentricity below the centroid at midspan and at the ends, and the diameter. Until you type them, fpi stays at 0.75 fpu and the eccentricity at the ends stays equal to the one at midspan.
- **Losses**: the percent of the jacking stress lost at transfer and in all. The losses are typed, not calculated. The total is never less than the loss at transfer and at most 50 %.
- **Concrete**: f'ci at transfer, f'c, λ and the unit weight.
- **Span and loads**: the span, the self weight (leave it empty to work it out from the area), the superimposed dead load and the live load, each per meter of length.

A figure outside its range is brought back to the nearest limit. Lengths are typed and shown in the display unit; the strand diameter is shown in mm when a metric display unit would round it. Areas are in mm², the moment of inertia in mm⁴, stresses in MPa, loads in kN/m and moments in kN·m. The figures are saved with the model and each change is one step of Undo. Press {{ui:Check the beam}}; after a change, press it again.

### What each line means

Tension is positive. A line reads {{ui:OK}}, {{ui:Fails}}, {{ui:Look}} (something you must deal with that is not designed here) or {{ui:Not checked}}.

- **Strand stress at jacking**: against the lesser of 0.94 fpy and 0.80 fpu (Table 20.3.2.5.1).
- **Transfer** (24.5.3): the top and bottom stresses at midspan (with the self weight) and at the ends. Compression over its limit fails. Tension over its limit reads Look: bonded reinforcement is needed there, and it is not designed here.
- **Service** (24.5.2.1, 24.5.4): the stresses at midspan under the sustained load (self weight and superimposed dead load) and under the total load, and the class: U (uncracked), T (in transition) or C (cracked). For class C the stress lines read Look.
- **Bending strength**: φMn against Mu, the larger of 1.4 D and 1.2 D + 1.6 L. The strand stress at strength is the approximate one of 20.3.2.3.1, with no other reinforcement counted. When the stress left after losses is under 0.5 fpu the line is not checked. For a flanged section whose compression zone is deeper than the flange the line reads Look.
- **Least strength** (9.6.2.1): φMn against 1.2 Mcr. No waiver is applied.
- **Transfer length** and **development length** (25.4.8.1), for strand: Look when the development length is over half the span.

Failed lines and Look lines are listed in the Problems panel, and the table is part of the analysis report (PDF and CSV), which you can save after the analysis has run.

### Not checked

Shear, torsion, deflection and camber, end zone. Also not built: the losses themselves, harped or debonded strand shapes beyond the two eccentricities, other reinforcement, continuous beams, point loads, and stresses in service at the ends.

For a bracket on a column, see [Corbel checks](topic:corbels).
For the notched end of a precast beam, see [Dapped end checks](topic:dapped-ends).
