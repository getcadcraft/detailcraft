---
title: Ajustes de DetailCraft
summary: Empiece nuevas piezas como perfiles estadounidenses o europeos, defina cuánto se desplaza una copia con Duplicar, elija si las copias llevan sus uniones, y muestre u oculte los tornillos en la vista 3D.
keywords: ajustes, preferencias, tamaño de hoja, tamaño de papel, tamaño personalizado, vertical, cajetín, planos, opciones, acero, aisc, en, europeo, perfiles estadounidenses, perfil predeterminado, calidad, s355, a992, desplazamiento de duplicado, desplazamiento al pegar, copiar uniones, tornillos, barras de anclaje, ocultar tornillos, restablecer, archivos nc, marca de pieza, trazado, buscar ajustes, encontrar un ajuste
from: 78049982
---

Abra {{ui:Ajustes}} con el engranaje de la barra de la aplicación o con {{key:Mod+,}}. La primera pestaña, {{ui:DetailCraft}}, contiene los ajustes propios de esta aplicación; {{ui:General}} contiene los que comparten todas las aplicaciones de CadCraft (tema, barra de herramientas, paneles). Los ajustes de DetailCraft solo existen en la aplicación: los cambia aquí, surten efecto de inmediato y este navegador los recuerda. No se guardan en su archivo de modelo.

## Piezas nuevas

Qué perfiles y calidades usan al principio las herramientas de colocación:

| Herramienta | Perfiles US (AISC), A992 | Perfiles europeos (EN), S355 |
|---|---|---|
| {{ui:Viga}} | W16x26, A992 | IPE300, S355 |
| {{ui:Pilar}} | W12x50, A992 | HEB200, S355 |
| {{ui:Diagonal}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Placa}} | A36 | S355 |

Los perfiles US (AISC) son el punto de partida. La opción europea usa un HEA160 para las diagonales porque el catálogo EN de DetailCraft aún no tiene perfiles huecos ([Catálogo de perfiles](topic:profile-catalog)). Aún puede elegir cualquier perfil y calidad para la siguiente pieza en el panel {{ui:Propiedades}} mientras una herramienta de colocación está activa. Las piezas que ya están en el modelo conservan su propio perfil y calidad.

## Duplicar y pegar

- **Desplazamiento (mm)**: x, y y z. {{ui:Duplicar}} ({{key:Mod+D}}) coloca la copia a esta distancia del original, y el formulario {{ui:Pegar por desplazamiento (mm, desde el original)}} empieza con él. Empieza en 6000, 0, 0: un vano de 6 m a lo largo de los ejes numerados. Ajústelo a la separación de sus vanos, o a una altura de nivel en z para copiar una planta hacia arriba.
- **Copiar chapas de testa y placas de base con sus elementos** (activado al inicio): una unión llega con una copia solo cuando se copian todas las piezas que une. Desactívelo para copiar piezas y zapatas sin sus uniones, por ejemplo para probar otra unión en la copia.

Véase [Copiar, pegar y duplicar](topic:copy-paste).

## Vista 3D

**Mostrar tornillos y barras de anclaje** (activado al inicio). Desactívelo para ocultarlos en la vista y ver los taladros y placas de una unión congestionada. Los tornillos ocultos no se pueden pulsar; pulse la placa para seleccionar la unión. La lista de materiales, los planos y todas las exportaciones siguen incluyendo todos los tornillos y barras.

Visto de cerca, un tornillo tiene su cabeza hexagonal, su arandela y su tuerca, con medidas según su diámetro, y una barra de anclaje tiene su arandela y su tuerca sobre la placa base. Sirven para ver cuánto sitio deja una unión; no están en las listas, que cuentan los tornillos como antes. De lejos, y en un modelo con más de 25.000 tornillos, los tornillos son cilindros simples para que la vista se mueva tan rápido como siempre.

## Indicador de esquina

Lo que aparece en la esquina de la vista 3D: **Cubo de vista** (el inicial, arriba a la derecha: pulse una cara, arista o vértice para mirar desde allí, arrástrelo para orbitar, arrastre su anillo de brújula para girar el modelo), **Icono de ejes** (un pequeño marcador X, Y, Z abajo a la izquierda que gira con la vista: X rojo, Y verde, Z azul) o **Ninguno**. Solo en {{ui:3D}}; {{ui:Planta}} y {{ui:Alzado}} no muestran ninguno. Véase [El cubo de vista](topic:view-cube).

## Restablecer

{{ui:Restablecer ajustes de DetailCraft}} al pie del cuadro devuelve estos ajustes a su valor inicial (perfiles US, desplazamiento 6000, 0, 0, uniones copiadas, tornillos visibles), junto con los de {{ui:General}}.

## Planos

