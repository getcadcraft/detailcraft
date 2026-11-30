---
title: Set how deep an elevation looks
summary: Choose how far each side of a grid line an elevation shows, for one elevation or for the whole project, in the view and on the drawings.
section: tasks
order: 31
keywords: elevation, depth, band, 1 m, how far, each side, grid line, section depth, elevation view, elevation drawing, thickness of view
---

An elevation looks at one grid line and shows the members within a depth of it, on each side. The depth starts at 1 m (1000 mm) each side. You can set it for one elevation, or as the default for every elevation. The elevation view in {{ui:Elevation}}, its window selection and the elevation drawings all use the same depth, so what you see is what is drawn.

## One elevation

1. Choose {{ui:Elevation}} and pick the lettered grid line.
2. In the {{ui:Depth}} box in the view bar, type the distance in millimeters, for example `2500`, and press {{key:Enter}}. The view is cut again at once.
3. Empty the box to go back to the project default.

## Every elevation, and the numbered lines

In the {{ui:Model}} panel, under {{ui:Grids}}, {{ui:Elevation depth, default}} sets the default for the whole project. Under it is a box for each elevation, lettered lines first and then numbered lines (the elevation drawings include both; the view shows the lettered ones). An empty box uses the default. Choose {{ui:Apply depths}}.

Depths from 50 mm to 100,000 mm are accepted; 500 to 3000 is usual. A value that is not a number says so and changes nothing. Each change is one undo step.

## Good to know

- The depth is saved in the project file. A file made before this setting opens with 1 m everywhere.
- Each elevation drawing says its depth under its title ("shows members within 2500 of the line").
- Applying new grids keeps the depth of every line that keeps its label.
- Plans are unchanged: a plan still cuts away what is more than 1.5 m above its level.

See also [Set up grids and levels](topic:grids-and-levels) and [Drawings](topic:drawings).
