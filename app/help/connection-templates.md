---
title: Keep a connection's settings as a template
summary: Save the numbers and choices of a connection under a name, put them on one joint or on many at once, and carry the templates in a file.
section: tasks
order: 61
keywords: template, connection template, preset, save settings, reuse, end plate, stiffeners, several joints, file
---

A template is a connection's settings kept under a name. Use it to give many joints of the same kind the same plate, bolts, welds and column stiffeners.

## Save one

1. Select a connection. The **Templates** block is in the Details panel.
2. Type a name, choose where to keep it, and select {{ui:Save as template}}.
   - **This project** keeps it in the project file; saving it and removing it can be undone.
   - **My list on this computer** keeps it in this browser for every project.
3. A template of the same kind and name is replaced.

## Use one

Pick it under **Use a template** and select the button. To change several joints in one step, select them all (they must be the same kind of connection); the block that shows for the selection puts the template on every one, and one {{key:Ctrl}}+{{key:Z}} takes it back.

A template never changes a connection's kind: a template for end plates is not offered on a base plate. At each joint the numbers are fitted to the members there. A number that does not fit, for example a plate wider than the column flange, is changed to the nearest number that does and listed under the block with the old and new value. If no value fits, that joint is skipped and named.

## Carry them in a file

{{ui:Save templates to file}} writes the project's list and your own list to one `.json` file with a version number. {{ui:Load templates from file}} adds its templates to the project, so a new project can start with them.

## Limits

Fitting covers end plates (plate width, bolt gauge, column stiffeners). The other kinds of connection take the numbers as they are. Typed forces for the EN check are not kept in a template. Column stiffeners are not checked for strength.

Next: [Connect beams to columns with end plates](topic:end-plates).
