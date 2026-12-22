---
title: Placas de patín (conexión a momento)
summary: Haga rígido el extremo de una viga con una placa en cada patín y una en el alma, soldadas a la columna en el taller y atornilladas a la viga en obra.
section: tasks
order: 31
keywords: conexión a momento, momento, rígido, placa de patín, placas de patín, placa de patín atornillada, eje débil, alma de columna, placa de cortante, placa de refuerzo, conectar
from: de2201e0
---

Las placas de patín llevan la flexión de la viga a la columna: una placa se apoya en el patín superior y otra bajo el patín inferior, y una placa de cortante sujeta el alma. Las tres se sueldan a la columna en el taller y se atornillan a la viga en obra.

## Dónde funciona

- Una viga de perfil en I que está derecha y, en planta, **a escuadra** con una columna vertical de perfil en I. Puede estar a nivel o con una pendiente de hasta 30°.
- En el **patín** de la columna: las placas son rectas, tan anchas como usted las defina.
- En el **alma** de la columna: las placas son tan anchas como el hueco libre de la columna entre sus patines, con las esquinas junto al alma recortadas para sus filetes. Desde las puntas de los patines de la columna se estrechan hasta el ancho en los pernos. La viga se queda libre de la columna, para poder girarla al colocarla.

## Agregar placas de patín

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Placas de patín}}.
3. Cada extremo libre que llega así a una columna las recibe. Cada extremo de viga recibe una conexión.

{{ui:Aplicar a similares}} las copia a uniones libres parecidas; {{ui:Mismos ajustes para todas las iguales}} cambia las que ya existen.

## Ajustes

Los números con los que empieza son un punto de partida, no un diseño.

- **Soldaduras:** empiezan en 0, sin decidir. Hasta que escriba las medidas del ingeniero, los planos las muestran como PENDIENTE y el panel Problemas lo dice.
- **Placas de patín: soldadura:** filetes, una soldadura de penetración completa (CJP) o una de penetración parcial (PJP), a lo largo de todo el borde en la columna: su patín, o su alma y ambos patines. Véase abajo.
- **Placas de patín:** espesor, ancho en los pernos, soldadura de filete y el despunte de esquina en el alma de la columna (0 deja libre el filete).
- **Pernos de patín:** diámetro, agujero, grado, filas, paso entre filas, gramil y longitud. Las placas terminan a la distancia definida más allá de los últimos pernos.
- **La placa del alma** tiene los ajustes de una [placa de cortante](topic:shear-tabs). En el alma de una columna puede ser más alta entre los patines de la columna que en los pernos.
- **En los patines de la columna:** la viga se queda libre de ellos, o entra entre ellos.

## Vigas inclinadas

- Las placas de patín giran con la viga. Se cortan a escuadra, así que cada una toca la columna con una esquina; las dos son una sola pieza, y sus pernos empiezan en lugares distintos a lo largo de la viga.
- La placa del alma va a plomo: sus lados y sus pernos son verticales, y su parte superior e inferior siguen la pendiente. {{ui:Placa de alma en viga con pendiente}} puede hacerla a escuadra con la viga.
- El extremo de la viga también se corta a escuadra. En el alma de una columna, todo el extremo se queda libre de los patines de la columna, o solo su esquina más lejana: {{ui:Solo la esquina más lejana de una viga con pendiente queda libre}}.
- Una advertencia dice cuándo la pendiente deja más de 5 mm entre el extremo a escuadra de una placa y la columna.
- El detalle de obra da la pendiente y mira las placas de patín de frente; el plano de la columna da el ángulo con el que se sueldan las placas.

## Soldaduras de penetración completa

Elija {{ui:Penetración completa (CJP)}} en {{ui:Placas de patín: soldadura}}.

