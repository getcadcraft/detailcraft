---
title: Chapas de ala (unión a momento)
summary: Haga rígido el extremo de una viga con una chapa en cada ala y una en el alma, soldadas al pilar en el taller y atornilladas a la viga en obra.
section: tasks
order: 31
keywords: unión a momento, momento, rígido, chapa de ala, chapas de ala, chapa de ala atornillada, eje débil, alma de pilar, cartela de cortante, chapa de refuerzo, conectar
from: de2201e0
---

Las chapas de ala llevan la flexión de la viga al pilar: una chapa se apoya en el ala superior y otra bajo el ala inferior, y una cartela de cortante sujeta el alma. Las tres se sueldan al pilar en el taller y se atornillan a la viga en obra.

## Dónde funciona

- Una viga de perfil en I que está derecha y, en planta, **a escuadra** con un pilar vertical de perfil en I. Puede estar a nivel o con una pendiente de hasta 30°.
- En el **ala** del pilar: las chapas son rectas, tan anchas como usted las fije.
- En el **alma** del pilar: las chapas son tan anchas como el hueco libre del pilar entre sus alas, con las esquinas junto al alma recortadas para sus acuerdos. Desde las puntas de las alas del pilar se estrechan hasta el ancho en los tornillos. La viga se queda libre del pilar, para poder girarla al colocarla.

## Añadir chapas de ala

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Chapas de ala}}.
3. Cada extremo libre que llega así a un pilar las recibe. Cada extremo de viga recibe una conexión.

{{ui:Aplicar a similares}} las copia a uniones libres parecidas; {{ui:Mismos ajustes para todas las iguales}} cambia las que ya existen.

## Ajustes

Los números con los que empieza son un punto de partida, no un cálculo.

- **Soldaduras:** empiezan en 0, sin decidir. Hasta que escriba las medidas del ingeniero, los planos las muestran como PENDIENTE y el panel Problemas lo dice.
- **Chapas de ala: soldadura:** cordones en ángulo, una soldadura de penetración completa (CJP) o una de penetración parcial (PJP), a lo largo de todo el borde en el pilar: su ala, o su alma y las dos alas. Véase abajo.
- **Chapas de ala:** espesor, ancho en los tornillos, soldadura en ángulo y el recorte de esquina en el alma del pilar (0 deja libre el acuerdo).
- **Tornillos de ala:** diámetro, agujero, calidad, filas, paso entre filas, gramil y longitud. Las chapas terminan a la distancia fijada más allá de los últimos tornillos.
- **La chapa del alma** tiene los ajustes de una [cartela de cortante](topic:shear-tabs). En el alma de un pilar puede ser más alta entre las alas del pilar que en los tornillos.
- **En las alas del pilar:** la viga se queda libre de ellas, o entra entre ellas.

## Vigas con pendiente

- Las chapas de ala giran con la viga. Se cortan a escuadra, así que cada una toca el pilar con una esquina; las dos son una sola pieza, y sus tornillos empiezan en lugares distintos a lo largo de la viga.
- La chapa del alma va a plomo: sus lados y sus tornillos son verticales, y su parte superior e inferior siguen la pendiente. {{ui:Chapa de alma en viga con pendiente}} puede hacerla a escuadra con la viga.
- El extremo de la viga también se corta a escuadra. En el alma de un pilar, todo el extremo se queda libre de las alas del pilar, o solo su esquina más lejana: {{ui:Solo la esquina más lejana de una viga con pendiente queda libre}}.
- Un aviso dice cuándo la pendiente deja más de 5 mm entre el extremo a escuadra de una chapa y el pilar.
- El detalle de obra da la pendiente y mira las chapas de ala de frente; el plano del pilar da el ángulo con el que se sueldan las chapas.

## Soldaduras de penetración completa

Elija {{ui:Penetración completa (CJP)}} en {{ui:Chapas de ala: soldadura}}.

