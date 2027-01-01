---
title: Placas de nudo para contraventeos
summary: Conecte el extremo de un contraviento a una columna o viga con una placa de nudo: ángulos y soleras atornillados, tubos ranurados y soldados, o atornillados con una placa en su extremo.
keywords: placa de nudo, gusset, placa de nudo, contraviento, arriostramiento vertical, contraviento de ángulo, solera, fleje, contraviento HSS, placa de cuchilla, tubo ranurado, conectar
from: 7e204f08
---

Una placa de nudo de contraviento es una placa soldada en taller a la columna (o viga) donde llega el contraviento, en el plano del contraviento. DetailCraft recorta el contraviento para que quede libre de todo en la junta, coloca y dimensiona la placa de nudo, y une el contraviento a ella: un **ángulo** o una **solera** con una línea de pernos, o un **tubo** (HSS cuadrado, rectangular o redondo) ranurado sobre la placa de nudo y soldado, o con una placa en su extremo que se atornilla a la placa de nudo.

## Dónde funciona

- El extremo del contraviento queda sobre la línea de una columna o una viga (dentro de 1 mm), y el contraviento no es casi paralelo a esa línea. Una columna es el apoyo cuando existe; si no, es la viga.
- La placa de nudo queda en el plano del contraviento y en la línea del apoyo. Un **ángulo** debe tener un ala en ese plano, y una **solera** debe tener su cara en él: gire el contraviento (su {{ui:Rotación (°)}}) hasta lograrlo. Si las alas del ángulo están a 45° del plano, DetailCraft lo indica y no construye nada.
- Los perfiles I y los canales como contraventeos no se conectan.

## Agregar placas de nudo

1. Seleccione uno o más contraventeos.
2. Elija {{ui:Placa de nudo}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Cada extremo de los contraventeos seleccionados que llegue a una columna o viga y no tenga placa de nudo recibe una.

Seleccione una placa de nudo (haga clic en la placa) para cambiar sus ajustes. {{ui:Aplicar a similares (n)}} la copia a cada extremo libre de contraviento con los mismos perfiles de contraviento y de apoyo.

## Lo que calcula DetailCraft

- **Recorte.** El contraviento se acorta en ese extremo hasta que sus esquinas queden libres, por la {{ui:Holgura del contraviento}} (25), de cada miembro de la junta (a su lado, o más allá de su extremo cuando el miembro termina ahí) y de una placa base bajo la columna.
- **Pernos (ángulos, soleras).** {{ui:Pernos}} (3) en una línea a lo largo del contraviento, el primero a {{ui:Distancia de los pernos al extremo}} (40) del extremo cortado, con un {{ui:Paso de pernos}} (75). En un ángulo atraviesan el ala en el plano de la placa de nudo, a {{ui:Gramil de pernos}} desde el talón (0 = en medio del ala); en una solera, sobre su eje central (o desplazados del eje según el gramil). Longitud de sujeción de pernos = ala o solera + placa de nudo.
- **La placa de nudo.** Un rectángulo: desde la cara del apoyo hacia afuera, más allá del último perno la distancia al extremo, y a lo largo del apoyo lo que requieran los pernos. Queda contra la cara posterior del ala del ángulo (o contra la cara de la solera). En un tubo, corre por la parte media del tubo, bajo el {{ui:Traslape del tubo sobre la placa de nudo}} (200) del tubo, con espacio para las soldaduras.
- **Juntas.** En la base de una columna, la placa de nudo baja hasta la placa base. Donde una viga cruza la junta (un contraviento que sube a una esquina viga-columna), la placa de nudo queda por debajo o por encima de la viga. Si con eso los pernos o el traslape quedan sin su distancia al extremo, DetailCraft advierte.
- **Soldaduras.** La placa de nudo a su apoyo, por ambos lados. El tubo a la placa de nudo, con cuatro líneas a lo largo del traslape.

## Un tubo atornillado a su placa de nudo

Seleccione la placa de nudo y ponga {{ui:Extremo del tubo}} en {{ui:Una placa en el tubo, atornillada a la placa de nudo}}. Así no queda ninguna soldadura para la obra:

- **La placa** se introduce en el extremo ranurado del tubo en el taller, con la profundidad del {{ui:Traslape del tubo sobre la placa de nudo}} (200), y se suelda allí con {{ui:Placa del tubo: soldadura de filete}} (6). Atraviesa las dos paredes: con {{ui:Placa del tubo: ancho}} en 0 tiene el ancho que piden sus pernos, y al menos el del tubo y sus soldaduras.
- **Los pernos.** {{ui:Pernos}} (3) filas a lo largo del contraviento con el {{ui:Paso de pernos}}, {{ui:Pernos a lo ancho del contraviento}} (2) en cada una, y {{ui:De los últimos pernos al extremo del tubo}} (50) entre la última fila y el tubo.
- **La placa de nudo** queda junto a la placa, en uno u otro {{ui:Lado de la placa de nudo}}. Su esquina se corta a escuadra con el contraviento, para que termine antes del tubo.
- **El contraviento** se recorta hasta que la placa quede libre de todo en la junta. La placa pertenece al ensamble del contraviento, y el plano de ese ensamble dice cómo ranurar el tubo.

### En una placa de nudo que ya existe

Para una placa de nudo dibujada como placa, una que vino con un modelo importado o una que comparten dos contraventeos: seleccione los tubos y esa única placa, y elija {{ui:Placa de nudo}}. El extremo más cercano de cada tubo se atornilla a ella. La placa solo se perfora y el tubo conserva su longitud, así que termínelo donde acaba la placa.

El tubo debe correr junto a la placa, con una pared a escuadra con ella: con dos placas de 12 mm, su eje queda a 12 mm del centro del espesor de la placa de nudo. DetailCraft dice la distancia cuando es otra, y advierte cuando un perno está demasiado cerca del borde de la placa o la placa choca con el tubo.

## Conviene saber

- La placa de nudo pertenece al ensamble del apoyo (soldada en taller). El contraviento sale con sus agujeros perforados y va a su propio archivo NC.
- La ranura de un tubo no se corta en el modelo; la [verificación de interferencias](topic:clash-check) deja fuera el contraviento y su placa de nudo.
- Todavía no se generan placas de nudo soldadas a la vez a viga y columna, esquinas con chaflán ni la disposición por punto de trabajo de una conexión Uniform Force Method. La placa de nudo no se suelda a una viga con la que toca.
- Un archivo con un tubo atornillado se abre en una versión anterior de DetailCraft como un tubo ranurado sobre su placa de nudo y soldado; el que está atornillado a una placa que ya existía no se construye en ella.
- DetailCraft no diseña la placa de nudo ni los pernos; las advertencias son de separación y de ajuste. Un ángulo o una solera atornillados a su placa de nudo, o un tubo ranurado sobre ella, tienen una [revisión según EN 1993-1-8](topic:connection-checks) aparte.
