---
title: What's new in 0.11 (earlier)
summary: Faster clash checks and edits on big steel models, reinforced concrete detailing for beams, columns, slabs and walls, a steel stair generator, and an export for Zeman machines.
section: start
order: 6
keywords: whats new 0.11, earlier release, whats new, what's new, 0.11, release notes, changelog, changes, version, new features, clash check, faster, big models, edit, reinforced concrete, rebar, beams, columns, slabs, walls, ifc reinforcement, shop drawings, bending schedule, steel stair, stringers, treads, landings, handrails, cut list, zeman, nc files, xml, foundation checks, placeholders, footing shear, live, dock, interface style, icons, theme
---

This is what changed in DetailCraft in CadCraft Studio 0.11, compared with 0.10. The big parts are faster checks on big models, reinforced concrete detailing and a steel stair generator.

## New

### Big models, faster

- **Clash checks and edits.** A clash check on 28,500 members takes 309 ms instead of 7,261 ms, with the same clashes, and one edit 506 ms instead of 1,112 ms (measured outside the app, which opens up to 20,000 members). In the app, an edit reaches the next frame in 401 ms instead of 573 ms. See [Check for clashes](topic:clash-check).

### Concrete and steel

- **Reinforced concrete detailing** for beams, columns, slabs and walls, with reinforcement read from IFC and updated shop drawings out. See [Detail reinforced concrete beams, columns, slabs and walls](topic:reinforced-concrete).
- **Steel stair generator.** Stringers, treads, landings and handrails from a rise and run, with shop drawings and a cut list. See [Steel stair generator](topic:steel-stair).

### Shop output

- **Export for Zeman machines.** The Zeman export add-on (off until you add it) writes the NC files plus the XML file a Zeman welding and assembly machine reads; choose it under {{ui:NC files}}. Check the first export on the machine before production. See [Send NC files to the shop](topic:nc-export).

## Fixed

- The Zeman XML was refused by ProFit3D: line 2 must be the "File written … by Zeman Export Tool" comment.
- Foundation checks showed {placeholders} when a value was missing or a check was skipped, and a footing shear Vy shifted the soil pressure the wrong way. See [Foundation checks](topic:foundation-checks).
- Studio Live: DetailCraft windows in one session end on the same model again.

## In every app

- **One dock manager.** A ribbon set becomes a palette and back, and any tool group docks to an edge of the model, tabs, floats or takes its own window. See [Dock a group of tools beside the drawing, and bring your windows back](common:dock-tool-groups).
- **Arrange by dragging** and save it as your own layout, and each app keeps its own layout. See [Arrange your own layout and save your setups](common:layout-own).
- **Interface style** is the one name in {{ui:Settings}} for the choice of arrangement. See [Pick an interface style](common:interface-styles).
- **The command line** can sit in the status strip, float, take its own window or hide.
- **One set of icons** in every layout, and **sun and moon** buttons for the light and dark theme. See [One set of icons in every layout](common:icons-one-set) and [Light and dark: the sun and the moon](common:theme-light-dark).
- A menu or pop-up no longer falls off an edge of its panel or the window.

## Said plainly

- The 28,500-member clash numbers were measured outside the app, which opens up to 20,000 members.
- The new tools were checked by automated tests in a browser, not yet by a person on a real project.
- Languages beyond English are machine drafts, and some words new in 0.11 are still English only.

For the version before this one, see [What's new in 0.10](topic:whats-new-0-10).