- Con {{ui:CJP/PJP: ángulo del bisel (°)}} en 0, la preparación de la unión queda en manos del WPS del taller: el símbolo dice CJP y nada más, y la placa se corta a escuadra.
- Con un ángulo, las placas se biselan en la columna por sus caras exteriores y se cortan más cortas por la {{ui:CJP/PJP: abertura de raíz}}. El bisel va en el plano de taller de la placa, en la [lista de preparaciones](topic:weld-preparation) y en el archivo NC.
- {{ui:CJP: respaldo}}: rebajado por el reverso y soldado desde el otro lado, o sobre una barra de respaldo de acero. La barra va en el símbolo y en las notas, pero no es una pieza del modelo ni de la lista de materiales.

Los números deben venir de un procedimiento calificado o precalificado: DetailCraft no los revisa.

## Soldaduras de penetración parcial

Elija {{ui:Penetración parcial (PJP)}} en {{ui:Placas de patín: soldadura}} y dé tres valores:

- {{ui:CJP/PJP: ángulo del bisel (°)}}: el ángulo del bisel en la cara exterior de la placa.
- {{ui:PJP: profundidad del bisel S}}: qué tan hondo se bisela el borde. Debe ser menor que el espesor de la placa; el resto del borde queda a escuadra como talón. El bisel va en el plano de taller de la placa, en la [lista de preparaciones](topic:weld-preparation) y en el archivo NC.
- {{ui:PJP: garganta efectiva E}}: como la da el ingeniero. Depende del ángulo del bisel, del proceso de soldadura y de la posición, así que DetailCraft no la calcula.

El símbolo es un bisel del lado de la flecha con S(E) a su izquierda, por ejemplo 12(9), y el ángulo debajo; las notas lo repiten. Mientras el ángulo, S o E estén en 0, el símbolo dice PENDIENTE en la cola y un aviso los pide. La abertura de raíz es opcional: con ella las placas se cortan más cortas, como en CJP.

## Ambas caras biseladas

{{ui:CJP/PJP: caras biseladas}} elige un bisel sencillo (una cara) o un doble bisel (ambas caras), una vez que hay un ángulo de bisel.

- Con ambas caras, el borde se bisela desde cada cara y se suelda por los dos lados, y la raíz se resana con la misma junta: no hay barra de respaldo que elegir. La preparación de la placa es un doble bisel.
- En PJP, S se corta en cada cara, así que debe ser menor que la mitad del espesor de la placa; el talón es lo que queda entre los dos biseles. El símbolo muestra la ranura y S(E) a los dos lados de su línea de referencia, y las notas dicen «en cada cara».

## En los planos

El detalle de obra de una conexión a momento muestra también sus soldaduras de taller, con sus símbolos a ambos lados de las placas; TÍP. vale para las dos placas de patín por igual. Una soldadura sin tamaño lleva PENDIENTE en la cola de su símbolo, y las notas dicen que su tipo y tamaño están aún por definir.

## Conviene saber

- Las placas están en el ensamblaje de la columna. La viga solo tiene agujeros, en ambos patines y en el alma.
- Las placas se apoyan directamente en los patines: no hay holgura para suplementos. Si el fabricante quiere uno, pónganse de acuerdo y anótelo en el plano.
- En el [análisis de marcos](topic:frame-analysis) el extremo de la viga es rígido.
- DetailCraft no revisa la resistencia: ni las placas, ni los pernos, ni las soldaduras, ni la columna. En el patín de una columna suelen hacer falta rigidizadores alineados con las placas y no se agregan. Haga que el ingeniero diseñe la unión.
- Las advertencias usan los mínimos de EN 1993-1-8 Tabla 3.3 para distancias al borde y paso, y dicen cuándo una tuerca no deja libre el alma de la viga o cuándo la placa del alma choca con las placas de patín. Ejecute [Constructabilidad](topic:constructability) para la llave.
- Las vigas sesgadas en planta se rechazan, y en el alma de una columna también una columna que no está centrada en su línea.
- Un DetailCraft anterior abre el modelo sin las placas de patín y lo dice; sus placas de extremo y placas base vuelven a llevar filetes todo alrededor.
