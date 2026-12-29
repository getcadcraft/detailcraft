---
title: Dapped end checks
summary: Check the notched end of a precast concrete beam (the nib, the hanger steel and the re-entrant corner) from ACI 318-19 formulas, and see it drawn to scale. A first check for an engineer to review.
section: tasks
order: 51
keywords: dapped end, dapped beam, notched beam end, precast, nib, hanger steel, hanger stirrups, re-entrant corner, shear friction, bearing plate, development length, ACI 318-19
---

:::warning
These are first checks for an engineer to review, not a design sign-off. The checks work from the factored loads you type; prestressing strand in the nib, inclined hanger steel, anchorage at the beam end and seismic detailing are not checked.
:::

The {{ui:Dapped ends}} tab checks a dapped end: a precast beam notched at its end so that a shallow nib sits on the support. A dapped end can be typed on its own, or placed on an end of a concrete beam of the model, where its notch and bars are drawn (see below). Nothing is added to the printed reports.

## What to type

Press {{ui:Add a dapped end}}. Choose {{ui:Units}} for this end: US (inches, kip, psi) or SI (millimeters, kN, MPa). Switching converts the figures; the results do not change.

- **Geometry:** beam width and depth, nib depth, nib length from the beam end to the face of the notch, bearing plate length and the distance from the beam end to its center, the shear span a from the reaction to the middle of the hanger stirrups, how far the nib bars run past the face of the notch, and cover.
- **Materials and loads:** concrete and bar strengths, the concrete factor λ, the factored reaction Vu and horizontal force Nu. Nu is taken as at least 0.2 Vu.
- **Steel:** the horizontal nib bars, the hanger stirrups (count, legs, size), and the level and upright ties in the nib (two legs each).

The depth d is the nib depth less cover and half a nib bar. The bearing plate is taken as wide as the beam.

## Place it on a beam

Add the beam on the {{ui:Concrete}} tab first. Under {{ui:In the model}} choose the beam end from the list (a beam selected in the view is chosen for you) and press {{ui:Place on a beam end}}. A beam end takes one dapped end.

- The beam then gives the width, the depth and the cover; those fields are greyed. The rest stays as you typed it, and the checks use the beam's sizes.
- The 3D view shows the notch and the bars: the nib bars (turned up at the beam end, running past the face of the notch by your figure), the hanger stirrups in the full depth, the level ties and the upright ties. The beam's bottom bars stop at the full-depth face and its stirrups stay out of the nib. The bars are in the bar schedule.
- Click the nib in the view to open this tab at its record. The beam's drawing sheet shows the notch and, beside it, the dapped end's drawing with its check summary.
- Move or resize the beam and the notch follows. A beam too shallow or too short for it, a failing check, and bars that run into the beam's own bars are listed in {{ui:Problems}}; nothing is moved for you.
- {{ui:Remove from the model}}, or deleting the beam, leaves the record in this tab. Copying the beam copies it too.
- The IFC export writes the beam with the notched profile and its bars; DetailCraft reads its own file back with the record.

## What is checked

Each line shows its ratio of demand to capacity. The nib, hanger and shear lines take a strength reduction factor of 0.75 and bearing takes 0.65 (ACI 318-19 Table 21.2.1). For shear friction, the hanger steel and the ties, fy is taken as at most 420 MPa (the 60 ksi grade).

- **Bending and pull in the nib:** As = Vu a / (0.75 fy d) + Nu / (0.75 fy), against the nib bars.
- **Direct shear** at the nib and beam junction, by shear friction (22.9): Avf = Vu / (0.75 fy μ) with μ = 1.4λ; Vu against the upper limits of 22.9; the nib bars against 2/3 Avf + the pull steel; the level ties against half of the greater of the bending steel and 2/3 Avf. The line shows the worst of these.
- **Hanger steel** at the re-entrant corner: Ash = Vu / (0.75 fy).
- **Diagonal tension in the nib:** 0.75 (Av fy + Ah fy + 2λ √fc' b d) with the root and the 2 in psi units, against Vu. The upright ties (Av) and level ties (Ah) must each carry at least half of the steel force needed.
- **Bearing (22.8):** Vu against 0.65 × 0.85 fc' × plate length × beam width.
- **Anchorage (25.4):** the straight development length of the nib bars past the likely crack (the crack leaves the corner at 45°), with the factor 1.3 for bars with more than 300 mm of concrete below; and the hooked development length of the hanger stirrups between the bottom of the beam and the crack, with no credit for confining steel. The straight length assumes clear spacing and cover of at least one bar diameter.

Two limits of the method are listed under the table: a nib at least half the beam depth is advised (a warning), and a / d must be 1 or less. A note line appears when the hanger steel would sit inside the nib.

A line that fails is in {{ui:Problems}}; select it there to open the tab at that end. Each edit is one undo step, and the dapped ends are saved in the model file.

## The drawing

The drawing shows what you typed, to scale: the beam end and notch, the bearing plate and loads, the nib bars, the level and upright ties, the hanger stirrups and the two likely cracks as dashed lines. It is a picture of your input, not a bar layout design.
