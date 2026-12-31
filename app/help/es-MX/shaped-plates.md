---
title: Placas de cualquier forma
summary: Dibuje una placa por su contorno, con arcos, agujeros y recortes, cambie sus esquinas después y envíela al taller.
keywords: placa, contorno, forma, placa de forma libre, polígono, trapecio, placa de nudo, arco, radio, recorte, esquina, puntos, placa por contorno, dxf, archivo de corte, nc
from: d34d6549
---

Una placa puede ser cualquier contorno cerrado: bordes rectos y arcos, agujeros redondos y recortes. Su peso se toma de la forma real, y dos placas reciben la misma marca de parte solo cuando son la misma pieza.

## Dibujar una placa

1. En el grupo {{ui:Colocar}}, abra {{ui:Más}} y elija {{ui:Placa por contorno}}.
2. En el panel {{ui:Propiedades}} fije el {{ui:Espesor (mm)}} y el {{ui:Material}}.
3. Elija sobre qué {{ui:Dibujar en}}: plana sobre un nivel, o vertical sobre una línea de rejilla. La vista gira para coincidir y el espesor de la placa queda centrado en ese plano.
4. Haga clic en las esquinas en la vista. Un clic cerca de una intersección de rejilla la toma exactamente; en otro sitio el punto se redondea al {{ui:Paso de precisión (mm)}}. {{key:Backspace}} quita el último punto.
5. Vuelva a hacer clic en el primer punto, presione {{key:Enter}} o elija {{ui:Crear la placa}}.

## Escribir las esquinas en su lugar

En {{ui:Escriba puntos}}, escriba un punto por línea (o sepárelos con punto y coma), y después elija {{ui:Añadir puntos}} y {{ui:Crear la placa}}.

- `0, 0` es un punto en el plano elegido, en milímetros del modelo.
- `@1000, 0` cuenta desde el punto anterior.
- Un tercer número es el radio de un arco desde ese punto al siguiente: positivo abomba hacia afuera, negativo hacia adentro. Un arco gira como máximo media circunferencia.

Un alma de 1000 mm de longitud que pasa de 100 a 200 mm de altura es `0, 0; 1000, 0; 1000, 200; 0, 100`.

## Cambiar las esquinas

Seleccione la placa. En {{ui:Puntos del contorno}} cada esquina tiene su {{ui:X}}, su {{ui:Y}} y su {{ui:Radio}}, medidos desde la esquina inferior izquierda de la caja de la placa; los números también se muestran sobre la placa en la vista. Escriba un valor nuevo para mover una esquina, use el botón más para agregar un punto después de uno y la cruz para quitar uno. Cada cambio es un paso de deshacer. Una placa rectangular corriente tiene la misma lista, así que puede partir de ella.

Los agujeros se agregan en {{ui:Agujeros}} como en cualquier placa: x desde el inicio de la placa, y desde su línea central.

## Soldar placas en un solo ensamblaje

Seleccione las piezas ({{key:Shift}}+clic), fije la {{ui:Soldadura de filete (mm)}} y elija {{ui:Soldar en un solo ensamblaje}}. La pieza más pesada manda: el ensamblaje tiene una marca y un plano de ensamblaje. {{ui:Desarme el ensamblaje}} lo deshace. Para una viga en I soldada con el alma inclinada, use [Viga de canto variable](topic:tapered-beam).

## Al taller

- {{ui:Plano de taller}}: la forma real con sus esquinas numeradas, cotas, una tabla de puntos con radios y las posiciones de los agujeros.
- {{ui:Archivos NC}}: el archivo DSTV lleva el contorno real, los arcos por su radio y los recortes como contornos interiores.
- {{ui:Salida}} › {{ui:Más}} › {{ui:Archivos de corte (DXF)}}: un DXF por marca de placa a tamaño real, en milímetros, con las capas OUTLINE, CUTOUTS y HOLES y nada más.
- La pestaña {{ui:Lista de corte}} lista las placas en {{ui:Placas por cortar}}. {{ui:Hojas de placa}}, debajo, acomoda en una hoja el bloque en bruto de cada placa (el rectángulo en el que cabe), no su forma verdadera.

Revise los archivos NC y DXF en su programa de corte antes de cortar.

## Desde IFC

{{ui:Importar IFC}} trae un IfcPlate con cualquier contorno cerrado (recto, arcos, círculos, huecos), esté donde esté colocado, y mantiene juntas las piezas de un ensamblaje. Una forma que no es una extrusión plana (una placa doblada, un sólido facetado, una extrusión cónica) se lista con el motivo en su lugar.

Un modelo con una placa de forma libre no lo puede abrir DetailCraft 0.13 ni anterior.
