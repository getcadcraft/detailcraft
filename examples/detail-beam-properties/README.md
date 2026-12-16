# A beam's marks and cut length

app: detailcraft
version: 0.15
status: ready
license: Apache-2.0

## What it does

Selects one beam of the sample frame and reads what DetailCraft works out for it: its part mark, its assembly mark, its cut length and its weight. The grid spacing is 6000 mm, but the beam is cut shorter because each end plate cuts it back by half the column depth plus the plate thickness.

No file is needed: the sample frame comes with the app. `sample-frame.detailcraft` is the same frame saved from it (made in DetailCraft itself, free to use); you do not need it to follow along.

## Run it

1. Open DetailCraft (in the browser at https://getcadcraft.com/use/detailcraft, or in CadCraft Studio). On the "Start a model" card press **Try a sample file**.
2. In the left panel, under **Browser**, click the first **B1 W16x26** (drag the divider above Browser downward to give Properties more room). The beam turns blue in the 3D view.
3. Read **Properties**: Part mark, Assembly, Cut length and Weight (scroll the panel down if they are below the fold).

## What you should see

```
Part mark   b1
Assembly    B1
Cut length  5650.1 mm
Weight      218.6 kg (38.69 kg/m)
```

The beam runs from 0 to 6000 mm along grid line A at Level 2 (the Start and End boxes). A W12x50 column is 310 mm deep, so each end loses 155 mm plus the 20 mm plate: 6000 - 2 x 175 = 5650 mm. All four beams share the mark b1 because they are the same piece of steel.

![Beam b1 selected in DetailCraft 0.15](screenshot.png)
