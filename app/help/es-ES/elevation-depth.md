---
title: Definir hasta dónde mira un alzado
summary: Elija hasta qué distancia a cada lado de una línea de rejilla muestra un alzado, para un alzado o para todo el proyecto, en la vista y en los planos.
keywords: alzado, profundidad, banda, 1 m, hasta dónde, cada lado, línea de rejilla, profundidad de sección, vista de alzado, plano de alzado, grosor de vista
from: 6e3e0387
---

Un alzado mira a una línea de rejilla y muestra los elementos que están dentro de una profundidad a cada lado de ella. La profundidad empieza en 1 m (1000 mm) por cada lado. Puede fijarla para un alzado o como valor por defecto para todos los alzados. La vista de alzado en {{ui:Alzado}}, su selección por ventana y los planos de alzado usan la misma profundidad, así que lo que ve es lo que se dibuja.

## Un alzado

1. Elija {{ui:Alzado}} y seleccione la línea de rejilla con letra.
2. En la casilla {{ui:Profundidad}} de la barra de vista, escriba la distancia en milímetros, por ejemplo `2500`, y pulse {{key:Enter}}. La vista se corta de nuevo al instante.
3. Vacíe la casilla para volver al valor por defecto del proyecto.

## Todos los alzados, y las líneas numeradas

En el panel {{ui:Modelo}}, bajo {{ui:Rejillas}}, {{ui:Profundidad de alzado, predeterminada}} fija el valor por defecto para todo el proyecto. Debajo hay una casilla para cada alzado, primero las líneas con letra y después las numeradas (los planos de alzado incluyen ambas; la vista muestra las que tienen letra). Una casilla vacía usa el valor por defecto. Elija {{ui:Aplicar profundidades}}.

Se aceptan profundidades de 50 mm a 100.000 mm; de 500 a 3000 es lo habitual. Un valor que no es un número lo dice y no cambia nada. Cada cambio es un paso de deshacer.

## Conviene saber

- La profundidad se guarda en el archivo del proyecto. Un archivo hecho antes de este ajuste se abre con 1 m en todas partes.
- Cada plano de alzado dice su profundidad bajo el título ("muestra los elementos a menos de 2500 de la línea").
- Aplicar rejillas nuevas conserva la profundidad de cada línea que conserva su etiqueta.
- Las plantas no cambian: una planta sigue cortando lo que está a más de 1.5 m por encima de su nivel.

Véase también [Configurar rejillas y niveles](topic:grids-and-levels) y [Planos](topic:drawings).
