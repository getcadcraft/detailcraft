---
title: What's new in 0.14
summary: Reinforcement set out by a rule, welded mesh, connection templates, column stiffeners, staggered laps, Lua scripting, and the newest lab work: the Erection tab in 3D, end plates on skewed joints, weld lists and recent files as tiles.
section: start
order: 5
keywords: whats new, what's new, 0.14, 0.14.2, release notes, changelog, changes, version, new features, welded mesh, connection templates, stiffeners, laps, staggered laps, bar spacing, erection, cranes, 3d view, end plates, welds, weld list, lua, scripting, recent files
---

This is what changed in DetailCraft 0.14, compared with 0.13, and then what is new in the lab since. Earlier notes: What's new in 0.12.1 (earlier).

## In the lab build (0.17)
- **A library folder for My objects.** Keep your own objects as files in a folder you choose, with no sign-in; a shared or synced folder carries them to your other computers. See [Your own objects](topic:my-objects).
- **Connection warnings follow AISC 360-22 where AISC applies** (an AISC design code, or A325 or A490 bolts with none chosen): a model may now list spacing or edge warnings it did not, each with its clause. EN projects keep the EN 1993-1-8 ones. See [Troubleshooting](topic:troubleshooting).
- **Footing results change: development of the bottom bars.** Hooked and straight lengths follow ACI 318-19 as the Concrete tab works them out, so some footings that passed now fail (large or closely spaced bars) and some need less length. See [Foundation checks](topic:foundation-checks).

