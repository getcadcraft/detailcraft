---
title: Detallar vigas, pilares, losas y muros de hormigón armado
summary: Dibuje muros y losas de hormigón pulsando en la vista, o añada vigas, pilares, losas y muros por rejilla, asígneles barras, estribos y cercos, compruebe solapes y anclajes según ACI 318-19 o EN 1992-1-1, y genere planos de taller y tablas de doblado.
keywords: malla electrosoldada, paneles de malla, malla de alambre, malla, hormigón armado, armadura, refuerzo, viga, pilar, losa, muro, estribos, cercos, ganchos, solapes, empalme por solape, anclaje, longitud de anclaje, ld, ldh, lbd, recubrimiento, separación, refuerzos de hueco, huecos, parrillas, marcas de barra, tabla de doblado, lista de doblado, bbs, plano de taller, ACI 318, EN 1992, Eurocódigo 2, IfcReinforcingBar, importación IFC
from: 4faa3ba3
---

La pestaña {{ui:Hormigón}} bajo la vista detalla las barras de vigas, pilares, losas y muros de hormigón. Usted indica los tamaños y las barras; DetailCraft coloca cada barra, la numera, comprueba los solapes, el anclaje, el recubrimiento y la separación frente a la cláusula de la que proceden, y la dibuja.

:::warning
DetailCraft detalla las barras que usted le da. No las diseña. Cada resultado debe ser revisado por un ingeniero.
:::

## Abrir la pestaña Hormigón

Elija la pestaña {{ui:Hormigón}} bajo la vista. En una disposición con cinta, {{ui:Hormigón}} está en la pestaña {{ui:Modelado}}, junto a {{ui:Zapata}}. Con la línea de comandos del estilo de dibujo, escriba {{cmd:CONCRETE}}.

## Dibujar muros y losas en la vista

Elija {{ui:Dibujar muros}} o {{ui:Dibujar una losa}} en la parte superior de la pestaña {{ui:Hormigón}}. Las mismas herramientas son {{ui:Muro de hormigón}} y {{ui:Losa de hormigón}} en {{ui:Colocar}} › {{ui:Más}} y en la pestaña {{ui:Modelado}} de una disposición con cinta. Con la línea de comandos del estilo de dibujo, escriba {{cmd:WALL}} o {{cmd:SLAB}}. Dibuje en la planta o en la vista 3D, no en un alzado.

Todos los puntos caen en un nivel. En la planta es el nivel que se muestra; en 3D elíjalo a la derecha. Si pulsa cerca de una intersección de rejilla, se toma la intersección. En cualquier otro sitio, el punto se redondea al {{ui:Paso de captura (mm)}}.

**Muros**

1. A la derecha, indique {{ui:Desde la planta}}, el {{ui:Espesor (mm)}} y {{ui:Hasta}} dónde llega: {{ui:El siguiente nivel}}, un nivel, o {{ui:Una altura}} que usted escribe.
2. Pulse donde empieza el eje del muro y después donde termina. Un contorno muestra el muro antes de pulsar.
3. Siga pulsando: cada punto añade otro muro que empieza donde acabó el anterior. Pulse otra vez el primer punto para cerrar el recinto.
4. Pulse {{key:Enter}} o elija {{ui:Terminar la cadena}} para terminar. {{key:Esc}} también termina la cadena; si la pulsa de nuevo, deja la herramienta.

**Losas**

Indique {{ui:Cara superior en la planta}} y el espesor, y pulse dos esquinas opuestas. {{key:Esc}} después del primer punto suelta esa esquina.

Cada muro y cada losa es un paso de deshacer y recibe las mismas barras de partida que uno añadido por rejilla. Deshacer el último muro termina la cadena. También la termina un cambio de niveles que daría otra altura al siguiente muro; si solo cambia el nombre del nivel, la cadena sigue.

## Añadir un elemento por rejilla

Los elementos de hormigón se colocan sobre las líneas de rejilla y los niveles del modelo, así que configúrelos primero (panel izquierdo).

