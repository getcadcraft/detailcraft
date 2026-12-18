---
title: Viga de canto variable soldada
summary: Haga una viga en I soldada cuya altura del alma cambia a lo largo de ella, como un alma y dos placas de patín en un solo ensamblaje.
keywords: viga de canto variable, alma inclinada, viga armada, viga soldada, viga de placa, peralte variable, cartela, par, placa de alma, placa de patín, ensamblaje
from: 02d13ba5
---

Una viga de canto variable son tres placas soldadas juntas: un alma que pasa de una altura a otra, un patín inferior plano y un patín superior que sigue la pendiente. Es un solo ensamblaje (marca B1, B2 …) de placas corrientes, cada una con su propia marca de parte, plano de taller, archivo NC y archivo de corte.

## Colocar una

1. En el grupo {{ui:Colocar}}, abra {{ui:Más}} y elija {{ui:Viga de canto variable}}.
2. Fije las medidas en el panel {{ui:Propiedades}}:
   - {{ui:Altura del alma al inicio (mm)}} y {{ui:Altura del alma al final (mm)}}, medidas entre los patines;
   - {{ui:Longitud (mm)}}, {{ui:Ancho del ala (mm)}}, {{ui:Grosor de la brida (mm)}}, {{ui:Espesor del alma (mm)}};
   - {{ui:Soldadura de filete (mm)}}, {{ui:Material}} y {{ui:Dirección en planta (°)}} (0 corre según X, 90 según Y).
3. Haga clic en una intersección de rejilla o use {{ui:Agregar por ejes}}. El punto es la cara inferior del patín inferior en el inicio.

Las medidas de partida son una viga de 1000 mm con un alma de 100 a 200 mm y patines de 12 x 120.

## Cambiarla

Seleccione cualquiera de sus tres placas. En {{ui:Viga de canto variable}} cambie las medidas y elija {{ui:Aplicar medidas}}. Las tres placas se rehacen sobre la misma línea; sus agujeros se mantienen.

Para mover, girar, reflejar o copiar toda la viga, elija antes {{ui:Seleccione todo el ensamblaje}}.

Si cambia a mano la forma o el tamaño de una placa, la viga olvida sus medidas: las placas y el ensamblaje se mantienen y las edita una por una.

## Planos y archivos

El plano del ensamblaje muestra la viga de lado con las dos alturas del alma, desde arriba y desde cada extremo. El patín superior se corta a escuadra con su propia pendiente, así que es un poco más largo que la viga y su extremo a escuadra sobresale ligeramente del alma.

La [exportación IFC](topic:ifc-export) escribe las tres placas en un ensamblaje; DetailCraft vuelve a leer su propia exportación como una viga de canto variable con las mismas medidas y soldaduras.

DetailCraft no diseña la viga ni sus soldaduras, y el [análisis de marcos](topic:frame-analysis) no analiza placas.
