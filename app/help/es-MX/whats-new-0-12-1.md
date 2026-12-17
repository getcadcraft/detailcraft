---
title: Novedades de la versión 0.12.1 (anterior)
summary: Una versión parche de 0.12: una visita guiada, menús que permanecen en pantalla, una mirilla de pantalla completa, barras de herramientas desprendibles, el diseño PRO-cad1 terminado con una cinta compacta, un primer pintado más rápido y nueva Configuración.
section: start
order: 7
keywords: novedades, whats new, 0.12.1, parche, notas de versión, changelog, cambios, versión, funciones nuevas, visita guiada, recorrido, tarjeta de inicio, menús, mirilla, barras de herramientas desprendibles, pro-cad1, cinta, cinta compacta, configuración, ayuda contextual, unidades, complementos, panel de problemas, lápiz, estilete
from: e756ca38
---

Esto es lo que cambió en DetailCraft 0.12.1, una versión parche de 0.12. Activa un conjunto de funciones de interfaz que estaban terminadas pero hasta ahora solo se ejecutaban en nuestras compilaciones de prueba. Todo lo de 0.12 sigue ahí: véase Novedades de la versión 0.12 (anterior).

## Corregido

- **Hacer la visita.** El botón Hacer la visita de la tarjeta de inicio no hacía nada. Ahora abre la visita guiada.
- **Complementos.** DetailCraft decía a los complementos que ofrecía la API de complementos 1.4, así que se rechazaban los complementos que piden 1.5. Ahora ofrece 1.5.

## Moverse por la aplicación

- **Una visita guiada.** «Soy nuevo…» lo guía por la aplicación en su primera sesión, desde la tarjeta de inicio.
- **Menús que permanecen en pantalla.** Los menús y paneles emergentes vuelven a entrar en la ventana en lugar de salirse por un borde. Cuando las barras de herramientas dejan poco espacio al plano en una ventana baja o ampliada, la aplicación ofrece ajustar el diseño (una fila de herramientas, una cinta plegada y después solo iconos). Nada cambia sin su Sí.
- **Barras de herramientas desprendibles.** En el diseño clásico, el «…» de una barra de herramientas la saca a su propia ventana.
- **Una mirilla de pantalla completa**, con su propio interruptor en Configuración.
- **Escribir en cualquier sitio.** En los diseños con línea de comandos acoplada (Duncan, Rhino), empiece a escribir con el puntero sobre el plano y las letras van a la línea de comandos, con los comandos coincidentes listados encima.
- **Ayudas contextuales en dos fases:** primero el nombre y el atajo de la herramienta, y un momento después una línea de descripción.
- **Unidades al importar.** Un archivo sin unidades definidas pregunta por sus unidades una vez, y la respuesta se guarda para ese archivo.

## El diseño PRO-cad1 terminado

- Campos escritos, fuentes y marcas de cerrar, fijar y menú más pequeños en los paneles; un solo zoom, una sola sangría y un solo tamaño de texto para paneles y menús.
- El indicador de un panel pliega solo su propia sección, y lo que dejó abierto sigue abierto la próxima vez.
- La cinta recibe botones de desplazamiento ‹ › cuando sus herramientas se salen del borde, una marca de cerrar de grupo que aparece al señalar el grupo y etiquetas más cortas. Con Configuración › Botones de la barra de herramientas › Solo iconos, toda la cinta se vuelve compacta.
- Menús, ventanas emergentes y diálogos tienen sombras.
- Elija un diseño solo para esta aplicación o para todas las aplicaciones. Las filas de la barra de herramientas (Ajustar, 1 fila, Automático) funcionan dentro de las filas de herramientas de un diseño.
- La ventana pinta más rápido al arrancar: el marco del diseño se dibuja con los primeros bytes de la página y la barra de la aplicación permanece visible mientras carga el diseño.

## Configuración

- Las secciones están en un orden nuevo: primero Interfaz, después Idioma y unidades, Entrada, Otros; Dispositivos de entrada está bajo Entrada.
- Especificaciones de hardware muestra el informe exacto que enviaría la aplicación antes de compartirlo.
- El cubo de vista se coloca arriba o abajo, igual en todas las aplicaciones.
- Una sola lista de todos los «No mostrar esto de nuevo» y «No volver a preguntar», cada uno con Mostrar de nuevo.

## Complementos y más

- Los complementos de su cuenta se cargan en todas las aplicaciones cuando inició sesión, y un complemento ya no puede iniciarse dos veces tras recargar.
- Un complemento que abre su propia pantalla limpia la tarjeta de inicio.
- Una nueva versión del panel Problemas, un manejador común de lápiz y estilete, Acerca de › Informar de un problema que puede agregar los pasos que dio, el juego de iconos en todos los botones e iconos más grandes en la pestaña del navegador.

## En la compilación de laboratorio 0.14

- DetailCraft: agregar rigidizadores de columna alineados con los patines de la viga en una placa de extremo, y guardar los ajustes de una conexión como una plantilla con nombre para ponerla en muchas uniones.
- DetailCraft: escalonar los traslapes en varillas largas o colocarlos donde elija, mantener zonas sin traslapes y elegir cómo se dibujan las varillas traslapadas.
- Todas las aplicaciones: Esc detiene el trabajo lento, igual que el botón Detener de la tarjeta de trabajo.
