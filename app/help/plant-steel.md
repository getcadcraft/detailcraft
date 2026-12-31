---
title: Pipe racks, platforms, guard rails and ladders
summary: Plant steel as parametric steel: a pipe rack with tiers, bays and bracing, a platform with joists and deck, guard rails and fixed ladders by a rule set you choose, with connections, marks, shop sheets and NC files like any other steel.
section: tasks
order: 38
keywords: plant steel, pipe rack, platform, guard rail, guardrail, handrail, ladder, fixed ladder, cage, toe plate, grating, chequer plate, osha, 1910.29, 1910.23, iso 14122, tier, bay, bracing, connect it, autopilot
---

Plant steel makes the frames of a process plant from a few numbers. Open it with {{ui:Plant steel}} in the {{ui:Place}} group. The window lists what you have placed (with {{ui:Edit}} and {{ui:Delete}}) and has four {{ui:New}} buttons.

## What each one makes

- **Pipe rack**: columns on two lines, a beam across at each frame on every tier, longitudinal struts between the frames, and braces in the bays you choose (cross, K or one diagonal, on one side or both). You can add a cantilever, choose pinned or fixed bases, and ask for moment connections across the rack. For each tier you can type the pipe load in kN per meter; it goes into the frame analysis as a load on the tier beams.
- **Platform**: main beams and joists on a grid of spans, columns at the corners, at every grid point, or none (the platform then hangs off steel that is already there), and a deck of grating or chequer plate. Grating is drawn as the solid plate of the same weight (bearing bar depth times thickness, over the pitch); the cut list says so. It is named by its bars (Grating 30x3/30 x 2980: depth x thickness / pitch x width) and bought to size: it has a mark and a weight, and no NC file, cutting file or shop drawing. An opening that covers a whole deck cell takes that panel out.
- **Guard rail**: top rail, midrail, an optional knee rail, posts and a toe plate round the edges you tick on a platform. A ladder on the same platform opens its own gap; type more gaps for gates.
- **Fixed ladder**: two stiles and rungs from a bottom level up to the landing, stiles carried above it, with an optional cage.

## Members, parts and what you can do with them

A rack's and a platform's beams, columns and braces are **ordinary members**. They take connections, marks, shop sheets, NC files, IFC and the frame analysis like members you drew. Guard rails, ladders and deck panels are parts the model makes from their settings; they get marks **hr**, **ld** and **p** (assemblies HR, LD and P) and their own shop and assembly sheets; grating has no shop sheet.

Press {{ui:Place and connect it}} to run the connection autopilot on the new members: shear tabs where a beam meets a column, base plates, and gussets where a brace lands. It is the same autopilot as Connect, with the pipe loads you typed as the end shear. Joints between a joist and a main beam are not made.

## Changing a rack

Select any member of a rack and press {{ui:Edit it}} in Properties (or choose Plant steel with the member selected). Change a bay from 6 m to 5 m and press {{ui:Apply}}: every member keeps its identity and **its connections stay**. A member that no longer exists (a bay you removed) goes with its connections, and the status line says how many.

If you change the size or place of one generated member by hand, DetailCraft asks whether to **detach** it. A detached member is yours: a later change to the rack no longer moves it, so it can stop meeting its columns.

## The rule sets

Guard rails and ladders follow a rule set; choose it in the window and open **Where the rule's numbers come from**.

- **OSHA 29 CFR 1910.29, 1910.23 and 1910.28**: top rail 42 in. plus or minus 3 in.; no opening over 19 in.; toe plate at least 3.5 in.; ladder rungs 10 to 14 in. apart, at least 16 in. clear width, stiles 42 in. above the landing, 7 to 12 in. step-across. These numbers were read in the regulation. A ladder over 24 ft needs a personal fall arrest or ladder safety system; DetailCraft notes it and does not draw one.
- **EN ISO 14122-3 and -4**: the standards are sold and are not held here, so the numbers are marked **not read: unverified**. Check them against your copy before relying on them.

## What this does not do

These are starting values, not design. Nothing here checks a member, a rail or a rung for strength; use Analysis and the design checks for the members, and have an engineer check the result. The pipe loads you type are a load on the DetailCraft frame only: the loads of a pipe model in BimCraft do not come across.
