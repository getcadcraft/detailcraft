---
title: Comprobaciones de cimentación
summary: Comprobar zapatas, zapatas combinadas y losas sobre el terreno que describa, asientos, una losa flexible sobre muelles, grupos de pilotes y muros de contención. Una ayuda para que un ingeniero la revise.
keywords: cimentación, zapata, zapata combinada, losa, asiento, coeficiente de balasto, muelles, pilar de borde, pilar de esquina, presión admisible, deslizamiento, vuelco, punzonamiento, cortante en una dirección, flexión, anclaje, armadura mínima, grupo de pilotes, muro de contención, ACI 318-19
from: d8100f16
---

:::warning
Son comprobaciones de primer orden para que las revise un ingeniero, no una aprobación de diseño. La presión admisible sobre el terreno y el coeficiente de rozamiento son suyos: DetailCraft no conoce su terreno.
:::

La pestaña {{ui:Cimentación}} comprueba las zapatas del modelo frente a las cargas de pilar que les asigne.

## Describir el terreno

Escriba la {{ui:Presión de apoyo admisible}} y el {{ui:Coeficiente de rozamiento de la base}}. Ambos empiezan en 0, lo que significa "no introducido": la comprobación muestra entonces la presión como nota y no indica que cumpla. Para el asiento, escriba el módulo de deformación del terreno {{ui:Es}} (MPa), su coeficiente de Poisson y el asiento admisible (25 mm para empezar). Para una losa flexible, escriba un coeficiente de balasto {{ui:ks}}. También están el relleno sobre la zapata, el peso específico del terreno, los coeficientes de seguridad para deslizamiento y vuelco (1.5 para empezar) y el límite elástico de las barras.

## Introducir las cargas

Cada zapata tiene una lista de cargas de pilar. Utilice {{ui:Añadir una carga de pilar}} y rellene la fila de servicio (para presión, deslizamiento y vuelco) y la fila mayorada (para las comprobaciones de resistencia): la carga vertical P hacia abajo, los esfuerzos horizontales Vx y Vy en la cara superior de la zapata, los momentos Mx y My, la posición del pilar sobre la zapata y su tamaño.

O ejecute la pestaña {{ui:Análisis}} y pulse {{ui:Tomar las cargas de los pilares del Análisis}}: cada apoyo que se apoya en una zapata se convierte en una carga de pilar, a partir de los juegos de servicio y mayorados que elija. Las dos listas empiezan en {{ui:La peor para cada zapata}}: cada zapata se queda con la combinación con la que peor salen sus comprobaciones, y la barra de estado la nombra, junto con las que levantan la zapata. Tome las cargas otra vez después de cambiar una zapata, el terreno o el análisis. Si no hay ninguna combinación de resistencia, la lista mayorada empieza en **Ninguna: sin comprobaciones de resistencia**. Cuando las cargas mayoradas levantan una zapata, un aviso dice que las comprobaciones de resistencia no lo cubren. Una zapata cuyo pilar tiene un tamaño desconocido conserva las cargas que tenía, y la barra de estado la nombra. El ancho y el canto del pilar se toman según como está girado sobre la zapata; en un ángulo cualquiera, como el cuadrado más grande que cabe dentro de él. Un My positivo carga más el lado +x de la zapata; un Mx positivo carga más el lado −y.

Una carga también puede ser un muro. Cambie el {{ui:Tipo de carga}} de una fila de {{ui:Pilar}} a {{ui:Muro de hormigón}} o {{ui:Muro de fábrica}}: la fila pide entonces el espesor del muro, dónde queda su centro a lo ancho de la zapata (0 = centrado) y las cargas por metro de muro (P en kN/m, Vy en kN/m, Mx en kN·m/m). El muro recorre toda la longitud de la zapata, y dejan de usarse la posición y el tamaño del pilar, Vx y My. Dé a esa zapata solo el muro.

## Qué se comprueba

A partir de las cargas de servicio, con el peso propio de la zapata y el relleno añadidos:

- **Presión sobre el terreno:** la presión bajo una zapata rígida. Dentro del tercio central, toda la base está en contacto; fuera de él, parte de la base se levanta y el pico es mayor. Una resultante fuera de la base no cumple.
- **Deslizamiento:** coeficiente de rozamiento por la carga vertical frente a la fuerza horizontal.
- **Vuelco:** distancia de la resultante al borde.
- **Asiento:** el asiento elástico de la presión media en un semiespacio con el módulo que introdujo, en el centro y en una esquina (solución de Timoshenko y Goodier para un rectángulo flexible), frente al límite. Es una cota superior para una zapata rígida y no tiene en cuenta una capa de suelo de profundidad limitada, el alivio por la excavación ni la consolidación. Sin módulo, muestra la presión como nota.

La resistencia del hormigón se lee del hormigón de la zapata: `28 MPa`, `4000 psi`, `280 kg/cm2` o `C30/37`. Si el texto no dice una que se pueda leer, no se comprueban la flexión, el cortante, el punzonamiento, el anclaje ni la losa sobre muelles, y la tabla y {{ui:Problemas}} lo dicen. Las demás comprobaciones y la armadura mínima sí se hacen.

A partir únicamente de las cargas mayoradas de pilar (ACI 318-19):

