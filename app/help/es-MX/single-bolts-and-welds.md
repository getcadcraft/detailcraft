---
title: Pernos y soldaduras sueltos, colocados libremente
summary: Coloque un perno, un ancla o una soldadura de punto exactamente donde quiera, con un clic o escribiendo sus coordenadas, sin una conexión.
keywords: perno, ancla, soldadura, soldadura de punto, perno suelto, soldadura suelta, libre, colocar, coordenadas, perno suelto, placa, ifc
from: 431cfbd5
---

La mayoría de los pernos y soldaduras vienen de una conexión. Cuando necesita un perno más, un ancla o una soldadura de punto que ninguna conexión crea, colóquela usted mismo.

## Colocar un perno

1. En el grupo {{ui:Colocar}}, abra {{ui:Más}} y elija {{ui:Perno suelto}}.
2. En el panel {{ui:Propiedades}} fije el {{ui:Tipo}} ({{ui:Perno}} o {{ui:Ancla}}), el {{ui:Diámetro}}, la {{ui:Longitud}} y el {{ui:Grado}}.
3. Elija el plano en el que seleccionar ({{ui:Dibujar en}}: un nivel, o una línea de rejilla con letra o número). La vista gira para coincidir. Un clic cerca de una intersección de rejilla la toma exactamente; en otro sitio el punto se redondea al paso de selección.
4. Haga clic donde va la cabeza. El perno corre a lo largo de la normal del plano. Marque {{ui:Orientar al otro lado}} para que vaya contra la normal.

## Escribir las coordenadas

En {{ui:Pernos por coordenadas}}, escriba un perno por línea: `x, y, z`, o `x, y, z, ax, ay, az` cuando indique también la dirección. Elija {{ui:Agregar}}. Milímetros, en las coordenadas del modelo. Una línea que no es un punto no coloca nada y la línea de estado dice cuál.

## Colocar una soldadura de punto

1. Elija {{ui:Soldadura de punto}} en el mismo menú {{ui:Más}}.
2. Haga clic en una placa en la vista, o escriba líneas `x, y, z`. La soldadura va a la cara de la placa más cercana dentro de {{ui:Buscar una placa a menos de}}. Lejos de toda placa no se suelda nada y la línea de estado lo dice.
3. Indique un {{ui:Diámetro de la soldadura de punto (0 = sin indicar)}} si quiere que quede anotado.

Una soldadura de punto colocada aquí es el mismo registro que la pestaña {{ui:Soldaduras}} lee de un archivo CSV, así que aparece en esa lista y en la exportación de soldaduras.

## Quitar una

La lista al final del panel muestra cada perno suelto o soldadura de punto; la x junto a uno lo quita. Cada colocación y cada eliminación es un paso de deshacer.

## Qué conviene saber

- Un perno o soldadura colocado permanece donde está cuando cambia el modelo a su alrededor. No está atado a una placa: si mueve la placa, mueva el perno.
- Los pernos cuentan en la lista de pernos, se ven en 3D y van al archivo IFC.
- Colocar una soldadura de filete a lo largo de un borde, con una longitud, todavía no forma parte de esta herramienta.
