---
title: Revisar una conexión según EN 1993-1-8
summary: Escriba las fuerzas en una placa de cortante, placa de extremo, placa base o placa de nudo atornillada y vea revisados sus pernos, placas y soldaduras, o revise todas las conexiones a la vez con las fuerzas del análisis.
keywords: revisión de conexión, EN 1993-1-8, Eurocódigo 3, cortante en pernos, aplastamiento, desgarro en bloque, placa de cortante, placa de extremo, placa base, anclas, soldadura, JRC, resistencia, utilización, ingeniero
from: 2a6d7535
---

:::warning
Para que la revise un ingeniero. Es una ayuda hasta que uno la haya revisado. Sigue EN 1993-1-8 tal como lo publica el informe del JRC EUR 27346 (2015), y cada fila nombra su cláusula y la página del informe. No revisa la columna ni la viga a la que se hace la conexión: use {{ui:Análisis}} › {{ui:Revisiones de diseño}} para los miembros.
:::

## Revisar una conexión con fuerzas escritas a mano

1. Elija {{ui:Seleccionar}} y haga clic en una conexión (una placa de cortante, placa de extremo, placa base o placa de nudo), o en cualquiera de sus placas o pernos.
2. En el panel {{ui:Propiedades}}, busque {{ui:Revisión según EN 1993-1-8}}.
3. Escriba el cortante {{ui:Cortante VEd (kN)}}. Una placa base y una placa de nudo también admiten una fuerza axial, con tensión o compresión, y una placa base un momento {{ui:Momento MEd (kNm)}}.
4. Lea la tabla: cada componente con su cláusula, la página del informe, la fuerza sobre él (Ed), su resistencia (Rd) y la utilización Ed / Rd. Una fila por encima de 1 queda marcada y la conexión aparece en {{ui:Problemas}}.

En una placa de cortante, la tabla empieza por la resistencia del grupo de pernos VRd: el número de pernos multiplicado por el menor entre el cortante de un perno y su aplastamiento en la placa y en el alma de la viga.

### Qué se revisa

| Conexión | Se revisa |
|---|---|
| Placa de cortante | pernos a cortante, aplastamiento en la placa y en el alma de la viga, desgarro en bloque de ambos, cortante y flexión de la placa (el momento es V por la distancia desde la cara de la columna a la línea de pernos) y las soldaduras |
| Placa de extremo, solo cortante | cortante del alma de la viga, pernos a cortante, aplastamiento en la placa y en la columna, soldaduras del alma |
| Placa base | concreto bajo la placa, y con momento la sección en T y el concreto juntos; al levantarse, las anclas a tensión y la flexión de la placa; cortante en la base por fricción y por las anclas |
| Placa de nudo con angular o pletina atornillados | pernos, aplastamiento en la diagonal y en la placa de nudo, sección bruta y neta de la diagonal, la soldadura al soporte como una fuerza repartida en su longitud |
| Placa de nudo con un tubo ranurado sobre ella y soldado | sección bruta y neta del tubo, las soldaduras a lo largo de sus ranuras y la soldadura al apoyo, cada una como una fuerza repartida en su longitud; no la propia placa de nudo |

### Qué no se revisa

- Una placa de extremo que transmite momento (necesita el método de componentes). Dice "no revisado".
- El ángulo de una viga que llega sesgada o con pendiente a su apoyo. Su placa de cortante o placa de extremo se calcula como si la viga llegara a escuadra y a nivel, y la tabla no lo indica: haga que su ingeniero revise esa conexión.
- Una placa de cortante en el alma de otra viga. Dice "no revisado".
- [Placas de patín](topic:flange-plates), empalmes e ingletes. Dicen "no revisado".
- Pernos pretensados, conexiones largas, placas de relleno, agujeros sobredimensionados y alargados, efecto palanca, y la columna o la viga a la que se hace la conexión.
- Al levantarse, la soldadura de la columna a la placa base, el agarre de las anclas en el concreto, y las anclas a tensión y cortante a la vez.
- Un solo angular atornillado por un ala pierde resistencia por su excentricidad; esa reducción no está incorporada.
- Un tubo atornillado a su placa de nudo con una placa en su extremo. Dice "no revisado".
- Una conexión con un diámetro de perno o de ancla de 0, un agujero más pequeño que su perno o su ancla, dos de ellos más juntos que el diámetro de uno o de su agujero, o una soldadura sin tamaño (0 o PENDIENTE); y una conexión que no se pudo formar. Dice "no revisado" y nombra lo que no se revisó; una fila por encima de 1 sigue sin pasar.
- Una conexión en el extremo de un miembro [demasiado corto para sus conexiones](topic:troubleshooting#this-member-is-too-short-for-its-connections), cuando sus propias soldaduras, pernos o placas están entre lo que no tiene espacio; y todas las conexiones de un miembro del que no queda nada. Dice "no revisado" y por qué; una fila por encima de 1 sigue sin pasar. Las demás conexiones del miembro se revisan como antes.

## Valores EN

La revisión necesita una clase de perno EN y un grado de placa EN. Una conexión con grados US (A325, A36) nunca se convierte: dice "La revisión EN necesita una clase de perno y un grado de placa EN". Presione {{ui:Usar valores EN}} para fijar la clase de perno 8.8 y el grado de placa S355, o escríbalos en los parámetros {{ui:Clase de perno (EN)}} y {{ui:Material de la placa}} (S235, S275, S355 o S450). Una clase de perno vacía se lee como 8.8 cuando el proyecto se diseña según EN (Análisis › Revisiones de diseño).

El grado de la viga, la columna o la diagonal es el material del propio miembro cuando es un grado EN; si no, el grado de diseño EN del proyecto.

Una placa base necesita además una clase de concreto (de C12/15 a C50/60). {{ui:Concreto más allá de la placa (mm)}} y {{ui:Profundidad del concreto (mm)}} valen 0 por defecto, lo que no cuenta confinamiento del concreto: la lectura segura. Las anclas usan la clase de perno o una resistencia que usted escriba en {{ui:Resistencia última de la varilla de anclaje fuk (MPa)}}.

Los factores parciales son los valores editables del Anexo Nacional de Análisis › Revisiones de diseño. Los nuevos son el factor del concreto γc (1.5) y βj (2/3).

## Revisar todas las conexiones desde el análisis

1. Ponga cargas en los miembros, ejecute el análisis y haga las combinaciones de resistencia ({{ui:Análisis}} › {{ui:Revisiones de diseño}}).
2. Presione {{ui:Revisar conexiones}} en la pestaña Análisis.
3. Cada conexión recibe una fila: la combinación de resistencia más desfavorable, su utilización y la revisión que gobierna. Una conexión por encima de 1 se lista en {{ui:Problemas}}.

Las fuerzas vienen del extremo del miembro en el que está la conexión. Una placa de cortante se revisa solo a cortante; su momento propio es V por e. Si esa viga, o una con placa de extremo, lleva además una fuerza axial que cuente, la conexión dice "sin revisar", igual que una placa base con un momento que el método no cubre. Una conexión que no está en el análisis, o que no tiene valores EN, lo dice.

## El piloto automático

En la pestaña {{ui:Piloto automático}}, {{ui:Contar los pernos por}} {{ui:EN 1993-1-8}} da el número de pernos a partir del menor entre el cortante de un perno y su aplastamiento, con clase 8.8 y placas S355. Las conexiones que agrega llevan esos valores EN. Sigue dimensionando solo los pernos: revise el resultado, que puede marcar la soldadura.
