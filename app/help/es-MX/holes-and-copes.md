---
title: Agregar agujeros y despatines
summary: Escriba agujeros en almas, patines y placas, y despatine los patines en el extremo de una viga, medidos desde el extremo de corte de la pieza.
keywords: agujero, agujeros, agujero de perno, despatín, muesca, corte, despatinar, taladro, punzonar, agujero en alma, agujero en patín
from: 45cae2dc
---

Los agujeros y los despatines se escriben por posición. Pertenecen al miembro y se mueven con él.

Los agujeros hechos por conexiones (placas de extremo, placas base) se agregan por usted; no los escribe. Aparecen como "… agujeros de conexiones (edite la conexión)".

## Desde dónde se miden las posiciones

- **x** corre a lo largo de la pieza desde su **inicio de corte**: el extremo de inicio después de cualquier recorte de conexión. Así, x = 0 es el extremo real del acero, no el punto del eje.
- **y** se mide a través de la cara desde el centro de la sección:
   - en el **alma**: hacia arriba (positivo) o hacia abajo desde la mitad de la altura;
   - en un **patín** o una **placa**: a lo ancho, desde la línea central.
- El inicio del miembro es el primer punto en que hizo clic al colocarlo. Las filas {{ui:Extremos (x, y, z mm)}} muestran cuál extremo es cuál.

## Agregar un agujero

1. Seleccione el miembro.
2. En el cuadro {{ui:Agujeros}} del panel {{ui:Propiedades}}, elija la {{ui:Cara}}: {{ui:Alma}}, {{ui:Patín superior}} o {{ui:Patín inferior}} (para una sección I, canal o tubo rectangular), o {{ui:Cara de placa}} (para una placa).
3. Escriba {{ui:x a lo largo (mm)}}, {{ui:y transversal (mm)}} y {{ui:Diámetro (mm)}}. El formulario empieza con x 100, y 0, diámetro 22.
4. Elija {{ui:Agregar agujero}}.

La barra de estado dice "Agujero agregado. x se mide desde el inicio de corte; y desde el centro de la sección (alma: hacia arriba, patín/placa: a lo ancho)." El agujero aparece en la lista, y en la vista como un tapón oscuro a través de la cara.

Para quitar un agujero, elija la × junto a él en la lista.

Los ángulos y los tubos redondos todavía no admiten agujeros: su cuadro {{ui:Agujeros}} lo indica.

:::note
En la vista 3D los agujeros se dibujan como tapones oscuros, no cortados a través del acero. Son agujeros reales en los archivos NC, en los planos de taller y en la exportación IFC.
:::

## Agujeros y despatines que no están sobre el acero

Un agujero debe quedar completo sobre la cara que perfora: dentro de los extremos, dentro del peralte del alma o del ancho del patín o de la placa, y libre de cualquier recorte o hueco. Un despatín debe dejar acero: tiene menos profundidad que el peralte de la pieza y menos longitud que la pieza, contando un despatín que quede enfrente o en el otro extremo.

- {{ui:Agregar agujero}} agrega un agujero que se sale y lo dice; quítelo con su × o cambie el perfil. Un diámetro de más de 200 mm no agrega nada.
- {{ui:Agregar despatín}} no agrega un despatín demasiado profundo o demasiado largo, y dice el límite.
- La pestaña {{ui:Problemas}} nombra la pieza: "un agujero queda fuera del extremo de la pieza" cuando el centro del agujero pasa de un extremo, y si no "un agujero no está completo sobre el acero" o "un despatín no cabe". Esto incluye un perfil cambiado bajo un agujero o un despatín.
- Mientras no se corrija un agujero o un despatín del propio miembro, escrito por usted o leído de un archivo IFC, la pieza no tiene plano de taller, archivo NC ni archivo de corte DXF. Los planos de ensamble no dibujan ese agujero o despatín y lo dicen en una nota.
- Un agujero o un despatín que hace una conexión o una escalera también aparece en la lista, pero la pieza se sigue dibujando y sus archivos se siguen escribiendo, con el agujero donde lo pone la conexión. Ocurre en una viga con pendiente: su extremo se corta a escuadra con la pendiente, y los pernos de una placa de cortante pueden quedar sobre el corte. Corríjalo antes de enviar el plano al taller: en una [placa de cortante](topic:shear-tabs), aumente {{ui:Línea de pernos desde la cara de la columna}} y {{ui:Ancho de placa}} en la misma medida.

## Agregar un despatín

Los despatines son para secciones I, canales y tubos rectangulares: cortan el patín superior o inferior (y esa altura del alma) en un extremo, para que el miembro libre a otro. En un tubo el corte se lleva su pared superior o inferior y esa altura de las dos paredes laterales. Los ángulos y los tubos redondos no llevan despatín.

1. Seleccione una sección I, un canal o un tubo rectangular.
2. En el cuadro {{ui:Despatines}}, elija el extremo ({{ui:Inicio}} o {{ui:Final}}) y el {{ui:Lado}} ({{ui:Superior}} o {{ui:Inferior}}).
3. Escriba {{ui:Longitud (mm)}} (a lo largo de la viga desde ese extremo) y {{ui:Profundidad (mm)}} (hacia abajo desde arriba, o hacia arriba desde abajo). El formulario empieza con 100 x 40.
4. Escriba {{ui:Radio de la esquina interior (mm)}}: el radio que el taller corta en la esquina interior del despatín, para que no quede una muesca en punta. El formulario empieza con 13 (½ pulg.); 0 deja la esquina a escuadra. Puede ser de hasta 50 mm, y no más que la longitud o la profundidad del despatín.
5. Elija {{ui:Agregar despatín}}.

La vista muestra el despatín recortado en el acero. La lista dice, por ejemplo, "Superior en el inicio: 100 x 40, R13". Quítelo con su ×.

El radio se dibuja en los planos de taller y de conjunto, se escribe en la nota del despatín («recorte 100 x 40, esquina interior R13») y en el archivo NC como un arco del contorno del alma, y cuenta en la marca de la pieza. La vista 3D, la revisión de choques y el archivo IFC muestran el despatín a escuadra. Los despatines que hace una conexión son a escuadra.

## Cómo los agujeros y despatines afectan las marcas

Dos piezas reciben la misma marca de pieza solo si sus agujeros y despatines coinciden dentro de 1 mm, teniendo en cuenta que la pieza esté volteada. Agregar un agujero a una viga de un grupo le da una marca nueva. Vea [Reglas de marcas](topic:mark-rules).
