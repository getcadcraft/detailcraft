---
title: Export IFC for coordination
summary: Write an IFC 4.3 or IFC4 file of the whole model, steel, bolts, footings and rebar, to share with architects, engineers and other software.
section: tasks
order: 130
keywords: ifc round trip, round trip, kept, left out, built-up beam, weld size, ifc, ifc4, ifc 4.3, ifc4x3, ifc version, ifc2x3, bim, export, import, import ifc, holes, bolts, loose bolts, openings, fasteners, coordination, model exchange, step, openbim, clash, viewer
---

The IFC export writes the whole model as one IFC file, IFC 4.3 or IFC4, that BIM software and IFC viewers can open.

## Export

1. Choose {{ui:IFC}} in the {{ui:Output}} group.
2. Pick the {{ui:IFC version}}: {{ui:IFC 4.3 (ADD2)}} or {{ui:IFC4 (ADD2 TC1)}}. The last one you picked is highlighted.
3. The browser downloads `<name>.ifc`. For IFC4 the status bar says what went in, for example "IFC4 exported: 25 parts, 88 fasteners, 7 footings, 132 bars."

IFC 4.3 is written as IFC4 first, then moved to 4.3 with every value checked against the 4.3 schema. Nothing is left out without a note: when the move has anything to say, the status bar shows how many notes there are and the first few.

If the model has no parts, footings or bars, the status bar says "Nothing to export yet."

## What is in the file

| In DetailCraft | In the IFC file |
|---|---|
| Each level | A building storey (IfcBuildingStorey), under one project, site and building |
| Grids | An IfcGrid with its axes and labels |
| Columns, beams, braces | IfcColumn, IfcBeam, IfcMember (brace), each an extrusion of a standard profile shape with its real dimensions |
| Plates, end plates, base plates | IfcPlate |
| Holes and copes | Openings (IfcOpeningElement) cut from the part |
| A member and its welded plates | An assembly (IfcElementAssembly) tagged with the assembly mark |
| Bolts and anchor rods | IfcMechanicalFastener with diameter and length |
| Footings | IfcFooting (pad footing), with the concrete text as its material |
| Each bar | IfcReinforcingBar with its bar mark, diameter, area and length, swept along its true centerline with real arcs at the bends |

Each part's tag is its part mark. Each element also carries a "DetailCraft" property set with its marks, profile and weight. Each element sits in the highest storey at or below its lowest point. Materials are grouped by grade. A curved (rolled) member is written straight, on the line between its ends, with its developed length as its length.

## Stable ids for re-exports

Every element's IFC id (GlobalId) is worked out from the model name and the element's own id in the model. Export the same model twice and the ids match, so software that compares versions can tell what changed.

:::warning
Renaming the model changes every id. Keep the model name the same between issues of a project.
:::

## Check it

DetailCraft's IFC files are read back by an independent IFC reader in its test suite. Programs differ in how they read IFC, so open the file in the software your team uses before you rely on it. CadCraft's BimCraft app opens IFC files too.

## Not yet

- Bringing connections and footings back from an IFC file (see What an IFC round trip keeps and what it leaves out, below). {{ui:Import IFC}} brings in beams, columns, members, plates, grids, levels, holes, copes and bolts, and lists what it left out.
- Analytical or structural-analysis data.
- Anything other than the IFC4 reference view.

## Import

{{ui:Import IFC}} in the {{ui:File}} group (or dropping an `.ifc` file on the view) makes a new model from an IFC2X3 or IFC4 file:

- **Beams, columns, members (braces) and plates** whose body is one extruded profile DetailCraft knows, matched to the catalog or kept as a custom profile; **grids** and **levels** from the file's grid and storeys.
- **Holes:** every round opening (IfcOpeningElement voiding a part that came in) square to one of the part's faces: an I-shape's or channel's web or flanges, a tube's walls, a plate, an angle's legs. A hole through both side walls of a tube comes in once; one through both flanges, or a tube's top and bottom walls, comes in as a hole in each.
- **Plates of any outline:** straight edges, arcs, circles and voids, in any placement; see [Plates of any shape](topic:shaped-plates).
- **Assemblies:** the parts of an IfcElementAssembly stay together, led by the heaviest.
- **Copes:** a rectangular opening that takes the full width of an I-shape or channel from one end, down from the top or up from the bottom.
- **Bolts:** every IfcMechanicalFastener or IfcFastener, with its diameter, length, grade and kind (bolt or anchor rod), as a **loose bolt**. One drawn with several round rods comes in as that many bolts. Loose bolts show in the view, the bill of materials and the IFC export, and stay where they are when you move members. The {{ui:Properties}} panel, with nothing selected, counts them and has {{ui:Remove loose bolts}} for when you add connections instead.

The report lists everything else by class with the reason it was left out: walls and slabs, footings and bars, slotted holes, holes in round tubes, connections (an IFC file carries their plates and bolts, not the rule that made them).

## What an IFC round trip keeps and what it leaves out

A round trip is {{ui:IFC}} in the {{ui:Output}} group, then {{ui:Import IFC}} on that file. Each line below is checked by the test suite on a real export and import.

**Kept**

- Every part: members and flat plates (plates of any outline), their profiles, levels and grids.
- Round holes and rectangular copes at the end of an I-shape.
- Bolts, as loose bolts with their diameter, length and grade.
- Assemblies: the parts stay together, with the same assembly marks.
- A built-up (tapered welded) beam comes back as **one controlled member**: the web depth at the start and at the end, the flange width and thickness and the web thickness are in the file, so {{ui:Properties}} offers the beam's controls again and changing an end depth rebuilds all three plates. See [Tapered welded beam](topic:tapered-beam).
- The weld size (for example 6 mm) of a plate welded to a member, and its kind and length: the file carries all three as the "DetailCraft" property set on each plate (and the sizes on the beam's assembly), where other software can read them. On import DetailCraft reads the size and works the length out again from the plates.

**Left out on purpose**

- Connections as connections. An IFC file holds a connection's plates and bolts, not the rule that made them, so the plates come back as plain plates and the bolts as loose bolts. Change the connection before you export, or add a new one after the import.
- The welds on connection plates. They belong to the connection, so they are not in the file.
- Footings and bent plates. They are listed in the import report and not brought in.

**Files from other programs**

A file made by other software has no DetailCraft properties. Plates that were grouped as an assembly come in as separate plates welded to the heaviest one, and the import report says that the weld sizes and the beam's controls are not restored. Set them again on the web plate.

Older files made by this app import as before. Exporting the same model twice still gives the same ids.
