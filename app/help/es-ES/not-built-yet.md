---
title: Lo que todavía no está disponible
summary: Lo que esta versión temprana de DetailCraft aún no puede hacer y qué hacer hoy en su lugar.
keywords: límites, limitaciones, falta, hoja de ruta, no compatible, próximamente, previsto, alternativa, pendiente
from: 20b506d8
---

DetailCraft es una versión temprana. Esta página indica lo que todavía no hace, para que pueda planificar. Nada de lo que aquí se indica es una promesa de fecha.

## Modelado

| Aún no | Alternativa, hoy |
|---|---|
| Arrastrar un extremo de una pieza (estirarla) | Edite {{ui:Inicio}} o {{ui:Final}} en {{ui:Extremos (x, y, z mm)}} del panel {{ui:Propiedades}} |
| Un filtro de selección por cualquier propiedad, o por varias a la vez | A partir de una pieza seleccionada, {{ui:Seleccionar similares}} (tipo y perfil), {{ui:Seleccionar mismo material}}, {{ui:Seleccionar misma fase}} o {{ui:Seleccionar mismo conjunto}} ([Seleccionar todo lo que se parece a lo seleccionado](topic:copy-paste#select-everything-like-the-selection)); o arrastre una ventana y luego {{key:Shift}}+clic para quitar piezas |
| Reflejar en un plano inclinado; elegir con el puntero la línea de un giro; matrices a lo largo de una trayectoria o en dos direcciones a la vez | Reflejar funciona en planta; girar, en planta o alrededor de una línea que usted escribe; una matriz hace copias en línea o girando en planta ([Crear una matriz de la selección](topic:select-and-change#array-a-selection)): haga la matriz de la primera fila y luego la de toda la fila ([Seleccionar por ventana, mover, girar, reflejar y cambiar muchas piezas](topic:select-and-change)) |
| Puntos fuera de la rejilla al hacer clic | Coloque sobre la rejilla y luego escriba las coordenadas de los extremos |
| Alzados según líneas de rejilla numeradas; vistas guardadas; planos de trabajo | Use {{ui:3D}} o {{ui:Añadir por rejilla}} |
| Agujeros dibujados como cortes reales en la vista 3D | Los agujeros se ven como tapones oscuros; son reales en todas las exportaciones |
| Piezas curvas en la comprobación de colisiones, el análisis y los archivos IFC y USD; conexiones que sigan el arco | Curvar una pieza en {{ui:Propiedades}}: se dibuja en arco y se fabrica por su longitud desarrollada ([Curvar una pieza](topic:place-members#curve-a-member-rolled)); compruebe sus conexiones a mano |
| Recortes en ángulo, recortes en angulares y tubos redondos, otros cortes y herrajes | Recortes en perfiles en I, perfiles en U y tubos rectangulares, a escuadra o con radio en la esquina interior ([Añadir taladros y cortes](topic:holes-and-copes#add-a-cope)) |
| Placas plegadas en la comprobación de colisiones; plegar una placa con contorno propio; plegados a lo largo | Plegar una placa rectangular a lo ancho en {{ui:Propiedades}} ([Plegar una placa](topic:plates-and-profiles#bend-a-plate)) |
| Agujeros que añada en cantoneras y tubos redondos | Los agujeros de cantonera solo proceden de las [cartelas de diagonal](topic:brace-gussets) |
| Planos y listas en pies y pulgadas; rejillas, niveles y perfiles a medida escritos en pies y pulgadas | Van en milímetros (25.4 por pulgada). Casi todas las demás longitudes se pueden escribir en pies y pulgadas ([Longitudes en pies y pulgadas](topic:select-and-change#lengths-in-feet-and-inches)) |
| Editar o quitar un perfil a medida | Añada un perfil corregido con un nombre nuevo |

## Escaleras

| Aún no | Alternativa, hoy |
|---|---|
| Pasamanos, descansillos, rodapiés, peldaños de rejilla, escaleras de caracol y de dos tramos en U | Solo tramos rectos; consulte [Escaleras](topic:stairs) |
| Cortes de extremo de zancas contra los forjados | Zancas con corte a escuadra; córtelas en el software de su taller |

## Conexiones

DetailCraft construye siete conexiones: una cartela de diagonal (consulte [Cartelas de diagonal](topic:brace-gussets)); un empalme atornillado entre dos piezas de un mismo perfil en I (consulte [Empalmes](topic:splices)); un inglete entre dos perfiles en I que se encuentran en ángulo, solo cortado o con placas de extremo atornilladas (consulte [Juntas a inglete](topic:mitres)); una placa de extremo atornillada, enrasada o prolongada, desde una viga horizontal de perfil en I colocada en posición normal (no girada) hasta el ala o el alma de un pilar de perfil en I; una placa de cortante desde una viga (cuadrada, sesgada o inclinada) hasta el ala o el alma de un pilar; [chapas de ala](topic:flange-plates) con una cartela de cortante, una unión a momento desde una viga de perfil en I derecha y a escuadra en planta hasta el ala o el alma de un pilar de perfil en I; y una placa base de pilar con cuatro pernos de anclaje.

| Aún no | Alternativa, hoy |
|---|---|
| Placas de extremo sesgadas o inclinadas | Use [placas de cortante](topic:shear-tabs), que admiten vigas sesgadas e inclinadas |
| Cartabones; placas de relleno de empalme y empalmes entre tamaños distintos; cartelas de esquina soldadas a viga y pilar; cartelas achaflanadas | Detállelos en otro software, o añada placas y agujeros a mano como piezas sueltas; consulte [Empalmes](topic:splices) y [Cartelas de diagonal](topic:brace-gussets) |
| Rigidizadores de placa base biselados o ahusados; agujeros de mortero; el hueco de la zapata para una llave de cortante | Rigidizadores rectangulares; consulte [Placas base](topic:base-plates) |
| Ménsulas; ingletes soldados a tope; rigidizadores en un inglete alineados con las alas del otro elemento | Un [inglete](topic:mitres) con placas de extremo y rigidizadores de alma, o un inglete simple; añada otras placas a mano como piezas sueltas |
| Comprobaciones de diseño de la conexión (resistencia) | Compruebe las conexiones con los cálculos de su ingeniero; DetailCraft solo avisa de la distancia al borde y del espaciamiento |
| Agujeros alargados | Solo agujeros redondos |

## Análisis

| Aún no | Alternativa, hoy |
|---|---|
| Comprobaciones de diseño más allá de los perfiles en I y los tubos de acero: cantoneras, perfiles en U, perfiles soldados con el Eurocódigo o con rigidizadores, alas desiguales o canto variable, piezas esbeltas a flexión, tubos de pared esbelta, piezas de clase 4, torsión, conexiones; hormigón: esbeltez frente a desplazamiento lateral, torsión, detallado sísmico, losas y muros | La pestaña {{ui:Análisis}} comprueba perfiles en I y tubos de acero según AISC 360 o EN 1993-1-1 ([Comprobar piezas de acero según una norma de diseño](topic:design-checks)); el resto lo deja marcado como «no comprobado»; un ingeniero revisa todo |
| Análisis de pandeo y de vibración | El análisis de segundo orden es solo P-Delta (elástico); no hay análisis de pandeo (modal, espectro de respuesta, historia en el tiempo y pushover están en la pestaña Análisis) |
| Comprobaciones de diseño revisadas por un ingeniero | Hasta entonces son solo una ayuda: compruebe dos o tres piezas a mano o en el software de su ingeniero antes de fiarse de ellas |
| Cargas de forjado, de viento y de nieve generadas automáticamente a partir de áreas | Aplique las cargas a las piezas a mano, en kN/m o kN |
| Desplazamientos de piezas, uniones excéntricas, diagonales solo a tracción, placas y cimentaciones en el pórtico | Las piezas se analizan sobre sus líneas de trabajo; las diagonales resisten tracción y compresión |

## Armadura

| Aún no | Alternativa, hoy |
|---|---|
| Pilares redondos, espirales, vigas inclinadas o curvas, losas que no sean rectangulares, muros que no sean rectos | Vigas, pilares, losas y muros rectangulares ([Detallar hormigón armado](topic:reinforced-concrete)) |
| Barras colocadas a mano en 3D, o repartidas a lo largo de una trayectoria 3D | Barras colocadas según una regla sobre un ancho o una zona: número fijo, separación máxima, número a una separación, luz libre mínima; las barras principales de una viga por luz libre mínima ([Colocar según una regla](topic:reinforced-concrete#set-out-by-a-rule)) |
| Barras acodadas para formar un solape | Solapes escalonados, a intervalos iguales o en las posiciones que escriba (o arrastrados a lo largo de la barra de una viga), con zonas libres de solapes ([Dónde van los solapes](topic:reinforced-concrete#where-the-laps-go)) |
| Barras de esquina en huecos, armadura de punzonamiento, armado sísmico (ACI 318-19 capítulo 18) | Refuerzos (trimmers) a cada lado de un hueco; compruebe el resto usted mismo |
| Leer los archivos propios de un programa de cálculo estructural | Exporte IFC desde él: sus IfcReinforcingBar entran como barras ([Barras de un archivo IFC](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Códigos de forma distintos de recta, un doblez y en U; tipos de ACI 315 para barras rectas y con un gancho | Las tres formas se imprimen como BS 8666 00, 11, 21 o ACI tipo 2; consulte [Referencia de armaduras](topic:rebar-reference) |
| Comprobaciones de la armadura según CSA A23.3; barras canadienses 45M y 55M | [Barras canadienses 10M–35M](topic:rebar-reference#canadian-metric-bars-csa-g30-18), comprobadas según ACI 318-19 o EN 1992-1-1; compruebe usted CSA A23.3 |

## Planos y exportaciones

| Aún no | Alternativa, hoy |
|---|---|
| Vistas de disposición general sobre rejillas sesgadas | Plantas y alzados sobre las rejillas rectas ([Planos de conjunto y de disposición general](topic:drawings)) |
| Símbolos de soldadura en planos de taller de una sola pieza; soldaduras a tope que no sean de bisel | Los planos de conjunto llevan símbolos de soldadura en ángulo, CJP y PJP (bisel simple o doble); el plano de taller indica la soldadura en texto |
| Editar un plano en la aplicación | Cambie el modelo y vuelva a generar el plano; anote el PDF con una aplicación de PDF como MarkupCraft |
| El modelo a escala real en el espacio modelo con las hojas como presentaciones | Cada hoja es un DWG o DXF a tamaño real del papel, con objetos de cota ([Planos de conjunto y de disposición general](topic:drawings#download)) |
| Agujeros NC en tubos redondos, recortes en cantoneras y tubos redondos en archivos NC | No se escriben; consulte [Campos del archivo NC](topic:nc1-fields) |
| Marcas en archivos NC aparte de la marca de pieza y de las placas soldadas a un perfil en I | Esas dos se escriben cuando usted las activa; consulte [Marcado para la máquina](topic:nc-export#markings-for-the-machine). Las preparaciones de bordes para soldar en placas se escriben con el ángulo y la distancia de la norma y como texto de cabecera, y los agujeros avellanados como agujeros simples con texto de cabecera; consulte [Preparación de bordes para soldar](topic:weld-preparation) |
| Agujeros de tornillos, tornillos, soldaduras y cimentaciones en la exportación USD | Están en las salidas IFC, NC y de lista de materiales; consulte [Exportar el modelo de acero a USD](topic:usd) |
| Traer conexiones, cimentaciones, placas plegadas, agujeros alargados o rectangulares y agujeros en tubos redondos desde un archivo IFC | {{ui:Importar IFC}} trae vigas, pilares, piezas, placas, rejillas, niveles, agujeros redondos, recortes, tornillos y barras de armadura, y su informe enumera lo que dejó fuera |
| Diseños de informe personalizados | Los tres archivos CSV |

## Paneles

| Aún no | Alternativa, hoy |
|---|---|
| Mover los informes de la parte inferior ({{ui:Problemas}}, {{ui:Lista de materiales}}, {{ui:Tabla de doblado}}) | Solo se mueven los paneles {{ui:Modelo}} y {{ui:Propiedades}}. Consulte [Organizar los paneles](common:arrange-panels) |

## Trabajo en equipo y guardado

| Aún no | Alternativa, hoy |
|---|---|
| Guardado en la nube y sincronización entre ordenadores | Guarde los archivos `.detailcraft` y compártalos como cualquier otro archivo. El guardado en la nube todavía no está disponible |
| Cursores de otras personas y etiquetas de «está editando» en una sesión de TeamWork; rejillas, niveles y fases combinados elemento a elemento | Las ediciones siguen combinándose (rejillas, niveles y fases se combinan por completo; gana el cambio más reciente); consulte [Detallar una estructura en equipo, en directo](topic:work-live) |
| Enlaces de invitación a una sesión de TeamWork por internet | Únase con un código corto en la misma red |

## Plataformas

- DetailCraft está pensado para pantallas de escritorio, portátil o tableta. También funciona en el móvil: el modelo conserva la pantalla y los paneles, y los informes se abren como hojas desde una barra inferior, pero hay poco espacio para los paneles.
- Para usarlo sin conexión, primero debe guardar DetailCraft para uso sin conexión, con {{ui:Guardar para uso sin conexión}} en la barra de la aplicación; cuando muestre {{ui:Listo sin conexión}}, todo lo de esta versión funciona sin conexión. Consulte [Trabajo sin conexión](common:offline).

Si alguna de estas carencias bloquea su trabajo, háganoslo saber a través de la [página de soporte](https://getcadcraft.com/support); nos ayuda a decidir qué desarrollar después.
