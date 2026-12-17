---
title: Guardar los ajustes de una conexión como plantilla
summary: Guarde los números y opciones de una conexión con un nombre, póngalos en una unión o en muchas a la vez y lleve las plantillas en un archivo.
keywords: plantilla, plantilla de conexión, preajuste, guardar ajustes, reutilizar, placa de extremo, rigidizadores, varias uniones, archivo
from: 1a9a78a0
---

Una plantilla son los ajustes de una conexión guardados con un nombre. Úsela para dar a muchas uniones del mismo tipo la misma placa, pernos, soldaduras y rigidizadores de columna.

## Guardar una

1. Seleccione una conexión. El bloque **Plantillas** está en el panel Detalles.
2. Escriba un nombre, elija dónde guardarla y seleccione {{ui:Guardar como plantilla}}.
   - **Este proyecto** la guarda en el archivo del proyecto; guardarla y quitarla se puede deshacer.
   - **Mi lista en esta computadora** la guarda en este navegador para todos los proyectos.
3. Una plantilla del mismo tipo y nombre se reemplaza.

## Usar una

Elígala en **Usar una plantilla** y seleccione el botón. Para cambiar varias uniones en un solo paso, selecciónelas todas (deben ser del mismo tipo de conexión); el bloque que aparece para la selección pone la plantilla en todas, y un {{key:Ctrl}}+{{key:Z}} lo revierte.

Una plantilla nunca cambia el tipo de una conexión: una plantilla de placas de extremo no se ofrece en una placa base. En cada unión los números se ajustan a los miembros que hay allí. Un número que no encaja, por ejemplo una placa más ancha que el patín de la columna, se cambia al número más cercano que sí encaja y se lista bajo el bloque con el valor anterior y el nuevo. Si ningún valor encaja, esa unión se omite y se nombra.

## Llevarlas en un archivo

{{ui:Guardar plantillas en un archivo}} escribe la lista del proyecto y su propia lista en un archivo `.json` con un número de versión. {{ui:Cargar plantillas desde un archivo}} agrega sus plantillas al proyecto, para que un proyecto nuevo pueda empezar con ellas.

## Límites

El ajuste cubre las placas de extremo (ancho de placa, gramil de pernos, rigidizadores de columna). Los demás tipos de conexión toman los números tal como están. Las fuerzas escritas para la revisión EN no se guardan en una plantilla. Los rigidizadores de columna no se revisan por resistencia.

Siguiente: [Conectar vigas a columnas con placas de extremo](topic:end-plates).
