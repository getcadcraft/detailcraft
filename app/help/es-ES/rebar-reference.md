---
title: Referencia de armadura
summary: Diámetros de barra, dimensiones de ganchos, códigos de forma, longitudes de corte y columnas de la tabla de doblado que usa DetailCraft.
keywords: armadura, diámetros de barra, ganchos, diámetro de doblado, códigos de forma, longitud de corte, tabla de doblado, lista de barras, astm a615, aci 318
from: 34a8bc93
---

## Diámetros de barra

Según ASTM A615/A615M Tabla 1 (designaciones en unidades inglesas). Los milímetros y los kg/m son conversiones exactas de los valores publicados en pulgadas y lb/ft. Las listas muestran cada tamaño así, por ejemplo: "#5 (15.9 mm)".

| Barra | Diámetro (mm) | Masa (kg/m) | Área (mm²) | Diámetro interior de doblado | Patilla del gancho de 90°, de extremo a extremo (mm) |
|---|---|---|---|---|---|
| #3 | 9.5 | 0.560 | 71 | 6 db | 152 |
| #4 | 12.7 | 0.994 | 129 | 6 db | 203 |
| #5 | 15.9 | 1.552 | 200 | 6 db | 254 |
| #6 | 19.1 | 2.235 | 284 | 6 db | 305 |
| #7 | 22.2 | 3.042 | 387 | 6 db | 356 |
| #8 | 25.4 | 3.973 | 510 | 6 db | 406 |
| #9 | 28.7 | 5.060 | 645 | 8 db | 487 |
| #10 | 32.3 | 6.404 | 819 | 8 db | 548 |
| #11 | 35.8 | 7.907 | 1006 | 8 db | 609 |

En [Ajustes de DetailCraft](topic:settings) ({{ui:Armadura}}), **nombres de barra ASTM** puede mostrar estas barras con sus nombres métricos blandos A615M: #3 = #10, #4 = #13, #5 = #16, #6 = #19, #7 = #22, #8 = #25, #9 = #29, #10 = #32, #11 = #36 (las mismas barras; ACI 315-99 Tabla 1 recoge ambos).

### Barras métricas (BS 4449)

| Barra | Diámetro (mm) | kg/m | Radio mínimo de doblado r (mm) | Patilla del gancho = proyección en extremo P (mm) |
|---|---|---|---|---|
| H8 | 8 | 0.395 | 16 | 115 |
| H10 | 10 | 0.617 | 20 | 120 |
| H12 | 12 | 0.888 | 24 | 125 |
| H16 | 16 | 1.578 | 32 | 130 |
| H20 | 20 | 2.466 | 70 | 190 |
| H25 | 25 | 3.853 | 87 | 240 |
| H32 | 32 | 6.313 | 112 | 305 |
| H40 | 40 | 9.865 | 140 | 380 |

La masa es la sección nominal por 7850 kg/m³. El radio y la proyección en extremo son los mínimos de BS 8666:2020 (su tabla de dimensiones mínimas; el antiguo diámetro es 2r). Las zapatas con barras BS reciben patillas de P y longitudes de corte según las fórmulas de BS 8666 de abajo. Si elige acero europeo en los ajustes, las zapatas nuevas empiezan con parrillas H16 y barras de arranque H20 en hormigón C30/37.

### Barras métricas canadienses (CSA G30.18)

| Barra | Diámetro (mm) | kg/m | Área (mm²) | Diámetro de doblado de un gancho (mm) | Diámetro de doblado de un estribo o cerco (mm) | Patilla del gancho de 90°, de extremo a extremo (mm) |
|---|---|---|---|---|---|---|
| 10M | 11.3 | 0.785 | 100 | 70 | 45 | 180 |
| 15M | 16.0 | 1.570 | 200 | 100 | 65 | 260 |
| 20M | 19.5 | 2.355 | 300 | 120 | 120 | 310 |
| 25M | 25.2 | 3.925 | 500 | 150 | 150 | 400 |
| 30M | 29.9 | 5.495 | 700 | 250 | 250 | 510 |
| 35M | 35.7 | 7.850 | 1000 | 300 | 300 | 610 |

Estos tamaños están en todas las listas de tamaños de barra de las zapatas, los elementos de hormigón y las barras colocadas a mano, después de las barras BS. Las marcas empiezan por el tamaño: 15MF1, 20MB2. 10M no es la #10 de EE. UU. en métrico blando: esa barra es de 9.5 mm.

Los diámetros, las masas y las áreas son los nominales. Los dobleces y las patillas son los de los ganchos estándar canadienses tal como los da el Ministerio de Transporte de Ontario en su plano normalizado SS112-1 (marzo de 2022). Los diámetros de doblado son los del grado 400R. Los de los grados 400W y 500W son iguales o menores, así que una barra doblada con estos vale para cualquiera de ellos.

Qué se comprueba y qué no:

- DetailCraft no comprueba según CSA A23.3. Sus longitudes de solape y de anclaje, recubrimientos, separaciones y armadura mínima no están en la aplicación. El plano de un elemento de hormigón con estas barras lo dice.
- Las comprobaciones de la norma elegida, ACI 318-19 o EN 1992-1-1, se hacen con el diámetro y el área propios de la barra.
- Toman la resistencia del grado de la barra: 400 MPa, o 500 MPa cuando están puestos 500 o más. Una resistencia menor se toma tal como se escribió. Con 420 MPa puestos, las comprobaciones de un elemento de hormigón toman 400 y {{ui:Problemas}} lo dice; la tabla de comprobaciones de una zapata nombra la resistencia que tomó. Ponga 400, porque los planos imprimen la resistencia que está puesta.
- Un anclaje con gancho nunca se da por bueno. La longitud de gancho de la norma es para su propio gancho, y estas barras llevan el canadiense. Donde la barra de una zapata es bastante larga sin su gancho, pasa como barra recta.
- Los tramos rectos de los ganchos de estribos y cercos son los de la norma elegida, y los de un gancho puesto en una barra colocada a mano, los de ACI 318-19. No son valores canadienses.

