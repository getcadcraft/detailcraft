---
title: Planos de disposición general y de ensamble
summary: Genere plantas, elevaciones y un plano de ensamble por marca de ensamble a partir del modelo, en hojas A4 a A0, ANSI B a E o de tamaño personalizado, emítalos con letras de revisión y descárguelos en PDF, DWG o DXF.
keywords: líneas ocultas, eliminación de líneas ocultas, discontinua, nube de revisión, nubes, triángulo de revisión, planta de anclajes, barras de anclaje, cuadro de barras, cuadro de placas base, trazado de ejes, emitir, revisión, rev, tabla de revisiones, reemisión, registro de emisiones, transmisión, dwg, dxf, archivo CAD, exportar planos, planos, disposición general, ga, planta, elevación, plano de ensamble, tamaño de hoja, tamaño de papel, a4, a3, a2, a1, a0, ansi b, ansi c, ansi d, ansi e, vertical, tamaño personalizado, tabloid, 11 x 17, 22 x 34, objeto de cota, pdf, imprimir, escala, cajetín, cuadro de datos a un lado, referencia de modelo
from: 709f8604
---

Elija {{ui:Planos}} en el grupo {{ui:Salida}}. DetailCraft genera el conjunto completo a partir del modelo tal como está ahora. No se guarda nada: cambie el modelo, abra {{ui:Planos}} otra vez, y el conjunto se vuelve a generar.

## Lo que contiene el conjunto

- **Plantas**, una por cada nivel que tenga algo, vistas desde arriba. Las marcas aquí y en las elevaciones quedan libres entre sí y del acero que las rodea; donde no hay lugar junto a un miembro, su marca se coloca un poco aparte con una línea de referencia hacia él. En una hoja muy llena, elija un tamaño mayor.
- **Elevaciones**, una por cada eje con los miembros dentro de su profundidad: 1 m a cada lado, salvo que [fije otra profundidad](topic:elevation-depth). La hoja indica la profundidad bajo su título.
- **La planta de barras de anclaje**, cuando el modelo tiene placas base: cada placa base vista desde arriba con su columna y sus barras de anclaje, los ejes con sus cotas, un detalle típico de cada patrón de barras (BP1, BP2 …) con la separación de barras y las distancias a borde, y dos cuadros: las barras de anclaje por marca (R1, R2 …: cantidad, diámetro, longitud, saliente sobre la placa, empotramiento, grado) y las placas base por eje (columna, patrón, placa, barras, parte superior de la placa). Una columna fuera de eje se ubica por sus coordenadas. Con dos o más ejes en cada sentido, cada crujía muestra sus dos diagonales y su longitud donde la hoja tenga espacio para ellas, y una nota da la diagonal de esquina a esquina: mida en obra en ambos sentidos; cifras iguales indican que el trazado está a escuadra.
- **Planos de ensamble**, uno por cada marca de ensamble: vistas frontal, superior y de extremo, cotas encadenadas a agujeros y bordes de placa, la lista de partes, pernos y barras sueltos, y notas de soldadura y de agujeros. Cada placa soldada tiene un símbolo de soldadura de filete en la vista frontal (AWS A2.4): la flecha apunta a la unión, el triángulo debajo de la línea de referencia indica el lado de la flecha, otro encima de ella también el otro lado, la cifra a su izquierda es el tamaño de la soldadura en mm, y un círculo donde la flecha toca la línea significa soldadura en todo el perímetro. Una soldadura de ranura lleva un bisel en lugar del triángulo, con un quiebre en su flecha hacia el borde biselado y CJP, o S(E) en una PJP, como explican [Placas de extremo](topic:end-plates) y [Placas de patín](topic:flange-plates).

**Conexiones de campo.** Cuando el modelo tiene conexiones de viga, empalme, inglete o cartela, el conjunto tiene una o varias hojas con un detalle de cada tipo (D1, D2 …): la unión vista de lado y una sección o una vista desde arriba donde una vista no lo dice todo. Junto a su número cada detalle indica cuántas uniones representa y las marcas que unen; debajo, los pernos de obra con diámetro, longitud y grado, la soldadura de obra si la hay, y las placas. Una bandera en un símbolo de soldadura indica que se hace en obra; las soldaduras de taller están en los planos de ensamble. Las uniones parecidas comparten un detalle cuando sus partes, pernos y placas son iguales. Las placas base están en la planta de barras de anclaje. En estas vistas no se recortan los destajes, y los pernos puestos uno por uno, no por una conexión, no están en estas hojas.

