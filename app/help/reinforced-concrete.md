---
title: Detail reinforced concrete beams, columns, slabs and walls
summary: Draw concrete walls and slabs by clicking, or add beams, columns, slabs and walls by grid, give them bars, stirrups and ties, check laps and anchorage against ACI 318-19 or EN 1992-1-1, and make shop drawings and bar-bending sheets.
section: tasks
order: 91
keywords: welded mesh, mesh sheets, wire mesh, fabric, reinforced concrete, rebar, reinforcement, beam, column, slab, wall, stirrups, ties, links, hooks, laps, lap splice, anchorage, development length, ld, ldh, lbd, cover, spacing, trimmers, openings, mats, bar marks, bending schedule, bar bending schedule, bbs, shop drawing, ACI 318, EN 1992, Eurocode 2, IfcReinforcingBar, IFC import
---

The {{ui:Concrete}} tab below the view details the bars of concrete beams, columns, slabs and walls. You give the sizes and the bars; DetailCraft places every bar, numbers it, checks the laps, the anchorage, the cover and the spacing against the clause they come from, and draws it.

:::warning
DetailCraft details the bars you give it. It does not design them. Every result is for checking by an engineer.
:::

## Open the Concrete tab

Choose the {{ui:Concrete}} tab below the view. In a ribbon layout, {{ui:Concrete}} is in the {{ui:Modeling}} tab beside {{ui:Footing}}. With the drafting style's command line, type {{cmd:CONCRETE}}.

## Draw walls and slabs in the view

Choose {{ui:Draw walls}} or {{ui:Draw a slab}} at the top of the {{ui:Concrete}} tab. The same tools are {{ui:Concrete wall}} and {{ui:Concrete slab}} in {{ui:Place}} › {{ui:More}} and in the {{ui:Modeling}} tab of a ribbon layout. With the drafting style's command line, type {{cmd:WALL}} or {{cmd:SLAB}}. Draw in the plan or the 3D view, not in an elevation.

Every click falls on one level. In the plan it is the level shown; in 3D choose it on the right. A click near a grid intersection takes the intersection. Anywhere else the point is rounded to the {{ui:Pick step (mm)}}.

**Walls**

1. On the right, set {{ui:From level}}, the {{ui:Thickness (mm)}} and {{ui:Up to}}: {{ui:The next level up}}, a level, or {{ui:A height}} you type.
2. Click where the center line of the wall starts, then where it ends. An outline shows the wall before you click.
3. Go on clicking: each click adds one more wall that starts where the last one ended. Click the first point again to close the ring.
4. Press {{key:Enter}}, or choose {{ui:End the chain}}, to stop. {{key:Esc}} ends the chain too; pressed again it puts the tool away.

**Slabs**

Set {{ui:Top at level}} and the thickness, and click two opposite corners. {{key:Esc}} after the first click lets go of that corner.

Each wall and each slab is one undo step and gets the same starting bars as one added by grid. Undoing the last wall ends the chain. So does a change of the levels that would give the next wall another height; a level that is only renamed is followed.

## Add an element by grid

Concrete elements are placed on the model's grid lines and levels, so set those up first (left panel).

1. In {{ui:Add by grid}}, choose the {{ui:Element}}: {{ui:Concrete beam}}, {{ui:Concrete column}}, {{ui:Slab}} or {{ui:Wall}}.
2. Pick the grid lines and levels:
   - a beam runs from one grid intersection to another, its top at the level;
   - a column stands at an intersection, from one level to another;
   - a slab fills the rectangle between two numbered and two lettered grid lines, its top at the level;
   - a wall runs along its center line from one intersection to another, from one level to another.
3. Give the size and choose {{ui:Add}}. The element is selected and its fields open in the {{ui:Properties}} panel.

Each element starts with bars that are starting values, not design: change them to the engineer's.

## Change the bars

Select the element (in the view, or its name in the {{ui:Concrete}} tab). The {{ui:Properties}} panel shows:

