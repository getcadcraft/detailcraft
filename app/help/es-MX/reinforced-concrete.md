---
title: Detallar vigas, columnas, losas y muros de concreto reforzado
summary: Dibuje muros y losas de concreto con clics, o agregue vigas, columnas, losas y muros por ejes, asigne estribos, amarres y barras, verifique traslapes y anclajes según ACI 318-19 o EN 1992-1-1, y genere planos de taller y tablas de doblado.
keywords: malla electrosoldada, hojas de malla, malla de alambre, malla, concreto reforzado, varilla, armado, viga, columna, losa, muro, estribos, amarres, ligas, ganchos, traslapes, empalme por traslape, anclaje, longitud de desarrollo, ld, ldh, lbd, recubrimiento, separación, refuerzos de abertura, mallas, marcas de barra, tabla de doblado, bbs, plano de taller, ACI 318, EN 1992, Eurocódigo 2, IfcReinforcingBar, importación de IFC
from: 4faa3ba3
---

La pestaña {{ui:Concreto}} debajo de la vista detalla las barras de vigas, columnas, losas y muros de concreto. Usted indica los tamaños y las barras; DetailCraft coloca cada barra, la numera, verifica los traslapes, el anclaje, el recubrimiento y la separación contra la cláusula de la que provienen, y la dibuja.

:::warning
DetailCraft detalla las barras que usted le indica. No las diseña. Todo resultado es para que lo revise un ingeniero.
:::

## Abrir la pestaña Concreto

Elija la pestaña {{ui:Concreto}} debajo de la vista. En una disposición de cinta, {{ui:Concreto}} está en la pestaña {{ui:Modelado}}, junto a {{ui:Zapata}}. Con la línea de comandos del estilo de dibujo, escriba {{cmd:CONCRETE}}.

## Dibujar muros y losas en la vista

Elija {{ui:Dibujar muros}} o {{ui:Dibujar una losa}} en la parte superior de la pestaña {{ui:Concreto}}. Las mismas herramientas son {{ui:Muro de concreto}} y {{ui:Losa de concreto}} en {{ui:Colocar}} › {{ui:Más}} y en la pestaña {{ui:Modelado}} de una disposición de cinta. Con la línea de comandos del estilo de dibujo, escriba {{cmd:WALL}} o {{cmd:SLAB}}. Dibuje en la planta o en la vista 3D, no en una elevación.

Todos los clics caen en un nivel. En la planta es el nivel que se muestra; en 3D elíjalo a la derecha. Un clic cerca de una intersección de ejes toma la intersección. En cualquier otro lugar, el punto se redondea al {{ui:Paso de precisión (mm)}}.

**Muros**

1. A la derecha, indique {{ui:Desde el nivel}}, el {{ui:Espesor (mm)}} y {{ui:Hasta}} dónde llega: {{ui:El siguiente nivel hacia arriba}}, un nivel, o {{ui:Una altura}} que usted escribe.
2. Haga clic donde empieza el eje del muro y después donde termina. Un contorno muestra el muro antes del clic.
3. Siga haciendo clic: cada clic agrega otro muro que empieza donde terminó el anterior. Haga clic otra vez en el primer punto para cerrar el recinto.
4. Presione {{key:Enter}} o elija {{ui:Terminar la cadena}} para terminar. {{key:Esc}} también termina la cadena; si la presiona de nuevo, deja la herramienta.

**Losas**

Indique {{ui:Arriba en el nivel}} y el espesor, y haga clic en dos esquinas opuestas. {{key:Esc}} después del primer clic suelta esa esquina.

Cada muro y cada losa es un paso de deshacer y recibe las mismas barras de inicio que uno agregado por ejes. Deshacer el último muro termina la cadena. También la termina un cambio de niveles que daría otra altura al siguiente muro; si solo cambia el nombre del nivel, la cadena sigue.

## Agregar un elemento por ejes

Los elementos de concreto se colocan sobre los ejes y niveles del modelo, así que configúrelos primero (panel izquierdo).

