---
title: Novedades de la versión 0.14
summary: Armaduras colocadas según una regla, mallas soldadas, plantillas de conexión, rigidizadores de pilar, solapes escalonados, scripting en Lua y lo último del laboratorio: la pestaña Montaje en 3D, chapas de testa en uniones sesgadas, listas de soldaduras y archivos recientes en mosaico.
section: start
order: 5
keywords: novedades, whats new, 0.14, 0.14.2, notas de versión, changelog, cambios, versión, funciones nuevas, malla soldada, plantillas de conexión, rigidizadores, solapes, solapes escalonados, separación de barras, montaje, grúas, vista 3D, chapas de testa, soldaduras, lista de soldaduras, lua, scripting, archivos recientes
from: 194093ce
---

Esto es lo que cambió en DetailCraft 0.14 respecto a 0.13 y, después, lo nuevo que hay en el laboratorio desde entonces. Notas anteriores: Novedades de la versión 0.12.1 (anterior).

## Nuevo en 0.14

- **Malla soldada.** Las losas y los muros admiten paneles de malla soldada colocados en el recubrimiento, con solapes y cortados en bordes y huecos, con lista de paneles.
- **Barras colocadas según una regla.** Un número fijo, una separación máxima, un número a una separación o una luz libre mínima, con el resultado a la vista.
- **Solapes.** Escalone los solapes en barras largas (cada dos barras, el solape va más allá) o colóquelos donde escriba, deje zonas sin solapes y elija cómo se dibujan las barras solapadas.
- **Rigidizadores de pilar.** Una chapa de testa puede añadir rigidizadores en el pilar alineados con las alas de la viga.
- **Plantillas de conexión.** Guarde los ajustes de cualquier conexión como una plantilla con nombre y póngala en una junta o en muchas.
- **Análisis de pórticos.** Escriba una fuerza total y repártala entre varios elementos, por longitud o por igual.
- **Trabajo en vivo en 3D.** Cada otra persona aparece como una pequeña cámara con su nombre en el lugar desde el que mira; haga clic en ella para seguirla.
- **Scripting.** Una opción de lenguaje pone Lua 5.4 junto a Python en el panel de scripting.
- **Paneles de complementos.** El panel de un complemento a la derecha aparece ahora en los diseños de cinta y explorador de proyectos.

## Nuevo en el laboratorio desde 0.14

- **La pestaña Montaje en 3D.** La vista 3D dibuja las grúas de la pestaña (el mástil hasta el gancho más alto, el anillo del radio de trabajo, el centro y el nombre), y Reproducir en la vista 3D ejecuta la película de montaje en la propia vista.
- **Chapas de testa en uniones sesgadas.** Una chapa de testa se coloca ahora en una unión que no está a escuadra con el pilar, como las esquinas de vigas de anillo de una planta poligonal: la placa se apoya en la cara del pilar y el extremo de la viga se corta en su plano. Las cartelas de cortante hacen lo mismo.
- **Vigas.** Barras principales colocadas según una regla, y solapes arrastrados a lo largo de su barra en la vista.
- **Soldaduras.** Clase de ejecución y tratamiento, una lista de soldaduras para exportar y soldaduras puntuales leídas de un archivo CSV.
- **Pantallas de inicio.** Los archivos recientes se muestran como mosaicos con una pequeña imagen de cada archivo.
- **Pestaña Problemas.** Ahora dice "Sin problemas de construcción" y remite al panel Problemas para otras comprobaciones, como el montaje.
- **Añadir una grúa.** Las etiquetas del formulario se alinean con sus casillas a cualquier ancho de panel.
