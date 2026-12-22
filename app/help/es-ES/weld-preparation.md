---
title: Preparación de bordes para soldar y agujeros avellanados
summary: Dé a un borde de placa una preparación de soldadura (tipo de chaflán, ángulo, cara de raíz, separación de raíz, cara) y a un agujero un avellanado para soldar una barra, y véalos en los planos de taller, la lista de preparaciones, el DXF de corte y el archivo NC.
keywords: preparación de soldadura, preparación de bordes, chaflán, bisel, V simple, V doble, chaflán simple, chaflán doble, cara de raíz, separación de raíz, ranura, avellanado, agujero cónico, cono, barra insertada, soldadura de tapón, NC, DSTV, DXF, plano de taller
from: 28db65af
---

Un borde de placa puede llevar una **preparación de bordes para soldar**: el borde se corta en ángulo para que la soldadura alcance todo el espesor. No es un corte de esquina. Un agujero puede llevar un **avellanado**: un cono cortado en una cara para poder soldar una barra pasada por él. Ambos se guardan en el modelo, se muestran en los planos, se listan y se envían al taller hasta donde lo permite cada formato de archivo.

## Preparar un borde de placa

1. Seleccione una placa. En sus propiedades, busque **Preparación de bordes para soldar**.
2. Elija el **Borde**. Los bordes siguen el contorno de la placa en orden; cada uno se lista con su longitud y sus dos posiciones de extremo medidas desde la esquina inferior izquierda de la placa. En una placa de forma libre son los números de esquina de su plano (el borde 1 va de la esquina 1 a la esquina 2).
3. Elija el **Tipo**: V simple, V doble, chaflán simple o chaflán doble.
4. Rellene el **Ángulo de bisel** (de 5 a 75 grados), la **Cara de raíz** (la parte recta del borde que se deja; 0 es un filo de cuchillo), la **Separación de raíz** hasta la otra placa (de 0 a 40 mm) y la **Cara cortada**: próxima (la cara que mira el plano de taller) o lejana (la cara que queda detrás).
5. Pulse **Fijar preparación en este borde**. Fijar otra en el mismo borde sustituye a la primera. La cruz (a la derecha de una preparación listada) la quita.

Qué significan los números:

- El ángulo es el chaflán del borde de esta placa, medido desde la normal a la cara. Un chaflán de 30 grados en cada una de dos placas forma una ranura en V de 60 grados.
- En el borde de una placa, una V simple y un chaflán simple se cortan igual. La palabra indica al taller si la otra placa también se corta (V) o queda recta (chaflán).
- Un tipo doble corta las dos caras y deja la cara de raíz en el centro.
- La cara de raíz debe ser menor que el espesor de la placa. La profundidad del chaflán es el espesor menos la cara de raíz (en un tipo doble, la mitad de eso en cada cara).
- La separación de raíz es una nota para la soldadura; no cambia la placa.

Los pesos no cambian: DetailCraft cuenta el peso de una pieza antes de descontar agujeros, cortes y chaflanes, así que un chaflán no cambia un peso, un total de masa ni una cantidad.

## Avellanar un agujero

1. Seleccione el elemento que tiene el agujero. En **Agujeros avellanados**, elija el **Agujero**.
2. Indique el **Diámetro del avellanado** (mayor que el del agujero), el **Ángulo incluido** (de 10 a 170 grados, 90 para empezar) y la cara a la que **Se abre**.
3. Pulse **Avellanar este agujero**.

La profundidad se deduce de los dos diámetros y del ángulo y se muestra con el agujero. Se rechaza un avellanado que atravesaría todo el espesor.

## Dónde aparece

- **Plano de taller** de una placa: una línea discontinua dentro de cada borde preparado con su marca (la marca de la pieza y `-G1`, `-G2`), un croquis de la ranura con el ángulo, la cara de raíz y la separación, y una fila por cada preparación y cada agujero avellanado (`-C1`, `-C2`). El círculo grande de un agujero avellanado se dibuja en la vista de la cara, continuo cuando se abre a la cara que mira y discontinuo cuando se abre por detrás. La tabla de agujeros cuenta los agujeros avellanados en sus propias líneas.
- **Planos de conjunto:** una línea de nota por cada preparación y agujero avellanado, con su marca y la pieza en la que está.
- **Lista de preparaciones:** en la pestaña Soldaduras (véase [Lista de soldaduras](topic:weld-list)), una línea por cada borde preparado y cada agujero avellanado, como tabla, CSV o JSON. Es una lista distinta de la lista de soldaduras.
- **Archivo de corte (DXF):** una placa con preparación o avellanado recibe una capa `PREP` de notas de texto. Nada de esa capa es un corte, así que un programa de corte debe saltarse la capa. Una placa sin ninguna de las dos se escribe exactamente como antes.
- **Archivo NC (DSTV):** la norma tiene un lugar para una preparación de soldadura después del radio de un punto del contorno: el ángulo de corte por llama y una distancia. DetailCraft los escribe ahí para un tipo simple o doble (más para la cara próxima, menos para la cara lejana; la distancia es el tamaño vertical que queda al otro lado, la cara de raíz para una sola cara cortada). Se escribieron a partir del texto y el croquis de la norma; ninguna máquina los ha leído todavía, así que compruebe la primera pieza en su propio programa. Cada preparación se escribe también como una línea de texto simple en las cuatro líneas libres de la cabecera.
- **Agujeros avellanados en el archivo NC:** la marca de avellanado de la norma lleva un diámetro y una profundidad, no el diámetro grande y el ángulo. Por eso el agujero se escribe como agujero simple y el avellanado como una línea de texto en la cabecera. Compruebe esa línea con el plano.
- **IFC:** las preparaciones y los avellanados no se escriben en el archivo IFC.

## Límites

- Las preparaciones están solo en placas (una placa libre, una placa de forma libre o una placa de una viga de canto variable), no en las placas que crea una conexión; las [chapas de ala](topic:flange-plates) con soldadura de penetración toman la suya de los ajustes de la unión. Los avellanados están en agujeros que añade usted mismo, en cualquier elemento.
- Al reflejar una placa, cada preparación se mantiene en el mismo borde físico. Si cambia el contorno de una placa de modo que un borde ya no existe, su preparación se lista como desaparecida y se puede quitar.
- Un borde que es un arco se lista y se dibuja por su cuerda recta entre los dos extremos (longitud y línea discontinua); el ángulo NC se escribe para el borde entero.
- Las versiones anteriores abren el archivo e ignoran estos valores.

Véase también [Campos del archivo NC](topic:nc1-fields), [Chapas de cualquier forma](topic:shaped-plates) y [Lista de soldaduras](topic:weld-list).