1. En {{ui:Agregar por ejes}}, elija el {{ui:Elemento}}: {{ui:Viga de concreto}}, {{ui:Columna de concreto}}, {{ui:Losa}} o {{ui:Muro}}.
2. Precise los ejes y niveles:
   - una viga va de una intersección de ejes a otra, con su parte superior en el nivel;
   - una columna se apoya en una intersección, de un nivel a otro;
   - una losa llena el rectángulo entre dos ejes numerados y dos ejes con letra, con su parte superior en el nivel;
   - un muro corre a lo largo de su eje de una intersección a otra, de un nivel a otro.
3. Indique el tamaño y elija {{ui:Agregar}}. El elemento queda seleccionado y sus campos se abren en el panel {{ui:Propiedades}}.

Cada elemento inicia con barras que son valores de inicio, no un diseño: cámbielas por las del ingeniero.

## Cambiar las barras

Seleccione el elemento (en la vista o por su nombre en la pestaña {{ui:Concreto}}). El panel {{ui:Propiedades}} muestra:

| Elemento | Lo que se configura |
|---|---|
| Viga | Ancho, peralte, recubrimiento libre; barras superiores e inferiores (tamaño, número, recta o gancho de 90° en los extremos); barras laterales; estribos (tamaño, ganchos de 135° o 90°, la distancia del primero a la cara del apoyo, la longitud y separación de la zona de extremo, la separación entre ellos); longitudes de apoyo; longitudes de traslape |
| Columna | Ancho, peralte transversal, rotación, recubrimiento; barras longitudinales en cada cara; amarres igual que los estribos; qué hacen las barras en la parte superior (traslapar con la columna de arriba, anclar con gancho en la losa, o terminar) |
| Losa | Espesor, tamaño, superior, recubrimientos; malla inferior y malla superior en cada dirección (tamaño y separación) o hojas de malla electrosoldada en cualquiera de las dos capas; barras en U alrededor de los bordes; refuerzos de abertura; vanos |
| Muro | Espesor, recubrimiento, una o dos capas, barras horizontales y verticales (u hojas de malla electrosoldada en la cara cercana o lejana), barras en U en los extremos, barras verticales traslapadas arriba o no, refuerzos de abertura, vanos |

Cada cambio es un paso de deshacer. Un cambio que no se puede construir se rechaza y la barra de estado indica por qué, por ejemplo: «El vano no cabe dentro del elemento con su recubrimiento». En la rotación de una columna, la parte superior de una losa, el recubrimiento de una losa o de un muro y la posición y el tamaño de un vano, un número fuera del rango se rechaza con el nombre de su casilla y el rango, por ejemplo: «Ancho (mm): escriba un número de 50 a 100000».

Los estribos y amarres son cerrados, con ambos ganchos en una misma esquina; la separación menor cubre al menos la longitud de la zona extrema que usted escribe. Las barras de una viga entran en la columna de concreto en sus extremos hasta la cara lejana de la columna menos el recubrimiento; donde no hay columna, indique la {{ui:Longitud de apoyo al inicio (mm)}} y la del final.

### Distribuir por una regla

Junto a cada campo de separación, **Distribuir por** dice cómo se colocan las barras a lo ancho (o, para estribos y amarres, en una zona de extremo o en el centro):

- **Separación máxima**: la menor cantidad de barras con una separación no mayor que el número que escribe. Así se colocaban siempre las barras, de modo que los archivos guardados antes de esto se abren sin cambios.
- **Número fijo**: esa cantidad de barras, repartidas por igual de la primera a la última. Una malla necesita al menos dos; una zona puede tener una.
- **Número a una separación**: esa cantidad de barras a la separación escrita desde el inicio. Si no caben, el formulario dice cuántas caben y mientras tanto se usa la separación escrita.
- **Separación libre mínima**: la mayor cantidad de barras que caben con al menos esa separación libre entre ellas (se toma en cuenta el diámetro de la barra). Si no caben ni dos barras, se usa la separación escrita y un mensaje lo indica.

La línea **Resultado** muestra la cantidad y la separación real, por ejemplo "7 barras a 183 mm". Cuando la losa o la viga cambian de tamaño, la cantidad sigue la regla. Las verificaciones de separación libre y de separación máxima usan la separación real, y la tabla de doblado muestra el peso de cada marca. La regla se guarda en el archivo solo cuando no es la separación máxima habitual. Colocar barras a mano en 3D o a lo largo de una trayectoria 3D todavía no está implementado.

