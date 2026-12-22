---
title: Flange plates (moment connection)
summary: Make a beam end rigid with a plate on each flange and one on the web, welded to the column in the shop and bolted to the beam on site.
section: tasks
order: 31
keywords: moment connection, moment, rigid, flange plate, flange plates, bolted flange plate, weak axis, column web, shear tab, cover plate, connect
---

Flange plates carry the beam's bending into the column: one plate lies on the top flange and one under the bottom flange, and a shear tab holds the web. All three are welded to the column in the shop and bolted to the beam on site.

## Where it works

- An I-shape beam that is upright and, in plan, **square** to a vertical I-shape column. It can be level or slope up to 30°.
- At the column's **flange**: the plates are straight, as wide as you set them.
- At the column's **web**: the plates are as wide as the column is clear between its flanges, with the corners at the web clipped for its fillets. From the tips of the column's flanges they narrow out to the width at the bolts. The beam stops clear of the column, so it can be swung in.

## Add flange plates

1. Select the beam.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Flange plates}}.
3. Every free end that meets a column that way gets them. Each beam end takes one connection.

{{ui:Apply to similar}} copies them to free joints like it; {{ui:Same settings for all like it}} changes the ones already there.

## Settings

The numbers it starts with are a place to begin, not a design.

- **Welds:** they start at 0, not decided. Until you enter the engineer's sizes, the drawings show them as PENDING and the Problems panel says so.
- **Flange plates: weld:** fillets, a complete joint penetration weld (CJP) or a partial joint penetration weld (PJP), along the whole edge at the column: its flange, or its web and both flanges. See below.
- **Flange plates:** thickness, width at the bolts, fillet weld, and the corner clip at a column's web (0 clears the fillet).
- **Flange bolts:** diameter, hole, grade, rows, row pitch, gauge and length. The plates end at the set distance past the last bolts.
- **The plate on the web** has the settings of a [shear tab](topic:shear-tabs). At a column's web it can be taller between the column's flanges than at the bolts.
- **At the column's flanges:** the beam stops clear of them, or goes in between.

## Sloped beams

- The flange plates turn with the beam. They are cut square, so each touches the column with one corner; the two are one piece, and their bolts start at different places along the beam.
- The plate on the web is plumb: its sides and its bolts are vertical, its top and bottom follow the slope. {{ui:Web plate at a sloped beam}} can make it square to the beam instead.
- The beam's end is cut square too. At a column's web all of it stops clear of the column's flanges, or only its far corner does: {{ui:Only a sloped beam's far corner is clear}}.
- A warning says when the slope leaves more than 5 mm between a plate's square end and the column.
- The site detail gives the slope and looks at the flange plates squarely; the column's drawing gives the angle the plates are welded on at.

## Complete joint penetration welds

Choose {{ui:Complete penetration (CJP)}} under {{ui:Flange plates: weld}}.

- With {{ui:CJP/PJP: bevel angle (°)}} at 0, the joint preparation is left to the shop's WPS: the symbol says CJP and nothing more, and the plate is cut square.
- With an angle, the plates are beveled at the column on their outer faces and cut short by the {{ui:CJP/PJP: root opening}}. The bevel is on the plate's shop drawing, in the [preparation list](topic:weld-preparation) and in the NC file.
- {{ui:CJP: back of the weld}}: back gouged and welded from the other side, or on a steel backing bar. The bar is on the symbol and in the notes, but it is not a part of the model or of the material list.

The numbers must come from a qualified or prequalified procedure: DetailCraft does not check them.

## Partial joint penetration welds

Choose {{ui:Partial penetration (PJP)}} under {{ui:Flange plates: weld}}, then give three values:

- {{ui:CJP/PJP: bevel angle (°)}}: the angle of the bevel on the plate's outer face.
- {{ui:PJP: bevel depth S}}: how deep the edge is beveled. It must be less than the plate's thickness; the rest of the edge is left square as the land. The bevel is on the plate's shop drawing, in the [preparation list](topic:weld-preparation) and in the NC file.
- {{ui:PJP: effective throat E}}: as the engineer gives it. It depends on the bevel angle, the welding process and the position, so DetailCraft does not work it out.

The symbol is a bevel groove on the arrow side with S(E) on its left, for example 12(9), and the angle under it; the notes repeat it. While the angle, S or E is 0, the symbol says PENDING in its tail and a warning asks for them. A root opening is optional: with one, the plates are cut short by it, as for CJP.

## Both faces beveled

{{ui:CJP/PJP: faces beveled}} chooses a single bevel (one face) or a double bevel (both faces), once a bevel angle is given.

- With both faces, the edge is beveled from each face and welded from both, and the back is gouged by the joint itself: there is no backing bar to choose. The plate's preparation is a double bevel.
- For PJP, S is cut on each face, so it must be less than half the plate's thickness; the land is what is left between the two bevels. The symbol shows the groove and S(E) on both sides of its reference line, and the notes say "on each face".

## On the drawings

The site detail of a moment connection shows its shop welds too, with their symbols on both sides of the plates; TYP. stands for the two flange plates alike. A weld with no size has PENDING in the tail of its symbol, and the notes say its type and size are still to be decided.

## Good to know

- The plates are in the column's assembly. The beam only has holes, in both flanges and the web.
- The plates lie right on the flanges: there is no gap for shims. If the fabricator wants one, agree on it and note it on the drawing.
- In the [frame analysis](topic:frame-analysis) the beam end is rigid.
- DetailCraft does not check strength: not the plates, the bolts, the welds, nor the column. At a column's flange, stiffeners in line with the plates are often needed and are not added. Have the engineer design the joint.
- Warnings use EN 1993-1-8 Table 3.3 minimums for edge distances and pitch, and say when a nut does not clear the beam's web or the web plate runs into the flange plates. Run [Constructability](topic:constructability) for the wrench.
- Beams skewed in plan are refused, and at a column's web so is a column that is not centered on its line.
- An older DetailCraft opens the model without the flange plates and says so; its end plates and base plates get their fillets all round again.
