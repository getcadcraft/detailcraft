---
title: Novedades de la versión 0.11 (anterior)
summary: Revisiones de interferencias y ediciones más rápidas en modelos de acero grandes, detallado de concreto armado para vigas, columnas, losas y muros, un generador de escaleras de acero y una exportación para máquinas Zeman.
section: start
order: 7
keywords: novedades 0.11, versión anterior, whats new, 0.11, notas de versión, changelog, cambios, versión, funciones nuevas, revisión de interferencias, más rápido, modelos grandes, edición, concreto armado, varillas, vigas, columnas, losas, muros, refuerzo en ifc, planos de taller, tabla de doblado, escalera de acero, zancas, peldaños, descansillos, pasamanos, lista de corte, zeman, archivos nc, xml, revisiones de cimentación, marcadores, cortante en zapata, en vivo, acoplar, estilo de interfaz, iconos, tema
from: 12a15229
---

Esto es lo que cambió en DetailCraft en CadCraft Studio 0.11 respecto a 0.10. Lo principal son revisiones más rápidas en modelos grandes, detallado de concreto armado y un generador de escaleras de acero.

## Nuevo

### Modelos grandes, más rápido

- **Revisión de interferencias y ediciones.** Una revisión de interferencias en 28,500 miembros tarda 309 ms en lugar de 7,261 ms, con las mismas interferencias, y una edición 506 ms en lugar de 1,112 ms (medido fuera de la aplicación, que abre hasta 20,000 miembros). En la aplicación, una edición llega al siguiente cuadro en 401 ms en lugar de 573 ms. Véase [Revisar interferencias](topic:clash-check).

### Concreto y acero

- **Detallado de concreto armado** para vigas, columnas, losas y muros, con el refuerzo leído de IFC y planos de taller actualizados. Véase [Detallar vigas, columnas, losas y muros de concreto armado](topic:reinforced-concrete).
- **Generador de escaleras de acero.** Zancas, peldaños, descansillos y pasamanos a partir de una subida y una huella, con planos de taller y lista de corte. Véase [Generador de escaleras de acero](topic:steel-stair).

### Salida al taller

- **Exportación para máquinas Zeman.** El complemento de exportación Zeman (apagado hasta que lo agregue) escribe los archivos NC más el archivo XML que lee una máquina de soldadura y ensamblaje Zeman; elíjalo en {{ui:Archivos NC}}. Revise la primera exportación en la máquina antes de producir. Véase [Enviar archivos NC al taller](topic:nc-export).

## Corregido

- ProFit3D rechazaba el XML de Zeman: la línea 2 debe ser el comentario «File written … by Zeman Export Tool».
- Las revisiones de cimentación mostraban {placeholders} cuando faltaba un valor o se omitía una revisión, y un cortante Vy en la zapata desplazaba la presión del terreno en la dirección equivocada. Véase [Revisiones de cimentación](topic:foundation-checks).
- Studio Live: las ventanas de DetailCraft en una sesión terminan otra vez en el mismo modelo.

## En todas las aplicaciones

- **Un solo gestor de acoplamiento.** Un conjunto de cinta se convierte en paleta y al revés, y cualquier grupo de herramientas se acopla a un borde del modelo, en pestañas, flota o toma su propia ventana. Véase [Acoplar un grupo de herramientas junto al plano y recuperar sus ventanas](common:dock-tool-groups).
- **Organizar arrastrando** y guardarlo como su propio diseño, y cada aplicación conserva el suyo. Véase [Organice su propio diseño y guarde sus configuraciones](common:layout-own).
- **Estilo de interfaz** es el único nombre en {{ui:Configuración}} para la elección de disposición. Véase [Elija un estilo de interfaz](common:interface-styles).
- **La línea de comandos** puede estar en la franja de estado, flotar, tomar su propia ventana u ocultarse.
- **Un solo juego de iconos** en todos los diseños, y botones de **sol y luna** para el tema claro y oscuro. Véase [Un solo juego de iconos en todos los diseños](common:icons-one-set) y [Claro y oscuro: el sol y la luna](common:theme-light-dark).
- Un menú o una ventana emergente ya no se sale de un borde de su panel o de la ventana.

## Dicho claramente

- Las cifras de interferencias de 28,500 miembros se midieron fuera de la aplicación, que abre hasta 20,000 miembros.
- Las herramientas nuevas se revisaron con pruebas automatizadas en un navegador, todavía no por una persona en un proyecto real.
- Los idiomas distintos del inglés son borradores automáticos, y algunas palabras nuevas de 0.11 siguen solo en inglés.

Para la versión anterior a esta, véase [Novedades de la versión 0.10](topic:whats-new-0-10).
