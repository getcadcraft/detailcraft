---
title: Bastidores de tuberías, plataformas, barandales y escaleras
summary: Acero de planta como acero paramétrico: un bastidor de tuberías con niveles, crujías y arriostramientos, una plataforma con viguetas y cubierta, barandales y escaleras fijas según un juego de reglas que usted elige, con conexiones, marcas, planos de taller y archivos NC como cualquier otro acero.
keywords: acero de planta, bastidor de tuberías, plataforma, barandal, pasamanos, escalera, escalera fija, jaula, rodapié, rejilla, lámina antiderrapante, OSHA, 1910.29, 1910.23, ISO 14122, nivel, crujía, arriostramiento, contraviento, conéctelo, piloto automático
from: 97ed5c09
---

El acero de planta hace los bastidores de una planta de proceso a partir de unos pocos números. Ábralo con {{ui:Acero de planta}} en el grupo {{ui:Colocar}}. La ventana lista lo que ha colocado (con {{ui:Edición}} y {{ui:Eliminar}}) y tiene cuatro botones {{ui:Nuevo}}.

## Qué hace cada uno

- **Bastidor de tuberías**: columnas en dos líneas, una viga transversal en cada marco de cada nivel, tirantes longitudinales entre los marcos y arriostramientos en las crujías que elija (cruz, K o una diagonal, en un lado o en los dos). Puede agregar un voladizo, elegir bases articuladas o empotradas y pedir conexiones a momento a lo largo del bastidor. Para cada nivel puede escribir la carga de tubería en kN por metro; va al análisis de marcos como una carga sobre las vigas del nivel.
- **Plataforma**: vigas principales y viguetas sobre una rejilla de claros, columnas en las esquinas, en cada punto de la rejilla o ninguna (la plataforma entonces cuelga de acero que ya está allí), y una cubierta de rejilla o lámina antiderrapante. La rejilla se dibuja como la placa maciza del mismo peso (profundidad de la barra portante por su espesor, dividido por la separación); la lista de corte lo dice. Lleva el nombre de sus barras (Grating 30x3/30 x 2980: altura x espesor / separación x ancho) y se compra a la medida: tiene marca y peso, pero no archivo NC, archivo de corte ni plano de taller. Un hueco que cubre toda una celda de la cubierta quita ese panel.
- **Barandal**: pasamanos superior, pasamanos intermedio, un barandal de rodilla opcional, postes y rodapié alrededor de los bordes que marque en una plataforma. Una escalera en la misma plataforma abre su propio hueco; escriba más huecos para portones.
- **Escalera fija**: dos largueros y peldaños desde un nivel inferior hasta el descanso, con los largueros prolongados por encima de él y una jaula opcional.

## Miembros, piezas y qué puede hacer con ellos

Las vigas, columnas y contravientos de un bastidor y de una plataforma son **miembros corrientes**. Admiten conexiones, marcas, planos de taller, archivos NC, IFC y el análisis de marcos como los miembros que usted dibuja. Los barandales, las escaleras y los paneles de la cubierta son piezas que el modelo hace a partir de sus ajustes; reciben las marcas **hr**, **ld** y **p**, los ensamblajes HR, LD y P, y sus propios planos de taller y de ensamblaje; la rejilla no tiene plano de taller.

Presione {{ui:Colocar y conectar}} para pasar el piloto automático de conexiones por los miembros nuevos: placas de cortante donde una viga llega a una columna, placas base y placas de nudo donde aterriza un contraviento. Es el mismo piloto automático que Conectar, con las cargas de tubería que escribió como cortante en el extremo. Las uniones entre una vigueta y una viga principal no se hacen.

## Cambiar un bastidor

Seleccione cualquier miembro de un bastidor y presione {{ui:Edítelo}} en Propiedades (o elija Acero de planta con el miembro seleccionado). Cambie una crujía de 6 m a 5 m y presione {{ui:Aplicar}}: cada miembro conserva su identidad y **sus conexiones se mantienen**. Un miembro que ya no existe (una crujía que quitó) se va con sus conexiones, y la línea de estado dice cuántas.

Si cambia a mano el tamaño o el lugar de un miembro generado, DetailCraft pregunta si quiere **separarlo**. Un miembro separado es suyo: un cambio posterior en el bastidor ya no lo mueve, así que puede dejar de encontrarse con sus columnas.

## Los juegos de reglas

Los barandales y las escaleras siguen un juego de reglas; elíjalo en la ventana y abra **De dónde salen los números de la regla**.

- **OSHA 29 CFR 1910.29, 1910.23 y 1910.28**: pasamanos superior a 42 in. más o menos 3 in.; ninguna abertura de más de 19 in.; rodapié de al menos 3.5 in.; peldaños de escalera separados de 10 a 14 in., al menos 16 in. de ancho libre, largueros 42 in. por encima del descanso, paso de 7 a 12 in. Estos números se leyeron en el reglamento. Una escalera de más de 24 ft necesita un sistema personal de detención de caídas o un sistema de seguridad para escaleras; DetailCraft lo anota y no dibuja ninguno.
- **EN ISO 14122-3 y -4**: las normas se venden y no se tienen aquí, así que los números están marcados como **no leídos: sin verificar**. Compruébelos con su copia antes de confiar en ellos.

## Qué no hace

Son valores iniciales, no diseño. Nada de aquí revisa la resistencia de un miembro, un barandal o un peldaño; use Análisis y las revisiones de diseño para los miembros, y haga que un ingeniero revise el resultado. Las cargas de tubería que escriba son una carga solo en el marco de DetailCraft: las cargas de un modelo de tuberías en BimCraft no pasan de una aplicación a otra.