| Element | What you set |
|---|---|
| Beam | Width, depth, clear cover; top and bottom bars (size, number, straight or 90° hook at the ends); side bars; stirrups (size, 135° or 90° hooks, the first one's distance from the support face, the end zone length and spacing, the spacing between); support lengths; lap lengths |
| Column | Width, depth across, rotation, cover; longitudinal bars on each face; ties as for stirrups; cross-ties (none, where the code needs them, or chosen by hand); what the bars do at the top (lap with the column above, hook into the floor, or stop) |
| Slab | Thickness, size, top, covers; bottom mat and top mat each way (size and spacing) or welded mesh sheets in either layer; U-bars round the edges; trimmer bars; openings |
| Wall | Thickness, cover, one or two layers, horizontal and vertical bars (or welded mesh sheets on the near or far face), U-bars at the ends, vertical bars lapped above or not, trimmer bars, openings |

Each change is one undo step. A change that cannot be built is refused and the status bar says why, for example "The opening does not fit inside the element with its cover." For the rotation of a column, the top of a slab, the cover of a slab or a wall and the place and size of an opening, a number outside the range is refused with the name of its box and the range, for example "Width (mm): enter a number from 50 to 100000."

Stirrups and ties are closed, with both hooks at one corner; the closer spacing covers at least the end zone length you type. A beam's bars run into a concrete column at its ends to the column's far face less cover; where no column is there, give the {{ui:Support length at the start (mm)}} and at the end.

### Set out by a rule

Beside each spacing field, **Set out by** says how the bars are placed over the width (or, for stirrups and ties, over an end zone or the middle):

- **Largest spacing**: the fewest bars with the spacing no more than the number you type. This is how bars were always placed, so files saved before this open unchanged.
- **Fixed number**: that many bars, evenly from the first to the last. A mat needs at least two; a zone may have one.
- **Number at a spacing**: that many bars at the typed spacing from the start. If they do not fit, the form says how many do and the typed spacing is used meanwhile.
- **Smallest clear gap**: the most bars that fit with at least that gap between them (the bar's diameter is taken into account). If not even two bars fit, the typed spacing is used and a message says so.

The line **Result** shows the count and the true spacing, for example "7 bars at 183 mm". When the slab or beam changes size, the count follows the rule. The clear-spacing and maximum-spacing checks run on the true spacing, and the schedule shows the weight of each mark. The rule is saved in the file only when it is not the usual largest spacing.

**Beam main bars.** A beam's top and bottom bars have {{ui:Set out by}} beside the number: **Number typed** (as before), **Largest spacing**, **Number at a spacing** or **Smallest clear gap**. With the gap, the count is the most bars that fit across the width inside the cover and stirrups, the bar diameter counted, and **Result** shows for example "5 bars at 61 mm". Make the beam wider and the count rises; the clear-spacing check, the lap length and the schedule weight all use that count and the true spacing. If not even two bars fit, the typed number is used and a message says so. The rule is saved only when you choose it; older files open as they were. A fixed number is not listed here: that is **Number typed**.

With **Largest spacing**, type the spacing between bar centers; the bars are the fewest that keep that spacing or less across the width inside the cover and stirrups, spread from side to side, and **Result** shows for example "4 bars at 103 mm". With **Number at a spacing**, type the number and the spacing: the bars stand that far apart, center to center, with the group centered in the width. If they do not fit (or only one is asked for), the typed number of bars is kept, spread across the width, and the checks list says why. Both work for top and bottom bars; the clear-spacing check, the lap length, the section drawing and the schedule weight use the bars as placed.

## Laps and anchorage

Bars longer than the {{ui:Stock bar length (mm)}} (12000 to start with) are cut into pieces, lapped. {{ui:Laps of the bar groups}} below the element's properties sets where the laps go (see "Where the laps go"). The table {{ui:Laps and anchorage}} lists every lap and every anchorage: what is needed, with the clause and its terms, and what the detail has.

- A lap length of 0 means "as needed": the length the code gives, rounded up to 25 mm.
- A wall's horizontal bars are lapped as top-cast bars (ACI 318-19 ψt = 1.3, EN 1992-1-1 poor bond), for they have more than 300 mm of fresh concrete under them.
- In a beam, a lapped piece lies against the other toward the middle of the depth, so it does not run into the next bar or the stirrup.
- Type your own lap length to use it instead. If it is shorter than needed, it is a problem (see below), and it is marked * in the table.
- Anchorage is measured from the support face to the bar's end inside the support. A beam with no known support says so instead of checking it.
- A column standing on a footing laps with the footing's starter bars, and on another column with that column's bars: their lap is checked too.

### Where the laps go

{{ui:Laps on a group of bars}} offers three patterns. They apply to a beam's top and bottom bars, a column's bars, and the bars of a slab or wall.

- {{ui:At equal steps}}: every bar of the group laps at the same sections, spread evenly along the run (how it was before).
- {{ui:Staggered}}: every other bar laps further along, 1.3 lap lengths from its neighbor, so no more than half the bars lap at one section. The lap length is worked out for that share. In EN 1992-1-1 that is ρ1 and α6 of 8.7.3 (half the bars: α6 = 1.41 instead of 1.5). In ACI 318-19 the share does not change the length: the class set in Settings stays, and Class A is yours to choose only when at most half the bars lap and the steel provided is at least twice what is needed (DetailCraft does not know the steel needed). The schedule then lists the two cut lengths with a mark each, and the weight counts every lap.
- {{ui:At positions}}: type the places of the lap centers, in millimeters along the member from its start (a beam from its start, a column from its base, a slab or wall along the bar from the edge). Every bar laps there. You can also drag a lap: see below. A place outside the bars or closer than one lap to another is not used and is listed under the checks; if the pieces are still longer than the stock length, that is listed too.

**Drag a lap in the view.** Select a beam; each lap shows a grip (an orange ball on the bar). Press it and drag along the bar: the lap keeps its length and moves with the pointer, in 5 mm steps. It stops, and the status line says why, at a zone with no laps (for that layer), at the end of the bar, or one lap length from the next lap. There is one grip for each lapped bar, on the bar's own line; zoom in to tell neighboring bars apart. A drag moves the lap of that bar only, in one undo step. Hold {{key:Shift}} to move every bar of that layer to the place you drag to; the other layer stays. Beams only: columns, slabs and walls keep one list of places for the element, changed by typing them. The grip needs a view that is not looking straight along the bar.

### A lap for one bar

A beam keeps its lap places for each layer (top, bottom) and for each bar. A bar with places of its own uses them; else it uses the places of its layer; else the pattern chosen above decides. So a bar you have dragged stays where you put it when you change the pattern, and the other bars of a staggered group stay where they were.

Under {{ui:Places per layer and per bar}} (shown with {{ui:At positions}}, or once a bar or layer has places of its own) type a list for the top or the bottom bars, or leave it empty to use the list above. Below it each bar with places of its own is listed with {{ui:Remove}}, which puts it back with its layer; {{ui:Same for every bar}} clears them all for that layer. Bars are counted across the width of the beam, from 1.

In a layer where bars have places of their own, or with {{ui:At positions}}, each lap's length follows the share of the layer's bars lapped within one lap length of it, and {{ui:Laps and anchorage}} shows the share when it is under 100 %. In EN 1992-1-1 (8.7.3) a smaller share gives a shorter lap: one bar of four lapped on its own counts as 25 %. In ACI 318-19 the share does not change the length: the class set in Settings stays. A lap length you type is used as typed.

If you lower the number of bars, the places of bars that no longer exist are dropped, and {{ui:Problems}} says which. The note goes when you next change the places of that layer.

{{ui:Mark a zone with no laps}} adds a zone (from, to, and the bars it covers: all, top or bottom), for the middle of a beam's bottom bars or the ends of a column. Laps keep out of it: a lap that touches a zone moves to the nearest place, in 25 mm steps, where every piece is still within the stock length. A lap that cannot is listed under the checks with its place, and stays where it was. A zone can bring the laps of two neighbors closer than the stagger distance.

{{ui:Lapped bars are drawn}} chooses {{ui:Side by side}} (the lapped piece sits one bar diameter beside the other), {{ui:One line, a tick at each end of the lap}} or {{ui:One line, a lap mark}}. This also sets where the bars sit in the 3-D view and the IFC file, and the marks are drawn in the view and on the shop drawing; cut lengths and weights do not change.

Not covered: cranks and couplers in the bars of concrete elements, welded splices, laps in the curved bars of concrete elements. A bar placed by hand takes [hooks, end fittings and cranks](topic:reinforced-concrete#ends-cranks-flip-and-split). Bars placed by hand, straight, bent or curved, have their own laps: see [Laps on placed bars](topic:reinforced-concrete#laps-on-placed-bars).

**ACI 318-19** (SI): straight bars in tension 25.4.2.3 (the table, with ψt, ψe, ψg, λ), standard hooks 25.4.3.1 (ψr 1.6 and ψo 1.25 taken unless known otherwise), bars in compression 25.4.9.2, tension laps 25.5.2.1 (Class B, or Class A in the settings), compression laps 25.5.5.1 (over fy 550 MPa, not less than the tension lap).

**EN 1992-1-1**: anchorage 8.4.4 with fbd from 8.4.2 (good or poor bond), laps 8.7.3 with α6 for every bar lapped at one section. γc, γs and αct start at the recommended values; set your national annex's.

## Bars placed by hand, and sets along a path

Choose {{ui:Place bar}} in the {{ui:Concrete}} tab. In the panel on the right pick the bar size and the shape, type its legs (the drawing names them as the bar schedule's columns do; see [Rebar reference](topic:rebar-reference#shapes)) and the clear cover.

1. **Place.** Click a face of a concrete element: the bar lies in that face's plane, moved inside by the cover plus half the bar. A click away from the concrete uses the level or grid plane chosen under {{ui:Draw on}}. Nodes, concrete corners and edges and bar ends snap.
2. **Turn.** Move the pointer to turn the bar in steps of 15°, or type the angle. Click, press {{key:Enter}} or choose {{ui:Set bar}}.

A bar of {{ui:Any other bends}} is drawn point by point on a face or plane; {{key:Enter}} makes it, {{key:Backspace}} takes the last point off. A node snapped above or below the first face keeps its place in space, so the bar may leave one plane.

### Curved bars and bars out of one plane

With {{ui:Any other bends}} chosen you can also type the bar, one point on each line as `x, y, z, radius` in the model's axes, and choose {{ui:Make bar}}. The points are where the straight legs would meet. `z` and the radius may be left out, and `@` counts from the point before. The radius is measured to the bar's centre line; without one the corner takes the least bend of the bar size. A large radius makes a long curve: a bar with 3000 mm straight, a 4000 mm radius turning 60° and 3000 mm straight is typed as `0, 0, 0`, then `5309.4, 0, 0, 4000`, then `7964.1, 4598.1, 0`. A bar that turns through a half circle or more at one point is refused: give the bend two corners instead.

In {{ui:Properties}} the same points are listed in the bar's own axes, with the third coordinate and the radius where the bar has them. Drag the orange grip on a point to move that point; it moves in the plane that faces you most, so turn the view to move it another way. The first point's grip moves the whole bar. A radius under the least bend of the size is accepted and noted in Properties.

### A set along a path

Select a placed bar and choose {{ui:Along a path}}. Click the path's points, or type them as `x, y, z` (`@dx, dy, dz` counts from the point before), and choose the rule: largest spacing, fixed number, number at a spacing or smallest clear gap. Every bar and the count show before you choose {{ui:Make set}} or press {{key:Enter}}.

Each bar stands square to the path and turns with it. At a corner no bar is closer to it than half a spacing, unless the rule puts one on the corner itself (it then takes the bisecting plane). With a largest spacing, a bar is added when needed so that no two neighbours are farther apart than you typed. {{ui:Left free at the start}} and {{ui:Left free at the end}} shorten the run; {{ui:Side of the path}} turns the bars to the other side.

### Changing them

Select a bar or a set. {{ui:Properties}} holds the mark, size, shape, legs, turn, place or path points and rule, and reads out the number of bars, cut length, total length and weight. Drag the orange grips to move a path point, or a single bar's place and turn. {{ui:Move}}, rotate, mirror, copy and {{ui:Delete}} work as for other parts, and each change is one undo step.

Placed bars are listed in the bar schedule, its CSV, the bending sheets and the IFC export, where a set is one group; DetailCraft reads its own export back as placed bars. A model that holds them cannot be opened by an older DetailCraft, which says so; a model with a curved bar or a bar out of one plane needs a newer DetailCraft still. They are not checked for cover or spacing, and laps are put into them only when you ask.

### Ends, cranks, Flip and Split

Select a placed bar or set: these are in {{ui:Properties}}, under {{ui:Ends}}, {{ui:Cranks}} and {{ui:Split a set}}, with the {{ui:Flip}} and {{ui:Flip side}} buttons between. A closed tie already has its hooks and takes none of the ends or cranks.

**Ends.** {{ui:Start}} and {{ui:End}} each take {{ui:Plain}}, {{ui:Hook}}, {{ui:Threaded}}, {{ui:Coupler}} or {{ui:Headed}}. A hook is 90, 135 or 180 degrees. Its bend starts where the bar ended, at the bend radius of the bar size, so the legs you typed stay as they are and the bend and tail are added to the cut length; the panel says how much. It turns toward the next leg of a bent bar, and to one side on a straight bar ({{ui:Flip side}} changes that). The tail comes from the size table where it has one: ACI 318-19 main bars at 90 and 180 degrees. For 135 degrees, and for EN 1992-1-1, the table has none: type the tail. Until you do, the bend is drawn without a tail and the cut length does not include one.

**Fittings.** A threaded end (a marked length), a coupler (a sleeve) and a headed end (a square plate) take the sizes you type. No maker's sizes are built in: a size left blank is drawn from the bar diameter and shown as "?" in the schedule. A fitting does not change the cut length unless you type a {{ui:Cut length allowance (mm)}} (with a minus to take off). The schedule, its CSV and the bending sheets count fittings in rows of their own, one for each kind, bar size and set of sizes.

**Cranks.** {{ui:Add a crank}} puts two opposite bends, at the bend radius of the bar, that shift the bar sideways by the {{ui:Offset (mm)}} over the {{ui:Length (mm)}}; the rest of the bar runs parallel. {{ui:At, from the start (mm)}} places it, and so does the grip on the bar. A crank must lie on a straight, clear of the other bends and of the ends. Its slope may not be steeper than 1 in 6 (a common detailing rule that DetailCraft applies) unless you tick {{ui:Allow steeper than 1 in 6}}. Cranks may shift in the bar's plane or square to it. A new crank starts with an offset of twice the bar diameter over ten times that length (a slope of 1 in 10), 1000 mm from the start where there is room; change its numbers to what you need. A bar takes at most 8 cranks.

A crank's bends count as bends for laps: a lap stays clear of them by the same distance as of any bend. To crank one bar of a lap so that it lies beside the other, set the offset to about a bar diameter, put the crank just before the lap and tick {{ui:At a lap: only the piece before it joggles}}. The other piece then stays on the line, and the side by side drawing offset is not added to the pieces at that lap.

**Flip and Flip side.** {{ui:Flip}} changes the start and the end round: hooks and fittings move to the other end, while the bar, its cranks and its laps stay where they are. {{ui:Flip side}} turns a bent bar to the other side of its line. Both work on a bar or a whole set and are one undo step.

**Split a set.** Type the number of the bar in {{ui:Second set starts at bar}}, or a distance in {{ui:or at a place along the path (mm)}}, and choose {{ui:Split a set}}. The one set becomes two. No bar and no lap moves, and each set is then edited on its own. Where a half cannot be described by the rule it had, its rule reads {{ui:Places kept from the split}} until you choose another. Undo joins them again.

**Drawings and IFC.** Hooks and cranks are part of the bar's line in every view, on the drawings and in the IFC file. A bar with ends or cranks has rows of its own in the schedule, with its shape sketched. In the IFC file each fitting is an element of its own, tied to its bar, with the typed sizes as properties; DetailCraft reads them back with the bar. A model that uses any of this needs a newer DetailCraft.

### Laps on placed bars

A placed bar or set longer than the {{ui:Stock bar length (mm)}} can be cut and lapped, whatever its shape. Select it and set {{ui:Laps}} to {{ui:Worked out}} or {{ui:By hand}}; {{ui:None}} leaves it in one piece, as a new bar is.

**Where a lap may lie.** A lap lies on a straight, or on a curve whose radius is at least the number of bar diameters in {{ui:Laps on curves from radius (bar diameters)}} (20 to start with), partly or wholly. It stays clear of every tighter bend by the number of bar diameters in {{ui:No lap within (bar diameters) of a bend}} (5 to start with). No design code's rule for laps in curved bars is used: the lap length is that of a straight bar. These two settings and the stock length are in the {{ui:Concrete}} tab and apply to the whole model: changing either one moves the laps and changes the pieces of every lapped bar.

**Worked out.** DetailCraft uses the fewest laps that keep every piece within the stock length, spread as evenly as the bends allow. If a straight is too short to hold a lap and the bar cannot be cut without it, the laps are refused: the message names the straight by its number and gives its length, and the bar stays in one piece.

**Lap length.** From the design code, rounded up to 25 mm, using the cover, the clear spacing and {{ui:Top bar}}. The cover is the one typed when the bar was placed on a face, else that of a beam's bottom bar (50 mm). The clear spacing is that of the set. You can type either one. The note under the choices names what was used. In EN 1992-1-1 the length also depends on the share of bars lapped at one section; in ACI 318-19 it does not.

**By hand.** Drag a lap's grip along the bar in the view. It stops at a bend's clear distance, at the end of the bar and at the next lap. A drag moves the lap of that bar only; hold {{key:Shift}} to move it on every bar of a set. Each drag is one undo step. You can also type the lap centers, measured along the bar from its first end: every bar of a set then takes them. A typed place too close to a bend moves to the nearest allowed place. A piece longer than the stock length is listed under the laps.

**Sets.** {{ui:Lapped at one section}} set to {{ui:Half the bars}} puts the laps of neighboring bars 1.3 lap lengths apart, so they alternate between two sections.

**The three drawings.** {{ui:Draw as}} chooses {{ui:Side by side}} (the second bar of each lap lies one bar diameter beside the first, in the bar's plane or square to it), {{ui:Ticks}} or {{ui:Lap mark}}. It applies in 3D, in the views, in the IFC file and on the drawing: {{ui:Reinforcement drawings}} has one sheet for each lapped bar or set.

**Schedule and IFC.** Each piece is a line with its own shape and cut length, lettered after the bar's mark (a, b, c). Together the pieces are as long as the bar plus its laps. In the IFC file each piece is its own reinforcing bar.

**Curved bars and bars out of one plane.** Each piece has the radius of the curve it lies on; the second bar of a lap on a curve is drawn on a radius one diameter larger or smaller, and on a bar out of one plane it is moved in the plane of the legs at the lap. Ticks and lap marks stand across the bar where it runs. The schedule gives the radius and says {{ui:not in one plane}} in the {{ui:Used for}} column, and keeps apart pieces that differ only in a radius or in the turn out of the plane. The bending sheets draw such a piece's true shape with its radii, with two views when it is not in one plane; a lapped bar out of one plane has its drawing sheet in two views too: the plane of its first legs and a view square to it.

**A bar read from a file.** Select one or several bars that came in from an IFC file and choose {{ui:Make it a placed bar}}. Each becomes a bar with any bends, keeping its points, bend radii and mark, and can then be edited and lapped. A bar whose size is not in the bar table stays as it was read.

**Limits.** A placed bar is straight legs joined by circular bends; splines and spirals cannot be placed. Cut lengths are along the centre line. Where a lap cannot be laid, {{ui:Properties}} says why; it is not listed under {{ui:Problems}}. A set shows lap grips for its first 200 laps only. The second bar of a side by side lap is not checked against the faces of the concrete.

## Dapped ends and corbels on members

A beam end can carry a [dapped end](topic:dapped-ends) and a column face a [corbel](topic:corbels), placed from their own tabs. The member is then drawn with the notch or the bracket, their bars join the bar schedule, the member's drawing sheet and the IFC export, and a beam whose nib lies on a corbel's pad is tied to it (the seat). Copy and paste takes a concrete member together with what is placed on it.

## The checks

Every check that fails is in the shell's Problems panel (source {{ui:Reinforcement checks}}), and in the element's {{ui:Checks}} list:

| Check | ACI 318-19 | EN 1992-1-1 |
|---|---|---|
| Cover | Table 20.5.1.3.1, by exposure | Bond minimum, Table 4.2 (durability cover is yours to give) |
| Clear spacing of bars | 25.2.1 (beams, slabs, walls), 25.2.3 (columns) | 8.2 (2) |
| Stirrup spacing | 9.7.6.2.2 | 9.2.2 (6) |
| Beam minimum steel | 9.6.1.2 | 9.2.1.1 (1) |
| Beam side bars over 900 mm deep | 9.7.2.3 | not checked |
| Column steel ratio, number of bars | 10.6.1.1, 10.7.3.1 | 9.5.2 |
| Ties: spacing, size, cross-ties | 25.7.2.1, 25.7.2.2, 25.7.2.3 | 9.5.3 (1), (3), (4), (6) |
| Slab spacing, minimum steel | 7.7.2.3, 24.4.3.2 | 9.3.1.1 |
| Wall spacing, minimum steel, two layers | 11.7.2.1, 11.7.3.1, 11.6.1, 11.7.2.3 | 9.6.2, 9.6.3 |
| Laps, anchorage | as above | as above |

The aggregate size is not known, so the clear spacing is checked without it.

## Openings, trimmers and edge bars

Choose {{ui:Add an opening}} under a selected slab or wall and set where it is and its size. Bars it crosses stop at cover from its edge. Trimmer bars are added each side, in the same layer, carrying half the area of the bars cut, one anchorage length past the opening. That is DetailCraft's starting rule, not a code clause: change the {{ui:Trimmer bars}} to the engineer's. Corner bars are not added. When the edge of the slab or wall leaves no room for a trimmer, or cuts its length past the opening, the checks say so.

U-bars round a slab's free edges and at a wall's ends have legs one lap length long. At a wall's ends they stand at the spacing of the horizontal bars they close.

## Mesh sheets

A slab's bottom or top layer, and a wall's near or far face, can hold welded mesh sheets instead of bars. Under the selected element, choose {{ui:Mesh}} in {{ui:Reinforcement}} for the layer. The layer's bars are not made while the mesh is there; choose {{ui:Bars}} again and they come back.

Type the sheet: the diameter and pitch of the wires along its length and across it, its length and width, how far each set of wires sticks out past the last wire of the other set, and which wires lie nearest the face. The values start as plain examples (8 mm wires at 200 mm both ways, a sheet 4800 by 2400 mm, laps of 250 mm). Set them to the sheet and the laps your engineer chose: DetailCraft has no table of standard sheets and applies no code rule for the lap, so what you type is what is laid. {{ui:Save as}} keeps a sheet type with the structure for the next layer; {{ui:Delete}} takes it away.

The sheets are laid from the {{ui:Start corner}} in rows, each lapped over the last by the lap along the length and across. They are cut at the concrete's edge less the cover. An opening inside a sheet is cut out of it and the sheet stays in one piece; one right across a sheet leaves two pieces, and a piece narrower than one wire pitch is left out (the tab says how many). {{ui:Every second row starts with a half sheet}} staggers the joints; {{ui:Shift of all sheets}} moves every sheet, and the edges are cut again. The outer wire's centre lies the cover plus half its diameter from the face, and the inner wire sits against it.

The plan under the form shows each sheet's outline, a diagonal and its mark: M1 for a full sheet, M1a, M1b for the cut sizes. Click a sheet to {{ui:Move}} it by a typed distance or {{ui:Take out}}; {{ui:Put back}} brings a sheet taken out back. Each change is one undo step. The 3D view draws every wire as a thin line, or only each sheet's outline above 500 sheets.

{{ui:Mesh sheets to order}} lists the full sheets and the cut pieces by size with the number, the area laid, the area bought (each piece comes from one whole sheet; offcuts are not reused) and the weight of the wires laid at 7,850 kg/m³. {{ui:Mesh list as CSV}} or {{ui:Output}} › {{ui:More}} › {{ui:Mesh list (CSV)}} saves it as a spreadsheet file. The slab's or wall's shop drawing shows the sheets with their marks, the laps dimensioned once along and once across, and the cover. The bending schedule does not list mesh.

The cover check reads the mesh at its face and at the edges and names the layer. The spacing and lap checks of the design code are not applied to mesh: the laps are as typed. Not covered: slabs that are not rectangles, sloped slabs, bent mesh and cages, mesh in beams, columns and footings, mesh in the IFC export (the sheets are left out of it).

## Bar marks and the bending schedule

Identical bars share one mark: footings keep F marks (5F1), beams get B, columns C, slabs S and walls W (7B1, 8C1, 4S2). The {{ui:Bending schedule}} tab and its CSV now list every bar of the structure, footings first. {{ui:Output}} › {{ui:More}} › {{ui:Bending}} downloads it.

## Shop drawings

Choose {{ui:Output}} › {{ui:More}} › {{ui:Reinforcement drawings}}, {{ui:Reinforcement drawings}} in the {{ui:Concrete}} tab, or {{ui:Shop drawing}} beside one element. Each element gets a sheet with an elevation (a plan for a slab) showing every bar and its mark, the stirrup or tie zones and the laps dimensioned, and a section at the middle; then bar-bending sheets list every mark with a sketch of its shape, its dimensions, the number, the cut length and the weight.

The sheets are made from the model each time, and again after every change while the window is open: the title block carries the model ref. Save {{ui:This sheet as PDF}} or {{ui:All sheets as PDF}}.

The title block and the lettering keep their size on every sheet, so a small one (A4, A3, ANSI B) has less room for the drawing. Where something would stand on the title block, the frame or other words, the figure, mark or heading moves, a long note goes on more lines beside the title block, and if that is not enough the view is drawn higher up or at a smaller standard scale. The heading over the view gives the scale used; choose a larger sheet for a larger scale. No words are left out. A very large or closely dimensioned element can still have words in the way on a small sheet. A bar mark stands on the bars it names, so bar lines can run through it. In the bar-bending sheets a long {{ui:Used for}} goes on more lines, and its row is higher where it needs more than three.

## Bars from an IFC file

{{ui:File}} › {{ui:Import IFC}} now reads IfcReinforcingBar: the swept disk along its center line comes back as straight legs and bends, with its diameter, its mark and the element that holds it. The bars are kept as they were read (they are not turned into a beam's or a slab's rules), shown in the view, listed in the bending schedule and written out again with the IFC export. The import report says how many bars were read, of which sizes, in how many elements, and what was left out and why. Bars whose legs are equal but whose bends are not get different marks, and the schedule gives the angle of each bend of a bar with no standard shape (a minus sign: it bends back the other way).

A beam, column, slab or wall of that file that holds bars or whose material is concrete is not taken for steel; the report says so. DetailCraft's own IFC export carries each concrete element's definition, so it comes back as itself, and its bars are made again from it.

:::note
Reading a structural design program's own files (not IFC) is not built: export IFC from it.
:::

## The IFC export

Concrete beams, columns, slabs (with openings) and walls go out as IfcBeam, IfcColumn, IfcSlab and IfcWall, each with its bars as IfcReinforcingBar (main bars, ligatures for stirrups and ties, edge bars) aggregated to it, each bar a swept disk along its center line with true arcs at the bends, its mark and its cut length.