1. En {{ui:Añadir por rejilla}}, elija el {{ui:Elemento}}: {{ui:Viga de hormigón}}, {{ui:Pilar de hormigón}}, {{ui:Losa}} o {{ui:Muro}}.
2. Elija las líneas de rejilla y los niveles:
   - una viga va de una intersección de rejilla a otra, con su cara superior en el nivel;
   - un pilar se apoya en una intersección, desde un nivel hasta otro;
   - una losa rellena el rectángulo entre dos líneas de rejilla numeradas y dos con letra, con su cara superior en el nivel;
   - un muro va a lo largo de su línea central, de una intersección a otra, desde un nivel hasta otro.
3. Indique el tamaño y elija {{ui:Añadir}}. El elemento queda seleccionado y sus campos se abren en el panel {{ui:Propiedades}}.

Cada elemento empieza con barras que son valores de partida, no de diseño: cámbielas por las del ingeniero.

## Cambiar las barras

Seleccione el elemento (en la vista o por su nombre en la pestaña {{ui:Hormigón}}). El panel {{ui:Propiedades}} muestra:

| Elemento | Lo que se indica |
|---|---|
| Viga | Ancho, canto, recubrimiento libre; barras superiores e inferiores (tamaño, número, recta o gancho de 90° en los extremos); barras laterales; estribos (tamaño, ganchos de 135° o 90°, la distancia del primero a la cara de apoyo, la longitud y separación de la zona de extremo, la separación entre ellos); longitudes de apoyo; longitudes de solape |
| Pilar | Ancho, canto en sentido transversal, giro, recubrimiento; barras longitudinales en cada cara; cercos como los estribos; qué hacen las barras en la parte superior (solape con el pilar de encima, gancho en la losa o terminar) |
| Losa | Espesor, tamaño, armado superior, recubrimientos; parrilla inferior y parrilla superior en cada dirección (tamaño y separación) o paneles de malla electrosoldada en cualquiera de las dos capas; barras en U alrededor de los bordes; refuerzos de hueco; huecos |
| Muro | Espesor, recubrimiento, una o dos capas, barras horizontales y verticales (o paneles de malla electrosoldada en la cara próxima o lejana), barras en U en los extremos, barras verticales solapadas hacia arriba o no, refuerzos de hueco, huecos |

Cada cambio es un paso de deshacer. Un cambio que no se puede construir se rechaza y la barra de estado indica el motivo, por ejemplo: "El hueco no cabe dentro del elemento con su recubrimiento." En el giro de un pilar, la cota superior de una losa, el recubrimiento de una losa o de un muro y la posición y el tamaño de un hueco, un número fuera del intervalo se rechaza con el nombre de su casilla y el intervalo, por ejemplo: "Anchura (mm): escriba un número de 50 a 100000."

Los estribos y cercos son cerrados, con ambos ganchos en una misma esquina; la separación menor cubre al menos la longitud de la zona extrema que usted escribe. Las barras de una viga entran en un pilar de hormigón en sus extremos hasta la cara lejana del pilar menos el recubrimiento; donde no hay pilar, indique la {{ui:Longitud de apoyo en el inicio (mm)}} y la del final.

### Distribuir por una regla

Junto a cada campo de separación, **Distribuir por** dice cómo se colocan las barras a lo ancho (o, para estribos y cercos, en una zona de extremo o en el centro):

- **Separación máxima**: las menos barras con una separación no mayor que el número que escribe. Así se colocaban siempre las barras, de modo que los archivos guardados antes de esto se abren sin cambios.
- **Número fijo**: ese número de barras, repartidas por igual de la primera a la última. Una parrilla necesita al menos dos; una zona puede tener una.
- **Número a una separación**: ese número de barras a la separación escrita desde el inicio. Si no caben, el formulario dice cuántas caben y mientras tanto se usa la separación escrita.
- **Separación libre mínima**: el mayor número de barras que caben con al menos esa separación libre entre ellas (se tiene en cuenta el diámetro de la barra). Si no caben ni dos barras, se usa la separación escrita y un mensaje lo indica.

La línea **Resultado** muestra el número y la separación real, por ejemplo "7 barras a 183 mm". Cuando la losa o la viga cambian de tamaño, el número sigue la regla. Las comprobaciones de separación libre y de separación máxima usan la separación real, y la tabla de doblado muestra el peso de cada marca. La regla se guarda en el archivo solo cuando no es la separación máxima habitual. Colocar barras a mano en 3D o a lo largo de una trayectoria 3D todavía no está implementado.

