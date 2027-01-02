---
title: Seleccionar con ventana, mover, girar, reflejar y cambiar varios
summary: Arrastre una ventana para seleccionar, arrastre las piezas seleccionadas para moverlas, mueva, gire o refleje la selección (o una copia de ella), o cambie el perfil, material, posición o giro de muchos elementos a la vez.
keywords: lazo, valla, selección a mano alzada, arrastrar, arrastrar y soltar, mover arrastrando, ajuste, ventana, cruce, selección por recuadro, arrastre para seleccionar, seleccionar varios, mover, girar, reflejar, simetría, copiar, cambiar varios, varios elementos, perfil, material, posición, giro, varía, eje
from: a8add895
---

Cada una de estas acciones es un solo paso de deshacer: una pulsación de {{key:Mod+Z}} lo deshace todo.

## Seleccionar con una ventana

- En {{ui:Planta}} y {{ui:Alzado}}, arrastre con el botón izquierdo desde un punto vacío. En {{ui:3D}}, mantenga pulsado {{key:Shift}} y arrastre (un arrastre simple gira el modelo).
- Arrastre **hacia la derecha** para una ventana: toma lo que queda completamente dentro, dibujada con borde continuo.
- Arrastre **hacia la izquierda** para una ventana de cruce: toma todo lo que toca, dibujada con trazos.
- Mantenga pulsado {{key:Shift}} al empezar el arrastre para añadir a la selección en lugar de reemplazarla.
- Una planta o un alzado solo ofrece lo que muestra: las piezas cortadas por encima de la planta, o más lejos de la línea de eje del alzado que su [profundidad](topic:elevation-depth) (1 m salvo que la ajuste), no se seleccionan.
- {{key:Esc}} durante el arrastre suelta la ventana.

### Lazo

Elija **Lazo** en {{ui:Arrastre para seleccionar}} en la configuración de [DetailCraft](topic:settings) y el mismo arrastre dibujará una línea a mano alzada en lugar de un rectángulo.

- Su primer movimiento lateral decide cómo selecciona: **hacia la derecha**, lo que queda completamente dentro (línea continua); **hacia la izquierda**, lo que toca (trazos).
- Pulse {{key:Space}} durante el arrastre para cambiar entre dentro, tocando y **valla**: una línea abierta que toma lo que cruza (punteada, naranja).
- {{key:Shift}} para añadir y {{key:Esc}} para soltarlo funcionan igual que con la ventana.

:::touch
En una pantalla táctil, un dedo desplaza la planta y el alzado como antes; seleccione las piezas tocándolas.
:::

En {{ui:Planta}} y {{ui:Alzado}}, desplace la vista con el botón derecho o central mientras la herramienta {{ui:Seleccionar}} está activa.

## Arrastrar piezas para moverlas

1. Seleccione primero las piezas (clic, {{key:Shift}}+clic o una ventana).
2. Pulse sobre una de las piezas seleccionadas y arrastre. Toda la selección se mueve; un contorno de trazos indica adónde va.
3. Suelte para colocarla. {{key:Esc}} antes de soltar devuelve todo a su sitio.

- En {{ui:3D}} y {{ui:Planta}} las piezas se mueven por el nivel. Mantenga pulsado {{key:Mod}} al empezar el arrastre en {{ui:3D}} para moverlas arriba y abajo.
- En {{ui:Alzado}} se mueven dentro del alzado: a lo largo de la línea de eje y arriba y abajo.
- La pieza que sostiene se ajusta a una intersección de ejes cuando su extremo queda a pocos píxeles de una (la intersección se ilumina y la barra de estado la nombra). En otro caso, el movimiento va en pasos de 10 mm.
- Pulsar sobre una pieza no seleccionada sigue girando o desplazando la vista, así que un arrastre nunca mueve algo por accidente.
- El arrastre es un paso de deshacer, como {{ui:Mover}}. Las uniones siguen a sus elementos.

## Cambiar una propiedad en varios elementos

