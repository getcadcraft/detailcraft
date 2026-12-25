---
title: Lista de soldaduras, clase de ejecución y soldaduras de punto
summary: Asigne al proyecto, a un ensamblaje o a una conexión una clase de ejecución y un tratamiento de soldadura, descargue la lista de soldaduras en CSV o JSON y lea soldaduras de punto desde un archivo CSV de puntos.
keywords: soldadura, soldaduras, lista de soldaduras, clase de ejecución, EXC1, EXC2, EXC3, EXC4, tratamiento, esmerilada a ras, borde de soldadura repasado, martillada, calidad, inspección, exportar, CSV, JSON, soldadura de punto, soldaduras de punto, importar puntos, soldadura por resistencia
from: df836d84
---

La pestaña {{ui:Soldaduras}} bajo la vista reúne lo que pide la revisión de calidad de un fabricante sobre las soldaduras. {{ui:Lista de soldaduras y soldaduras de punto}} en el menú {{ui:Más}} del grupo {{ui:Salida}} también la abre.

## Clase de ejecución

1. En la pestaña {{ui:Soldaduras}}, elija la {{ui:Clase de ejecución del proyecto}}: {{ui:Sin definir}}, EXC1, EXC2, EXC3 o EXC4.
2. Para una conexión que difiera, selecciónela y elija su {{ui:Clase de ejecución}} en Propiedades.
3. Para todo un ensamblaje soldado, seleccione su miembro principal y elija la clase bajo el encabezado con la marca del ensamblaje.

Una soldadura toma la clase de su conexión o, si no, la de su ensamblaje o, si no, la del proyecto. La elección de un ensamblaje se guarda con su pieza principal, así que permanece con la pieza cuando cambia la marca. Una copia de un miembro o conexión empieza sin elección propia.

:::note
La clase es una etiqueta escrita en la lista de soldaduras. DetailCraft no le aplica ninguna norma de ejecución: no cambia el tamaño de ninguna soldadura ni ninguna revisión.
:::

## Tratamiento

{{ui:Tratamiento de la soldadura}} funciona igual en una conexión o en un ensamblaje, sin valor por defecto del proyecto. La lista usual es {{ui:Tal como soldada}}, {{ui:Esmerilada a ras}}, {{ui:Borde de soldadura repasado}} y {{ui:Martillada}}. En {{ui:Tratamientos de soldadura}}, en la pestaña, puede agregar los suyos (hasta 40) o quitar uno. Un tratamiento que se quita permanece en las soldaduras que ya lo tienen. {{ui:Lista usual}} devuelve los cuatro.

## Varios a la vez

1. Seleccione dos o más conexiones, miembros soldados o ambos (Mayús+clic, o dibuje una ventana de selección).
2. En Propiedades, bajo el encabezado de calidad, elija la {{ui:Clase de ejecución}} o el {{ui:Tratamiento de la soldadura}}. La elección se aplica a todos ellos y un solo deshacer la revierte.

Un campo muestra {{ui:Varios}} cuando los elementos seleccionados difieren; se deja como está hasta que elija un valor. {{ui:Por defecto del proyecto}} quita de nuevo la clase propia de cada elemento. Un miembro representa a su ensamblaje soldado, y la elección propia de una conexión va antes que la de su ensamblaje. Los elementos seleccionados que no tienen soldaduras, como un empalme atornillado, se dejan fuera y se nombran en la línea de estado.

## La lista de soldaduras

{{ui:Exportar CSV}} y {{ui:Exportar JSON}} descargan una línea por soldadura: la marca del ensamblaje, las marcas de las piezas, el tipo, el tamaño, la longitud, la clase, el tratamiento, x, y, z y, para una soldadura de punto, su nombre. Las longitudes y las posiciones están en milímetros. Para una soldadura de filete, x, y, z es el punto medio de la parte soldada (la segunda pieza nombrada); para una soldadura de punto es el punto mismo. El tipo es de filete, CJP, PJP o de punto. El tamaño de una soldadura PJP es su garganta efectiva; una CJP y una sin tamaño definido no llevan ninguno. La pestaña muestra las primeras 500 líneas; los archivos las incluyen todas. En el archivo JSON las claves están siempre en inglés.

## Soldaduras de punto desde un archivo CSV

Las soldaduras de punto no se pueden deducir del modelo, así que se leen desde un archivo.

1. Cree un archivo CSV con un punto por línea: `x,y,z` y, si los quiere, `diameter` y `name`. La línea de encabezado es opcional; con ella, las columnas pueden ir en cualquier orden. Los signos de punto y coma o los tabuladores sirven de separador, y entonces también se lee la coma decimal.
2. En la pestaña {{ui:Soldaduras}}, fije {{ui:Ajustar dentro de (mm)}} (5 mm para empezar).
3. Presione {{ui:Importar soldaduras de punto (CSV)…}} y elija el archivo.

Cada punto se mueve a la cara de la placa más cercana dentro de esa distancia. Las placas son las de las conexiones y las que usted coloca; los patines y almas propios de un miembro no cuentan como placas aquí. Un punto más lejos de toda placa se rechaza, igual que uno donde ya hay una soldadura de punto. Las líneas rechazadas se listan con el motivo.

Las soldaduras de punto se ven como pequeñas marcas rojas en la vista, se guardan en el modelo y son un paso de deshacer por archivo. Permanecen donde están cuando se mueven miembros o placas: quítelas y vuelva a leer el archivo después de ese cambio. {{ui:Quitar todas las soldaduras de punto}} las borra, y la x junto a una la quita.

Una versión anterior de DetailCraft abre el modelo sin las clases, los tratamientos ni las soldaduras de punto, y un archivo guardado por ella ya no los contiene.

## Véase también

[Revisar las soldaduras donde se unen los miembros](topic:weld-checks), [Abrir, guardar y exportar archivos](topic:files).
