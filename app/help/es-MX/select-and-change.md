---
title: Seleccionar con ventana, desplazar, girar, simetría y cambiar varios
summary: Arrastre una ventana para seleccionar, arrastre las piezas seleccionadas para desplazarlas, desplace, gire o aplique simetría a la selección (o a una copia), o cambie el perfil, material, posición o rotación de varios miembros a la vez.
keywords: lazo, lasso, borde, selección a mano alzada, arrastrar, arrastrar y soltar, mover arrastrando, ajuste, ventana, captura, selección por recuadro, arrastrar para seleccionar, seleccionar varios, desplazar, girar, simetría, voltear, copiar, cambiar varios, varios miembros, perfil, material, posición, rotación, varía, línea de rejilla
from: a8add895
---

Cada una de estas acciones es un solo paso de deshacer: una vez {{key:Mod+Z}} lo revierte todo.

## Seleccionar con una ventana

- En {{ui:Planta}} y {{ui:Elevación}}, arrastre con el botón izquierdo desde un espacio vacío. En {{ui:3D}}, mantenga presionado {{key:Shift}} y arrastre (un arrastre simple gira el modelo).
- Arrastre **hacia la derecha** para una ventana: toma lo que queda completamente dentro, dibujada con borde continuo.
- Arrastre **hacia la izquierda** para una captura: toma todo lo que toque, dibujada con línea discontinua.
- Mantenga presionado {{key:Shift}} al iniciar el arrastre para agregar a la selección en lugar de reemplazarla.
- Una planta o una elevación solo ofrece lo que muestra: las piezas recortadas por encima de la planta, o más lejos de la línea de rejilla de la elevación que su [profundidad](topic:elevation-depth) (1 m salvo que la ajuste), no se seleccionan.
- {{key:Esc}} durante el arrastre cancela la ventana.

### Lazo

Elija **Lazo** en {{ui:Arrastrar para seleccionar}} en [configuración de DetailCraft](topic:settings) y el mismo arrastre dibujará una línea libre en lugar de un rectángulo.

- Su primer movimiento lateral decide cómo selecciona: **hacia la derecha**, lo que queda completamente dentro (línea continua); **hacia la izquierda**, lo que toca (discontinua).
- Presione {{key:Space}} mientras arrastra para cambiar entre dentro, tocar y **borde**: una línea abierta que toma todo lo que cruza (punteada, naranja).
- {{key:Shift}} para agregar y {{key:Esc}} para cancelarlo funcionan igual que con la ventana.

:::touch
En una pantalla táctil, un dedo encuadra la planta y la elevación como antes; seleccione piezas tocándolas.
:::

En {{ui:Planta}} y {{ui:Elevación}}, encuadre la vista con el botón derecho o el central mientras la herramienta {{ui:Seleccionar}} esté activa.

## Arrastrar piezas para desplazarlas

1. Primero seleccione las piezas (clic, {{key:Shift}}+clic o una ventana).
2. Presione sobre una de las piezas seleccionadas y arrastre. Se mueve toda la selección; un contorno discontinuo muestra adónde va.
3. Suelte para colocarla. {{key:Esc}} antes de soltar devuelve todo a su lugar.

- En {{ui:3D}} y {{ui:Planta}}, las piezas se mueven a lo largo del nivel. Mantenga presionado {{key:Mod}} al iniciar el arrastre en {{ui:3D}} para moverlas hacia arriba y hacia abajo.
- En {{ui:Elevación}} se mueven dentro de la elevación: a lo largo de la línea de rejilla y hacia arriba y abajo.
- La pieza que sostiene se ajusta a una intersección de rejilla cuando su extremo llega a pocos píxeles de una (la intersección se ilumina y la barra de estado la nombra). En otros casos, el desplazamiento avanza en pasos de 10 mm.
- Presionar sobre una pieza que no está seleccionada sigue girando o encuadrando la vista, así que un arrastre nunca mueve algo por accidente.
- El arrastre es un solo paso de deshacer, igual que {{ui:Desplazar}}. Las conexiones siguen a sus miembros.