**Líneas ocultas.** Las plantas y elevaciones omiten las líneas de una parte donde una parte completamente delante la cubre (una viga vista de frente detrás de una columna). Los planos de ensamble dibujan una placa con línea discontinua donde la pieza principal la cubre: detrás del alma en la vista frontal (vista desde el lado −u de la pieza), debajo del ala superior en la vista superior. Las partes que están a la misma profundidad, o que se traslapan en profundidad, se dibujan completas.

**Pernos sueltos.** Las marcas de ensamble no toman en cuenta los pernos, así que piezas con una misma marca pueden llevar pernos distintos: de otro grado, o más largos en un patín más grueso. La hoja entonces lo dice y da los pernos de cada grupo de piezas, con los ejes y la elevación donde están.

**Una etiqueta para un par.** En un plano de ensamble, las placas que están en el mismo lugar, como un rigidizador a cada lado del alma, comparten una etiqueta y un símbolo de soldadura; las notas cuentan los lugares.

Cada hoja tiene un cajetín con el número de plano, la escala, el nombre del modelo, la fecha, el número de hoja con el tamaño de hoja, y la referencia de modelo: un código generado a partir del modelo guardado, para que una impresión pueda relacionarse con el modelo del que proviene. La fecha es la del día en que se generan los planos, según el reloj y la zona horaria de su computadora; la tabla de revisiones conserva el día de cada emisión. Los planos de taller, los planos de concreto, los informes en PDF y los encabezados de los archivos DWG, IFC y KISS usan el mismo reloj.

## Elegir el tamaño de hoja