Los extremos rebajados y las ménsulas solo admiten barras ASTM. Los tamaños 45M y 55M no están en las listas.

Una versión anterior de DetailCraft no puede abrir un modelo con barras canadienses, y lo dice.

## Ganchos

Barras canadienses: los ganchos de la tabla de arriba. Barras ASTM: ganchos estándar de 90° de ACI 318-19 Tabla 25.3.1: diámetro interior de doblado de 6 db para #3 a #8 y de 8 db para #9 a #11, con una prolongación recta de 12 db después de la curva. La patilla del gancho, medida de extremo a extremo, es la mitad del diámetro de doblado + db + 12 db.

Si el gancho de una barra de parrilla no cabe en el canto de la zapata dentro del recubrimiento, DetailCraft acorta la patilla para que quepa y muestra una advertencia.

## Formas

Las barras de zapata tienen tres formas. La tabla de doblado las imprime con los códigos de DetailCraft, como tipos de ACI 315 o como códigos de forma de BS 8666: elija **Códigos de forma de la tabla de doblado** en [Ajustes de DetailCraft](topic:settings) ({{ui:Armadura}}).

| Código | Forma | Dimensiones |
|---|---|---|
| S | Recta | A = longitud |
| L | Una curva de 90° | A = pierna principal, B = pierna del gancho, ambas de extremo a extremo |
| U | Dos curvas de 90° hacia el mismo lado | A = central, B y C = las dos patillas, de extremo a extremo |

Las barras de parrilla con {{ui:Ganchos en los extremos}} activado son U; sin él, son S. Las barras de arranque con {{ui:Gancho en la parte inferior}} activado son L; sin él, son S.

Los estribos y cercos cerrados de vigas y pilares son de forma T, o T90 cuando sus ganchos son de 90° en lugar de 135°: A y B son el ancho y el alto exteriores, C la cola recta del gancho.

| DetailCraft | BS 8666:2020 | ACI 315-99 (Fig. 10) |
|---|---|---|
| S | 00, L = A | sin número de tipo |
| L | 11, L = A + B − 0.5r − d | sin número de tipo: la figura no tiene barras con un solo gancho |
| U | 21, A y C las patillas, B la central: L = A + B + C − r − 2d | Tipo 2, ganchos A y G, recta B |

Con los códigos BS 8666 o ACI 315, las columnas A, B y C de la tabla siguen la notación de esa norma (la central de una U es B).

## Longitud de corte

Para barras BS 4449, la longitud de corte es la fórmula de BS 8666 del código de forma de la barra (arriba). Para barras ASTM y canadienses es la longitud exacta del eje de la barra: los tramos rectos más las curvas como arcos de medio diámetro de doblado más medio diámetro de la barra. No se calcula a partir de una tabla de descuentos por doblado, así que puede diferir unos pocos milímetros de una tabla que sí los use.

## Disposición

- Parrilla inferior: las barras a lo largo de L forman la capa inferior, y las barras a lo largo de B descansan sobre ellas. Cada conjunto se reparte de forma uniforme por la zapata dentro del recubrimiento, a la separación indicada o menor, con al menos dos barras.
- Barras de arranque: una malla de barras a lo largo de L y a lo largo de B, a las separaciones indicadas, centrada en la zapata, apoyada en la parrilla y sobresaliendo por encima de la cara superior la proyección indicada. Cada gancho apunta hacia fuera.

## Comprobaciones

| Comprobación | Regla | Resultado |
|---|---|---|
| Espacio para las barras | El recubrimiento a ambos lados deja espacio para las barras | Rechazado si no |
| Canto para dos capas | El canto menos dos recubrimientos aloja ambas capas de la parrilla | Rechazado si no |
| Ajuste de los arranques | La malla de arranque cabe dentro del recubrimiento | Rechazado si no |
| Separación libre | Al menos el mayor entre 25.4 mm y db (ACI 318-19 25.2.1; no se comprueba el tamaño del árido) | Advertencia |
| Canto del gancho | La pierna del gancho cabe en el canto dentro del recubrimiento | Advertencia, pierna acortada |
| Ganchos de arranque | Cada gancho queda fuera del recubrimiento, y dentro del hormigón, en el lado hacia el que apunta | Advertencia |

## Solapes en barras largas

Una barra más larga que la longitud comercial se corta en piezas que se solapan. La longitud de solape es la del código: ACI 318-19 25.5.2.1 (clase A o clase B según la proporción de barras solapadas en una sección y el acero dispuesto) y EN 1992-1-1 8.7.3 (α6 según la proporción solapada, de 1.0 a 1.5). Con el patrón escalonado se solapa como máximo la mitad de las barras en una sección, así que la longitud se calcula para esa proporción. Las piezas de distinta longitud reciben sus propias marcas de barra, y la tabla pesa cada solape. Véase "Dónde van los solapes" en [Detallar hormigón armado](topic:reinforced-concrete#where-the-laps-go).

## Columnas de la tabla de doblado

La pestaña {{ui:Tabla de doblado}} y su CSV tienen estas columnas: Marca de barra, Tamaño, Forma, A (mm), B (mm), C (mm), Cantidad, Longitud de corte (mm), Longitud total (m), kg/m, Peso unitario (kg), Peso total (kg) y Utilizada para. La última fila totaliza la cantidad, la longitud y el peso.
