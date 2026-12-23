---
title: Weld list, execution class and spot welds
summary: Give the project, an assembly or a connection an execution class and a weld treatment, download the weld list as CSV or JSON, and read spot welds from a CSV file of points.
section: tasks
order: 43
keywords: weld, welds, weld list, execution class, EXC1, EXC2, EXC3, EXC4, treatment, ground flush, toe dressed, peened, quality, inspection, export, CSV, JSON, spot weld, spot welds, import points, resistance weld
---

The {{ui:Welds}} tab under the view holds what a fabricator's quality check asks about the welds. {{ui:Weld list and spot welds}} in the {{ui:Output}} group's {{ui:More}} menu opens it too.

## Execution class

1. In the {{ui:Welds}} tab, pick the {{ui:Project execution class}}: {{ui:Not set}}, EXC1, EXC2, EXC3 or EXC4.
2. For one connection that differs, select it and pick its {{ui:Execution class}} in Properties.
3. For a whole welded assembly, select its main member and pick the class under the heading with the assembly's mark.

A weld takes its connection's class, else its assembly's, else the project's. An assembly's choice is kept with its main part, so it stays with the part when its mark changes. A copy of a member or connection starts with no choice of its own.

:::note
The class is a label written in the weld list. DetailCraft does not apply any execution standard to it: it changes no weld size and no check.
:::

## Treatment

{{ui:Weld treatment}} works the same way on a connection or an assembly, without a project default. The usual list is {{ui:As welded}}, {{ui:Ground flush}}, {{ui:Toe dressed}} and {{ui:Peened}}. Under {{ui:Weld treatments}} in the tab you can add your own (up to 40) or take one off. A treatment you take off stays on the welds that already have it. {{ui:Usual list}} puts the four back.

## Several at once

1. Pick two or more connections, welded members, or both (Shift+click, or draw a selection window).
2. In Properties, under the quality heading, pick the {{ui:Execution class}} or the {{ui:Weld treatment}}. The choice is set on all of them, and one undo takes it back.

A field reads {{ui:Several}} when the picked items differ; it is left as it is until you choose a value. {{ui:Project default}} takes each item's own class off again. A member stands for its welded assembly, and a connection's own choice comes before its assembly's. Picked items that have no welds, such as a bolted splice, are left out and named in the status line.

## The weld list

{{ui:Export CSV}} and {{ui:Export JSON}} download one line per weld: the assembly mark, the part marks, the kind, size, length, class, treatment, x, y, z and, for a spot weld, its name. Lengths and places are in millimeters. For a fillet weld, x, y, z is the middle of the welded part (the second part named); for a spot weld it is the point itself. The kind is fillet, CJP groove, PJP groove or spot. The size of a PJP weld is its effective throat; a CJP weld and one whose size is not decided have none. The tab shows the first 500 lines; the files hold them all. In the JSON file the keys are always in English.

## Spot welds from a CSV file

Spot welds cannot be worked out from the model, so you read them in.

1. Make a CSV file with one point per line: `x,y,z`, and if you want them `diameter` and `name`. A header line is optional; with one, the columns may be in any order. Semicolons or tabs work as separators, and then a decimal comma is read too.
2. In the {{ui:Welds}} tab, set {{ui:Snap within (mm)}} (5 mm to start with).
3. Press {{ui:Import spot welds (CSV)…}} and pick the file.

Each point moves to the face of the nearest plate within that distance. Plates are the connection plates and the plates you place; a member's own flanges and webs are not plates here. A point further from every plate is refused, as is one where a spot weld already is. The refused lines are listed with the reason.

Spot welds show as small red marks in the view, are saved in the model, and are one undo step per file. They stay where they are when members or plates move: remove them and read the file again after such a change. {{ui:Remove all spot welds}} clears them, and the x beside one removes it.

An older DetailCraft opens the model without the classes, treatments and spot welds, and a file it saves no longer holds them.

## See also

[Check the welds where members meet](topic:weld-checks), [Open, save and export files](topic:files).
