---
title: Corbel checks
summary: Check a concrete corbel on a column to ACI 318-19 16.5, with shear friction, the main tension steel, closed ties and bearing under the plate, and see its section drawn to scale. A first check for an engineer to review.
section: tasks
order: 50
keywords: corbel, bracket, precast, shear friction, main tension steel, closed ties, bearing plate, column, ACI 318-19, 16.5, 22.9, 22.8
---

:::warning
These are first checks for an engineer to review, not a design sign-off. The checks work from the factored loads you type; anchorage of the main bars, the column itself and seismic detailing are not checked.
:::

The {{ui:Corbels}} tab checks a concrete corbel (a bracket) on a column. A corbel can be typed on its own, or placed on a face of a concrete column of the model, where the bracket and its bars are drawn (see below).

## What to type

Press {{ui:Add a corbel}}. Under {{ui:Geometry and loads}} give the width, the depth at the column face h, the depth at the outer edge h1, the projection, the cover, the distance av from the column face to the center of the bearing plate, the factored vertical load Vu and outward force Nuc in kN, and the plate. Under {{ui:Materials and bars}} give the concrete and bar strengths, whether the shear plane is cast with the column or against hardened, roughened concrete, and the main bars and closed ties you chose. The depth d is taken from h, the cover and half the main bar, to the bars at the top.

Unless you tick {{ui:Tension is prevented by the bearing detail}}, Nuc is taken as at least 0.2 Vu, and the line says so when it raised your figure.

## Place it on a column

Add the column on the {{ui:Concrete}} tab first. Under {{ui:In the model}} choose the column, the face and the height of the bearing surface (the top of the pad), and press {{ui:Place on a column}}. When a placed dapped end is over that column, its face and level are filled in.

- The column face gives the width; type a narrower width to use that. The other figures stay as you typed them.
- The 3D view shows the bracket (h at the column, h1 at the front), its bearing pad as a thin plate, the main bars anchored into the column with a hook turned down, a framing bar across the front and the closed ties. They are in the bar schedule. Click the bracket to open this tab at its record.
- When the nib of a placed dapped end lies on the pad (within the pad in plan, levels within 5 mm), the two are tied. {{ui:Take from the seated beam}} copies the shear Vu and the bearing length from the dapped end. A beam wider than the pad, or a nib plate reaching past it, is listed in {{ui:Problems}}.
- A corbel outside the column's height, a failing check and bars that run into the column's bars are listed too. {{ui:Remove from the model}}, or deleting the column, leaves the record in this tab.
- The IFC export writes the corbel as its own element (IfcBuildingElementProxy, object type CORBEL) under the column, with its bars.

This tab is in SI units (mm, kN, MPa) whatever units the model shows.

## What is checked

Every line takes the strength reduction factor 0.75 (Table 21.2.1); bearing takes 0.65.

- **Scope (16.5.1):** av / d must be 1 or less and Nuc must not exceed Vu. Otherwise the corbel is outside the method, one line says so and no steel is worked out.
- **Greatest shear (16.5.2.4):** Vu against the least of 0.2 fc bw d, (3.3 + 0.08 fc) bw d and 11 bw d, times 0.75. The limit is the same for a plane cast with the column and for one against hardened concrete roughened to about 6 mm (Table 22.9.4.4). For lightweight concrete it is different (16.5.2.5) and is not worked out: a note says so.
- **Shear friction steel (22.9):** Avf = Vu / (0.75 fy μ), with μ = 1.4λ for a plane cast with the column and 1.0λ against hardened concrete. An fy over 420 MPa counts as 420 here (20.2.2.4), and a line says so.
- **Bending at the face (16.5.4):** Mu = Vu av + Nuc (h − d), and the steel Af from it; **steel for the pull** An = Nuc / (0.75 fy).
- **Main tension steel (16.5.5.1):** the largest of Af + An, (2/3) Avf + An and the least amount 0.04 (fc / fy) bw d, against the bars you chose.
- **Closed ties (16.5.5.2):** Ah = 0.5 (Asc − An), where Asc is the steel required (not the steel you chose), spread over the upper two thirds of d below the main bars, against the ties you chose (two legs each).
- **Outer depth:** the depth at the outer edge, less cover and half a bar, at least half of d. The edge is taken at the front of the corbel, which is on the safe side of the code's outer edge of the bearing area.
- **Bearing (22.8):** Vu against 0.65 × 0.85 fc × the plate area. There is no increase for a larger supporting area. A note appears when the plate reaches past the straight part of the main bars or is wider than the corbel.

A line that fails is in {{ui:Problems}} and leaves it when you fix the figure. Each edit is one undo step, and the corbels are saved in the model file.

## The section

The drawing shows what you typed, to scale: the column edge, the outline with its sloped underside from h to h1, the plate at av, the loads, the main bars with the bar count turned down at the front, the closed ties in the upper two thirds of d, and the dimensions. It is a picture of your input, not a bar layout design.

## Not checked

Anchorage of the main bars at the front face (a welded cross bar or plate is needed) and into the column, the column, and seismic detailing: each is a note in the table so a missing line is not read as a pass.