**Barras principales de viga.** Las barras superior e inferior de una viga tienen {{ui:Distribuir por}} junto al número: **Número escrito** (como antes) o **Separación libre mínima**. Con la separación libre, el número es la mayor cantidad de barras que caben a lo ancho dentro del recubrimiento y los estribos, contando el diámetro de la barra, y **Resultado** muestra por ejemplo "5 barras a 61 mm". Haga la viga más ancha y el número sube; la comprobación de separación libre, la longitud de solape y el peso de la tabla de doblado usan ese número y la separación real. Si no caben ni dos barras, se usa el número escrito y un mensaje lo indica. La regla se guarda solo cuando usted la elige; los archivos antiguos se abren tal como estaban. El número fijo y el número a una separación no se ofrecen para las barras principales de viga (el campo de número ya es eso).

## Solapes y anclajes

Las barras más largas que la {{ui:Longitud comercial de barra (mm)}} (12000 para empezar) se cortan en piezas, solapadas. Los {{ui:Solapes de los grupos de barras}} bajo las propiedades del elemento fijan dónde van los solapes (véase "Dónde van los solapes"). La tabla {{ui:Solapes y anclajes}} enumera cada solape y cada anclaje: qué se necesita, con la cláusula y sus términos, y lo que tiene el detalle.

- Una longitud de solape de 0 significa "según sea necesario": la longitud que da el código, redondeada hacia arriba a 25 mm.
- Las barras horizontales de un muro se solapan como barras superiores (ACI 318-19 ψt = 1,3, EN 1992-1-1 mala adherencia), porque tienen más de 300 mm de hormigón fresco debajo.
- En una viga, la pieza solapada va pegada a la otra hacia la mitad del canto, para no chocar con la barra vecina ni con el estribo.
- Escriba su propia longitud de solape para usarla en su lugar. Si es menor que la necesaria, es un problema (véase abajo) y se marca con * en la tabla.
- El anclaje se mide desde la cara de apoyo hasta el extremo de la barra dentro del apoyo. Una viga sin un apoyo conocido lo indica en lugar de comprobarlo.
- Un pilar apoyado en una zapata solapa con las barras de arranque de la zapata, y un pilar sobre otro pilar solapa con las barras de ese pilar: su solape también se comprueba.

### Dónde van los solapes

{{ui:Solapes en un grupo de barras}} ofrece tres patrones. Se aplican a las barras superior e inferior de una viga, a las barras de un pilar y a las barras de una losa o un muro.

- {{ui:A separación igual}}: todas las barras del grupo solapan en las mismas secciones, repartidas por igual a lo largo del tramo (como antes).
- {{ui:Escalonados}}: una de cada dos barras solapa más adelante, a 1.3 longitudes de solape de su vecina, de modo que no solapan a la vez más de la mitad de las barras. La longitud de solape se calcula para esa proporción. En EN 1992-1-1 son ρ1 y α6 de 8.7.3 (la mitad de las barras: α6 = 1.41 en lugar de 1.5). En ACI 318-19 la proporción no cambia la longitud: la clase fijada en Ajustes se mantiene, y la Clase A queda a su elección solo cuando solapa como máximo la mitad de las barras y el acero dispuesto es al menos el doble del necesario (DetailCraft no conoce el acero necesario). La tabla de doblado enumera entonces las dos longitudes de corte con una marca cada una, y el peso cuenta todos los solapes.
- {{ui:En posiciones}}: escriba los lugares de los centros de solape, en milímetros a lo largo del elemento desde su inicio (una viga desde su inicio, un pilar desde su base, una losa o un muro a lo largo de la barra desde el borde). Todas las barras solapan allí. También puede arrastrar un solape: véase abajo. Un lugar fuera de las barras o a menos de un solape de otro no se usa y se lista en las comprobaciones; si las piezas siguen siendo más largas que la longitud comercial, también se lista.