**Barras principales de viga.** Las barras superior e inferior de una viga tienen {{ui:Distribuir por}} junto al número: **Número escrito** (como antes) o **Separación libre mínima**. Con la separación libre, la cantidad es la mayor cantidad de barras que caben a lo ancho dentro del recubrimiento y los estribos, contando el diámetro de la barra, y **Resultado** muestra por ejemplo "5 barras a 61 mm". Haga la viga más ancha y la cantidad sube; la verificación de separación libre, la longitud de traslape y el peso de la tabla de doblado usan esa cantidad y la separación real. Si no caben ni dos barras, se usa la cantidad escrita y un mensaje lo indica. La regla se guarda solo cuando usted la elige; los archivos antiguos se abren tal como estaban. El número fijo y el número a una separación no se ofrecen para las barras principales de viga (el campo de cantidad ya es eso).

## Traslapes y anclaje

Las barras más largas que la {{ui:Longitud de varilla comercial (mm)}} (12000 de inicio) se cortan en piezas, traslapadas. Los {{ui:Traslapes de los grupos de barras}} bajo las propiedades del elemento fijan dónde van los traslapes (vea "Dónde van los traslapes"). La tabla {{ui:Traslapes y anclaje}} enumera cada traslape y cada anclaje: lo que se requiere, con la cláusula y sus términos, y lo que tiene el detalle.

- Una longitud de traslape de 0 significa «según se requiera»: la longitud que da la norma, redondeada hacia arriba a 25 mm.
- Las varillas horizontales de un muro se traslapan como varillas superiores (ACI 318-19 ψt = 1.3, EN 1992-1-1 mala adherencia), porque tienen más de 300 mm de concreto fresco debajo.
- En una viga, la pieza traslapada va pegada a la otra hacia la mitad del peralte, para no chocar con la varilla vecina ni con el estribo.
- Escriba su propia longitud de traslape para usarla en su lugar. Si es menor que la requerida, es un problema (vea abajo) y se marca con * en la tabla.
- El anclaje se mide desde la cara del apoyo hasta el extremo de la barra dentro del apoyo. Una viga sin apoyo conocido lo indica en lugar de verificarlo.
- Una columna apoyada en una zapata se traslapa con las barras de arranque de la zapata, y con otra columna, con las barras de esa columna: su traslape también se verifica.

### Dónde van los traslapes

{{ui:Traslapes en un grupo de barras}} ofrece tres patrones. Se aplican a las barras superior e inferior de una viga, a las barras de una columna y a las barras de una losa o un muro.

- {{ui:A separaciones iguales}}: todas las barras del grupo se traslapan en las mismas secciones, repartidas por igual a lo largo del tramo (como antes).
- {{ui:Escalonados}}: una de cada dos barras se traslapa más adelante, a 1.3 longitudes de traslape de su vecina, de modo que no se traslapan a la vez más de la mitad de las barras. La longitud de traslape se calcula para esa proporción. En EN 1992-1-1 son ρ1 y α6 de 8.7.3 (la mitad de las barras: α6 = 1.41 en lugar de 1.5). En ACI 318-19 la proporción no cambia la longitud: la clase fijada en Configuración se mantiene, y la Clase A queda a su elección solo cuando se traslapa como máximo la mitad de las barras y el acero dispuesto es al menos el doble del requerido (DetailCraft no conoce el acero requerido). La tabla de doblado enumera entonces las dos longitudes de corte con una marca cada una, y el peso cuenta todos los traslapes.
- {{ui:En posiciones}}: escriba los lugares de los centros de traslape, en milímetros a lo largo del miembro desde su inicio (una viga desde su inicio, una columna desde su base, una losa o un muro a lo largo de la barra desde el borde). Todas las barras se traslapan allí. También puede arrastrar un traslape: vea abajo. Un lugar fuera de las barras o a menos de un traslape de otro no se usa y se lista en las verificaciones; si las piezas siguen siendo más largas que la longitud comercial, también se lista.

