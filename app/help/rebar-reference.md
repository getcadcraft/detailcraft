---
title: Rebar reference
summary: Bar sizes, hook dimensions, shape codes, cut lengths and the bending schedule columns DetailCraft uses.
section: reference
order: 50
keywords: rebar, bar sizes, hooks, bend diameter, shape codes, cut length, bending schedule, bar list, astm a615, aci 318, csa g30.18, csa a23.3, canadian bars, metric bars, 10M, 15M, 20M, 25M, 30M, 35M
---

## Bar sizes

From ASTM A615/A615M Table 1 (inch-pound designations). Millimeters and kg/m are exact conversions of the published inch and lb/ft values. The lists show each size as, for example, "#5 (15.9 mm)".

| Bar | Diameter (mm) | Mass (kg/m) | Area (mm²) | Inside bend diameter | 90° hook leg, out to out (mm) |
|---|---|---|---|---|---|
| #3 | 9.5 | 0.560 | 71 | 6 db | 152 |
| #4 | 12.7 | 0.994 | 129 | 6 db | 203 |
| #5 | 15.9 | 1.552 | 200 | 6 db | 254 |
| #6 | 19.1 | 2.235 | 284 | 6 db | 305 |
| #7 | 22.2 | 3.042 | 387 | 6 db | 356 |
| #8 | 25.4 | 3.973 | 510 | 6 db | 406 |
| #9 | 28.7 | 5.060 | 645 | 8 db | 487 |
| #10 | 32.3 | 6.404 | 819 | 8 db | 548 |
| #11 | 35.8 | 7.907 | 1006 | 8 db | 609 |

In [DetailCraft settings](topic:settings) ({{ui:Rebar}}), **ASTM bar names** can show these bars by their soft-metric A615M names instead: #3 = #10, #4 = #13, #5 = #16, #6 = #19, #7 = #22, #8 = #25, #9 = #29, #10 = #32, #11 = #36 (the same bars; ACI 315-99 Table 1 lists both).

### Metric bars (BS 4449)

| Bar | Diameter (mm) | kg/m | Min. bend radius r (mm) | Hook leg = end projection P (mm) |
|---|---|---|---|---|
| H8 | 8 | 0.395 | 16 | 115 |
| H10 | 10 | 0.617 | 20 | 120 |
| H12 | 12 | 0.888 | 24 | 125 |
| H16 | 16 | 1.578 | 32 | 130 |
| H20 | 20 | 2.466 | 70 | 190 |
| H25 | 25 | 3.853 | 87 | 240 |
| H32 | 32 | 6.313 | 112 | 305 |
| H40 | 40 | 9.865 | 140 | 380 |

The mass is the nominal section times 7850 kg/m³. The radius and end projection are the minimums of BS 8666:2020 (its table of minimum dimensions; the former diameter is 2r). Footings in BS bars get hook legs of P and cut lengths by the BS 8666 formulas below. Choosing European steel in settings starts new footings with H16 mats and H20 starter bars in C30/37 concrete.

### Canadian metric bars (CSA G30.18)

| Bar | Diameter (mm) | kg/m | Area (mm²) | Bend diameter of a hook (mm) | Bend diameter of a stirrup or tie (mm) | 90° hook leg, out to out (mm) |
|---|---|---|---|---|---|---|
| 10M | 11.3 | 0.785 | 100 | 70 | 45 | 180 |
| 15M | 16.0 | 1.570 | 200 | 100 | 65 | 260 |
| 20M | 19.5 | 2.355 | 300 | 120 | 120 | 310 |
| 25M | 25.2 | 3.925 | 500 | 150 | 150 | 400 |
| 30M | 29.9 | 5.495 | 700 | 250 | 250 | 510 |
| 35M | 35.7 | 7.850 | 1000 | 300 | 300 | 610 |

You find these sizes in every list of bar sizes of footings, concrete elements and bars placed by hand, after the BS bars. Bar marks start with the size: 15MF1, 20MB2. 10M is not the US #10 written in soft metric: that bar is 9.5 mm.

Diameters, masses and areas are the nominal ones. The bends and hook legs are those of the Canadian standard hooks as the Ontario Ministry of Transportation prints them in its standard drawing SS112-1 (March 2022). The bend diameters are those of grade 400R. Those of grades 400W and 500W are the same or smaller, so a bar bent to these suits either grade.

What is checked, and what is not:

- DetailCraft does not check to CSA A23.3. Its lap and development lengths, cover, spacing and least steel are not in the app. The drawing of a concrete element with these bars says so.
- The checks of the design code you chose, ACI 318-19 or EN 1992-1-1, are made with the bar's own diameter and area.
- They take the strength of the bar's grade: 400 MPa, or 500 MPa when 500 or more is set. A lower strength is taken as typed. With 420 MPa set, the checks of a concrete element take 400 and {{ui:Problems}} says so; the table of a footing's checks names the strength it took. Set 400, because the drawings print the strength that is set.
- A hooked anchorage is never passed. The code's hook length is for its own hook, and these bars have the Canadian one. Where a footing's bar is long enough without its hook, it passes as a straight bar.
- The straight ends of the hooks of stirrups and ties come from the design code you chose, and those of a hook put on a bar placed by hand from ACI 318-19. They are not Canadian figures.

Dapped ends and corbels take ASTM bars only. Sizes 45M and 55M are not in the lists.

A model with Canadian bars cannot be opened by an older DetailCraft, which says so.