Elija el tamaño en la lista de la parte superior de la ventana {{ui:Planos}}: {{ui:A4}}, {{ui:A3}}, {{ui:A2}}, {{ui:A1}}, {{ui:A0}}, {{ui:ANSI B}} (11 × 17 in), {{ui:ANSI C}} (17 × 22 in), {{ui:ANSI D}} (22 × 34 in) o {{ui:ANSI E}} (34 × 44 in). Desde A3 y ANSI C hacia arriba, cada una está también en la lista en vertical, y un tamaño propio se escribe en la [configuración de DetailCraft](topic:settings#drawings). El conjunto se vuelve a generar de inmediato en el nuevo tamaño, y se usa el mismo tamaño para los planos de taller. La lista está también en la configuración, y este navegador recuerda su elección.

- Una hoja más grande se dibuja a una escala mayor. Las escalas siempre son estándar (1:10, 1:20, 1:25, 1:50, 1:100 y así sucesivamente).
- El texto mantiene el mismo tamaño en cada hoja, para que se lea bien al imprimir.
- En una hoja pequeña, un ensamble largo y delgado puede tener una escala mayor en su profundidad que a lo largo. El título de la vista indica entonces ambas escalas, y las cotas prevalecen.

## Peso y área de pintura

La lista de partes de un plano de ensamble da el peso y la superficie a pintar de cada parte, y sus totales para un ensamble. Ambos son brutos, como en el informe de fase: no se descuentan agujeros, recortes ni las caras que se tocan en una unión, y un tubo solo cuenta su cara exterior.

## Poner el cuadro de datos a un lado

En {{ui:Cuadro de datos}} de la [configuración de DetailCraft](topic:settings#drawings), elija {{ui:A lo largo del lado derecho}} para la disposición del U.S. National CAD Standard. La franja tiene, de arriba abajo: el proyecto, el título de la hoja, su estado, sus revisiones, casillas para firmar quién la dibujó, la revisó y la aprobó, y el número de plano. Las casillas de quién revisó y aprobó siempre se dejan en blanco para que firmen las personas.

El estado es la descripción de la última emisión de la hoja, por ejemplo "Para aprobación" o "Emitido para fabricación". Una hoja que nunca se emitió lo dice, y también una que ha cambiado desde entonces. Los planos de parte no tienen emisiones, así que su franja no lleva estado ni revisiones. Las hojas de menos de 400 mm de ancho (como A4) no tienen espacio para la franja y conservan el cuadro de datos en la esquina, igual que los planos de elementos de concreto. El dibujo dispone de menos ancho, así que un ensamble largo puede recibir una escala menor, y las hojas ya emitidas aparecen como cambiadas.

## Emitir planos y revisiones

La línea sobre la vista previa indica en qué situación está la hoja mostrada: **Aún no emitida**, **Rev B, emitida … ; sin cambios desde entonces**, o, en rojo, **Cambió desde la rev B: requiere reemisión**. La lista de hojas marca las hojas emitidas con su revisión y las que requieren reemisión.

- Escriba para qué es la emisión (empieza como "Emitido para fabricación") y elija {{ui:Emitir esta hoja}}, o {{ui:Emitir hojas modificadas}} para cada hoja que sea nueva o haya cambiado desde su última emisión.
- La primera emisión de una hoja es la revisión A, luego B, C y así sucesivamente (se omiten I y O).
- El cajetín muestra el número de plano con su revisión ("A-B1  rev B"), y junto a él una tabla de revisiones lista las últimas emisiones: revisión, fecha y descripción. En una hoja pequeña muestra cuantas quepan.
- Una hoja "cambia" cuando lo que se dibuja en ella cambia: un miembro movido, un agujero nuevo, una marca renumerada. La fecha, la cantidad de hojas y la tabla de revisiones en sí no cuentan. Cambiar el tamaño de hoja cambia todas las hojas.
- Emitir una hoja también conserva las marcas que muestra: dejan de cambiar cuando cambia el modelo ([Conservar las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
- El registro de emisiones se guarda en el archivo del modelo, y emitir es un solo paso de deshacer. El [archivo KISS](topic:kiss-export) lleva la última revisión de cada plano.

### Nubes de revisión

A partir de la segunda emisión de una hoja, cada parte o zapata que cambió se dibuja dentro de una nube de revisión con un triángulo de revisión que lleva la letra.

- Mientras una hoja haya cambiado desde su última emisión, las nubes muestran lo que cambió desde entonces, con la próxima revisión en el triángulo (rev B emitida y modificada: los triángulos dicen C).
- Una vez que la emita, las nubes se quedan en la hoja de esa revisión, como en un juego impreso, hasta que la hoja vuelva a cambiar.
- Cada hoja solo marca con nube los cambios que muestra. Las plantas y elevaciones no dibujan agujeros ni recortes, así que marcan con nube un miembro que se movió, giró o cambió de tamaño, o cuya marca cambió. Los planos de ensamble y la planta de barras de anclaje también marcan con nube los agujeros y recortes nuevos o movidos. Los planos de ensamble marcan una placa cuya soldadura cambió (clase, tamaño, lados o ranura), y los detalles de obra una cuya soldadura de obra cambió; una hoja emitida antes de que DetailCraft comparara las soldaduras lo hace desde su siguiente emisión.
- Cuenta una marca renumerada: cuando un cambio convierte una viga en un ensamble nuevo, las vigas cuya marca subió (B1 a B2) se marcan con nube en plantas y elevaciones.
- Una parte eliminada no deja nada que marcar con nube.
- Las hojas emitidas antes de que llegaran las nubes de revisión (DetailCraft 0.4) empiezan a marcarlas desde su siguiente emisión.
- Las nubes aparecen en las descargas PDF, DXF y DWG, y nunca cuentan como cambio en sí mismas.

## Descargar

Elija el formato en la lista junto a los botones, y luego {{ui:Esta hoja}} para la hoja mostrada o {{ui:Todas las hojas}} para el conjunto completo.

- **PDF**: para imprimir o enviar. {{ui:Todas las hojas}} genera un solo PDF, una página por hoja, cada página en el tamaño elegido.
- **DWG**, en formato 2018, 2013, 2010, 2007, 2004 o 2000: para abrir las hojas en un programa CAD. Elija un formato anterior para un programa más antiguo.
- **DXF (R12)**: la versión que casi todos los programas CAD abren.

Una hoja DWG o DXF se dibuja a tamaño real: una unidad de dibujo equivale a un milímetro en el papel, así que se imprime a 1:1 y cada vista conserva la escala que indica su título. Cada pluma es su propia capa: DC-OUTLINE, DC-THICK, DC-THIN, DC-HIDDEN, DC-CENTER, DC-GRID y así sucesivamente, con su grosor de línea (DWG) y sus trazos. La lista junto al formato las nombra según el U.S. National CAD Standard en su lugar, si su oficina lo usa: S-METL, S-DETL-MCUT, S-ANNO-DIMS, S-DETL-HIDD, S-ANNO-CNTR, S-GRID, S-ANNO-TEXT y así sucesivamente, una por una. La elección se conserva en este navegador. Los textos son texto con el estilo de texto de DetailCraft (Arial). Cada cota es un objeto de cota (DIMENSION) que se ve como en el PDF. Su estilo de cota lleva el nombre de la escala de su vista (DC-20 para 1:20) y mide la longitud del modelo, así que al estirarla en CAD da la cifra correcta. Las diagonales de la planta de barras de anclaje son simples líneas y textos. {{ui:Todas las hojas}} pone los archivos DWG o DXF en un solo zip, un archivo por hoja.

:::note
DXF R12 no tiene grosores de línea ni rellenos: las capas conservan sus nombres, así que configure las plumas por capa al trazar, y las formas rellenas se omiten (la barra de estado indica cuántas).
:::

Imprima al 100 % (sin "ajustar a la página") en papel del mismo tamaño si quiere que las escalas indicadas se mantengan.