- **Flexión** en la cara del pilar, con la armadura mínima (0.0018 de la sección, para barras de cualquier límite elástico) y las barras que dibujó.
- **Cortante en una dirección** a d de la cara.
- **Punzonamiento** a d/2 alrededor de cada pilar, con el momento del pilar. Para un pilar cerca de un borde, la sección crítica se corta por el borde de la zapata (tres lados en un borde, dos en una esquina; ACI 318-19 22.6.4.1 y el αs menor de la Tabla 22.6.5.2), y el momento respecto al centro de la propia sección incluye el desplazamiento de la carga.
- **Anclaje** de las barras más allá de la cara del pilar, rectas o con sus ganchos. Una [barra canadiense](topic:rebar-reference#canadian-metric-bars-csa-g30-18) que solo su gancho podría anclar dice «sin comprobar».
- **Canto** por encima de las barras inferiores (150 mm).

Una zapata combinada o una losa se toma como rígida, y el cortante y el momento salen de la estática en cortes a lo ancho completo. Entre los pilares la cara superior puede quedar en tracción: ese momento se comprueba frente al hormigón en masa, porque aquí una zapata no tiene barras superiores. Se avisa si la carga vertical mayorada es menor que la de servicio, salvo que incline más la zapata.

## Una zapata de muro

Con una carga de muro en una zapata, las comprobaciones se hacen en una franja de 1 m de largo a lo ancho de la zapata, por metro de muro. La presión sobre el terreno, el despegue, el deslizamiento y el vuelco usan la parte de la franja del peso propio de la zapata y del relleno, y la presión es la de la zapata en una dirección (solo la excentricidad a lo ancho). A partir únicamente de la carga mayorada del muro (ACI 318-19):

- **Flexión de la franja en el muro,** a cada lado del muro, y rige la mayor. La sección está en la cara de un muro de hormigón, y a media distancia entre el centro del muro y su cara en un muro de fábrica (tabla 13.2.7.1), así que el mismo muro da un momento mayor cuando es de fábrica. Las barras transversales son las {{ui:Barras a lo largo de B}} de la zapata, la capa superior, con la armadura mínima como en una zapata de pilar.
- **Cortante en una dirección** a d más allá de esa sección (13.2.7.2).
- **Armadura a lo largo del muro:** las barras a lo largo del muro frente a la armadura mínima por retracción y temperatura (0.0018 de la sección, para barras de cualquier límite elástico).
- **Anclaje** de las barras transversales desde la sección hasta el extremo de la barra, en el lado más corto; **canto**; **asiento** (la longitud y la anchura propias de la zapata con su presión media).

No se comprueba: el punzonamiento (una zapata de muro no lo tiene: una nota lo indica), un muro y un pilar en una misma zapata (en lugar de las comprobaciones sale una nota que pide solo el muro), una zapata escalonada ni el detallado sísmico. Una zapata con una carga de muro no se analiza como losa flexible, aunque esa opción esté activada. Son primeras comprobaciones para que las revise un ingeniero.

## Una losa flexible sobre muelles

Marque {{ui:Analizar esta zapata como losa flexible sobre muelles}} cuando la zapata lleve muchos pilares y la zapata rígida sea demasiado tosca. La zapata se convierte en una placa de elementos de cuatro nudos sobre un lecho de muelles (el {{ui:ks}} que escribió, concentrado en los nudos), y la carga de cada pilar se reparte entre los nudos de su propia huella. Una segunda tabla da la mayor presión del terreno y el asiento (y la diferencia entre el mayor y el menor), el momento flector en cada dirección con la armadura que necesita, la tracción en la cara superior frente a la resistencia del hormigón sin armar (la zapata no tiene barras superiores), el mayor cortante en una dirección contra la dirección más débil sin cercos, y el punzonamiento con la presión propia de los muelles. La malla se afina hasta que un pilar tiene tres elementos de ancho; una losa grande tarda unos segundos, y más cuando parte de ella se levanta. La presión del terreno incluye el peso propio de la losa y el relleno; en la flexión y el cortante de la losa se compensan y se omiten. Una fuerza horizontal arriba inclina la losa por su canto. El terreno no tira: los muelles que lo harían se sueltan, y la tabla dice cuánto de la losa se levanta. Si ningún contacto equilibra las cargas, la comprobación falla y no da números.

Todos los fallos figuran en el panel {{ui:Problemas}} con su cláusula.

## Grupos de pilotes y muros de contención

{{ui:Añadir un grupo de pilotes}} coloca una cuadrícula de pilotes bajo un encepado rígido: escriba la carga y los momentos, y lo que un pilote puede soportar a compresión y a tracción (los valores del diseño de pilotes, no los de esta pestaña). La reacción de cada pilote es P/n más su parte de los momentos (método elástico; un My positivo carga más el lado +x y un Mx positivo el lado −y), y se comprueban la mayor compresión y cualquier tracción.

{{ui:Añadir un muro de contención}} comprueba un muro en voladizo sobre relleno horizontal, por metro: presión activa de Rankine, vuelco alrededor de la puntera, deslizamiento y presión en la base. No se tiene en cuenta la presión pasiva delante de la puntera. Una sobrecarga empuja el muro, pero su peso sobre el talón no cuenta como resistencia; la presión en la base es la peor entre contar ese peso y no contarlo. Su asistente puede ejecutar las mismas comprobaciones con `pile_group_check` y `retaining_wall_check`.

Los grupos de pilotes, los muros y la opción de losa flexible se guardan en el archivo del modelo, y un fallo aparece en {{ui:Problemas}}.
