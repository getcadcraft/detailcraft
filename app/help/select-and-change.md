---
title: Select by window, move, rotate, mirror, change many
summary: Drag a window to select, drag selected parts to move them, move, rotate or mirror the selection (or a copy of it), or change the profile, material, position or rotation of many members at once.
section: tasks
order: 44
keywords: select by properties, select filter, lasso, fence, freehand selection, drag, drag and drop, move by dragging, snap, window, crossing, box select, drag select, select many, move, rotate, mirror, flip, copy, change many, several members, profile, material, position, rotation, varies, grid line
---

Each of these is one undo step: one {{key:Mod+Z}} takes it all back.

## Select with a window

- In {{ui:Plan}} and {{ui:Elevation}}, drag with the left button from an empty spot. In {{ui:3D}}, hold {{key:Shift}} and drag (a plain drag turns the model).
- Drag **to the right** for a window: it takes what is wholly inside, drawn with a solid edge.
- Drag **to the left** for a crossing window: it takes everything it touches, drawn dashed.
- Hold {{key:Shift}} while you start the drag to add to the selection instead of replacing it.
- A plan or elevation only offers what it shows: parts cut away above the plan, or farther from the elevation's grid line than its [depth](topic:elevation-depth) (1 m unless you set it), are not picked.
- {{key:Esc}} while dragging drops the window.

### Lasso

Choose **Lasso** under {{ui:Dragging to select}} in [DetailCraft settings](topic:settings) and the same drag draws a freehand line instead of a rectangle.

- Its first move sideways decides how it selects: **to the right**, what is wholly inside (solid line); **to the left**, what it touches (dashed).
- Press {{key:Space}} while dragging to switch between inside, touching and **fence**: an open line that takes whatever it crosses (dotted, orange).
- {{key:Shift}} to add and {{key:Esc}} to drop it work as for the window.

:::touch
On a touch screen, one finger pans the plan and elevation as before; select parts by tapping them.
:::

In {{ui:Plan}} and {{ui:Elevation}}, pan with the right or middle button while the {{ui:Select}} tool is on.

## Drag parts to move them

1. Select the parts first (click, {{key:Shift}}+click or a window).
2. Press on one of the selected parts and drag. The whole selection moves; a dashed outline shows where it goes.
3. Let go to place it. {{key:Esc}} before you let go puts everything back.

- In {{ui:3D}} and {{ui:Plan}} the parts move across the level. Hold {{key:Mod}} while you start the drag in {{ui:3D}} to move them up and down instead.
- In {{ui:Elevation}} they move within the elevation: along the grid line and up and down.
- The part you hold snaps onto a grid intersection when its end comes within a few pixels of one (the intersection lights up and the status bar names it). Elsewhere the move goes in 10 mm steps.
- Pressing on a part that is not selected still turns or pans the view, so a drag never moves something by accident.
- The drag is one undo step, like {{ui:Move}}. Connections follow their members.

### Stretch a member by one end

Select one member: a blue grip shows on each of its ends. Press on a grip and drag to move only that end; the other end stays put. The end moves in the same plane and snaps onto grid intersections the same way as a whole part, and the status bar gives the new length. Holes keep their distance x from the start end and copes stay on their own end, as when you type the ends in {{ui:Properties}}: after you drag the start, check the holes. A welded-on part has no grips: it goes with its main part.

## Change a property on many members

Select two or more members. Under **Change on all of them** in the {{ui:Properties}} panel:

- {{ui:Profile}}, {{ui:Position}}: for the beams, columns and braces among them.
- {{ui:Plate thickness (mm)}} and {{ui:Plate width (mm)}}: for the plates.
- {{ui:Material}} and {{ui:Rotation (°)}}: for all of them.

A field shows **Varies** when the members do not agree. Pick or type a value and every member it applies to takes it; the status bar says how many changed and how many kept their own.

Number fields in the {{ui:Properties}} panel also take a calculation: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. A
calculation that cannot be read is refused, and the status bar says where it went wrong.

### Select by properties

Choose {{ui:Select by properties…}} in the {{ui:Edit}} › {{ui:More}} menu to select members by type, profile, material, phase, part or assembly mark, length, whether they are locked, and whether they have a connection.

- Fill in only what counts. {{ui:Members that match}} says whether a member must have {{ui:everything filled in}} or {{ui:any one of them}}. The number that match shows as you type.
- In a text box, separate several values with commas; `*` stands for anything. `W12*, HSS4x4*` finds every W12 and every HSS4x4.
- Length is the length as cut; for a rolled member, along its curve. Both limits count.
- {{ui:The members found}} can become the selection, be added to it, be taken out of it, or be the only ones kept of it.
- Members in hidden phases are left out, unless you ask for their phase.

## Lengths in feet and inches

A box that takes a calculation also takes a length with its unit, and turns it into millimeters:

- Feet and inches: `12'-6 1/2"`, `12'6`, `3/4"`, `6 in`, `3 ft 6 in`, `2'`.
- Metric: `450mm`, `45 cm`, `1.2 m`.
- In a calculation: `(24'-0")/3`, `12'-6" + 300`. A number with no unit added to a length is millimeters.
- `24'-6"` is one length. Put spaces around the dash to subtract: `24' - 6"` is 23'-6".

