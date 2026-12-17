---
title: Guardar los ajustes de una conexión como plantilla
summary: Guarde los números y las opciones de una conexión con un nombre, póngalos en una junta o en muchas a la vez y lleve las plantillas en un archivo.
keywords: plantilla, plantilla de conexión, preajuste, guardar ajustes, reutilizar, chapa de testa, rigidizadores, varias juntas, archivo
from: 1a9a78a0
---

Una plantilla es los ajustes de una conexión guardados con un nombre. Úsela para dar a muchas juntas del mismo tipo la misma placa, tornillos, soldaduras y rigidizadores de pilar.

## Guardar una

1. Seleccione una conexión. El bloque **Plantillas** está en el panel Detalles.
2. Escriba un nombre, elija dónde guardarla y seleccione {{ui:Guardar como plantilla}}.
   - **Este proyecto** la guarda en el archivo del proyecto; guardarla y quitarla se puede deshacer.
   - **Mi lista en este equipo** la guarda en este navegador para todos los proyectos.
3. Una plantilla del mismo tipo y nombre se sustituye.

## Usar una

Elígala en **Usar una plantilla** y seleccione el botón. Para cambiar varias juntas en un solo paso, selecciónelas todas (deben ser del mismo tipo de conexión); el bloque que aparece para la selección pone la plantilla en todas, y un {{key:Ctrl}}+{{key:Z}} lo revierte.

Una plantilla nunca cambia el tipo de una conexión: una plantilla de chapas de testa no se ofrece en una placa base. En cada junta los números se ajustan a los elementos que hay allí. Un número que no encaja, por ejemplo una placa más ancha que el ala del pilar, se cambia al número más cercano que sí encaja y se lista bajo el bloque con el valor antiguo y el nuevo. Si ningún valor encaja, esa junta se omite y se nombra.

## Llevarlas en un archivo

{{ui:Guardar plantillas en un archivo}} escribe la lista del proyecto y su propia lista en un archivo `.json` con un número de versión. {{ui:Cargar plantillas desde un archivo}} añade sus plantillas al proyecto, para que un proyecto nuevo pueda empezar con ellas.

## Límites

El ajuste cubre las chapas de testa (ancho de placa, gramil de tornillos, rigidizadores de pilar). Los demás tipos de conexión toman los números tal como están. Los esfuerzos escritos para la comprobación EN no se guardan en una plantilla. Los rigidizadores de pilar no se comprueban a resistencia.

Siguiente: [Unir vigas a pilares con chapas de testa](topic:end-plates).
