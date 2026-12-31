---
title: Añadir taladros y cortes
summary: Escriba taladros en almas, alas y placas, y corte las alas en el extremo de una viga, medidos desde el extremo de corte de la pieza.
keywords: taladro, taladros, taladro de tornillo, corte, cortes, recorte, muesca, cortar, perforar, punzonar, taladro en alma, taladro en ala
from: 45cae2dc
---

Los taladros y los cortes se escriben por posición. Pertenecen a la barra y se mueven con ella.

Los taladros hechos por las uniones (placas de testa, placas de base) se añaden automáticamente; no los escribe usted. Aparecen como "… taladros de uniones (edite la unión)".

## Desde dónde se miden las posiciones

- **x** corre a lo largo de la pieza desde su **inicio de corte**: el extremo de inicio después de cualquier unión que lo haya recortado. Así, x = 0 es el extremo real del acero, no el punto de la rejilla.
- **y** se mide a través de la cara desde el centro de la sección:
   - en el **alma**: hacia arriba (positivo) o hacia abajo desde la mitad del canto;
   - en un **ala** o una **placa**: a lo ancho, desde la línea central.
- El inicio de la barra es el primer punto en el que hizo clic al colocarla. Las filas {{ui:Extremos (x, y, z mm)}} muestran cuál es cada extremo.

## Añadir un taladro

1. Seleccione la barra.
2. En el cuadro {{ui:Taladros}} del panel {{ui:Propiedades}}, elija la {{ui:Cara}}: {{ui:Alma}}, {{ui:Ala superior}} o {{ui:Ala inferior}} (para perfil en I, en U o tubo rectangular), o {{ui:Cara de la placa}} (para una placa).
3. Escriba {{ui:x a lo largo (mm)}}, {{ui:y transversal (mm)}} y {{ui:Diámetro (mm)}}. El formulario empieza con x 100, y 0, diámetro 22.
4. Elija {{ui:Añadir taladro}}.

La barra de estado indica "Taladro añadido. x se mide desde el inicio de corte; y desde el centro de la sección (alma: hacia arriba, ala/placa: a lo ancho)." El taladro aparece en la lista, y en la vista como un tapón oscuro a través de la cara.

Para eliminar un taladro, elija la × junto a él en la lista.

Los ángulos y los tubos redondos todavía no admiten taladros: su cuadro {{ui:Taladros}} lo indica.

:::note
En la vista 3D los taladros se dibujan como tapones oscuros, no como cortes en el acero. Son taladros reales en los archivos NC, en los planos de taller y en la exportación IFC.
:::

## Taladros y cortes que no están sobre el acero

Un taladro debe quedar entero sobre la cara que perfora: dentro de los extremos, dentro del canto del alma o del ancho del ala o de la placa, y libre de cualquier recorte o hueco. Un corte debe dejar acero: tiene menos profundidad que el canto de la pieza y menos longitud que la pieza, contando un corte situado enfrente o en el otro extremo.

- {{ui:Añadir taladro}} añade un taladro que se sale y lo dice; quítelo con su × o cambie el perfil. Un diámetro de más de 200 mm no añade nada.
- {{ui:Añadir corte}} no añade un corte demasiado profundo o demasiado largo, y dice el límite.
- La pestaña {{ui:Problemas}} nombra la pieza: "un taladro queda fuera del extremo de la pieza" cuando el centro del taladro pasa de un extremo, y si no "un taladro no está entero sobre el acero" o "un corte no cabe". Esto incluye un perfil cambiado bajo un taladro o un corte.
- Hasta que se corrija un taladro o un corte de la propia barra, escrito por usted o leído de un archivo IFC, la pieza no tiene plano de taller, archivo NC ni archivo de corte DXF. Los planos de conjunto no dibujan ese taladro o corte y lo dicen en una nota.
- Un taladro o un corte que hace una unión o una escalera también aparece en la lista, pero la pieza se sigue dibujando y sus archivos se siguen escribiendo, con el taladro donde lo pone la unión. Ocurre en una viga con pendiente: su extremo se corta a escuadra con la pendiente, y los tornillos de una cartela de cortante pueden quedar sobre el corte. Corríjalo antes de enviar el plano al taller: en una [cartela de cortante](topic:shear-tabs), aumente {{ui:Línea de tornillos desde la cara del pilar}} y {{ui:Ancho de la placa}} en la misma medida.

## Añadir un corte

Los cortes son para perfiles en I, perfiles en U y tubos rectangulares: recortan el ala superior o inferior (y esa profundidad de alma) en un extremo, para que la barra libre a otra. En un tubo el corte se lleva su pared superior o inferior y esa profundidad de las dos paredes laterales. Los angulares y los tubos redondos no llevan corte.

1. Seleccione un perfil en I, un perfil en U o un tubo rectangular.
2. En el cuadro {{ui:Cortes}}, elija {{ui:Final}} ({{ui:Inicio}} o {{ui:Final}}) y {{ui:Lado}} ({{ui:Superior}} o {{ui:Inferior}}).
3. Escriba {{ui:Longitud (mm)}} (a lo largo de la viga desde ese extremo) y {{ui:Profundidad (mm)}} (hacia abajo desde arriba, o hacia arriba desde abajo). El formulario empieza con 100 x 40.
4. Escriba {{ui:Radio de la esquina interior (mm)}}: el radio que el taller corta en la esquina interior del corte, para que no quede una entalla viva. El formulario empieza con 13 (½ in); 0 deja la esquina a escuadra. Puede llegar a 50 mm, y no más que la longitud o la profundidad del corte.
5. Elija {{ui:Añadir corte}}.

La vista muestra el corte recortado en el acero. La lista dice, por ejemplo, "Superior en el inicio: 100 x 40, R13". Elimínelo con su ×.

El radio se dibuja en los planos de taller y de conjunto, se escribe en la nota del corte («recorte 100 x 40, esquina interior R13») y en el archivo NC como un arco del contorno del alma, y cuenta en la marca de la pieza. La vista 3D, la comprobación de interferencias y el archivo IFC muestran el corte a escuadra. Los cortes que hace una unión son a escuadra.

## Cómo afectan los taladros y los cortes a las marcas

Dos piezas solo reciben la misma marca de pieza si sus taladros y cortes coinciden dentro de 1 mm, teniendo en cuenta que la pieza esté volteada. Añadir un taladro a una viga de un grupo le da una marca nueva. Véase [Reglas de marcas](topic:mark-rules).
