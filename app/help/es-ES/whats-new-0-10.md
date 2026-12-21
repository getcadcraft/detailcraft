---
title: Novedades de la versión 0.10 (anterior)
summary: Los modelos reales se abren porque la comprobación de constructibilidad ya no recorre todo el modelo al abrir, comprobaciones de interferencias entre disciplinas con BimCraft y un historial de cambios de planos para la fase de licitación y construcción.
section: start
order: 8
keywords: novedades 0.10, versión anterior, whats new, 0.10, notas de versión, changelog, cambios, versión, funciones nuevas, modelos grandes, abrir, constructibilidad, comprobación de constructibilidad, congelación, interferencias, comprobación de interferencias, disciplinas, lod 350, interfaces, bimcraft, historial de cambios de planos, emisiones, revisiones, licitación, fase de construcción, ejemplo, normativa, diseños pro, recorrido
from: 376411cf
---

Esto es lo que cambió en DetailCraft 0.10 respecto a 0.9. Es una versión pequeña para esta aplicación: los modelos reales se abren, y las comprobaciones de interferencias y un historial de cambios de planos funcionan con BimCraft.

## Nuevo

- **Los modelos reales se abren.** La comprobación de constructibilidad ya no se ejecuta sobre todo el modelo al abrir y después de cada edición, así que una rejilla de 2.820 elementos que nunca terminaba de abrir ahora se abre. Véase [Comprobaciones de constructibilidad](topic:constructability).
- **Comprobaciones de interferencias entre disciplinas** (interfaces LOD 350) con BimCraft. Véase [Comprobar interferencias](topic:clash-check).
- **Un historial de cambios de planos** para la fase de licitación y construcción. Véase [Emisiones, revisiones y el historial de cambios de los planos](topic:issues-and-revisions).

## Corregido

- Abrir un ejemplo lanzaba «Cannot set property bytes of #<ChunkHistory> which has only a getter».
- Los archivos de idioma del complemento de Normativa se habían desactualizado, y un paquete sin reglas no se podía marcar.

## En todas las aplicaciones

- **Acoplar grupos de herramientas.** En un diseño con cinta, filas de herramientas o caja de herramientas, un grupo de herramientas se puede acoplar como paleta junto al modelo. Véase [Acoplar un grupo de herramientas](common:dock-tool-groups).
- **Cuatro diseños Pro** (Ribbon, Workbench, Review, Studio) en un aspecto Pro opcional, en {{ui:Ajustes}} › {{ui:Global}} › {{ui:Diseño}}.
- **Las sugerencias del recorrido** tienen un botón {{ui:Siguiente}}; la X cierra el recorrido.

## Dicho claramente

- Los tiempos de apertura se midieron en un servidor ocupado, así que aquí no se da ninguna cifra. El arreglo de apertura de ejemplos no se volvió a ejecutar en la página real.
- El módulo de reglas de interferencias solo se prueba en Node en DetailCraft.
- Acoplar grupos de herramientas no se ha probado en dos monitores.
- Las herramientas nuevas se comprobaron con pruebas automatizadas en un navegador, todavía no por una persona en un proyecto real.
- Los idiomas distintos del inglés son borradores automáticos, y algunas palabras nuevas de 0.10 siguen solo en inglés.

Para la versión anterior a esta, véase [Novedades de la versión 0.9](topic:whats-new-0-9).
