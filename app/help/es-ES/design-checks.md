---
title: Comprobar miembros de acero según una norma de cálculo
summary: Genere combinaciones de carga a partir de ASCE 7 o EN 1990, compruebe cada perfil en I y cada tubo de acero según AISC 360 o EN 1993-1-1 y vea cuánta capacidad utiliza cada miembro. Es una ayuda hasta que un ingeniero la haya revisado.
keywords: cálculo, comprobación de cálculo, cálculo de acero, aprovechamiento, utilización, capacidad, AISC 360, ASCE 7, EN 1990, EN 1993-1-1, Eurocódigo, combinaciones de carga, LRFD, Anexo Nacional, pandeo, pandeo lateral por torsión, cortante, flexión, interacción, estructural, estudiantes, ingeniero
from: 2c32f05e
---

Después de ejecutar el análisis, el bloque {{ui:Design checks}} de la pestaña {{ui:Analysis}} convierte sus esfuerzos en un veredicto para cada miembro de acero: qué parte de su capacidad utiliza la combinación más desfavorable.

:::warning
Es una **ayuda hasta que un ingeniero la haya revisado**. Usa esfuerzos de primer orden salvo que marque Segundo orden (P-Delta) en el análisis, no comprueba la torsión, las partes esbeltas a flexión, los tubos de pared esbelta, las partes de clase 4 ni las uniones, y deja fuera lo que no puede comprobar, indicándolo. No sustituye la comprobación de un ingeniero, y sus resultados no son un sello de conformidad.
:::

## Elija una norma

{{ui:Design code}} se guarda con el modelo; elija una de dos familias:

- **ASCE 7 + AISC 360** (EE. UU., LRFD): las combinaciones de carga de ASCE 7-16 §2.3.1 y §2.3.6 y las comprobaciones de miembros de ANSI/AISC 360-16.
- **EN 1990 + EN 1993-1-1** (Eurocódigo): las combinaciones de EN 1990 (ec. 6.10, o 6.10a y 6.10b) y las comprobaciones de miembros de EN 1993-1-1.

Después elija la {{ui:Steel grade}} (A992, A36 y otras; o S235 a S450, con la resistencia de límite elástico inferior por encima de 40 mm). Es para los miembros cuyo material no nombra un acero: un miembro dibujado en A36 se comprueba como A36, y uno cuyo material no es un acero de la norma elegida aparece como *sin comprobar*. Los tubos pueden ser de A500 Gr B (Fy 315 MPa) o Gr C (345 MPa); uno **redondo** se comprueba con el límite elástico menor del A500 anterior, 290 o 315 MPa. Cuando el material de un tubo nombra un acero del que no se hacen tubos, como el A992 con el que empieza un pilar, un Pipe se comprueba como **A53 Gr B** (Fy 240 MPa) y un HSS como A500 Gr C, o con el acero nombrado si es menos resistente. Con el Eurocódigo, un Pipe cuyo material no nombra un acero aparece como *sin comprobar*.

## Genere las combinaciones

Asigne a cada hipótesis de carga su **tipo** (permanente, sobrecarga de uso, sobrecarga de cubierta, nieve, viento, sísmica) en la lista de hipótesis, y pulse {{ui:Make combinations}}. DetailCraft escribe las combinaciones de la norma como combinaciones de sus hipótesis: todas las combinaciones de resistencia que la norma indica para los tipos que tiene, y combinaciones de servicio para la flecha. Las que escribió usted mismo se mantienen; no se comprueban frente a la norma. Una hipótesis de tipo {{ui:Other}} no se combina.

Para el Eurocódigo, los coeficientes son los **valores recomendados** del EN 1990 Anexo A1 (γG 1.35, γQ 1.5, los valores ψ de las cargas de uso, nieve y viento) y del EN 1993-1-1 (γM0 = γM1 = 1.0). Su país cambia algunos de ellos con su Anexo Nacional: abra {{ui:National Annex values}}, escriba los suyos y vuelva a generar las combinaciones. Se guardan en el modelo. Una carga que acompaña a la principal también se deja fuera, para cuando ayuda: una sobrecarga que sujeta una cubierta contra el viento. De dos hipótesis de sobrecarga, cada una va también sola; tres o más van todas juntas o ninguna.

## Compruebe los miembros

Pulse {{ui:Check members}}. Para cada perfil en I y cada tubo de acero, la tabla muestra su **aprovechamiento** (solicitación entre capacidad: 100 % es el límite), si cumple, qué comprobación gobierna y qué combinación. Los miembros se colorean en el modelo: azul, poco aprovechado; verde, cerca de la mitad; ocre, cerca del límite; rojo, por encima; gris, sin comprobar. Haga clic en el nombre de un miembro para seleccionarlo.

