# DetailCraft examples

Small things you can run in DetailCraft in a minute, then read and change. Each one is a folder in [`examples/`](examples/) with the file to open or load, the steps, and what you should see when it works.

| [![Bill of materials of the sample frame, in DetailCraft](examples/detail-bill-of-materials/screenshot.png)](examples/detail-bill-of-materials/) | [![A beam's marks and cut length, in DetailCraft](examples/detail-beam-properties/screenshot.png)](examples/detail-beam-properties/) |
|---|---|
| **[Bill of materials of the sample frame](examples/detail-bill-of-materials/)** | **[A beam's marks and cut length](examples/detail-beam-properties/)** |

## Run one now

Nothing to install: DetailCraft runs in the browser, and your files stay on your computer. This is **[Bill of materials of the sample frame](examples/detail-bill-of-materials/)**.

1. Open DetailCraft (in the browser at https://getcadcraft.com/use/detailcraft, or in CadCraft Studio). On the "Start a model" card press **Try a sample file**.
2. Read the model totals at the top of the left panel and the line at the bottom of the window.
3. Open the **Bill of materials** tab under the 3D view and scroll through it: the **Parts** table, then **Assemblies**, then **Bolts and anchor rods**.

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

## The examples

| Example | What it shows |
|---|---|
| [Bill of materials of the sample frame](examples/detail-bill-of-materials/) | Opens the built-in sample frame (six columns with base plates, four beams with end plates, a brace and seven footings with rebar) and reads the totals DetailCraft counts for it: parts, part marks, assemblies, bolts and anchor rods, and steel weight. |
| [A beam's marks and cut length](examples/detail-beam-properties/) | Selects one beam of the sample frame and reads what DetailCraft works out for it: its part mark, its assembly mark, its cut length and its weight. |

Every example was run on DetailCraft 0.13 in the browser, and its page quotes what the app showed.

## More, outside this repository

The [examples repository](https://github.com/getcadcraft/examples) holds the examples of all eight apps, with recipes for the command line and for your own AI assistant.

## Add your own

An example is a folder with a `README.md` (what it does, how to run it, what you should see), the file to open or load and a `screenshot.png`. Open a pull request, or send it to us at [getcadcraft.com/suggest](https://getcadcraft.com/suggest). Examples here are Apache-2.0, like the rest of the repository.
