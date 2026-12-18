---
title: What's new in 0.14
summary: Reinforcement set out by a rule, welded mesh, connection templates, column stiffeners, staggered laps, Lua scripting, and the newest lab work: the Erection tab in 3D, end plates on skewed joints, weld lists and recent files as tiles.
section: start
order: 5
keywords: whats new, what's new, 0.14, 0.14.2, release notes, changelog, changes, version, new features, welded mesh, connection templates, stiffeners, laps, staggered laps, bar spacing, erection, cranes, 3d view, end plates, welds, weld list, lua, scripting, recent files
---

This is what changed in DetailCraft 0.14, compared with 0.13, and then what is new in the lab since. Earlier notes: What's new in 0.12.1 (earlier).

## In the lab build (0.16)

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
