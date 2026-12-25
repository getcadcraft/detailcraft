---
title: Comprobar interferencias
summary: Encuentre barras, chapas, zapatas y tornillos que se introducen unos en otros, agrupados por conjunto y causa, y aplique las propuestas que se han probado y los despejan.
keywords: interferencia, comprobación de interferencias, colisión, solapamiento, interferencia dura, coordinación, comprobar modelo, tornillos, sin taladro, tuerca, propuesta, recortar, diagonales que se cruzan
from: c3fe47e1
---

Abra la pestaña {{ui:Interferencias}} bajo la vista y elija {{ui:Comprobar ahora}}. DetailCraft examina cada par de piezas en las fases mostradas: acero contra acero, acero contra zapata y tornillos. Lo que encuentra se agrupa por causa, lo más grave primero, y **conjunto contra conjunto**. Los lugares parecidos son una línea, con cuántos hay. Cada línea tiene:

- los dos conjuntos, por marca, y las piezas de ellos que se encuentran;
- **Solapamiento (mm)**: cuánto se mete un punto de una pieza dentro de la otra, hasta la cara más cercana;
- **Cerca**: el nudo de rejilla y el nivel donde está, o sus coordenadas;
- {{ui:Mostrar}}: selecciona ambas piezas y lleva el lugar al centro de la vista.

El título de la pestaña indica cuántas interferencias encontró la última comprobación. La comprobación no se ejecuta sola: después de cambiar el modelo, la lista lo indica, y {{ui:Comprobar ahora}} la vuelve a ejecutar.

## Causas y propuestas

| Causa | Propuesta |
|---|---|
| {{ui:Extremo sin conexión}} | Añadir la cartela de cortante (en un pilar) o la cartela que falta, o recortar la barra hasta que quede libre |
| {{ui:Diagonales que se cruzan}} | Pasar una de ellas al otro lado de la otra |
| {{ui:Barra contra barra}} | Añadir la conexión que falta, donde eso lo despeje |
| {{ui:Tornillos}}, {{ui:Chapas}}, {{ui:Extremo a escuadra de una viga con pendiente}}, {{ui:Acero dentro de una zapata}} | Ninguna: la pestaña dice qué hacer a mano |

- Una propuesta solo se muestra después de **probarla en una copia**: allí los dos conjuntos quedan libres uno de otro, y lo que se cortó o movió no choca con nada con lo que antes no chocara.
- {{ui:Aplicar}} la hace en todos los lugares parecidos; {{ui:Aplicar estas propuestas}} hace todas las de una causa. Después la comprobación se ejecuta de nuevo y dice cuántas interferencias había y hay. Es un solo paso de deshacer.
- No se propone un recorte de más de 300 mm.
- Nada cambia hasta que lo aplique, y una barra con una conexión, una chapa o un taladro en ese extremo, o soldada a otra barra, nunca se corta ni se mueve. Si la barra la hizo un bastidor de tuberías o una plataforma, DetailCraft pregunta antes si quiere separarla ([Acero de planta](topic:plant-steel)).
- Una propuesta despeja el acero, y nada más. **No se comprueba la resistencia.** Un extremo que se recortó sigue necesitando su conexión, y una conexión nueva empieza con medidas que no son un cálculo. Haga que el ingeniero las apruebe.

## Tornillos

Un tornillo es una interferencia cuando atraviesa acero que no tiene taladro para él, cuando su taladro es menor que el tornillo, o cuando su cabeza o tuerca quedan dentro del acero: las tuercas de una chapa de testa contra una chapa entre las alas del pilar, por ejemplo. Los tornillos colocados uno a uno, o leídos de un archivo IFC, se comprueban igual: se supone que su tuerca va donde termina el acero alrededor de sus taladros. Un tornillo que sobresale de ese acero menos de medio diámetro se toma como roscado, sin tuerca. Las barras de anclaje no se comprueban. El sitio para la llave está en [Constructibilidad](topic:constructability).

## Lo que no es una interferencia

- Piezas que solo se tocan: una placa contra un ala, una placa de base sobre su zapata, dos miembros extremo con extremo. **Tolerancia (mm)** fija cuánto pueden introducirse dos piezas una en otra antes de contar (1 mm por defecto; hasta 50).
- Piezas que una unión une: una placa de testa con su viga y con el ala del pilar a la que va atornillada, la viga y el pilar de esa unión, una placa de base con su pilar, las placas de un empalme con sus dos tramos, una diagonal con su cartela (la ranura de un tubo no se corta en el modelo). La unión pretende que se encuentren.
- La llave de cortante de una placa de base en la zapata bajo ella (se asienta en un hueco de mortero).
- Un tornillo en sus propios taladros, las barras de anclaje y las armaduras.
- Piezas en fases ocultas. Véase [Fases](topic:phases).

Una diagonal o una viga que entra en un pilar sin unión entre ambos **sí** es una interferencia: esa junta todavía necesita una unión. La diagonal del marco de ejemplo lo muestra: no tiene cartela. Selecciónela y elija {{ui:Cartela}} ([Cartelas de diagonales](topic:brace-gussets)), y sus interferencias desaparecen.

## Conviene saber

- El solapamiento mide la profundidad dentro del material, así que un miembro que entra en el alma o en el ala delgada de un pilar muestra solo unos pocos milímetros aunque entre mucho.
- Las piezas se comprueban tal como se cortan: se tienen en cuenta las entallas y el recorte de una viga en sus placas de testa. Los agujeros no. Una placa plegada se comprueba como si fuera plana: compruébela a la vista.
- Una pieza curva se comprueba como si fuera recta, sobre la línea entre sus extremos ([Curvar una pieza](topic:place-members#curve-a-member-rolled)).