A number with no unit is read as before. The length is kept in millimeters, and the model, drawings, lists and files stay in millimeters. Type a unit only in a box for a length: a box for an angle or a count does not refuse it. Boxes that do not take a calculation do not take a unit either and stay in plain millimeters, such as the spacings in {{ui:Grids}}, {{ui:Levels}} and {{ui:Custom profile}} in the {{ui:Model}} panel and {{ui:Stock lengths (mm)}} in the cut list.

## Move, rotate or mirror

Select members, footings and concrete members (a single one works too), then use **Move, rotate, mirror** in the {{ui:Properties}} panel. Connections are not moved on their own: they follow their members. If you move a beam but not its column, the status bar says how many connections now join a moved member to one that stayed, and [Problems](topic:troubleshooting) says if they no longer fit.

A concrete beam, column, slab or wall takes its openings, bars, corbels, dapped ends and the bars placed on it by hand with it, and goes together with the steel in one step. Concrete is moved and turned in plan only: when you mirror, or rotate about a line that is not vertical, it stays where it is and the status bar says how many stayed. Bars read from a file stay where they are when concrete moves. {{ui:Select all}} and a window do not pick concrete: {{key:Shift}}+click it to add it.

- **Move:** type x, y and z in millimeters and choose {{ui:Move}}. Or choose {{ui:Pick two points}} (or press {{key:M}}): click the grid intersection to move from, then the one to move to. A dashed outline follows the pointer.
- **Rotate in plan:** type the angle (counter-clockwise, seen from above) and choose what to turn about: the selection's middle, or a grid intersection. Columns turn with the frame.
- **Rotate about a line (tip up, lay down):** to turn steel about a line that is not vertical. Type the angle and choose the line: along x or along y through the selection's middle at its lowest level, or {{ui:Through two points}} that you type in millimeters. The angle follows the right-hand rule about the line (from the first point to the second; along +x or +y). A frame drawn standing can be laid flat with 90 or -90, and a truss drawn flat can be stood up. Sections turn with their members. Footings and stairs cannot lean, so they stay where they are and the status bar says how many. Connections follow their members, but most need a vertical column or a level beam: [Problems](topic:troubleshooting) says which no longer fit.
- **Mirror:** choose a grid line. The mirror image is the same profile turned the other way: an I-shape keeps its flanges, a channel faces the other way (its top and bottom swap), and holes and copes go with the part.
- Tick **Keep the original (make a copy)** to leave the selection where it is and move, rotate or mirror a copy. Its connections come along when {{ui:Copy end plates and base plates with their members}} is on in [DetailCraft settings](topic:settings).

Rotating in plan turns about a vertical line and mirroring is in a vertical plane, so levels stay level and footings stay upright.

## Lock parts and assemblies

Lock the members you are done with, so that nothing changes them by mistake while you work on the rest of the model. Select them and choose {{ui:Lock}} in the {{ui:Edit}} › {{ui:More}} menu, or {{ui:Lock}} at the end of a member's {{ui:Properties}}.

- A locked member cannot be moved, stretched, reshaped, cut, drilled, renamed, moved to another phase or deleted. Neither can the parts welded to it: lock an assembly's main member to lock the whole assembly.
- No connection to it can be added, changed or deleted, because a connection's plates, holes and bolts are on its members.
- An edit that would change something locked is refused whole, and the status bar says so. Deleting a locked column together with a free beam deletes neither.
- Its {{ui:Properties}} say it is locked and show {{ui:Unlock}}. For a part welded to a locked member they show {{ui:Unlock the assembly}}. {{ui:Unlock}} in the {{ui:Edit}} › {{ui:More}} menu unlocks the members selected.
- The lock is kept in the saved file. A copy of a locked member is not locked. {{key:Ctrl}}+{{key:Z}} undoes a lock like any other edit.

## Array a selection

**Array (copies at equal steps)**, under **Move, rotate, mirror** in the {{ui:Properties}} panel, makes several copies of the selection in one go. The original stays where it is.

1. Type the number of **Copies** (1 to 100).
2. Choose how they are spread:
   - **In a line:** type the step in x, y and z in millimeters. Each copy is one step on from the one before, so 4 copies at a step of 6000 in y fill the next four bays.
   - **Turning in plan:** type the angle between copies and choose what they turn about: the selection's middle or a grid intersection. All the copies together must turn less than a full circle; 3 copies at 90° make four in a ring with the original.
3. Choose {{ui:Make copies}}.

The copies are selected afterwards, and {{key:Ctrl}}+{{key:Z}} takes them all back in one step. Their connections come along when {{ui:Copy end plates and base plates with their members}} is on in [DetailCraft settings](topic:settings), and copies of the same parts get the same part marks. Concrete members are repeated with everything on them. A model keeps at most 50 corbels and 50 dapped ends: when the copies would go over it, none is made.
