---
title: Comprobar una unión según EN 1993-1-8
summary: Escriba los esfuerzos en una cartela de cortante, chapa de testa, placa base o cartela atornillada y vea comprobados sus tornillos, placas y soldaduras, o compruebe todas las uniones a la vez con los esfuerzos del análisis.
keywords: comprobación de unión, EN 1993-1-8, Eurocódigo 3, cortante en tornillos, aplastamiento, desgarro en bloque, cartela de cortante, chapa de testa, placa base, barras de anclaje, soldadura, JRC, resistencia, aprovechamiento, ingeniero
from: 2a6d7535
---

:::warning
Para que la revise un ingeniero. Es una ayuda hasta que uno la haya revisado. Sigue EN 1993-1-8 tal como lo publica el informe del JRC EUR 27346 (2015), y cada fila nombra su artículo y la página del informe. No comprueba el pilar ni la viga a los que se hace la unión: use {{ui:Análisis}} › {{ui:Comprobaciones de cálculo}} para los elementos.
:::

## Comprobar una unión con esfuerzos escritos a mano

1. Elija {{ui:Seleccionar}} y haga clic en una unión (una cartela de cortante, chapa de testa, placa base o cartela), o en cualquiera de sus placas o tornillos.
2. En el panel {{ui:Propiedades}}, busque {{ui:Comprobación según EN 1993-1-8}}.
3. Escriba el cortante {{ui:Cortante VEd (kN)}}. Una placa base y una cartela también admiten un esfuerzo axial, con tracción o compresión, y una placa base un momento {{ui:Momento MEd (kNm)}}.
4. Lea la tabla: cada componente con su artículo, la página del informe, el esfuerzo sobre él (Ed), su resistencia (Rd) y el aprovechamiento Ed / Rd. Una fila por encima de 1 queda marcada y la unión aparece en {{ui:Problemas}}.

En una cartela de cortante, la tabla empieza por la resistencia del grupo de tornillos VRd: el número de tornillos multiplicado por el menor entre el cortante de un tornillo y su aplastamiento en la placa y en el alma de la viga.

### Qué se comprueba

| Unión | Se comprueba |
|---|---|
| Cartela de cortante | tornillos a cortante, aplastamiento en la placa y en el alma de la viga, desgarro en bloque de ambos, cortante y flexión de la placa (el momento es V por la distancia desde la cara del pilar a la línea de tornillos) y las soldaduras |
| Chapa de testa, solo cortante | cortante del alma de la viga, tornillos a cortante, aplastamiento en la placa y en el pilar, soldaduras del alma |
| Placa base | hormigón bajo la placa, y con momento el perfil en T y el hormigón juntos; al levantarse, las barras de anclaje a tracción y la flexión de la placa; cortante en la base por rozamiento y por las barras |
| Cartela con angular o pletina atornillados | tornillos, aplastamiento en la diagonal y en la cartela, sección bruta y neta de la diagonal, la soldadura al apoyo como una fuerza repartida en su longitud |
| Cartela con un tubo ranurado sobre ella y soldado | sección bruta y neta del tubo, las soldaduras a lo largo de sus ranuras y la soldadura al apoyo, cada una como una fuerza repartida en su longitud; no la propia cartela |

### Qué no se comprueba

