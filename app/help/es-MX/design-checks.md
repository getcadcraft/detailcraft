---
title: Revisar miembros de acero según un código de diseño
summary: Genere combinaciones de carga según ASCE 7 o EN 1990, revise cada perfil I y cada tubo de acero según AISC 360 o EN 1993-1-1 y vea qué parte de su capacidad usa cada miembro. Es una ayuda hasta que un ingeniero lo haya revisado.
keywords: diseño, revisión de diseño, diseño de acero, utilización, capacidad, AISC 360, ASCE 7, EN 1990, EN 1993-1-1, Eurocódigo, combinaciones de carga, LRFD, Anexo Nacional, pandeo, pandeo lateral-torsional, cortante, flexión, interacción, estructural, estudiantes, ingeniero
from: 2c32f05e
---

Después de ejecutar el análisis, el bloque {{ui:Revisiones de diseño}} de la pestaña {{ui:Análisis}} convierte sus fuerzas en un veredicto para cada miembro de acero: qué parte de su capacidad usa la combinación más desfavorable.

:::warning
Es una **ayuda hasta que un ingeniero lo haya revisado**. Usa fuerzas de primer orden salvo que marque Segundo orden (P-Delta) en el análisis, no revisa torsión, partes esbeltas a flexión, tubos de pared esbelta, partes de clase 4 ni conexiones, y deja fuera lo que no puede revisar y lo indica. No sustituye la revisión de un ingeniero, y sus resultados no son un sello.
:::

## Elegir un código

{{ui:Código de diseño}} se guarda con el modelo; elija una de dos familias:

- **ASCE 7 + AISC 360** (EE. UU., LRFD): las combinaciones de carga de ASCE 7-16 §2.3.1 y §2.3.6 y las revisiones de miembros de ANSI/AISC 360-16.
- **EN 1990 + EN 1993-1-1** (Eurocódigo): las combinaciones de EN 1990 (Ec. 6.10, o 6.10a y 6.10b) y las revisiones de miembros de EN 1993-1-1.

Luego elija el {{ui:Grado del acero}} (A992, A36 y otros; o S235 a S450, con la resistencia de fluencia inferior por encima de 40 mm). Es para los miembros cuyo material no nombra un acero: un miembro dibujado en A36 se revisa como A36, y uno cuyo material no es un acero del código elegido aparece como *sin revisar*. Los tubos pueden ser de A500 Gr B (Fy 315 MPa) o Gr C (345 MPa); uno **redondo** se revisa con la resistencia de fluencia menor del A500 anterior, 290 o 315 MPa. Cuando el material de un tubo nombra un acero del que no se hacen tubos, como el A992 con el que empieza una columna, un Pipe se revisa como **A53 Gr B** (Fy 240 MPa) y un HSS como A500 Gr C, o con el acero nombrado si es menos resistente. Con el Eurocódigo, un Pipe cuyo material no nombra un acero aparece como *sin revisar*.

## Generar las combinaciones

Asigne a cada caso de carga su **tipo** (muerta, viva, viva de techo, nieve, viento, sísmica) en la lista de casos y luego pulse {{ui:Generar combinaciones}}. DetailCraft escribe las combinaciones del código como combinaciones de sus casos: todas las combinaciones de resistencia que el código lista para los tipos que usted tiene, y combinaciones de servicio para la deflexión. Las que usted escribió por su cuenta se conservan; no se revisan contra el código. Un caso de tipo {{ui:Otra}} no se combina.

Para el Eurocódigo, los factores son los **valores recomendados** del Anexo A1 de EN 1990 (γG 1.35, γQ 1.5, los valores ψ de cargas impuestas, nieve y viento) y de EN 1993-1-1 (γM0 = γM1 = 1.0). El Anexo Nacional de su país cambia algunos de ellos: abra {{ui:Valores del Anexo Nacional}}, escriba los suyos y vuelva a generar las combinaciones. Se guardan en el modelo. Una carga que acompaña a la principal también se deja fuera, para cuando ayuda: una carga viva que sujeta un techo contra el viento. De dos casos de carga viva, cada uno va también solo; tres o más van todos juntos o ninguno.

## Revisar los miembros

Pulse {{ui:Revisar miembros}}. Para cada perfil I y cada tubo de acero, la tabla muestra su **utilización** (demanda sobre capacidad: 100 % es el límite), si cumple, qué revisión rige y qué combinación la determina. Los miembros se colorean en el modelo: azul poco utilizado, verde cerca de la mitad, ocre cerca del límite, rojo por encima del límite, gris sin revisar. Haga clic en el nombre de un miembro para seleccionarlo.