**Arrastrar un solape en la vista.** Seleccione una viga; cada solape muestra un agarre (una bola naranja sobre la barra). Púlselo y arrastre a lo largo de la barra: el solape conserva su longitud y se mueve con el puntero, en pasos de 5 mm. Se detiene, y la línea de estado dice por qué, en una zona sin solapes (para esa capa), en el extremo de la barra o a una longitud de solape del siguiente solape. Al soltar, el plan de solapes pasa a {{ui:En posiciones}} con el nuevo lugar escrito en la lista, en un solo paso de deshacer. La lista contiene los lugares de los solapes de esa capa y se aplica a todas las barras de la viga, así que arrastrar un solape de un grupo escalonado hace que todas las barras solapen en esos lugares. Solo vigas; los pilares, las losas y los muros se cambian escribiendo los lugares. El agarre necesita una vista que no mire de frente a lo largo de la barra.

{{ui:Marcar una zona sin solapes}} añade una zona (desde, hasta y las barras que cubre: todas, superiores o inferiores), para el centro de las barras inferiores de una viga o los extremos de un pilar. Los solapes quedan fuera de ella: un solape que toca una zona se mueve al lugar más cercano, en pasos de 25 mm, donde cada pieza sigue dentro de la longitud comercial. Un solape que no puede se lista en las comprobaciones con su lugar y se queda donde estaba. Una zona puede acercar los solapes de dos vecinos a menos de la distancia de escalonamiento.

{{ui:Las barras solapadas se dibujan}} elige {{ui:Lado a lado}} (la pieza solapada queda a un diámetro de barra junto a la otra), {{ui:Una línea, con una marca en cada extremo del solape}} o {{ui:Una línea, con una marca de solape}}. Esto también fija dónde se sitúan las barras en la vista 3D y en el archivo IFC, y las marcas se dibujan en la vista y en el plano de taller; las longitudes de corte y los pesos no cambian.

No cubierto: barras acodadas en un solape, empalmes mecánicos y soldados, solapes en barras que siguen una curva o una forma libre.

**ACI 318-19** (SI): barras rectas en tracción 25.4.2.3 (la tabla, con ψt, ψe, ψg, λ), ganchos estándar 25.4.3.1 (se toman ψr 1.6 y ψo 1.25 salvo que se conozcan otros), barras en compresión 25.4.9.2, solapes en tracción 25.5.2.1 (Clase B, o Clase A en los ajustes), solapes en compresión 25.5.5.1 (con fy mayor de 550 MPa, no menos que el solape en tracción).

**EN 1992-1-1**: anclaje 8.4.4 con fbd de 8.4.2 (adherencia buena o mala), solapes 8.7.3 con α6 para cada barra solapada en una sección. γc, γs y αct empiezan con los valores recomendados; establezca los de su anexo nacional.

## Paneles de malla

La capa inferior o superior de una losa, y la cara próxima o lejana de un muro, pueden llevar paneles de malla electrosoldada en lugar de barras. Bajo el elemento seleccionado, elija {{ui:Malla}} en {{ui:Armado}} para la capa. Las barras de la capa no se generan mientras está la malla; elija {{ui:Barras}} otra vez y vuelven.

Escriba el panel: el diámetro y el paso de los alambres a lo largo y a lo ancho, su longitud y ancho, cuánto sobresale cada juego de alambres más allá del último alambre del otro juego, y qué alambres quedan más cerca de la cara. Los valores empiezan como ejemplos sencillos (alambres de 8 mm cada 200 mm en ambos sentidos, un panel de 4800 por 2400 mm, solapes de 250 mm). Ajústelos al panel y a los solapes que haya elegido su ingeniero: DetailCraft no tiene una tabla de paneles estándar ni aplica ninguna regla de código al solape, así que lo que escribe es lo que se coloca. {{ui:Guardar como}} guarda un tipo de panel con la estructura para la próxima capa; {{ui:Eliminar}} lo elimina.