- Una chapa de testa que transmite momento (necesita el método de componentes). Dice "no comprobado".
- El ángulo de una viga que llega sesgada o con pendiente a su apoyo. Su cartela de cortante o chapa de testa se calcula como si la viga llegara a escuadra y a nivel, y la tabla no lo indica: haga que su ingeniero compruebe esa unión.
- Una cartela de cortante en el alma de otra viga. Dice "no comprobado".
- [Chapas de ala](topic:flange-plates), empalmes e ingletes. Dicen "no comprobado".
- Tornillos pretensados, uniones largas, chapas de relleno, agujeros sobredimensionados y alargados, efecto palanca, y el pilar o la viga a los que se hace la unión.
- Al levantarse, la soldadura del pilar a la placa base, el agarre de las barras de anclaje en el hormigón, y las barras a tracción y cortante a la vez.
- Un solo angular atornillado por un ala pierde resistencia por su excentricidad; esa reducción no está incorporada.
- Un tubo atornillado a su cartela con una chapa en su extremo. Dice "no comprobado".
- Una unión con un diámetro de tornillo o de barra de 0, un agujero más pequeño que su tornillo o su barra, dos de ellos más juntos que el diámetro de uno o de su agujero, o una soldadura sin tamaño (0 o PENDIENTE); y una unión que no se pudo formar. Dice "no comprobado" y nombra lo que no se comprobó; una fila por encima de 1 sigue sin cumplir.
- Una unión en el extremo de un elemento [demasiado corto para sus conexiones](topic:troubleshooting#this-member-is-too-short-for-its-connections), cuando sus propias soldaduras, tornillos o chapas están entre lo que no tiene sitio; y todas las uniones de un elemento del que no queda nada. Dice "no comprobado" y por qué; una fila por encima de 1 sigue sin cumplir. Las demás uniones del elemento se comprueban como antes.

## Valores EN

La comprobación necesita una clase de tornillo EN y un grado de placa EN. Una unión con grados US (A325, A36) nunca se convierte: dice "La comprobación EN necesita una clase de tornillo y un grado de placa EN". Pulse {{ui:Usar valores EN}} para fijar la clase de tornillo 8.8 y el grado de placa S355, o escríbalos en los parámetros {{ui:Clase de tornillo (EN)}} y {{ui:Material de la placa}} (S235, S275, S355 o S450). Una clase de tornillo vacía se lee como 8.8 cuando el proyecto se diseña según EN (Análisis › Comprobaciones de cálculo).

El grado de la viga, el pilar o la diagonal es el material del propio elemento cuando es un grado EN; si no, el grado de diseño EN del proyecto.

Una placa base necesita además una clase de hormigón (de C12/15 a C50/60). {{ui:Hormigón más allá de la placa (mm)}} y {{ui:Profundidad del hormigón (mm)}} valen 0 por defecto, lo que no cuenta confinamiento del hormigón: la lectura segura. Las barras de anclaje usan la clase de tornillo o una resistencia que usted escriba en {{ui:Resistencia última de la barra de anclaje fuk (MPa)}}.

Los coeficientes parciales son los valores editables del Anexo Nacional de Análisis › Comprobaciones de cálculo. Los nuevos son el coeficiente del hormigón γc (1.5) y βj (2/3).

## Comprobar todas las uniones desde el análisis

1. Ponga cargas en los elementos, ejecute el análisis y haga las combinaciones de resistencia ({{ui:Análisis}} › {{ui:Comprobaciones de cálculo}}).
2. Pulse {{ui:Comprobar uniones}} en la pestaña Análisis.
3. Cada unión recibe una fila: la combinación de resistencia más desfavorable, su aprovechamiento y la comprobación que gobierna. Una unión por encima de 1 se lista en {{ui:Problemas}}.

Los esfuerzos vienen del extremo del elemento en el que está la unión. Una cartela de cortante se comprueba solo a cortante; su momento propio es V por e. Si esa viga, o una con chapa de testa, lleva además un esfuerzo axil que cuente, la unión dice "sin comprobar", igual que una placa base con un momento que el método no cubre. Una unión que no está en el análisis, o que no tiene valores EN, lo dice.

## El piloto automático

En la pestaña {{ui:Piloto automático}}, {{ui:Contar los tornillos según}} {{ui:EN 1993-1-8}} da el número de tornillos a partir del menor entre el cortante de un tornillo y su aplastamiento, con clase 8.8 y placas S355. Las uniones que añade llevan esos valores EN. Sigue dimensionando solo los tornillos: compruebe el resultado, que puede marcar la soldadura.