## Cambiar una propiedad en varios miembros

Seleccione dos o más miembros. Bajo **Cambiar en todos** en el panel {{ui:Propiedades}}:

- {{ui:Perfil}}, {{ui:Posición}}: para las vigas, columnas y contraventeos que haya entre ellos.
- {{ui:Espesor de placa (mm)}} y {{ui:Ancho de placa (mm)}}: para las placas.
- {{ui:Material}} y {{ui:Rotación (°)}}: para todos.

Un campo muestra **Varía** cuando los miembros no coinciden. Elija o escriba un valor y todos los miembros a los que aplique lo tomarán; la barra de estado dice cuántos cambiaron y cuántos conservaron el suyo.

Los campos numéricos del panel {{ui:Propiedades}} también aceptan un cálculo: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. Un cálculo que no se pueda leer se rechaza, y la barra de estado indica dónde está el error.

## Longitudes en pies y pulgadas

Un campo que acepta un cálculo también acepta una longitud con su unidad, y la convierte a milímetros:

- Pies y pulgadas: `12'-6 1/2"`, `12'6`, `3/4"`, `6 in`, `3 ft 6 in`, `2'`.
- Métricas: `450mm`, `45 cm`, `1.2 m`.
- En un cálculo: `(24'-0")/3`, `12'-6" + 300`. Un número sin unidad sumado a una longitud son milímetros.
- `24'-6"` es una sola longitud. Ponga espacios alrededor del guion para restar: `24' - 6"` es 23'-6".

Un número sin unidad se lee como antes. La longitud se guarda en milímetros, y el modelo, los planos, las listas y los archivos siguen en milímetros. Escriba una unidad solo en un campo de longitud: un campo de ángulo o de cantidad no la rechaza. Los campos que no aceptan cálculos tampoco aceptan una unidad y siguen en milímetros sin más, como las separaciones de {{ui:Ejes}}, {{ui:Niveles}} y {{ui:Perfil personalizado}} en el panel {{ui:Modelo}} y {{ui:Longitudes comerciales (mm)}} en la lista de corte.

## Desplazar, girar o aplicar simetría

Seleccione miembros, zapatas y miembros de concreto (también sirve uno solo) y luego use **Desplazar, girar, simetría** en el panel {{ui:Propiedades}}. Las conexiones no se mueven por sí solas: siguen a sus miembros. Si mueve una viga pero no su columna, la barra de estado indica cuántas conexiones unen ahora un miembro movido con uno que se quedó, y [Problemas](topic:troubleshooting) dice si ya no encajan.

Una viga, columna, losa o muro de concreto lleva consigo sus vanos, barras, ménsulas, extremos rebajados y las barras colocadas a mano en él, y va junto con el acero en un solo paso. El concreto solo se desplaza y se gira en planta: al aplicar simetría, o al girar alrededor de una línea que no es vertical, se queda donde está y la barra de estado dice cuántos se quedaron. Las barras leídas de un archivo se quedan donde están cuando el concreto se desplaza. {{ui:Seleccionar todo}} y la ventana no toman el concreto: agréguelo con {{key:Shift}}+clic.

