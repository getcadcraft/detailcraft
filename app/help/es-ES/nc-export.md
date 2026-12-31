---
title: Enviar archivos NC al taller
summary: Exporte los archivos NC DSTV de cada marca de pieza (perfiles en I, perfiles en U, cantoneras, HSS y placas), comprimidos en zip, y compruébelos antes de que lleguen a una máquina.
keywords: nc, nc1, dstv, cnc, máquina, línea de vigas, línea de taladrado, corte de placas, exportar, fabricación, zip, marca de pieza, trazado, marcado, SI, KO
from: 081a003f
---

DetailCraft escribe un archivo NC DSTV (`.nc1`) por cada marca de pieza, para perfiles en I, perfiles en U, cantoneras, HSS rectangulares y redondos, y placas, y los reúne en un zip. Las líneas de vigas y las máquinas de placas leen estos archivos para serrar, taladrar y cortar.

## Exportar

1. Vacíe primero la pestaña {{ui:Problemas}}: una conexión que no se pudo construir no añade agujeros.
2. Guarde el modelo ({{key:Mod+S}}), para que los archivos NC coincidan con un modelo guardado.
3. Elija {{ui:Archivos NC}} en el grupo {{ui:Salida}}.
4. El navegador descarga `<name> NC.zip`. La barra de estado indica cuántos archivos contiene y muestra las marcas que no ha escrito (una cantonera o un tubo redondo con recorte, o una pieza con un taladro o un recorte que no se puede hacer como está dibujado).

Dentro del zip, cada archivo lleva el nombre de su marca de pieza: `b1.nc1`, `c1.nc1`, `p1.nc1` … El zip no está comprimido y se abre con cualquier utilidad de zip.

Si el modelo no tiene piezas, la barra de estado lo indica.

## Qué contiene cada archivo

- **Cabecera (ST):** el nombre del modelo como pedido, la marca de pieza como plano y pieza, la fase 1, la calidad del acero, la cantidad, el perfil y sus dimensiones, la masa por metro y la superficie de pintura por metro. Los cortes de sierra son a escuadra.
- **Contornos exteriores (AK):** el alma con los recortes practicados, y cada ala acortada donde un recorte la elimina.
- **Agujeros (BO):** cada agujero con su cara, posición y diámetro, incluidos los agujeros hechos por las placas de extremo y las placas base.
- **Piezas curvas:** la barra recta que corta la sierra, a su longitud desarrollada; el radio, el eje y la cara por fuera o por dentro de la curva van como texto en la cabecera.
- **Placas plegadas:** la placa plana, con sus plegados en líneas de texto de la cabecera: posición sobre la placa, ángulo (+ hacia arriba, - hacia abajo) y radio interior.

La máquina también puede marcar en el acero la marca de pieza y el sitio de las placas soldadas: consulte [Marcado para la máquina](topic:nc-export#markings-for-the-machine).

Campo por campo, con las reglas de caras y coordenadas: [Campos del archivo NC](topic:nc1-fields).

## Marcado para la máquina

Para una máquina que traza o imprime sobre el acero, active {{ui:Ajustes}} › {{ui:DetailCraft}} › {{ui:Escribir la marca de pieza y los contornos de las placas soldadas}}. Al inicio está desactivado, y los archivos son entonces los de siempre. Con la opción activada, {{ui:Archivos NC}} añade a cada archivo:

- **Marca de pieza (SI):** la marca de pieza, de 10 mm de alto, en la cara frontal (el alma de un perfil en I, la cara de una placa), donde cae sobre el acero y libre de agujeros y de contornos marcados, indicada para que gire con la pieza. Una pieza sin un sitio así no la lleva, y la barra de estado la enumera.
- **Contornos marcados (KO):** en un perfil en I, dónde va cada placa soldada a él, en el alma, por delante o por detrás, o en la cara exterior de un ala: la huella de una placa que se apoya de canto, como un rigidizador o una placa de cortante, y el contorno de una que se apoya de plano. Un contorno cerrado para cada una.

Las piezas con la misma marca comparten un solo archivo. Cuando no todas llevan sus placas soldadas en los mismos sitios, ningún contorno sirve para todas: el archivo no lleva ninguno y la barra de estado enumera la marca. Coloque esas placas según los planos de conjunto.

Una máquina que no puede marcar debería saltarse estos bloques; pruebe antes un archivo en la suya.

## Qué no se escribe

- Cantoneras y tubos redondos con recorte: no hay archivo NC. Sus marcas aparecen en la barra de estado.
- Agujeros en tubos redondos (DetailCraft no genera ninguno).
- Contornos marcados en lo que no sea un perfil en I, y ángulos de sierra distintos de a escuadra. La preparación de bordes para soldar de una placa se escribe con el ángulo y la distancia de la norma y como texto de cabecera; un agujero avellanado es un agujero simple con una línea de texto en la cabecera ([Preparación de bordes para soldar](topic:weld-preparation)).
- Rejillas de tableros, peldaños y descansillos: se compran a medida, no se cortan de placa. Sus marcas aparecen en la barra de estado, aquí y con los archivos DXF de corte.
- Agujeros alargados (DetailCraft solo tiene agujeros redondos).
- Una pieza con un agujero que no queda entero sobre su acero, o un recorte que no deja nada, escrito por usted o leído de un archivo IFC: no hay archivo NC, plano de taller ni archivo de corte DXF. El que hace una unión o una escalera se escribe tal como está y aparece en {{ui:Problemas}}. Vea [Taladros y cortes que no están sobre el acero](topic:holes-and-copes).

## Comprobar antes de mecanizar

Los archivos NC de DetailCraft son verificados por su propio conjunto de pruebas, pero no se han ejecutado en las máquinas de su taller.

1. Abra los archivos en el visor NC de su taller o en el software de la máquina y compárelos con los planos de taller.
2. Compruebe una pieza de cada tipo en la máquina antes de lanzar un lote.
3. Compruebe cómo su software interpreta las coordenadas y de las alas y las caras de los perfiles en U. DetailCraft mide la y de las alas desde el borde posterior y coloca los perfiles en U sobre su espalda, como lo dibuja la norma (consulte [Campos del archivo NC](topic:nc1-fields#faces-and-coordinates)).