Las comprobaciones, con la cláusula que siguen (figuran en el informe):

- tracción, compresión con pandeo por flexión y por torsión, flexión respecto a los dos ejes con pandeo lateral por torsión, cortante y flexión con axil;
- flecha de las combinaciones de servicio frente al {{ui:Deflection limit}} que fije (L/360 para empezar; es un valor del proyecto, no de la norma).

**Longitudes.** Un miembro está sujeto donde hay un apoyo, un forjado u otro miembro que lo cruza (a 60° o menos de la perpendicular) y que a su vez está sujeto o unido más allá, y **solo en esa dirección**: una viga que llega a media altura de un pilar por un lado acorta su longitud de pandeo en ese sentido, no en el otro. Un punto en el que solo actúa una carga no sujeta nada. La longitud arriostrada es una fracción de la longitud entre dos puntos sujetos (1 = sin otros arriostramientos); los arriostramientos se toman equidistantes desde el primero. Los factores K multiplican la longitud para el pandeo. La tabla y el informe muestran las longitudes usadas. No se verifica si esos miembros lo sujetan de verdad: un ingeniero debe confirmar las longitudes y K. La cabeza de un pilar a la que llega una viga no se toma como libre, aunque nada la sujete en el otro sentido, y tampoco un pórtico que puede desplazarse: escriba K para ellos.

## Qué no se comprueba

Un miembro muestra **no comprobado**, con el motivo, en lugar de un número, cuando su sección no es una forma que conocen las comprobaciones (ángulos, UPN; los tubos rectangulares y redondos se comprueban cuando sus paredes son compactas), cuando es un perfil personalizado (soldado) y la norma es el Eurocódigo, o cuando una parte es esbelta (AISC) o de clase 4 (Eurocódigo) en flexión.

Los **perfiles en I soldados** (un perfil en I personalizado: tres chapas, dos alas iguales, sin rigidizadores) se comprueban con AISC 360: los límites del ala con kc, las almas no compactas (F4) o esbeltas (F5) y el cortante sin rigidizadores (G2.1). No se comprueba la soldadura entre el alma y las alas, así que como máximo dicen *cumple, comprobado parcialmente*; un alma más fina de lo que F13.2 permite sin rigidizadores aparece *no comprobado* a flexión.

También muestra **no comprobado** cuando su esfuerzo principal no tiene comprobación aquí:

- torsión que usa el miembro más que todo lo comprobado, o más de un quinto de su resistencia de fluencia a cortante;
- compresión en un tubo de pared esbelta (AISC) o en una sección con una parte de clase 4 (Eurocódigo), de más del 1 % de su resistencia de fluencia, de más del 5 % de su resistencia a pandeo, o mayor que todo lo comprobado;
- compresión con un extremo libre de desplazarse, cuando el miembro cumple con su K y no cumpliría con K = 2. Escriba K = 2 o más.

Un miembro aparece como *cumple, comprobado parcialmente*, con el motivo, cuando ese esfuerzo es menor: torsión de más del 1 % de la resistencia de fluencia a cortante, cualquier compresión en un tubo o una sección así, compresión con un extremo libre y K menor que 2, de más del 1 % de la resistencia a pandeo con K = 2. También el que termina en una unión donde la pieza siguiente sigue en línea y nada sujeta la unión en una dirección: su longitud de pandeo real es mayor que la usada. El porcentaje y el color del miembro son de lo que se comprobó.

Las soldaduras de los nudos tienen [su propia comprobación](topic:weld-checks). Algunas uniones tienen [una comprobación según EN 1993-1-8](topic:connection-checks). Tampoco están incluidos: torsión, pandeo por cortante junto con flexión, comprobación de uniones atornilladas según AISC 360, fatiga, incendio y detallado sísmico. Los miembros de hormigón y las cargas sísmicas tienen [sus propias comprobaciones](topic:concrete-and-seismic). Véase [Aún no incluido](topic:not-built-yet).

## El informe

{{ui:Report (PDF)}} e {{ui:Report (CSV)}} incorporan las tablas de cálculo una vez que haya hecho la comprobación: las ediciones de las normas, los ajustes y los valores del Anexo Nacional, el aprovechamiento por miembro, cada cláusula utilizada y, para cada miembro, la solicitación, la capacidad y el aprovechamiento de cada comprobación en su combinación que gobierna.
