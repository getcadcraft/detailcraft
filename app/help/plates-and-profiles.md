---
title: Place plates and add custom profiles
summary: Place loose plates by thickness and width, and define your own I, channel, angle, tube or flat bar sections.
section: tasks
order: 50
keywords: plate, flat, custom profile, user profile, edit profile, change profile, rename profile, remove profile, wrong size, parametric, section, shape, cross section, pl
---

## Place a plate

A plate is placed like a beam: it runs between two intersections, with its width across and its thickness up.

1. Choose {{ui:Plate}} in the {{ui:Place}} group, or press {{key:P}}.
2. In the {{ui:Properties}} panel, set {{ui:Thickness (mm)}} and {{ui:Width (mm)}}. The default is 20 x 200 in A36.
3. Set {{ui:Material}} and {{ui:Rotation (°)}} if needed. A rotation of 90 stands the plate on edge.
4. Click two intersections, or use the {{ui:Add by grid}} form.

The plate's profile name is written `PL<thickness>x<width>`, for example PL20x200. Its length is the distance between the two points.

To resize a placed plate, select it and change {{ui:Thickness (mm)}} or {{ui:Width (mm)}}. For any other shape, see [Plates of any shape](topic:shaped-plates).

A plate can be up to 500 mm thick and 5000 mm wide. A size outside that, or 0, is refused: the status bar names the size and its range, for example "Plate width must be 1–5000 mm.", and the plate stays as it was.

Plates you place are parts of their own (mark p, assembly P). End plates and base plates made by connections are plates too, but you change them through their connection; see [End plates](topic:end-plates).

## Bend a plate

A rectangular plate can be bent on a press brake, across its full width. Select the plate; under {{ui:Bends}} in the {{ui:Properties}} panel, type where the bend line is ({{ui:At (mm along the flat plate)}}, from the plate's start), the {{ui:Angle (°)}}, the {{ui:Way}} ({{ui:Up}} or {{ui:Down}}) and the {{ui:Inside radius (mm)}} (the plate's thickness at first), and choose {{ui:Add bend}}. Add more the same way; the cross beside a bend takes it off.

- The plate's line is the flat plate as it is cut: its length is the flat length, measured at mid-thickness. The first leg stays on the line; each bend turns what comes after it.
- {{ui:Up}} is toward the plate's top face, the face its shop drawing shows.
- Each bend takes (inside radius + half the thickness) × its angle of flat plate. A bend that does not fit between the ends and the next bend is refused. A plate takes up to 8 bends.
- The 3D view, plans, elevations and the IFC and USD files show the plate bent; its shop drawing shows it flat with each bend line named (B1, B2 …), their places along it, a note for each bend and a side view with its outside sizes. The NC file is the flat plate, its bend lines in the standard's KA block and in a note. The cutting file (DXF) is the flat plate with each bend line on a layer of its own, BEND, with its angle, way and inside radius. The assembly drawing shows it flat, as cut, and says so.
- Clash and constructability checks, the {{ui:Erection}} plan and spot welds read from a file see the plate flat. Plates with an outline of their own cannot be bent yet.
- {{ui:Import IFC}} does not bring a bent plate back: its report lists it.
- A model with a bent plate does not open in a DetailCraft made before bent plates: it says the file is from a newer version.


## Add a custom profile

When the section you need is not in the catalog, make it from its dimensions. A custom profile belongs to the model and is saved with it. To use it in every new model, keep it in My profiles, described under "Keep a profile for new models" below.

1. In the {{ui:Model}} panel on the left, open {{ui:Custom profile}}.
2. Type a {{ui:Name}}, for example `W8x18-custom` or `RHS 120x80x5`. It cannot be a catalog name or look like a plate name.
3. Pick a {{ui:Shape}}: {{ui:I-shape}}, {{ui:Channel}}, {{ui:Equal angle}}, {{ui:Rectangular tube}}, {{ui:Round tube}} or {{ui:Flat bar}}.
4. Fill in the dimensions that appear, all in millimeters:

| Shape | Dimensions |
|---|---|
| I-shape | Depth d, Flange width bf, Web tw, Flange tf, Fillet radius r (may be 0) |
| Channel | Depth d, Flange width bf, Web tw, Flange tf (square corners) |
| Equal angle | Width b (each leg), Thickness t |
| Rectangular tube | Height h, Width b, Thickness t (outer corner radius 2t) |
| Round tube | Diameter D, Thickness t |
| Flat bar | Width b, Thickness t |

5. Leave {{ui:Keep in My profiles}} ticked to have it in every new model (see below), or untick it to keep it in this model only.
6. Choose {{ui:Add profile}}.

The status bar says "Profile "…" added; it is in every profile list under Custom." It appears in the list under the form and at the end of every {{ui:Profile}} list.

DetailCraft checks that the shape can exist. You will see messages such as "The web and flanges do not fit inside the depth and width.", "The fillet radius is too big for the flange." or "The wall is too thick." Fix the numbers and choose {{ui:Add profile}} again.

### What custom profiles get

- Mass per meter from the area × 7850 kg/m³ (catalog sizes use the published weight instead).
- Custom I-shapes take holes, copes, end plates, NC files and shop drawings like catalog I-shapes.
- Custom flat bars behave as plates.
- Custom channels and tubes take holes; angles and round tubes do not yet.

### Change or remove a custom profile

The model's own profiles are listed under the form, each with its buttons.

- {{ui:Edit}} puts the name and the sizes back in the form. Correct them and choose {{ui:Save changes}}, or {{ui:Cancel}} to leave the profile as it was. It is one undo step.
- Every member, stair and plant steel record with that profile follows at once, also when you give it another name. Weights, cuts and connections are worked out again, and {{ui:Problems}} lists what no longer fits.
- The sizes are checked as for a new profile. The shape can be changed only while nothing uses the profile; otherwise add a new profile and give it to the members.
- Drawings you have issued show as changed, with revision clouds round the parts that have the profile. Marks that were issued stay with their parts.
- {{ui:Select}}, there when something uses the profile, selects the members and stairs that do. Plant steel is named by its number (w5, for example): open it from {{ui:Place}} › {{ui:Plant steel}}.
- {{ui:Remove}} takes out a profile that nothing uses. For any other, the status bar says how many members, stairs and plant steel records use it, and it stays.
- The profile of a locked member, or of a part welded to one, does not change until you unlock it.
- With {{ui:Keep in My profiles}} ticked when you save, the corrected profile also takes the place of the old one in My profiles. Other models keep the one they have.
- Members copied before you gave their profile another name bring the old profile along when you paste them.
- A framing panel makes profiles of its own (TIM… and LGS…). If you change the sizes of one, the panel is not placed again until you give your changed profile another name.
- In a live session, when two people change the same profile at once, or one removes or renames it while the other places a member with it, the second edit is taken back and that person is told.

## Keep a profile for new models

{{ui:My profiles}}, under the form, is your own list of custom profiles. It is kept in this browser, on this computer, not in a model file and not in your account.

- A profile added with {{ui:Keep in My profiles}} ticked goes into the list. Every new model, including the one DetailCraft opens when you start it, begins with all of them in its profile lists.
- A profile already in a model but not in the list has a {{ui:Keep}} button beside it.
- In a model that does not have one of your profiles (an older file, say), choose {{ui:Use here}} to add it.
- {{ui:Remove}} takes a profile out of the list. Models that already use it keep their own copy.
- A model you open keeps the profiles saved in its file. Opening a file never changes your list.
- A name that is already in the list with different dimensions is refused: give the new one another name.
- Clearing the browser's site data, or using another browser or computer, starts with an empty list. A private window cannot keep it; the app says so.