Los paneles se colocan desde la {{ui:Esquina de inicio}} en filas, cada uno solapado con el anterior por el solape a lo largo y a lo ancho. Se cortan en el borde del hormigón menos el recubrimiento. Un hueco dentro de un panel se recorta de él y el panel queda de una pieza; uno que lo cruza por completo deja dos piezas, y una pieza más estrecha que un paso de alambre se omite (la pestaña dice cuántas). {{ui:Cada segunda fila empieza con medio panel}} escalona las juntas; {{ui:Desplazamiento de todos los paneles}} mueve todos los paneles, y los bordes se vuelven a cortar. El centro del alambre exterior queda a un recubrimiento más la mitad de su diámetro de la cara, y el alambre interior queda contra él.

La planta bajo el formulario muestra el contorno de cada panel, una diagonal y su marca: M1 para un panel completo, M1a, M1b para los tamaños cortados. Haga clic en un panel para {{ui:Mover}}lo una distancia escrita o {{ui:Quitar}}lo; {{ui:Volver a colocar}} devuelve un panel quitado. Cada cambio es un paso de deshacer. La vista 3D dibuja cada alambre como una línea fina, o solo el contorno de cada panel por encima de 500 paneles.

{{ui:Paneles de malla a pedir}} enumera los paneles completos y las piezas cortadas por tamaño con la cantidad, la superficie colocada, la superficie comprada (cada pieza sale de un panel entero; los recortes no se reutilizan) y el peso de los alambres colocados a 7,850 kg/m³. {{ui:Lista de malla como CSV}} o {{ui:Salida}} › {{ui:Más}} › {{ui:Lista de malla (CSV)}} la guarda como archivo de hoja de cálculo. El plano de taller de la losa o el muro muestra los paneles con sus marcas, los solapes acotados una vez a lo largo y una vez a lo ancho, y el recubrimiento. La tabla de doblado no enumera la malla.

La comprobación de recubrimiento lee la malla en su cara y en los bordes y nombra la capa. Las comprobaciones de separación y solape del código de diseño no se aplican a la malla: los solapes quedan como se escriben. No cubierto: losas que no son rectangulares, losas con pendiente, malla y jaulas dobladas, malla en vigas, pilares y zapatas, malla en la exportación IFC (los paneles se omiten).

## Las comprobaciones

Cada comprobación que falla aparece en el panel de Problemas de la aplicación (origen {{ui:Comprobaciones de armado}}) y en la lista {{ui:Comprobaciones}} del elemento:

| Comprobación | ACI 318-19 | EN 1992-1-1 |
|---|---|---|
| Recubrimiento | Tabla 20.5.1.3.1, según la exposición | Recubrimiento mínimo por adherencia, Tabla 4.2 (el recubrimiento por durabilidad lo indica usted) |
| Separación libre de barras | 25.2.1 (vigas, losas, muros), 25.2.3 (pilares) | 8.2 (2) |
| Separación de estribos | 9.7.6.2.2 | 9.2.2 (6) |
| Armadura mínima de vigas | 9.6.1.2 | 9.2.1.1 (1) |
| Barras laterales de vigas de más de 900 mm de canto | 9.7.2.3 | no se comprueba |
| Cuantía de pilares, número de barras | 10.6.1.1, 10.7.3.1 | 9.5.2 |
| Cercos: separación, tamaño, cercos transversales | 25.7.2.1, 25.7.2.2, 25.7.2.3 | 9.5.3 (1), (3), (4) |
| Losas: separación, armadura mínima | 7.7.2.3, 24.4.3.2 | 9.3.1.1 |
| Muros: separación, armadura mínima, dos capas | 11.7.2.1, 11.7.3.1, 11.6.1, 11.7.2.3 | 9.6.2, 9.6.3 |
| Solapes, anclajes | como arriba | como arriba |

No se conoce el tamaño del árido, así que la separación libre se comprueba sin él.

## Huecos, refuerzos y barras de borde

Elija {{ui:Añadir un hueco}} bajo una losa o un muro seleccionado y defina dónde está y su tamaño. Las barras que atraviesa se detienen a un recubrimiento de su borde. Los {{ui:Refuerzos de hueco}} se añaden a cada lado, en la misma capa, con la mitad del área de las barras cortadas, y se prolongan una longitud de anclaje más allá del hueco. Es la regla de partida de DetailCraft, no una cláusula de código: cambie los refuerzos por los del ingeniero. No se añaden barras de esquina. Cuando el borde de la losa o del muro no deja sitio para un refuerzo, o corta su longitud más allá del hueco, las comprobaciones lo dicen.