## In the lab build (0.16)
- **DetailCraft: steel volume in the bending schedule, and totals for each bar size.** The {{ui:Bending schedule}} tab, its CSV and the printed bar-bending sheet now give the volume of each bar mark in dm³, a total line for each bar size and the grand total. See [Bending schedule columns](topic:rebar-reference#bending-schedule-columns).
- **Several assistant calls at once.** A connected assistant can send up to 50 independent tool calls in one request; each is checked, answered and undone on its own. See [Assistants](topic:use-with-ai-assistants#several-calls-at-once-in-the-lab).
- **DetailCraft: hooks, end fittings, cranks, Flip and Split a set.** A bar placed by hand takes a hook, thread, coupler or head at each end and cranks set by numbers; a set can be flipped or split in two without moving a bar. See [Ends, cranks, Flip and Split](topic:reinforced-concrete#ends-cranks-flip-and-split).
- **DetailCraft: curved bars and bars out of one plane.** Place a bar with its own radius at each corner, or one that leaves a plane, typed as `x, y, z, radius` or clicked in space; it is cut into lapped pieces like a straight one, with laps on wide curves. See [Curved bars and bars out of one plane](topic:reinforced-concrete#curved-bars-and-bars-out-of-one-plane).
- **DetailCraft: laps on bars placed by hand.** A straight or bent bar, or a set, longer than the stock length is cut into pieces, with laps kept clear of its bends, placed by the code's lap length or by hand, and drawn in three ways. See [Laps on placed bars](topic:reinforced-concrete#laps-on-placed-bars).
- **DetailCraft: place bars by hand, and sets along a path.** {{ui:Place bar}} in the {{ui:Concrete}} tab puts a straight, L, U, tie or free-bent bar on a concrete face, a level or a grid plane. {{ui:Along a path}} repeats it along a line that turns corners and slopes, with every bar shown before you make the set. They join the bar schedule, the weights and IFC. See [Bars placed by hand](topic:reinforced-concrete#bars-placed-by-hand-and-sets-along-a-path).
- **DetailCraft: dapped ends and corbels in the model.** Place a dapped end on a concrete beam end and a corbel on a column face: the notch, the bracket and their bars show in 3D, the bar schedule, the member's drawing and IFC, a beam sitting on a corbel is tied to it, and concrete members can be copied and pasted. See [Dapped end checks](topic:dapped-ends) and [Corbel checks](topic:corbels).
- **Keys as a text file.** DetailCraft: {{ui:Settings}} › {{ui:DetailCraft}} › {{ui:Menus, keys and mouse}} has {{ui:Save keys as text}} and {{ui:Read keys from text}}: one `key = command` a line, refused lines named by number.
- **DetailCraft: check a dapped beam end.** The nib, the hanger steel and the re-entrant corner of a notched precast beam end, checked from ACI 318-19 formulas and drawn to scale, in US or SI units. See [Dapped end checks](topic:dapped-ends).
- **DetailCraft: a lap for one beam bar.** Each lapped bar of a concrete beam has its own grip. Drag it to move that bar's lap alone, or hold {{key:Shift}} to move every bar of the layer. The top and bottom layers keep their own places, and the lap length follows the share of bars lapped there. See [A lap for one bar](topic:reinforced-concrete#a-lap-for-one-bar).
- **Charts and graphs in the Python notebook.** With the Python add-on, a table under a cell can be shown as a {{ui:Line}}, {{ui:Bar}}, {{ui:Scatter}} or {{ui:Pie}} chart, {{ui:Show as graph}} draws a code cell's steps and the names passed between them, and Ask cells can be answered by a model server on your own computer (the Your own AI key add-on).
- **Ask cells in the Python notebook.** With the Python add-on, an {{ui:Ask}} cell puts a question to your assistant and keeps the answer under it, with the project summary if you tick it, and {{ui:Insert project summary}} adds the units, counts and names of the open file as a text cell.
- **DetailCraft: set out beam main bars by spacing.** A beam's top and bottom bars can now be set out by a largest spacing, or as a number of bars at a typed spacing, centered in the width. See [Set out by a rule](topic:reinforced-concrete#set-out-by-a-rule).
- **Sort your recent files.** {{ui:Sort}} under {{ui:Recent files}} on the start screen orders them by last use, by name either way, or oldest first. See [Get started](topic:getting-started).
- **Find a recent file.** {{ui:Find}} under {{ui:Recent files}} on the start screen narrows the list by name, folder or description, and looks through every file the list keeps, not only those shown. See [Get started](topic:getting-started).
- **Say what kind of report it is, and attach the log and a copy of the file.** {{ui:Report a problem}} (in {{ui:About}}) has three choices above the text, {{ui:A problem}}, {{ui:An idea}} and {{ui:A question}}, and two boxes you tick: {{ui:Attach the activity log}} (with {{ui:See what is sent}}) and {{ui:Attach a copy of the open file}} (your open model file, with its size). They travel in one zip that only our staff see, kept 14 days; nothing is sent until {{ui:Send}}.
- **Interface size: Automatic.** {{ui:Settings}} › {{ui:General}} › {{ui:Interface size}} has a new last entry, {{ui:Automatic}}: the bars, panels, dialogs and the touch toolbar take a size from the width of your display (90 % on a 13 inch laptop, 100 % on a 1920 monitor, 120 % from 2400 points, 130 % from 3200), a line under the list says which, and the size follows when you move the window to another screen. A size you chose before is never changed. Every app follows the choice.

- **DetailCraft: check a concrete corbel to ACI 318-19**: shear friction, main tension steel, closed ties and bearing under the plate, with its section drawn to scale. See [Corbel checks](topic:corbels).
- **DetailCraft: check a wall footing to ACI 318-19**: mark a load in Foundation checks as a concrete or masonry wall and read bending, shear, steel along the wall, anchorage and bearing per meter of wall. See [A wall footing](topic:foundation-checks#a-wall-footing).
- **Assistant suggestions you have not decided are kept** in this browser and offered again when you open the file: **Bring back** or **Discard**. A file never saved keeps none. See [Let it only suggest](topic:use-with-ai-assistants).
- **DetailCraft: check a pretensioned beam to ACI 318-19**: strand stress, stresses at transfer and in service, and bending strength. See [A pretensioned beam](topic:concrete-and-seismic#a-pretensioned-beam).
- **An assistant or script can work the window itself: list and press buttons, run commands, type answers and take a picture of the window.** It is off until you tick **Press buttons and take pictures of the window** under Assistants in Settings. See [Use DetailCraft with an assistant](topic:use-with-ai-assistants).

## New in 0.14

- **Welded mesh.** Slabs and walls take welded mesh sheets, laid at the cover with laps and cut at edges and openings, with a sheet list.
- **Bars set out by a rule.** A fixed number, a largest spacing, a number at a spacing or a smallest clear gap, with the result shown.
- **Laps.** Stagger the laps in long bars (every other bar laps further along) or put them where you type, keep zones free of laps, and pick how lapped bars are drawn.
- **Column stiffeners.** An end plate can add stiffeners in the column in line with the beam flanges.
- **Connection templates.** Keep any connection's settings as a named template and put it on one joint or many.
- **Frame analysis.** Type one total force and share it over several members, by length or equally.
- **Working live in 3D.** Each other person shows as a small camera with their name where they look from; click it to follow them.
- **Scripting.** A Language choice puts Lua 5.4 beside Python in the scripting panel.
- **Add-on panels.** An add-on's panel on the right now shows in the Ribbon and project browser layouts.

## New in the lab since 0.14

- **The Erection tab in 3D.** The 3D view draws the tab's cranes (the mast to the highest hook, the working radius ring, the center and the name), and Play in 3D view runs the erection movie in the view itself.
- **End plates on skewed joints.** An end plate now goes on a joint that is not square to the column, such as the ring-beam corners of a polygon plan: the plate lies on the column face and the beam end is cut on its plane. Shear tabs do the same.
- **Beams.** Main bars set out by a rule, and laps dragged along their bar in the view.
- **Welds.** Execution class and treatment, a weld list to export, and spot welds read from a CSV file.
- **Start screens.** Recent files show as tiles with a small picture of each file.
- **Problems tab.** It now says "No build problems" and points to the Problems panel for other checks, such as erection.
- **Add a crane.** The labels of the form line up with their boxes at every panel width.
