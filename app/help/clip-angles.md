---
title: Clip angles
summary: Join a beam's web to a column with one or two angles, bolted or welded to the beam in the shop and bolted or welded to the column on site.
section: tasks
order: 31
keywords: clip angle, clip angles, double angle, single angle, web cleat, cleat, angle cleat, framing angle, simple connection, web connection, shear connection, bolted, welded, site weld, field weld, connect
---

Clip angles (web cleats) are short angles on a beam's web: one leg lies on the web, the other on the column. They are fixed to the beam in the shop, with bolts or a weld, and to the column on site, with bolts or a weld. DetailCraft places the angles, cuts the beam back, drills every hole, adds the bolts and the welds, and warns about edge distances and fit.

## Where it works

- An I-shape beam that is **level, upright and square** to a vertical I-shape column, at its **flange** or its **web**.
- A skewed or sloped beam is refused: use a [shear tab](topic:shear-tabs). Beams that frame into another beam are not built yet.

## Add clip angles

1. Select the beam.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Clip angles}} (or choose {{ui:Add clip angles}} in the {{ui:Properties}} panel).
3. Every free end of the beam that meets a column that way gets its angles. Each beam end takes one connection.

Select an angle or a bolt to see and change the settings. {{ui:Apply to similar}} copies them to every joint like it that has no connection yet.

## Settings

The numbers it starts with are a place to begin, not a design.

| Setting | Starts at | Meaning |
|---|---|---|
| Angle | L4x4x3/8 | Any angle of the catalog, for example L100x100x10 |
| Angles | Both sides of the web | One angle or two |
| Long leg of an unequal angle | On the beam | Which way round an angle such as L6x4x1/2 goes |
| Bolt diameter, Hole diameter, Bolt grade | 20, 22, A325 | The same for the shop and the site bolts |
| Bolt rows, Row pitch | 3, 75 | On both legs, at the same heights |
| Edge distance (top and bottom bolts) | 32 | The angle is rows × pitch + 2 × this long |
| Bolt group raised by | 0 | 0 centers the angles on the beam depth |
| Gap to the column | 13 | How far the beam stops short of the column |
| Bolt line on the beam, from the column | 60 | From the angle's heel |
| Bolt line on the column, from the beam web | 65 | From the angle's heel. With two angles the bolts are 2 × this + the web apart |
| To the beam web | Bolted in the shop | Or welded: then that leg has no holes |
| To the column | Bolted on site | Or welded: then that leg and the column get no holes and no bolts, and **Bolt line on the column** is not used |
| Fillet weld size | 6 | Of the shop weld and the site weld |

## Good to know

- The angles ship with the beam: they are in its assembly, its drawing and its weight. Their part marks start with a, and the two of a pair are the same piece. The [cut list](topic:cut-list) cuts them from bars.
- The bolts on the beam are marked as fitted in the shop on the assembly drawing and are left out of the site bolts on the [field connection sheets](topic:drawings).
- Welded to the column, each angle gets one site fillet down the outer edge of its leg, as long as the angle. The field connection sheet shows it with the site weld flag. A return at the end of the weld is not drawn and not counted in its length.
- No erection bolts are added to a welded joint: say on site how the beam is held while it is welded.
- Where two beams meet the two faces of one column web, weld both joints to the column, or bolt both through the same holes. With one welded and one bolted, the bolts through the column web can run into the welded angle, which has no holes for them; the clash check reports it.
- A warning says when there is no room for the fillet beside the angle on the column's flange or web, or when the angle reaches past the end of the column. It also says when the angle is shorter than four times the size of its site fillet. The size of the fillet is checked by [Constructability](topic:constructability).
- In the [frame analysis](topic:frame-analysis) the beam end is pinned, as with a shear tab.
- DetailCraft does not check strength, and the EN connection check does not cover clip angles. Warnings use EN 1993-1-8 Table 3.3 minimums for edge distances and pitch, and say when a bolt line is too near the angle's heel, or the angles do not fit the beam or the column.
- Bolts on both legs sit at the same heights. Run [Constructability](topic:constructability) to see whether a wrench reaches them, and move a bolt line if it does not.
- Two beams on opposite sides of a column web each get their own bolts: shared bolts are not made.