Seleccione dos o más elementos. Bajo **Cambiar en todos ellos** en el panel {{ui:Propiedades}}:

- {{ui:Perfil}}, {{ui:Posición}}: para las vigas, pilares y diagonales entre ellos.
- {{ui:Espesor de la placa (mm)}} y {{ui:Ancho de la placa (mm)}}: para las placas.
- {{ui:Material}} y {{ui:Giro (°)}}: para todos ellos.

Un campo muestra **Varía** cuando los elementos no coinciden. Elija o escriba un valor y cada elemento al que se aplique lo tomará; la barra de estado indica cuántos cambiaron y cuántos conservaron el suyo.

Los campos numéricos del panel {{ui:Propiedades}} también admiten cálculos: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. Un cálculo que no se pueda leer se rechaza, y la barra de estado indica dónde está el error.

## Longitudes en pies y pulgadas

Un campo que acepta un cálculo también acepta una longitud con su unidad, y la convierte a milímetros:

- Pies y pulgadas: `12'-6 1/2"`, `12'6`, `3/4"`, `6 in`, `3 ft 6 in`, `2'`.
- Métricas: `450mm`, `45 cm`, `1.2 m`.
- En un cálculo: `(24'-0")/3`, `12'-6" + 300`. Un número sin unidad sumado a una longitud son milímetros.
- `24'-6"` es una sola longitud. Ponga espacios alrededor del guion para restar: `24' - 6"` es 23'-6".

Un número sin unidad se lee como antes. La longitud se guarda en milímetros, y el modelo, los planos, las listas y los archivos siguen en milímetros. Escriba una unidad solo en un campo de longitud: un campo de ángulo o de cantidad no la rechaza. Los campos que no aceptan cálculos tampoco aceptan una unidad y siguen en milímetros sin más, como las separaciones de {{ui:Rejillas}}, {{ui:Niveles}} y {{ui:Perfil a medida}} en el panel {{ui:Modelo}} y {{ui:Longitudes comerciales (mm)}} en la lista de corte.

## Mover, girar o reflejar

Seleccione elementos, zapatas y elementos de hormigón (incluso uno solo), y use **Mover, girar, simetría** en el panel {{ui:Propiedades}}. Las uniones no se mueven por sí solas: siguen a sus elementos. Si mueve una viga pero no su pilar, la barra de estado indica cuántas uniones unen ahora un elemento movido con uno que no se movió, y [Problemas](topic:troubleshooting) indica si ya no encajan.

Una viga, pilar, losa o muro de hormigón lleva consigo sus huecos, barras, ménsulas, extremos rebajados y las barras colocadas a mano en él, y va junto con el acero en un solo paso. El hormigón solo se mueve y se gira en planta: al aplicar simetría, o al girar alrededor de una línea que no es vertical, se queda donde está y la barra de estado indica cuántos se han quedado. Las barras leídas de un archivo se quedan donde están cuando el hormigón se mueve. {{ui:Seleccionar todo}} y la ventana no toman el hormigón: añádalo con {{key:Shift}}+clic.

