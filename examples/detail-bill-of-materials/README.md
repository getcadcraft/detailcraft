# Bill of materials of the sample frame

app: detailcraft
version: 0.13
status: ready
license: Apache-2.0

## What it does

Opens the built-in sample frame (six columns with base plates, four beams with end plates, a brace and seven footings with rebar) and reads the totals DetailCraft counts for it: parts, part marks, assemblies, bolts and anchor rods, and steel weight. The same numbers appear in the Bill of materials tab, which lists every part mark with its profile, length and weight.

No file is needed: the sample frame comes with the app. `sample-frame.detailcraft` is the same frame saved from it (made in DetailCraft itself, free to use); you do not need it to follow along.

## Run it

1. Open DetailCraft (in the browser at https://getcadcraft.com/use/detailcraft, or in CadCraft Studio). On the "Start a model" card press **Try a sample file**.
2. Read the model totals at the top of the left panel and the line at the bottom of the window.
3. Open the **Bill of materials** tab under the 3D view and scroll through it: the **Parts** table, then **Assemblies**, then **Bolts and anchor rods**.

## What you should see

The left panel and the status bar say:

```
Parts 25 · Part marks 6 · Assemblies 4 · Bolts and rods 88
25 parts · 88 bolts · steel 3082.2 kg · rebar 467.6 kg
```

The Parts table reads:

```
c1   column  W12x50      A992       3975 mm  x2   591.5 kg
c2   column  W12x50      A992       3975 mm  x4  1183.1 kg
b1   beam    W16x26      A992       5650 mm  x4   874.5 kg
br1  brace   HSS4x4x1/4  A500 Gr C  7211 mm  x1   131.0 kg
p1   plate   PL20x180    A36         399 mm  x8    90.2 kg
p2   plate   PL25x400    A36         450 mm  x6   212.0 kg
Total                                         25  3082.2 kg
```

and the fasteners are 24 anchor rods (20 x 575, F1554 Gr 36) and 64 bolts (20 x 70, A325): 88 in all.

![Totals and the fastener table of the sample frame in DetailCraft 0.13](screenshot.png)
