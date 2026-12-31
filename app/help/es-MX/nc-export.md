---
title: Enviar archivos NC al taller
summary: Exporte los archivos NC DSTV de cada marca de pieza (secciones I, canales, ángulos, HSS, placas), comprimidos en un ZIP, y revíselos antes de que lleguen a una máquina.
keywords: nc, nc1, dstv, cnc, máquina, línea de vigas, línea de taladrado, corte de placas, exportar, fabricación, zip, marca de pieza, trazado, marcado, SI, KO
from: 081a003f
---

DetailCraft escribe un archivo NC DSTV (`.nc1`) por cada marca de pieza, para secciones I, canales, ángulos, HSS rectangulares y redondas, y placas, y los agrupa en un ZIP. Las líneas de vigas y las máquinas de placas leen estos archivos para aserrar, taladrar y cortar.

## Exportar

1. Primero limpie la pestaña {{ui:Problemas}}: una conexión que no se pudo construir no agrega perforaciones.
2. Guarde el modelo ({{key:Mod+S}}), para que los archivos NC coincidan con un modelo guardado.
3. Elija {{ui:Archivos NC}} en el grupo {{ui:Salida}}.
4. El navegador descarga `<nombre> NC.zip`. La barra de estado indica cuántos archivos contiene y enumera las marcas que no pudo escribir (un ángulo o un tubo redondo con un recorte, o una pieza con un agujero o un recorte que no se puede hacer como está dibujado).

Dentro del ZIP, cada archivo se nombra según su marca de pieza: `b1.nc1`, `c1.nc1`, `p1.nc1` … El ZIP no está comprimido y se abre con cualquier programa para archivos ZIP.

Si el modelo no tiene piezas, la barra de estado lo indica.

## Qué contiene cada archivo

- **Encabezado (ST):** el nombre del modelo como pedido, la marca de pieza como dibujo y pieza, la fase 1, el grado del acero, la cantidad, el perfil y sus dimensiones, la masa por metro y la superficie de pintura por metro. Los cortes de sierra son a escuadra.
- **Contornos exteriores (AK):** el contorno del alma con los recortes ya retirados, y el contorno de cada patín acortado donde un recorte lo elimina.
- **Perforaciones (BO):** cada perforación con su cara, posición y diámetro, incluidas las hechas por las placas de extremo y las placas base.
- **Miembros curvos (rolados):** la barra recta que corta la sierra, a su longitud desarrollada; el radio, el eje y la cara por fuera o por dentro de la curva van como texto en el encabezado.
- **Placas dobladas:** la placa plana, con sus dobleces en líneas de texto del encabezado: posición sobre la placa, ángulo (+ hacia arriba, - hacia abajo) y radio interior.

La máquina también puede marcar en el acero la marca de pieza y el lugar de las placas soldadas: vea [Marcado para la máquina](topic:nc-export#markings-for-the-machine).

Campo por campo, con las reglas de caras y coordenadas: [Campos del archivo NC](topic:nc1-fields).

## Marcado para la máquina

Para una máquina que traza o imprime sobre el acero, active {{ui:Configuración}} › {{ui:DetailCraft}} › {{ui:Escribir la marca de pieza y los contornos de las placas soldadas}}. Al inicio está desactivado, y los archivos son entonces los de siempre. Con la opción activada, {{ui:Archivos NC}} agrega a cada archivo:

- **Marca de pieza (SI):** la marca de pieza, de 10 mm de alto, en la cara del frente (el alma de un perfil I, la cara de una placa), donde cae sobre el acero y libre de perforaciones y de contornos marcados, indicada para que gire con la pieza. Una pieza sin un lugar así no la lleva, y la barra de estado la enumera.
- **Contornos marcados (KO):** en un perfil I, dónde va cada placa soldada a él, en el alma, por delante o por detrás, o en la cara exterior de un patín: la huella de una placa que se apoya de canto, como un atiesador o una placa de cortante, y el contorno de una que se apoya de plano. Un contorno cerrado para cada una.

Las piezas con la misma marca comparten un solo archivo. Cuando no todas llevan sus placas soldadas en los mismos lugares, ningún contorno sirve para todas: el archivo no lleva ninguno y la barra de estado enumera la marca. Coloque esas placas según los planos de ensamble.

Una máquina que no puede marcar debería saltarse estos bloques; pruebe antes un archivo en la suya.

## Qué no se escribe

- Ángulos y tubos redondos con un recorte: no hay archivo NC. Sus marcas aparecen en la barra de estado.
- Perforaciones en tubos redondos (DetailCraft no las hace).
- Contornos marcados en lo que no sea un perfil I, y ángulos de corte distintos de la escuadra. La preparación de bordes para soldar de una placa se escribe con el ángulo y la distancia de la norma y como texto de cabecera; un agujero avellanado es un agujero simple con una línea de texto en la cabecera ([Preparación de bordes para soldar](topic:weld-preparation)).
- Rejillas de cubiertas, peldaños y descansos: se compran a la medida, no se cortan de placa. Sus marcas aparecen en la barra de estado, aquí y con los archivos DXF de corte.
- Perforaciones alargadas (DetailCraft solo tiene perforaciones redondas).
- Una pieza con un agujero que no queda completo sobre su acero, o un recorte que no deja nada, escrito por usted o leído de un archivo IFC: no hay archivo NC, plano de taller ni archivo de corte DXF. El que hace una conexión o una escalera se escribe tal como está y aparece en {{ui:Problemas}}. Vea [Agujeros y despatines que no están sobre el acero](topic:holes-and-copes).

## Revise antes de maquinar

Los archivos NC de DetailCraft son verificados por su propio conjunto de pruebas, pero no se han ejecutado en las máquinas de su taller.

1. Abra los archivos en el visor NC de su taller o en el software de la máquina y compárelos con los planos de taller.
2. Revise una pieza de cada tipo en la máquina antes de correr un lote.
3. Revise cómo su software interpreta las coordenadas y de los patines y las caras de los canales: DetailCraft mide la y de los patines desde el borde trasero, y acuesta los canales sobre su espalda como lo dibuja la norma (vea [Campos del archivo NC](topic:nc1-fields#faces-and-coordinates)).