Las barras en U alrededor de los bordes libres de una losa y en los extremos de un muro tienen patillas de una longitud de solape. En los extremos de un muro van a la separación de las barras horizontales que cierran.

## Marcas de barra y tabla de doblado

Las barras idénticas comparten una marca: las zapatas conservan marcas F (5F1), las vigas tienen B, los pilares C, las losas S y los muros W (7B1, 8C1, 4S2). La pestaña {{ui:Tabla de doblado}} y su CSV listan ahora cada barra de la estructura, primero las zapatas. {{ui:Salida}} › {{ui:Más}} › {{ui:Doblado}} la descarga.

## Planos de taller

Elija {{ui:Salida}} › {{ui:Más}} › {{ui:Planos de armado}}, {{ui:Planos de armado}} en la pestaña {{ui:Hormigón}}, o {{ui:Plano de taller}} junto a un elemento. Cada elemento obtiene una hoja con un alzado (una planta, en el caso de una losa) que muestra cada barra y su marca, las zonas de estribos o cercos y los solapes acotados, y una sección en el centro; después, las hojas de tablas de doblado enumeran cada marca con un croquis de su forma, sus dimensiones, la cantidad, la longitud de corte y el peso.

Las hojas se generan a partir del modelo cada vez, y de nuevo tras cada cambio mientras la ventana esté abierta: el cajetín lleva la referencia del modelo. Guarde {{ui:Esta hoja en PDF}} o {{ui:Todas las hojas en PDF}}.

El cajetín y los textos conservan su tamaño en todas las hojas, así que una hoja pequeña (A4, A3, ANSI B) deja menos sitio para el dibujo. Donde algo quedaría sobre el cajetín, el marco u otro texto, la cifra, la marca o el título se desplaza, una nota larga sigue en más líneas junto al cajetín y, si no basta, la vista se dibuja más arriba o a una escala normalizada menor. El título de la vista indica la escala usada; elija una hoja mayor para una escala mayor. No se omite ningún texto. Un elemento muy grande o con cotas muy juntas puede conservar textos superpuestos en una hoja pequeña. La marca de una barra se escribe sobre las barras que nombra, de modo que sus líneas pueden atravesarla. En las tablas de doblado, un texto largo en {{ui:Empleada en}} sigue en más líneas, y su fila es más alta cuando necesita más de tres.

## Barras desde un archivo IFC

{{ui:Archivo}} › {{ui:Importar IFC}} ahora lee IfcReinforcingBar: el disco barrido a lo largo de su línea central vuelve como tramos rectos y curvas, con su diámetro, su marca y el elemento que la contiene. Las barras se conservan tal como se leyeron (no se convierten en reglas de una viga o de una losa), se muestran en la vista, aparecen en la tabla de doblado y se vuelven a escribir con la exportación IFC. El informe de importación indica cuántas barras se leyeron, de qué tamaños, en cuántos elementos, y qué se dejó fuera y por qué. Las barras con tramos iguales pero dobleces distintos reciben marcas distintas, y la tabla da el ángulo de cada doblez de una barra sin forma estándar (el signo menos indica que dobla hacia el otro lado).

Una viga, pilar, losa o muro de ese archivo que contenga barras o cuyo material sea hormigón no se toma por acero; el informe lo indica. La exportación IFC de DetailCraft incluye la definición de cada elemento de hormigón, así que vuelve como ese mismo elemento y sus barras se generan de nuevo a partir de él.

:::note
Leer los archivos propios de un programa de cálculo estructural (que no sean IFC) no está implementado: exporte IFC desde él.
:::

## La exportación IFC

Las vigas, pilares, losas (con huecos) y muros de hormigón salen como IfcBeam, IfcColumn, IfcSlab e IfcWall, cada uno con sus barras como IfcReinforcingBar (barras principales, estribos y cercos, barras de borde) agregadas a él; cada barra es un disco barrido a lo largo de su línea central, con arcos reales en los dobleces, y lleva su marca y su longitud de corte.