- **Mover:** escriba x, y y z en milímetros y elija {{ui:Mover}}. O elija {{ui:Elegir dos puntos}} (o pulse {{key:M}}): haga clic en la intersección de ejes desde la que mover y después en la de destino. Un contorno de trazos sigue al puntero.
- **Girar en planta:** escriba el ángulo (en sentido antihorario, visto desde arriba) y elija alrededor de qué girar: el centro de la selección, o una intersección de ejes. Los pilares giran con el marco.
- **Girar alrededor de una línea (levantar, abatir):** para girar acero alrededor de una línea que no es vertical. Escriba el ángulo y elija la línea: a lo largo de x o de y por el centro de la selección en su nivel más bajo, o {{ui:Por dos puntos}} que usted escribe en milímetros. El ángulo sigue la regla de la mano derecha alrededor de la línea (del primer punto al segundo; a lo largo de +x o +y). Un pórtico dibujado de pie se puede tumbar con 90 o -90, y una cercha dibujada tumbada se puede levantar. Las secciones giran con sus elementos. Las zapatas y escaleras no pueden inclinarse: se quedan donde están y la barra de estado indica cuántas. Las uniones siguen a sus elementos, pero la mayoría necesita un pilar vertical o una viga a nivel: [Problemas](topic:troubleshooting) indica cuáles ya no encajan.
- **Simetría:** elija un eje. La imagen especular es el mismo perfil girado al otro lado: un perfil en I conserva sus alas, un perfil en U mira al otro lado (su parte superior e inferior se intercambian), y los agujeros y rebajes van con la pieza.
- Marque **Conservar el original (crear una copia)** para dejar la selección en su sitio y mover, girar o reflejar una copia. Sus uniones la acompañan cuando {{ui:Copiar placas de testa y placas de base con sus elementos}} esté activado en la configuración de [DetailCraft](topic:settings).

Girar en planta se hace alrededor de una línea vertical y la simetría es en un plano vertical, así que los niveles siguen nivelados y las zapatas siguen verticales.

## Bloquear piezas y conjuntos

Bloquee los elementos que ya ha terminado, para que nada los cambie por error mientras trabaja en el resto del modelo. Selecciónelos y elija {{ui:Bloquear}} en el menú {{ui:Edición}} › {{ui:Más}}, o {{ui:Bloquear}} al final de las {{ui:Propiedades}} de un elemento.

- Un elemento bloqueado no se puede mover, estirar, cambiar de forma, cortar, taladrar, renombrar, pasar a otra fase ni borrar. Tampoco las piezas soldadas a él: bloquee el elemento principal de un conjunto para bloquear todo el conjunto.
- No se le puede añadir, cambiar ni borrar ninguna unión, porque las chapas, taladros y tornillos de una unión están en sus elementos.
- Un cambio que tocaría algo bloqueado se rechaza entero, y la barra de estado lo indica. Si borra un pilar bloqueado junto con una viga libre, no se borra ninguno.
- Sus {{ui:Propiedades}} indican que está bloqueado y muestran {{ui:Desbloquear}}. En una pieza soldada a un elemento bloqueado muestran {{ui:Desbloquear el conjunto}}. {{ui:Desbloquear}} en el menú {{ui:Edición}} › {{ui:Más}} desbloquea los elementos seleccionados.
- El bloqueo se guarda en el archivo. Una copia de un elemento bloqueado no queda bloqueada. {{key:Ctrl}}+{{key:Z}} deshace un bloqueo como cualquier otro cambio.

## Crear una matriz de la selección

**Matriz (copias a paso igual)**, debajo de **Mover, girar, simetría** en el panel {{ui:Propiedades}}, hace varias copias de la selección de una vez. El original se queda en su sitio.

1. Escriba el número de **Copias** (de 1 a 100).
2. Elija cómo se distribuyen:
   - **En línea:** escriba el paso en x, y y z en milímetros. Cada copia queda un paso más allá de la anterior, así que 4 copias a un paso de 6000 en y llenan los cuatro vanos siguientes.
   - **Girando en planta:** escriba el ángulo entre copias y elija alrededor de qué giran: el centro de la selección o una intersección de ejes. Todas las copias juntas deben girar menos de una vuelta completa; 3 copias a 90° hacen cuatro en anillo con el original.
3. Elija {{ui:Hacer copias}}.

Las copias quedan seleccionadas, y {{key:Ctrl}}+{{key:Z}} las quita todas en un solo paso. Sus uniones las acompañan cuando {{ui:Copiar placas de testa y placas de base con sus elementos}} está activado en la configuración de [DetailCraft](topic:settings), y las copias de las mismas piezas reciben las mismas marcas. Los elementos de hormigón se repiten con todo lo que llevan. Un modelo guarda como máximo 50 ménsulas y 50 extremos rebajados: si las copias pasan de ahí, no se hace ninguna.