- Con {{ui:CJP/PJP: ángulo del bisel (°)}} en 0, la preparación de la unión queda en manos del WPS del taller: el símbolo dice CJP y nada más, y la chapa se corta a escuadra.
- Con un ángulo, las chapas se biselan en el pilar por sus caras exteriores y se cortan más cortas por la {{ui:CJP/PJP: separación de raíz}}. El bisel va en el plano de taller de la chapa, en la [lista de preparaciones](topic:weld-preparation) y en el archivo NC.
- {{ui:CJP: respaldo}}: rebajado por el reverso y soldado desde el otro lado, o sobre una barra de respaldo de acero. La barra va en el símbolo y en las notas, pero no es una pieza del modelo ni de la lista de materiales.

Los números deben venir de un procedimiento calificado o precalificado: DetailCraft no los comprueba.

## Soldaduras de penetración parcial

Elija {{ui:Penetración parcial (PJP)}} en {{ui:Chapas de ala: soldadura}} y dé tres valores:

- {{ui:CJP/PJP: ángulo del bisel (°)}}: el ángulo del bisel en la cara exterior de la chapa.
- {{ui:PJP: profundidad del bisel S}}: la profundidad a la que se bisela el borde. Debe ser menor que el espesor de la chapa; el resto del borde queda a escuadra como talón. El bisel va en el plano de taller de la chapa, en la [lista de preparaciones](topic:weld-preparation) y en el archivo NC.
- {{ui:PJP: garganta efectiva E}}: como la da el ingeniero. Depende del ángulo del bisel, del proceso de soldadura y de la posición, así que DetailCraft no la calcula.

El símbolo es un bisel del lado de la flecha con S(E) a su izquierda, por ejemplo 12(9), y el ángulo debajo; las notas lo repiten. Mientras el ángulo, S o E estén en 0, el símbolo dice PENDIENTE en la cola y un aviso los pide. La separación de raíz es opcional: con ella las chapas se cortan más cortas, como en CJP.

## Ambas caras biseladas

{{ui:CJP/PJP: caras biseladas}} elige un bisel simple (una cara) o un doble bisel (ambas caras), una vez que hay un ángulo de bisel.

- Con ambas caras, el borde se bisela desde cada cara y se suelda por los dos lados, y la raíz se sanea con la propia unión: no hay pletina de respaldo que elegir. La preparación de la chapa es un doble bisel.
- En PJP, S se corta en cada cara, así que debe ser menor que la mitad del espesor de la chapa; el talón es lo que queda entre los dos biseles. El símbolo muestra la junta y S(E) a los dos lados de su línea de referencia, y las notas dicen «en cada cara».

## En los planos

El detalle de obra de una unión a momento muestra también sus soldaduras de taller, con sus símbolos a ambos lados de las chapas; TÍP. vale para las dos chapas de ala por igual. Una soldadura sin tamaño lleva PENDIENTE en la cola de su símbolo, y las notas dicen que su tipo y tamaño están aún por decidir.

## Conviene saber

- Las chapas están en el conjunto del pilar. La viga solo tiene agujeros, en las dos alas y en el alma.
- Las chapas se apoyan directamente en las alas: no hay holgura para calzos. Si el fabricante quiere una, pónganse de acuerdo y anótelo en el plano.
- En el [análisis de pórticos](topic:frame-analysis) el extremo de la viga es rígido.
- DetailCraft no comprueba la resistencia: ni las chapas, ni los tornillos, ni las soldaduras, ni el pilar. En el ala de un pilar suelen hacer falta rigidizadores alineados con las chapas y no se añaden. Haga que el ingeniero calcule la unión.
- Los avisos usan los mínimos de EN 1993-1-8 Tabla 3.3 para distancias al borde y paso, y dicen cuándo una tuerca no deja libre el alma de la viga o cuándo la chapa del alma choca con las chapas de ala. Ejecute [Constructibilidad](topic:constructability) para la llave.
- Las vigas sesgadas en planta se rechazan, y en el alma de un pilar también un pilar que no está centrado en su línea.
- Un DetailCraft anterior abre el modelo sin las chapas de ala y lo dice; sus chapas de testa y placas de base vuelven a llevar cordones en ángulo todo alrededor.
