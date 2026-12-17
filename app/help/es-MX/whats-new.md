---
title: Novedades de la versión 0.14
summary: Refuerzo colocado según una regla, malla soldada, plantillas de conexión, rigidizadores de columna, traslapes escalonados, scripting en Lua y lo más nuevo del laboratorio: la pestaña Montaje en 3D, placas de extremo en uniones sesgadas, listas de soldaduras y archivos recientes en mosaico.
section: start
order: 5
keywords: novedades, whats new, 0.14, 0.14.2, notas de versión, changelog, cambios, versión, funciones nuevas, malla soldada, plantillas de conexión, rigidizadores, traslapes, traslapes escalonados, separación de varillas, montaje, grúas, vista 3D, placas de extremo, soldaduras, lista de soldaduras, lua, scripting, archivos recientes
from: 194093ce
---

Esto es lo que cambió en DetailCraft 0.14 respecto a 0.13 y, después, lo nuevo que hay en el laboratorio desde entonces. Notas anteriores: Novedades de la versión 0.12.1 (anterior).

## Nuevo en 0.14

- **Malla soldada.** Las losas y los muros admiten hojas de malla soldada colocadas en el recubrimiento, con traslapes y cortadas en bordes y huecos, con lista de hojas.
- **Varillas colocadas según una regla.** Un número fijo, una separación máxima, un número a una separación o una luz libre mínima, con el resultado a la vista.
- **Traslapes.** Escalone los traslapes en varillas largas (cada dos varillas, el traslape va más adelante) o colóquelos donde escriba, deje zonas sin traslapes y elija cómo se dibujan las varillas traslapadas.
- **Rigidizadores de columna.** Una placa de extremo puede agregar rigidizadores en la columna alineados con los patines de la viga.
- **Plantillas de conexión.** Guarde los ajustes de cualquier conexión como una plantilla con nombre y póngala en una unión o en muchas.
- **Análisis de marcos.** Escriba una fuerza total y repártala entre varios miembros, por longitud o por igual.
- **Trabajo en vivo en 3D.** Cada otra persona aparece como una pequeña cámara con su nombre en el lugar desde el que mira; haga clic en ella para seguirla.
- **Scripting.** Una opción de lenguaje pone Lua 5.4 junto a Python en el panel de scripting.
- **Paneles de complementos.** El panel de un complemento a la derecha aparece ahora en los diseños de cinta y explorador de proyectos.

## Nuevo en el laboratorio desde 0.14

- **La pestaña Montaje en 3D.** La vista 3D dibuja las grúas de la pestaña (el mástil hasta el gancho más alto, el anillo del radio de trabajo, el centro y el nombre), y Reproducir en la vista 3D ejecuta la película de montaje en la propia vista.
- **Placas de extremo en uniones sesgadas.** Una placa de extremo se coloca ahora en una unión que no está a escuadra con la columna, como las esquinas de vigas de anillo de una planta poligonal: la placa se apoya en la cara de la columna y el extremo de la viga se corta en su plano. Las placas de cortante hacen lo mismo.
- **Vigas.** Varillas principales colocadas según una regla, y traslapes arrastrados a lo largo de su varilla en la vista.
- **Soldaduras.** Clase de ejecución y tratamiento, una lista de soldaduras para exportar y soldaduras de punto leídas de un archivo CSV.
- **Pantallas de inicio.** Los archivos recientes se muestran como mosaicos con una pequeña imagen de cada archivo.
- **Pestaña Problemas.** Ahora dice "Sin problemas de construcción" y remite al panel Problemas para otras revisiones, como el montaje.
- **Agregar una grúa.** Las etiquetas del formulario se alinean con sus casillas a cualquier ancho de panel.
