---
title: Chapas de cualquier forma
summary: Dibuje una chapa por su contorno, con arcos, taladros y recortes, cambie sus esquinas después y envíela al taller.
keywords: chapa, contorno, forma, chapa de forma libre, polígono, trapecio, cartela, arco, radio, recorte, esquina, puntos, chapa por contorno, dxf, archivo de corte, nc
from: d34d6549
---

Una chapa puede ser cualquier contorno cerrado: bordes rectos y arcos, taladros redondos y recortes. Su peso se toma de la forma real, y dos chapas reciben la misma marca de pieza solo cuando son la misma pieza.

## Dibujar una chapa

1. En el grupo {{ui:Colocar}}, abra {{ui:Más}} y elija {{ui:Chapa por contorno}}.
2. En el panel {{ui:Propiedades}} fije el {{ui:Espesor (mm)}} y el {{ui:Material}}.
3. Elija sobre qué {{ui:Dibujar sobre}}: plana sobre un nivel, o vertical sobre una línea de rejilla. La vista gira para coincidir y el espesor de la chapa queda centrado en ese plano.
4. Haga clic en las esquinas en la vista. Un clic cerca de una intersección de rejilla la toma exactamente; en otro sitio el punto se redondea al {{ui:Paso de captura (mm)}}. {{key:Backspace}} quita el último punto.
5. Vuelva a hacer clic en el primer punto, pulse {{key:Enter}} o elija {{ui:Crear la chapa}}.

## Escribir las esquinas en su lugar

En {{ui:Escriba los puntos}}, escriba un punto por línea (o sepárelos con punto y coma), y después elija {{ui:Añadir puntos}} y {{ui:Crear la chapa}}.

- `0, 0` es un punto en el plano elegido, en milímetros del modelo.
- `@1000, 0` cuenta desde el punto anterior.
- Un tercer número es el radio de un arco desde ese punto al siguiente: positivo abomba hacia fuera, negativo hacia dentro. Un arco gira como máximo media circunferencia.

Un alma de 1000 mm de longitud que pasa de 100 a 200 mm de canto es `0, 0; 1000, 0; 1000, 200; 0, 100`.

## Cambiar las esquinas

Seleccione la chapa. En {{ui:Puntos del contorno}} cada esquina tiene su {{ui:X}}, su {{ui:Y}} y su {{ui:Radio}}, medidos desde la esquina inferior izquierda de la caja de la chapa; los números también se muestran sobre la chapa en la vista. Escriba un valor nuevo para mover una esquina, use el botón más para añadir un punto después de uno y la cruz para quitar uno. Cada cambio es un paso de deshacer. Una chapa rectangular corriente tiene la misma lista, así que puede partir de ella.

Los taladros se añaden en {{ui:Taladros}} como en cualquier chapa: x desde el inicio de la chapa, y desde su línea central.

## Soldar chapas en un solo conjunto

Seleccione las piezas ({{key:Shift}}+clic), fije la {{ui:Soldadura en ángulo (mm)}} y elija {{ui:Soldar en un solo conjunto}}. La pieza más pesada manda: el conjunto tiene una marca y un plano de conjunto. {{ui:Desmonte el conjunto}} lo deshace. Para una viga en I soldada con el alma inclinada, use [Viga de canto variable](topic:tapered-beam).

## Al taller

- {{ui:Plano de taller}}: la forma real con sus esquinas numeradas, cotas, una tabla de puntos con radios y las posiciones de los taladros.
- {{ui:Archivos NC}}: el archivo DSTV lleva el contorno real, los arcos por su radio y los recortes como contornos interiores.
- {{ui:Salida}} › {{ui:Más}} › {{ui:Archivos de corte (DXF)}}: un DXF por marca de chapa a tamaño real, en milímetros, con las capas OUTLINE, CUTOUTS y HOLES y nada más.
- La pestaña {{ui:Lista de corte}} lista las chapas en {{ui:Chapas por cortar}}. {{ui:Chapas de placas}}, debajo, coloca en una chapa la pieza en bruto de cada placa (el rectángulo en el que cabe), no su forma real.

Compruebe los archivos NC y DXF en su programa de corte antes de cortar.

## Desde IFC

{{ui:Importar IFC}} trae un IfcPlate con cualquier contorno cerrado (recto, arcos, círculos, huecos), esté donde esté colocado, y mantiene juntas las piezas de un conjunto. Una forma que no es una extrusión plana (una chapa doblada, un sólido facetado, una extrusión cónica) se lista con el motivo en su lugar.

Un modelo con una chapa de forma libre no lo puede abrir DetailCraft 0.13 ni anterior.