Las revisiones, con la cláusula que sigue cada una (se listan en el informe):

- tensión, compresión con pandeo por flexión y por torsión, flexión alrededor de ambos ejes con pandeo lateral-torsional, cortante, y flexión con fuerza axial;
- deflexión de las combinaciones de servicio contra el {{ui:Límite de deflexión}} que defina (L/360 para empezar; es un valor del proyecto, no del código).

**Longitudes.** Un miembro está sujeto donde hay un apoyo, un piso u otro miembro que lo cruza (a 60° o menos de la perpendicular) y que a su vez está sujeto o unido más allá, y **solo en esa dirección**: una viga que llega a media altura de una columna por un lado acorta su longitud de pandeo en ese sentido, no en el otro. Un punto donde solo actúa una carga no sujeta nada. La longitud arriostrada es una proporción de la longitud entre dos puntos sujetos (1 = sin otros arriostres); los arriostramientos se toman equidistantes desde el primero. Los factores K multiplican la longitud para el pandeo. La tabla y el informe muestran las longitudes usadas. No se verifica si esos miembros lo sujetan de verdad: un ingeniero debe confirmar las longitudes y K. La punta de una columna a la que llega una viga no se toma como libre, aunque nada la sujete en el otro sentido, y tampoco un marco que puede desplazarse: escriba K para ellos.

## Lo que no se revisa

Un miembro muestra **no revisado**, con la razón, en lugar de un número cuando su sección no es una forma que conocen las revisiones (ángulos, canales; los tubos rectangulares y circulares se revisan cuando sus paredes son compactas), cuando es una forma personalizada (soldada) y el código es el Eurocódigo, o cuando una parte es esbelta (AISC) o de clase 4 (Eurocódigo) en flexión.

Los **perfiles I soldados** (un perfil I personalizado: tres placas, dos patines iguales, sin atiesadores) se revisan con AISC 360: los límites del patín con kc, las almas no compactas (F4) o esbeltas (F5) y el cortante sin atiesadores (G2.1). No se revisa la soldadura entre el alma y los patines, así que como máximo dicen *cumple, revisión parcial*; un alma más delgada de lo que F13.2 permite sin atiesadores aparece *no revisado* a flexión.

También muestra **no revisado** cuando su fuerza principal no tiene revisión aquí:

- torsión que usa el miembro más que todo lo revisado, o más de un quinto de su resistencia de fluencia a cortante;
- compresión en un tubo de pared esbelta (AISC) o en una sección con una parte de clase 4 (Eurocódigo), de más de 1 % de su resistencia de fluencia, de más de 5 % de su resistencia al pandeo, o mayor que todo lo revisado;
- compresión con un extremo libre de desplazarse, cuando el miembro cumple con su K y no cumpliría con K = 2. Escriba K = 2 o más.

Un miembro aparece como *cumple, revisión parcial*, con la razón, cuando esa fuerza es menor: torsión de más de 1 % de la resistencia de fluencia a cortante, cualquier compresión en un tubo o una sección así, compresión con un extremo libre y K menor que 2, de más de 1 % de la resistencia al pandeo con K = 2. También el que termina en una unión donde la pieza siguiente sigue en línea y nada sujeta la unión en una dirección: su longitud de pandeo real es mayor que la usada. El porcentaje y el color del miembro son de lo que se revisó.

Las soldaduras en las uniones tienen [su propia revisión](topic:weld-checks). Algunas conexiones tienen [una revisión según EN 1993-1-8](topic:connection-checks). Tampoco están incluidos: torsión, pandeo por cortante combinado con flexión, revisión de conexiones atornilladas según AISC 360, fatiga, incendio y detallado sísmico. Los miembros de concreto y las cargas sísmicas tienen [sus propias revisiones](topic:concrete-and-seismic). Vea [Aún no disponible](topic:not-built-yet).

## El informe

{{ui:Informe (PDF)}} e {{ui:Informe (CSV)}} incorporan las tablas de diseño una vez que haya revisado: las ediciones de los códigos, la configuración y los valores del Anexo Nacional, la utilización por miembro, cada cláusula usada y, para cada miembro, la demanda, la capacidad y la utilización de cada revisión en su combinación que rige.
