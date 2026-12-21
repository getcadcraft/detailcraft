---
title: Viga de canto variable soldada
summary: Haga una viga en I soldada cuyo canto del alma cambia a lo largo de ella, como un alma y dos placas de ala en un solo conjunto.
keywords: viga de canto variable, alma inclinada, viga armada, viga soldada, viga de placa, canto variable, cartela de riñón, par, placa de alma, placa de ala, conjunto
from: 02d13ba5
---

Una viga de canto variable son tres placas soldadas juntas: un alma que pasa de un canto a otro, un ala inferior plana y un ala superior que sigue la pendiente. Es un solo conjunto (marca B1, B2 …) de placas corrientes, cada una con su propia marca de pieza, plano de taller, archivo NC y archivo de corte.

## Colocar una

1. En el grupo {{ui:Colocar}}, abra {{ui:Más}} y elija {{ui:Viga de canto variable}}.
2. Fije las medidas en el panel {{ui:Propiedades}}:
   - {{ui:Canto del alma al inicio (mm)}} y {{ui:Canto del alma al final (mm)}}, medidos entre las alas;
   - {{ui:Longitud (mm)}}, {{ui:Ancho del ala (mm)}}, {{ui:Grosor de la brida (mm)}}, {{ui:Espesor del alma (mm)}};
   - {{ui:Soldadura en ángulo (mm)}}, {{ui:Material}} y {{ui:Dirección en planta (°)}} (0 corre según X, 90 según Y).
3. Haga clic en una intersección de rejilla o use {{ui:Añadir por rejilla}}. El punto es la cara inferior del ala inferior en el inicio.

Las medidas de partida son una viga de 1000 mm con un alma de 100 a 200 mm y alas de 12 x 120.

## Cambiarla

Seleccione cualquiera de sus tres placas. En {{ui:Viga de canto variable}} cambie las medidas y elija {{ui:Aplicar medidas}}. Las tres placas se rehacen sobre la misma línea; sus taladros se mantienen.

Para mover, girar, reflejar o copiar toda la viga, elija antes {{ui:Seleccione todo el conjunto}}.

Si cambia a mano la forma o el tamaño de una placa, la viga olvida sus medidas: las placas y el conjunto se mantienen y las edita una por una.

## Planos y archivos

El plano del conjunto muestra la viga de lado con los dos cantos del alma, desde arriba y desde cada extremo. El ala superior se corta a escuadra con su propia pendiente, así que es un poco más larga que la viga y su extremo a escuadra sobresale ligeramente del alma.

La [exportación IFC](topic:ifc-export) escribe las tres placas en un conjunto; DetailCraft vuelve a leer su propia exportación como una viga de canto variable con las mismas medidas y soldaduras.

DetailCraft no calcula la viga ni sus soldaduras, y el [análisis de pórticos](topic:frame-analysis) no analiza placas.
