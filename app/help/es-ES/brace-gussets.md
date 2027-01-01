---
title: Cartelas de diagonal
summary: Una el extremo de una diagonal a un pilar o una viga con una cartela: angulares y pletinas atornillados, tubos ranurados y soldados, o atornillados con una chapa en su extremo.
keywords: cartela, placa de cartela, diagonal, arriostramiento, arriostramiento vertical, diagonal de angular, pletina, fleje, diagonal HSS, placa de cuchillo, tubo ranurado, conectar
from: 7e204f08
---

Una cartela de diagonal es una placa soldada en taller al pilar (o a la viga) donde llega la diagonal, en el plano de esta. DetailCraft recorta la diagonal en ese extremo para dejar libres todos los elementos de la unión, sitúa y dimensiona la cartela, y une la diagonal a ella: un **angular** o una **pletina** con una línea de tornillos, o un **tubo** (HSS cuadrado, rectangular o redondo) ranurado sobre la cartela y soldado, o con una chapa en su extremo que se atornilla a la cartela.

## Dónde funciona

- El extremo de la diagonal está sobre la línea de un pilar o una viga (con 1 mm de tolerancia), y la diagonal no es casi paralela a esa línea. Si hay pilar como apoyo, se usa; si no, la viga.
- La cartela está en el plano de la diagonal y en la línea del apoyo. Un **angular** debe tener un ala en ese plano, y una **pletina** su cara: gire la diagonal ({{ui:Giro (°)}}) hasta que lo cumpla. Con las alas del angular a 45° del plano, DetailCraft lo indica y no construye nada.
- Los perfiles en I y en U como diagonales no se conectan.

## Añadir cartelas

1. Seleccione una o varias diagonales.
2. Elija {{ui:Cartela}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Cada extremo de las diagonales seleccionadas que llegue a un pilar o una viga y no tenga cartela recibe una.

Seleccione una cartela (haga clic en la placa) para cambiar sus ajustes. {{ui:Aplicar a similares (n)}} la copia a cada extremo libre de diagonal con los mismos perfiles de diagonal y de apoyo.

## Lo que calcula DetailCraft

- **Recorte.** La diagonal se acorta en ese extremo hasta que sus esquinas quedan libres, según la {{ui:Holgura de la diagonal}} (25), respecto de cada elemento de la unión (a su lado, o más allá de su extremo cuando el elemento termina ahí) y de una placa de base bajo el pilar.
- **Tornillos (angulares, pletinas).** {{ui:Tornillos}} (3) en una línea a lo largo de la diagonal, el primero a {{ui:Distancia al extremo del tornillo}} (40) del extremo cortado, con {{ui:Paso de tornillos}} (75). En un angular atraviesan el ala situada en el plano de la cartela, a {{ui:Gramil de tornillos}} desde el talón (0 = el centro del ala); en una pletina, sobre su línea central (o desplazados de ella según el gramil). Agarre del tornillo = el ala o la pletina + la cartela.
- **La cartela.** Un rectángulo: desde la cara del apoyo hacia fuera, más allá del último tornillo la distancia al extremo, y a lo largo del apoyo lo que necesiten los tornillos. Se apoya en el dorso del ala del angular (o en la cara de la pletina). En un tubo atraviesa el centro del tubo, con el {{ui:Solape del tubo sobre la cartela}} (200) del tubo, dejando espacio para las soldaduras.
- **Uniones.** En la base de un pilar, la cartela baja hasta la placa de base. Cuando una viga cruza la unión (una diagonal que sube hasta una esquina viga-pilar), la cartela queda por debajo o por encima de la viga. Si con eso los tornillos o el solape no tienen su distancia al extremo, DetailCraft avisa.
- **Soldaduras.** La cartela con su apoyo, por ambos lados. Un tubo con la cartela, en cuatro líneas a lo largo del solape.

## Un tubo atornillado a su cartela

Seleccione la cartela y ponga {{ui:Extremo del tubo}} en {{ui:Una chapa en el tubo, atornillada a la cartela}}. Así no queda ninguna soldadura para la obra:

- **La chapa** se introduce en el extremo ranurado del tubo en el taller, con la profundidad del {{ui:Solape del tubo sobre la cartela}} (200), y se suelda allí con {{ui:Chapa del tubo: soldadura en ángulo}} (6). Atraviesa las dos paredes: con {{ui:Chapa del tubo: ancho}} en 0 tiene el ancho que piden sus tornillos, y al menos el del tubo y sus soldaduras.
- **Los tornillos.** {{ui:Tornillos}} (3) filas a lo largo de la diagonal con el {{ui:Paso de tornillos}}, {{ui:Tornillos a lo ancho de la diagonal}} (2) en cada una, y {{ui:De los últimos tornillos al extremo del tubo}} (50) entre la última fila y el tubo.
- **La cartela** queda junto a la chapa, en uno u otro {{ui:Lado de la cartela}}. Su esquina se corta a escuadra con la diagonal, para que termine antes del tubo.
- **La diagonal** se recorta hasta que la chapa quede libre de todo en la unión. La chapa pertenece al conjunto de la diagonal, y el plano de ese conjunto dice cómo ranurar el tubo.

### En una cartela que ya existe

Para una cartela dibujada como placa, una que vino con un modelo importado o una que comparten dos diagonales: seleccione los tubos y esa única placa, y elija {{ui:Cartela}}. El extremo más cercano de cada tubo se atornilla a ella. La placa solo se taladra y el tubo conserva su longitud, así que termínelo donde acaba la placa.

El tubo debe ir junto a la placa, con una pared a escuadra con ella: con dos chapas de 12 mm, su eje queda a 12 mm del centro del espesor de la cartela. DetailCraft dice la distancia cuando es otra, y avisa cuando un tornillo está demasiado cerca del borde de la placa o la placa choca con el tubo.

## Conviene saber

- La cartela pertenece al conjunto del apoyo (soldada en taller). La diagonal se suministra con sus agujeros taladrados y va a su propio archivo NC.
- La ranura de un tubo no se corta en el modelo; la [comprobación de interferencias](topic:clash-check) deja la diagonal y su cartela sin tocar.
- La cartela no se suelda a una viga con la que toque. Las cartelas soldadas a la vez a viga y pilar, las esquinas biseladas y la disposición en punto de trabajo de una unión Uniform Force Method aún no están hechas.
- Un archivo con un tubo atornillado se abre en una versión anterior de DetailCraft como un tubo ranurado sobre su cartela y soldado; el que está atornillado a una placa que ya existía no se construye en ella.
- DetailCraft no diseña la cartela ni los tornillos; los avisos son de separación y ajuste. Un angular o una pletina atornillados a su cartela, o un tubo ranurado sobre ella, tienen una [comprobación según EN 1993-1-8](topic:connection-checks) aparte.