**Tamaño de hoja**: la hoja en la que se hacen los planos y los planos de taller: A4, A3 (el inicial), A2, A1, A0, ANSI B, ANSI C, ANSI D o ANSI E, apaisada, y desde A3 y ANSI C hacia arriba también vertical. Las ventanas de {{ui:Planos}} y de plano de taller tienen la misma lista. Véase [Planos de conjunto y de disposición general](topic:drawings).

**Tamaño personalizado (mm)**: escriba un ancho y una altura, o elija {{ui:Tamaño personalizado (las casillas de abajo)}} en la lista, y los planos van en esa hoja. Puede medir de 297 a 2000 mm de ancho y de 210 a 2000 mm de alto: en una hoja más estrecha no caben las notas y las tablas de los planos, por eso A4 y ANSI B tampoco se ofrecen en vertical. En una hoja vertical o alta las vistas se colocan como en una apaisada, a la escala que permite su anchura; el resto de la altura queda libre. En una larga y baja es el ancho lo que queda libre.

**Cajetín**: en la esquina inferior derecha (el inicial), o a lo largo del lado derecho con el proyecto, el estado, las revisiones y casillas para firmar. Véase [Planos de conjunto y de disposición general](topic:drawings#put-the-title-block-down-the-side).

## Armadura

- **Nombres de barra ASTM**: de #3 a #11, o los métricos blandos de #10 a #36 para las mismas barras.
- **Códigos de forma de la tabla de doblado**: S, L, U de DetailCraft; tipos de ACI 315; o códigos de forma de BS 8666. Véase [Referencia de armadura](topic:rebar-reference).

## Marcado en los archivos NC

**Escribir la marca de pieza y los contornos de las placas soldadas** (desactivado al inicio): cada archivo NC lleva además su marca de pieza y, en un perfil en I, dónde va cada placa soldada a él, para una máquina que los trace o imprima. Consulte [Enviar archivos NC al taller](topic:nc-export#markings-for-the-machine).

## Orden de los comandos {#order-of-the-commands}

Dónde está cada comando en la barra de herramientas, en las cintas y en las pestañas de informes. Los comandos, sus teclas y las palabras que escribe son los mismos en los dos órdenes, y su modelo, su selección y la herramienta en uso se quedan como están.

- {{ui:Clásico}} (el inicial, y el que queda al restablecer los ajustes): el orden que DetailCraft siempre ha tenido.
- {{ui:Por flujo de trabajo}}: el orden del trabajo. La barra va de {{ui:Archivo}} y {{ui:Colocar}} a {{ui:Conectar}}, {{ui:Editar}} y {{ui:Salida}}, con los pilares antes que las vigas y los planos antes que las exportaciones. {{ui:Cinta de acero}} abre con una pestaña {{ui:Inicio}} que tiene juntas las herramientas más usadas para modelar, detallar, modificar y hacer planos; el resto de cada grupo está en su flecha. Las pestañas de informes van del modelo a las uniones, el hormigón, las comprobaciones y las listas.

Lo que usted ordenó se queda como lo hizo, en los dos órdenes:

- Los grupos y las filas de una barra de herramientas que usted ordenó. Solo sus menús {{ui:Más}} siguen el orden. Para verla toda en el orden que elige aquí, elija {{ui:Restablecer la barra de herramientas}} en el menú de su botón derecho.
- Las pestañas, los grupos y las herramientas en la cinta de una disposición, una vez que ha cambiado esa cinta. Para verla en el orden que elige aquí, haga clic derecho en una de sus herramientas y elija {{ui:Restablecer este bloque}}; sus cambios en esa cinta se pierden.
- Un estilo de menú propio con sus propias pestañas de cinta. Uno que solo cambia teclas o el ratón sigue el orden, porque muestra las pestañas del estilo del que partió.

## Arrastre para seleccionar

**Rectángulo** (como antes) o **Lazo**: una línea a mano alzada, con {{key:Space}} para cambiar entre dentro, tocar y valla mientras arrastra. Véase [Seleccionar con una ventana](topic:select-and-change#select-with-a-window).

## Buscar en los ajustes

Escriba en la casilla **Buscar ajustes** en la parte superior de {{ui:Ajustes}} (o pulse {{key:Ctrl+F}} mientras Ajustes está abierto) para encontrar un ajuste sin saber en qué pestaña o sección está. La búsqueda mira el nombre del ajuste, su texto de ayuda y el nombre de la sección en la que está, en las dos pestañas. Cada palabra que escribe estrecha la lista; una sección cuyo propio nombre coincide muestra todo lo que contiene. Mientras busca, la lista de secciones se aparta y cada coincidencia se muestra una tras otra, con las partes plegadas que contienen una coincidencia abiertas. Si nada coincide, Ajustes dice "Ningún ajuste coincide". Pulse {{key:Esc}} para vaciar la casilla (púlselo otra vez para cerrar Ajustes), o elija una pestaña para volver a la vista normal.