**Arrastrar un traslape en la vista.** Seleccione una viga; cada traslape muestra un agarre (una bola naranja sobre la barra). Púlselo y arrastre a lo largo de la barra: el traslape conserva su longitud y se mueve con el puntero, en pasos de 5 mm. Se detiene, y la línea de estado dice por qué, en una zona sin traslapes (para esa capa), en el extremo de la barra o a una longitud de traslape del siguiente traslape. Al soltar, el plan de traslapes pasa a {{ui:En posiciones}} con el nuevo lugar escrito en la lista, en un solo paso de deshacer. La lista contiene los lugares de los traslapes de esa capa y se aplica a todas las barras de la viga, así que arrastrar un traslape de un grupo escalonado hace que todas las barras se traslapen en esos lugares. Solo vigas; las columnas, losas y muros se cambian escribiendo los lugares. El agarre necesita una vista que no mire de frente a lo largo de la barra.

{{ui:Marcar una zona sin traslapes}} agrega una zona (desde, hasta y las barras que cubre: todas, superiores o inferiores), para el centro de las barras inferiores de una viga o los extremos de una columna. Los traslapes quedan fuera de ella: un traslape que toca una zona se mueve al lugar más cercano, en pasos de 25 mm, donde cada pieza sigue dentro de la longitud comercial. Un traslape que no puede se lista en las verificaciones con su lugar y se queda donde estaba. Una zona puede acercar los traslapes de dos vecinos a menos de la distancia de escalonamiento.

{{ui:Las barras traslapadas se dibujan}} elige {{ui:Lado a lado}} (la pieza traslapada queda a un diámetro de barra junto a la otra), {{ui:Una línea, con una marca en cada extremo del traslape}} o {{ui:Una línea, con una marca de traslape}}. Esto también fija dónde se sitúan las barras en la vista 3D y en el archivo IFC, y las marcas se dibujan en la vista y en el plano de taller; las longitudes de corte y los pesos no cambian.

No cubierto: barras acodadas en un traslape, empalmes mecánicos y soldados, traslapes en barras que siguen una curva o una forma libre.

**ACI 318-19** (SI): barras rectas en tensión 25.4.2.3 (la tabla, con ψt, ψe, ψg, λ), ganchos estándar 25.4.3.1 (se toman ψr 1.6 y ψo 1.25 salvo que se conozcan otros valores), barras en compresión 25.4.9.2, traslapes en tensión 25.5.2.1 (Clase B, o Clase A en la configuración), traslapes en compresión 25.5.5.1 (con fy mayor de 550 MPa, no menos que el traslape en tensión).

**EN 1992-1-1**: anclaje 8.4.4 con fbd de 8.4.2 (adherencia buena o mala), traslapes 8.7.3 con α6 para cada barra traslapada en una misma sección. γc, γs y αct inician con los valores recomendados; configure los de su anexo nacional.

## Hojas de malla

La capa inferior o superior de una losa, y la cara cercana o lejana de un muro, pueden llevar hojas de malla electrosoldada en lugar de barras. Bajo el elemento seleccionado, elija {{ui:Malla}} en {{ui:Armado}} para la capa. Las barras de la capa no se generan mientras está la malla; elija {{ui:Barras}} otra vez y regresan.

Escriba la hoja: el diámetro y la separación de los alambres a lo largo y a lo ancho, su longitud y ancho, cuánto sobresale cada juego de alambres más allá del último alambre del otro juego, y qué alambres quedan más cerca de la cara. Los valores empiezan como ejemplos sencillos (alambres de 8 mm a 200 mm en ambos sentidos, una hoja de 4800 por 2400 mm, traslapes de 250 mm). Ajústelos a la hoja y a los traslapes que haya elegido su ingeniero: DetailCraft no tiene una tabla de hojas estándar ni aplica ninguna regla de código al traslape, así que lo que escribe es lo que se coloca. {{ui:Guardar como}} guarda un tipo de hoja con la estructura para la próxima capa; {{ui:Eliminar}} lo elimina.

