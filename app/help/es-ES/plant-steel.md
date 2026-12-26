---
title: Bastidores de tuberías, plataformas, barandillas y escaleras
summary: Acero de planta como acero paramétrico: un bastidor de tuberías con niveles, vanos y arriostramientos, una plataforma con viguetas y tablero, barandillas y escaleras fijas según un juego de reglas que usted elige, con uniones, marcas, planos de taller y archivos NC como cualquier otro acero.
keywords: acero de planta, bastidor de tuberías, plataforma, barandilla, pasamanos, escalera, escalera fija, jaula, rodapié, rejilla, chapa estriada, OSHA, 1910.29, 1910.23, ISO 14122, nivel, vano, arriostramiento, conéctelo, piloto automático
from: 97ed5c09
---

El acero de planta hace los bastidores de una planta de proceso a partir de unos pocos números. Ábralo con {{ui:Estructura de planta}} en el grupo {{ui:Colocar}}. La ventana lista lo que ha colocado (con {{ui:Editar}} y {{ui:Borrar}}) y tiene cuatro botones {{ui:Nuevo}}.

## Qué hace cada uno

- **Bastidor de tuberías**: pilares en dos líneas, una viga transversal en cada pórtico de cada nivel, tirantes longitudinales entre los pórticos y arriostramientos en los vanos que elija (cruz, K o una diagonal, en un lado o en los dos). Puede añadir un voladizo, elegir bases articuladas o empotradas y pedir uniones a momento a lo largo del bastidor. Para cada nivel puede escribir la carga de tubería en kN por metro; va al análisis de pórticos como una carga sobre las vigas del nivel.
- **Plataforma**: vigas principales y viguetas sobre una rejilla de vanos, pilares en las esquinas, en cada punto de la rejilla o ninguno (la plataforma entonces cuelga de acero que ya está allí), y un tablero de rejilla o chapa estriada. La rejilla se dibuja como la placa maciza del mismo peso (canto de la barra portante por su espesor, dividido por el paso); la lista de corte lo dice. Lleva el nombre de sus barras (Grating 30x3/30 x 2980: altura x espesor / separación x ancho) y se compra a medida: tiene marca y peso, pero no archivo NC, archivo de corte ni plano de taller. Un hueco que cubre toda una celda del tablero quita ese panel.
- **Barandilla**: pasamanos superior, pasamanos intermedio, una barra de rodillas opcional, montantes y rodapié alrededor de los bordes que marque en una plataforma. Una escalera en la misma plataforma abre su propio hueco; escriba más huecos para portillas.
- **Escalera fija**: dos largueros y peldaños desde un nivel inferior hasta el descansillo, con los largueros prolongados por encima de él y una jaula opcional.

## Elementos, piezas y qué puede hacer con ellos

Las vigas, pilares y arriostramientos de un bastidor y de una plataforma son **elementos corrientes**. Admiten uniones, marcas, planos de taller, archivos NC, IFC y el análisis de pórticos como los elementos que usted dibuja. Las barandillas, las escaleras y los paneles del tablero son piezas que el modelo hace a partir de sus ajustes; reciben las marcas **hr**, **ld** y **p**, los conjuntos HR, LD y P, y sus propios planos de taller y de conjunto; la rejilla no tiene plano de taller.

Pulse {{ui:Colocar y conectar}} para pasar el piloto automático de conexiones por los elementos nuevos: cartelas de cortante donde una viga llega a un pilar, placas base y cartelas donde aterriza un arriostramiento. Es el mismo piloto automático que Conectar, con las cargas de tubería que escribió como cortante en el extremo. Las juntas entre una vigueta y una viga principal no se hacen.

## Cambiar un bastidor

Seleccione cualquier elemento de un bastidor y pulse {{ui:Editarlo}} en Propiedades (o elija Estructura de planta con el elemento seleccionado). Cambie un vano de 6 m a 5 m y pulse {{ui:Aplicar}}: cada elemento conserva su identidad y **sus uniones se mantienen**. Un elemento que ya no existe (un vano que ha quitado) se va con sus uniones, y la línea de estado dice cuántas.

Si cambia a mano el tamaño o el sitio de un elemento generado, DetailCraft pregunta si quiere **separarlo**. Un elemento separado es suyo: un cambio posterior en el bastidor ya no lo mueve, así que puede dejar de encontrarse con sus pilares.

## Los juegos de reglas

Las barandillas y las escaleras siguen un juego de reglas; elíjalo en la ventana y abra **De dónde salen los números de la regla**.

- **OSHA 29 CFR 1910.29, 1910.23 y 1910.28**: pasamanos superior a 42 in. más o menos 3 in.; ninguna abertura de más de 19 in.; rodapié de al menos 3.5 in.; peldaños de escalera separados de 10 a 14 in., al menos 16 in. de ancho libre, largueros 42 in. por encima del descansillo, paso de 7 a 12 in. Estos números se leyeron en el reglamento. Una escalera de más de 24 ft necesita un sistema personal de detención de caídas o un sistema de seguridad para escaleras; DetailCraft lo anota y no dibuja ninguno.
- **EN ISO 14122-3 y -4**: las normas se venden y no se tienen aquí, así que los números están marcados como **no leídos: sin verificar**. Compruébelos con su copia antes de confiar en ellos.

## Qué no hace

Son valores de partida, no cálculo. Nada de aquí comprueba la resistencia de un elemento, una barandilla o un peldaño; use Análisis y las comprobaciones de cálculo para los elementos, y haga que un ingeniero revise el resultado. Las cargas de tubería que escriba son una carga solo en el pórtico de DetailCraft: las cargas de un modelo de tuberías en BimCraft no pasan de una aplicación a otra.