- **Desplazar:** escriba x, y y z en milímetros y elija {{ui:Desplazar}}. O elija {{ui:Precisar dos puntos}} (o presione {{key:M}}): haga clic en la intersección de rejilla de origen y luego en la de destino. Un contorno discontinuo sigue al puntero.
- **Girar en planta:** escriba el ángulo (en sentido antihorario, visto desde arriba) y elija alrededor de qué girar: el centro de la selección o una intersección de rejilla. Las columnas giran con el marco.
- **Girar alrededor de una línea (levantar, abatir):** para girar acero alrededor de una línea que no es vertical. Escriba el ángulo y elija la línea: a lo largo de x o de y por el centro de la selección en su nivel más bajo, o {{ui:Por dos puntos}} que usted escribe en milímetros. El ángulo sigue la regla de la mano derecha alrededor de la línea (del primer punto al segundo; a lo largo de +x o +y). Un marco dibujado de pie se puede acostar con 90 o -90, y una armadura dibujada acostada se puede levantar. Las secciones giran con sus miembros. Las zapatas y escaleras no pueden inclinarse: se quedan donde están y la barra de estado dice cuántas. Las conexiones siguen a sus miembros, pero la mayoría necesita una columna vertical o una viga a nivel: [Problemas](topic:troubleshooting) dice cuáles ya no ajustan.
- **Simetría:** elija una línea de rejilla. La imagen reflejada es el mismo perfil volteado al otro lado: un perfil I conserva sus patines, un canal se orienta hacia el otro lado (su parte superior e inferior se intercambian), y los agujeros y recortes van con la pieza.
- Marque **Conservar el original (crear una copia)** para dejar la selección donde está y desplazar, girar o aplicar simetría a una copia. Sus conexiones la acompañan cuando {{ui:Copiar placas de extremo y placas base con sus miembros}} esté activado en [configuración de DetailCraft](topic:settings).

Girar en planta gira alrededor de una línea vertical, y la simetría se aplica en un plano vertical; así, los niveles siguen nivelados y las zapatas siguen verticales.

## Bloquear piezas y ensambles

Bloquee los miembros que ya terminó, para que nada los cambie por error mientras trabaja en el resto del modelo. Selecciónelos y elija {{ui:Bloquear}} en el menú {{ui:Edición}} › {{ui:Más}}, o {{ui:Bloquear}} al final de las {{ui:Propiedades}} de un miembro.

- Un miembro bloqueado no se puede desplazar, estirar, cambiar de forma, cortar, agujerear, renombrar, pasar a otra fase ni borrar. Tampoco las piezas soldadas a él: bloquee el miembro principal de un ensamble para bloquear todo el ensamble.
- No se le puede agregar, cambiar ni borrar ninguna conexión, porque las placas, agujeros y pernos de una conexión están en sus miembros.
- Un cambio que tocaría algo bloqueado se rechaza completo, y la barra de estado lo dice. Si borra una columna bloqueada junto con una viga libre, no se borra ninguna.
- Sus {{ui:Propiedades}} dicen que está bloqueado y muestran {{ui:Desbloquear}}. En una pieza soldada a un miembro bloqueado muestran {{ui:Desbloquear el ensamble}}. {{ui:Desbloquear}} en el menú {{ui:Edición}} › {{ui:Más}} desbloquea los miembros seleccionados.
- El bloqueo se guarda en el archivo. Una copia de un miembro bloqueado no queda bloqueada. {{key:Ctrl}}+{{key:Z}} deshace un bloqueo como cualquier otro cambio.

## Hacer una matriz de la selección

**Matriz (copias a paso igual)**, debajo de **Desplazar, girar, simetría** en el panel {{ui:Propiedades}}, hace varias copias de la selección de una vez. El original se queda donde está.

1. Escriba el número de **Copias** (de 1 a 100).
2. Elija cómo se distribuyen:
   - **En línea:** escriba el paso en x, y y z en milímetros. Cada copia queda un paso más allá de la anterior, así que 4 copias a un paso de 6000 en y llenan las cuatro crujías siguientes.
   - **Girando en planta:** escriba el ángulo entre copias y elija alrededor de qué giran: el centro de la selección o una intersección de rejilla. Todas las copias juntas deben girar menos de una vuelta completa; 3 copias a 90° hacen cuatro en anillo con el original.
3. Elija {{ui:Hacer copias}}.

Las copias quedan seleccionadas, y {{key:Ctrl}}+{{key:Z}} las quita todas en un solo paso. Sus conexiones las acompañan cuando {{ui:Copiar placas de extremo y placas base con sus miembros}} está activado en [configuración de DetailCraft](topic:settings), y las copias de las mismas piezas reciben las mismas marcas. Los miembros de concreto se repiten con todo lo que llevan. Un modelo guarda como máximo 50 ménsulas y 50 extremos rebajados: si las copias pasan de ahí, no se hace ninguna.