Las hojas se colocan desde la {{ui:Esquina de inicio}} en filas, cada una traslapada con la anterior por el traslape a lo largo y a lo ancho. Se cortan en el borde del concreto menos el recubrimiento. Un vano dentro de una hoja se recorta de ella y la hoja queda de una pieza; uno que la cruza por completo deja dos piezas, y una pieza más angosta que una separación de alambre se omite (la pestaña dice cuántas). {{ui:Cada segunda fila empieza con media hoja}} escalona las juntas; {{ui:Desfase de todas las hojas}} mueve todas las hojas, y los bordes se vuelven a cortar. El centro del alambre exterior queda a un recubrimiento más la mitad de su diámetro de la cara, y el alambre interior queda contra él.

El plano bajo el formulario muestra el contorno de cada hoja, una diagonal y su marca: M1 para una hoja completa, M1a, M1b para los tamaños cortados. Haga clic en una hoja para {{ui:Mover}}la una distancia escrita o {{ui:Retirar}}la; {{ui:Regresar}} devuelve una hoja retirada. Cada cambio es un paso de deshacer. La vista 3D dibuja cada alambre como una línea fina, o solo el contorno de cada hoja por encima de 500 hojas.

{{ui:Hojas de malla por pedir}} enumera las hojas completas y las piezas cortadas por tamaño con la cantidad, el área colocada, el área comprada (cada pieza sale de una hoja entera; los recortes no se reutilizan) y el peso de los alambres colocados a 7,850 kg/m³. {{ui:Lista de malla como CSV}} o {{ui:Salida}} › {{ui:Más}} › {{ui:Lista de malla (CSV)}} la guarda como archivo de hoja de cálculo. El plano de taller de la losa o el muro muestra las hojas con sus marcas, los traslapes acotados una vez a lo largo y una vez a lo ancho, y el recubrimiento. La tabla de doblado no enumera la malla.

La verificación de recubrimiento lee la malla en su cara y en los bordes y nombra la capa. Las verificaciones de separación y traslape del código de diseño no se aplican a la malla: los traslapes quedan como se escriben. No cubierto: losas que no son rectangulares, losas inclinadas, malla y jaulas dobladas, malla en vigas, columnas y zapatas, malla en la exportación IFC (las hojas se omiten).

## Las verificaciones

Cada verificación que falle aparece en el panel Problemas de la aplicación (origen {{ui:Revisiones de armado}}) y en la lista {{ui:Verificaciones}} del elemento:

| Verificación | ACI 318-19 | EN 1992-1-1 |
|---|---|---|
| Recubrimiento | Tabla 20.5.1.3.1, según la exposición | Mínimo por adherencia, Tabla 4.2 (el recubrimiento por durabilidad lo indica usted) |
| Separación libre de barras | 25.2.1 (vigas, losas, muros), 25.2.3 (columnas) | 8.2 (2) |
| Separación de estribos | 9.7.6.2.2 | 9.2.2 (6) |
| Acero mínimo en vigas | 9.6.1.2 | 9.2.1.1 (1) |
| Barras laterales de viga con peralte mayor de 900 mm | 9.7.2.3 | no se verifica |
| Cuantía de acero en columnas, número de barras | 10.6.1.1, 10.7.3.1 | 9.5.2 |
| Amarres: separación, tamaño, amarres transversales | 25.7.2.1, 25.7.2.2, 25.7.2.3 | 9.5.3 (1), (3), (4) |
| Separación en losas, acero mínimo | 7.7.2.3, 24.4.3.2 | 9.3.1.1 |
| Separación en muros, acero mínimo, dos capas | 11.7.2.1, 11.7.3.1, 11.6.1, 11.7.2.3 | 9.6.2, 9.6.3 |
| Traslapes, anclaje | como arriba | como arriba |

No se conoce el tamaño del agregado, así que la separación libre se verifica sin considerarlo.

## Vanos, refuerzos y barras de borde

Elija {{ui:Agregar un vano}} debajo de una losa o muro seleccionado e indique su ubicación y su tamaño. Las barras que cruza se detienen a un recubrimiento de su borde. Los {{ui:Refuerzos de abertura}} se agregan a cada lado, en la misma capa, con la mitad del área de las barras cortadas, y se prolongan una longitud de anclaje más allá del vano. Esa es la regla de inicio de DetailCraft, no una cláusula de norma: cambie los {{ui:Refuerzos de abertura}} por los del ingeniero. No se agregan barras de esquina. Cuando el borde de la losa o del muro no deja lugar para un refuerzo, o corta su longitud más allá del vano, las verificaciones lo dicen.