## Hooks

Canadian bars: the hooks in the table above. ASTM bars: standard 90° hooks from ACI 318-19 Table 25.3.1: inside bend diameter 6 db for #3 to #8 and 8 db for #9 to #11, with a straight extension of 12 db past the bend. The hook leg, measured out to out, is half the bend diameter + db + 12 db.

If a mat bar's hook does not fit in the footing depth inside the cover, DetailCraft shortens the leg to fit and lists a warning.

## Shapes

Footings use three of the shapes below, S, L and U. The bending schedule prints them as DetailCraft's codes, as ACI 315 types or as BS 8666 shape codes: choose **Bending schedule shape codes** in [DetailCraft settings](topic:settings) ({{ui:Rebar}}).

| Code | Shape | Dimensions |
|---|---|---|
| S | Straight | A = length |
| L | One 90° bend | A = main leg, B = hook leg, both out to out |
| U | Two 90° bends on the same side | A = middle, B and C = the two legs, out to out |
| T | Closed tie with two 135° hooks | A = width and B = height, outside; C = the hook's straight end |
| K | Any other bends | A, B, C … = the legs, centre line to centre line, to where the legs would meet; a bar placed by hand may give each corner its own radius and may leave one plane |

These five are the shapes of a [bar placed by hand](topic:reinforced-concrete#bars-placed-by-hand-and-sets-along-a-path). Its bends are those of the same bar in a concrete element, and its cut length is worked out the same way. A placed bar may also have [a hook or end fitting at each end, and cranks](topic:reinforced-concrete#ends-cranks-flip-and-split); hooks and cranks add to the cut length.

Mat bars with {{ui:End hooks}} on are U; without, S. Starter bars with {{ui:Hook at the bottom}} on are L; without, S.

The closed stirrups and ties of beams and columns are shape T, or T90 when their hooks are 90° instead of 135°: A and B are the outside width and height, C the hook's straight tail. A column's cross-ties are shape CT: A is the length out to out, B the tail of the 135° hook, C the tail of the 90° hook.

| DetailCraft | BS 8666:2020 | ACI 315-99 (Fig. 10) |
|---|---|---|
| S | 00, L = A | no type number |
| L | 11, L = A + B − 0.5r − d | no type number: the figure has no bar with one hook |
| U | 21, A and C the legs, B the middle: L = A + B + C − r − 2d | Type 2, hooks A and G, straight B |

With BS 8666 or ACI 315 codes the schedule's A, B and C columns follow that standard's lettering (the middle of a U is B).

## Cut length

For BS 4449 bars the cut length is the BS 8666 formula of the bar's shape code (above). For ASTM and Canadian bars it is the exact length of the bar's centerline: the straight parts plus the bends as arcs at half the bend diameter plus half the bar diameter. It is not worked out from a table of bend deductions, so it can differ by a few millimeters from a schedule that uses one.

## Layout

- Bottom mat: bars along L form the lower layer, bars along B sit on them. Each set is spread evenly across the footing inside the cover, at the spacing you give or closer, with at least two bars.
- Starter bars: a grid of bars along L and along B at the spacings you give, centered on the footing, standing on the mat and projecting above the top by the projection you give. Each hook points outward.

## Checks

| Check | Rule | Result |
|---|---|---|
| Room for bars | Cover on both sides leaves space for the bars | Refused if not |
| Depth for two layers | Depth minus two covers holds both mat layers | Refused if not |
| Starters fit | The starter grid fits inside the cover | Refused if not |
| Clear spacing | At least the larger of 25.4 mm and db (ACI 318-19 25.2.1; aggregate size not checked) | Warning |
| Hook depth | Hook leg fits in the depth inside the cover | Warning, leg shortened |
| Starter hooks | Each hook stays out of the cover, and inside the concrete, on the side it points at | Warning |

## Laps in long bars

A bar longer than the stock length is cut into pieces that lap. The lap length is the code's: ACI 318-19 25.5.2.1 (Class A or Class B by the share of bars lapped at one section and the steel provided) and EN 1992-1-1 8.7.3 (α6 from the share lapped, 1.0 to 1.5). With the staggered pattern at most half the bars lap at one section, so the length is worked out for that share. Pieces of different length get their own bar marks, and the schedule weighs every lap. See "Where the laps go" in [Detail reinforced concrete](topic:reinforced-concrete#where-the-laps-go).

## Bending schedule columns

The {{ui:Bending schedule}} tab and its CSV have these columns: Bar mark, Size, Shape, A (mm), B (mm), C (mm), Count, Cut length (mm), Total length (m), Volume (dm³), kg/m, Weight each (kg), Total weight (kg), Used for.

The volume column and the totals per bar size are in the lab build. Volume is the steel volume of all the bars of a mark: the bar's area (from the bar table, or π d²/4 for a size read from a file that the table does not have) times the total length. 1 dm³ is one liter, or 0.001 m³. For BS 4449 and Canadian bars, volume times 7850 kg/m³ is the weight; ASTM weights and areas are the published nominal figures, so the two differ slightly.

After the bars comes one total line for each bar size, smallest first, with its count, total length, volume and weight, and then the grand total, which is the sum of those lines. Each line is rounded as it is written, so the grand total can differ by 0.1 kg from the rebar weight shown in Properties. The printed bar-bending sheet shows the same volume column and totals. End fittings are listed in their own rows and are not in the totals.