Las barras en U alrededor de los bordes libres de una losa y en los extremos de un muro tienen patas de una longitud de traslape. En los extremos de un muro van a la separación de las barras horizontales que cierran.

## Marcas de barra y tabla de doblado

Las barras idénticas comparten una misma marca: las zapatas conservan marcas F (5F1), las vigas reciben B, las columnas C, las losas S y los muros W (7B1, 8C1, 4S2). La pestaña {{ui:Tabla de doblado}} y su CSV ahora enumeran cada barra de la estructura, con las zapatas primero. {{ui:Salida}} › {{ui:Más}} › {{ui:Doblado}} la descarga.

## Planos de taller

Elija {{ui:Salida}} › {{ui:Más}} › {{ui:Planos de armado}}, {{ui:Planos de armado}} en la pestaña {{ui:Concreto}}, o {{ui:Plano de taller}} junto a un elemento. Cada elemento obtiene una hoja con una elevación (una planta en el caso de una losa) que muestra cada barra y su marca, las zonas de estribos o amarres y los traslapes acotados, y una sección en el centro; después, las hojas de doblado de barras enumeran cada marca con un croquis de su forma, sus dimensiones, la cantidad, la longitud de corte y el peso.

Las hojas se generan a partir del modelo cada vez, y de nuevo después de cada cambio mientras la ventana esté abierta: el cajetín lleva la referencia del modelo. Guarde {{ui:Esta hoja en PDF}} o {{ui:Todas las hojas en PDF}}.

El cajetín y los textos conservan su tamaño en todas las hojas, así que una hoja chica (A4, A3, ANSI B) deja menos lugar para el dibujo. Donde algo quedaría sobre el cajetín, el marco u otro texto, la cifra, la marca o el título se mueve, una nota larga sigue en más renglones junto al cajetín y, si no basta, la vista se dibuja más arriba o a una escala normalizada menor. El título de la vista indica la escala usada; elija una hoja más grande para una escala mayor. No se omite ningún texto. Un elemento muy grande o con cotas muy juntas puede conservar textos encimados en una hoja chica. La marca de una varilla se escribe sobre las varillas que nombra, de modo que sus líneas pueden cruzarla. En las hojas de doblado, un texto largo en {{ui:Usada para}} sigue en más renglones, y su fila es más alta cuando necesita más de tres.

## Barras de un archivo IFC

{{ui:Archivo}} › {{ui:Importar IFC}} ahora lee IfcReinforcingBar: el disco barrido a lo largo de su eje regresa como patas rectas y dobleces, con su diámetro, su marca y el elemento que la contiene. Las barras se conservan tal como se leyeron (no se convierten en reglas de una viga ni de una losa), se muestran en la vista, aparecen en la tabla de doblado y se vuelven a escribir con la exportación IFC. El informe de importación indica cuántas barras se leyeron, de qué tamaños, en cuántos elementos, y qué se omitió y por qué. Las varillas con patas iguales pero dobleces distintos reciben marcas distintas, y la tabla da el ángulo de cada doblez de una varilla sin forma estándar (el signo menos indica que dobla hacia el otro lado).

Una viga, columna, losa o muro de ese archivo que contenga barras o cuyo material sea concreto no se toma como acero; el informe lo indica. La exportación IFC propia de DetailCraft incluye la definición de cada elemento de concreto, así que regresa como él mismo, y sus barras se vuelven a generar a partir de ella.

:::note
Leer los archivos propios de un programa de diseño estructural (que no sean IFC) no está disponible: exporte IFC desde ese programa.
:::

## La exportación IFC

Las vigas, columnas, losas (con vanos) y muros de concreto se exportan como IfcBeam, IfcColumn, IfcSlab e IfcWall, cada uno con sus barras como IfcReinforcingBar (barras principales, ligaduras para estribos y amarres, barras de borde) agregadas a él; cada barra es un disco barrido a lo largo de su eje, con arcos verdaderos en los dobleces, su marca y su longitud de corte.
