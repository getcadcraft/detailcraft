---
title: Colocar placas y agregar perfiles personalizados
summary: Coloque placas sueltas por espesor y ancho, y defina sus propias secciones I, de canal, de ángulo, de tubo o de solera.
keywords: placa, plana, perfil personalizado, perfil de usuario, paramétrico, sección, forma, sección transversal, pl
from: cf2e0549
---

## Colocar una placa

Una placa se coloca como una viga: va entre dos intersecciones, con su ancho a lo ancho y su espesor hacia arriba.

1. Elija {{ui:Placa}} en el grupo {{ui:Colocar}}, o presione {{key:P}}.
2. En el panel {{ui:Propiedades}}, ajuste {{ui:Espesor (mm)}} y {{ui:Ancho (mm)}}. El valor predeterminado es 20 x 200 en A36.
3. Ajuste {{ui:Material}} y {{ui:Rotación (°)}} si hace falta. Una rotación de 90 pone la placa de canto.
4. Haga clic en dos intersecciones, o use el formulario {{ui:Agregar por ejes}}.

El nombre de perfil de la placa se escribe `PL<espesor>x<ancho>`, por ejemplo PL20x200. Su longitud es la distancia entre los dos puntos.

Para cambiar el tamaño de una placa colocada, selecciónela y cambie {{ui:Espesor (mm)}} o {{ui:Ancho (mm)}}. Para cualquier otra forma, vea [Placas de cualquier forma](topic:shaped-plates).

Una placa puede tener hasta 500 mm de espesor y 5000 mm de ancho. Una medida fuera de esos límites, o 0, se rechaza: la barra de estado indica la medida y su rango, por ejemplo "Ancho de placa debe ser de 1–5000 mm.", y la placa queda como estaba.

Las placas que usted coloca son piezas propias (marca p, ensamble P). Las placas de extremo y las placas base que hacen las conexiones también son placas, pero se cambian a través de su conexión; vea [Placas de extremo](topic:end-plates).

## Doblar una placa

Una placa rectangular se puede doblar en prensa, a todo su ancho. Seleccione la placa; en {{ui:Dobleces}} del panel {{ui:Propiedades}}, escriba dónde va la línea de doblez ({{ui:A (mm sobre la placa plana)}}, desde el inicio de la placa), el {{ui:Ángulo (°)}}, el {{ui:Sentido}} ({{ui:Hacia arriba}} o {{ui:Hacia abajo}}) y el {{ui:Radio interior (mm)}} (al principio, el espesor de la placa), y elija {{ui:Agregar doblez}}. Agregue más de la misma forma; la cruz junto a un doblez lo quita.

- La línea de la placa es la placa plana tal como se corta: su largo es el largo plano, medido a medio espesor. El primer tramo queda sobre la línea; cada doblez gira lo que viene después.
- {{ui:Hacia arriba}} es hacia la cara superior de la placa, la que muestra su plano de taller.
- Cada doblez ocupa (radio interior + medio espesor) × su ángulo de placa plana. Un doblez que no cabe entre los extremos y el doblez siguiente se rechaza. Una placa admite hasta 8 dobleces.
- La vista 3D, las plantas, las elevaciones y los archivos IFC y USD muestran la placa doblada; su plano de taller la muestra plana, con cada línea de doblez nombrada (B1, B2 …), su posición, una nota por doblez y una vista lateral con sus medidas exteriores. El archivo NC es la placa plana, con sus dobleces en una nota. El plano de ensamble la dibuja plana, como se corta, y lo dice.
- Las revisiones de choques y de constructibilidad, el plan de {{ui:Montaje}} y las soldaduras de punto leídas de un archivo ven la placa plana. Las placas con contorno propio todavía no se pueden doblar.
- {{ui:Importar IFC}} no trae de vuelta una placa doblada: su informe la enumera.
- Un modelo con una placa doblada no se abre en un DetailCraft anterior a las placas dobladas: indica que el archivo es de una versión más nueva.


## Agregar un perfil personalizado

Cuando la sección que necesita no está en el catálogo, créela a partir de sus dimensiones. Un perfil personalizado pertenece al modelo y se guarda con él. Para usarlo en todos los modelos nuevos, guárdelo en Mis perfiles, como se describe en "Guardar un perfil para modelos nuevos" más abajo.

1. En el panel {{ui:Modelo}} de la izquierda, abra {{ui:Perfil personalizado}}.
2. Escriba un {{ui:Nombre}}, por ejemplo `W8x18-custom` o `RHS 120x80x5`. No puede ser un nombre del catálogo ni parecerse a un nombre de placa.
3. Elija una {{ui:Forma}}: {{ui:Sección I}}, {{ui:Canal}}, {{ui:Ángulo de lados iguales}}, {{ui:Tubo rectangular}}, {{ui:Tubo redondo}} o {{ui:Solera}}.
4. Llene las dimensiones que aparecen, todas en milímetros:

| Forma | Dimensiones |
|---|---|
| Sección I | Peralte d, Ancho del patín bf, Alma tw, Patín tf, Radio de empalme r (puede ser 0) |
| Canal | Peralte d, Ancho del patín bf, Alma tw, Patín tf (esquinas a escuadra) |
| Ángulo de lados iguales | Ancho b (cada ala), Espesor t |
| Tubo rectangular | Altura h, Ancho b, Espesor t (radio exterior de esquina 2t) |
| Tubo redondo | Diámetro D, Espesor t |
| Solera | Ancho b, Espesor t |

5. Deje marcada {{ui:Guardar en Mis perfiles}} para tenerlo en todos los modelos nuevos (vea abajo), o desmárquela para conservarlo solo en este modelo.
6. Elija {{ui:Agregar perfil}}.

La barra de estado dice "Perfil "…" agregado; está en todas las listas de perfiles, en Personalizados." Aparece en la lista debajo del formulario y al final de cada lista de {{ui:Perfil}}.

DetailCraft verifica que la forma pueda existir. Verá mensajes como "El alma y los patines no caben dentro del peralte y el ancho.", "El radio de empalme es demasiado grande para el patín." o "La pared es demasiado gruesa." Corrija los números y vuelva a elegir {{ui:Agregar perfil}}.

### Lo que obtienen los perfiles personalizados

- Masa por metro a partir del área × 7850 kg/m³ (los tamaños del catálogo usan el peso publicado).
- Las secciones I personalizadas reciben perforaciones, recortes, placas de extremo, archivos NC y planos de taller, como las secciones I del catálogo.
- Las solera personalizadas se comportan como placas.
- Los canales y tubos personalizados reciben perforaciones; los ángulos y los tubos redondos todavía no.

### Cambiar o quitar un perfil personalizado

Los perfiles propios del modelo aparecen debajo del formulario, cada uno con sus botones.

- {{ui:Editar}} devuelve el nombre y las medidas al formulario. Corríjalos y elija {{ui:Guardar cambios}}, o {{ui:Cancelar}} para dejar el perfil como estaba. Es un solo paso de deshacer.
- Cada miembro, escalera y registro de acero de planta con ese perfil lo sigue al momento, también si le da otro nombre. Los pesos, cortes y conexiones se calculan de nuevo, y {{ui:Problemas}} indica lo que ya no encaja.
- Las medidas se revisan como en un perfil nuevo. La forma solo se puede cambiar mientras nada use el perfil; si no, agregue un perfil nuevo y asígnelo a los miembros.
- Los planos ya emitidos aparecen como cambiados, con nubes de revisión alrededor de las piezas que tienen el perfil. Las marcas emitidas se quedan con sus piezas.
- {{ui:Seleccionar}}, presente cuando algo usa el perfil, selecciona los miembros y las escaleras que lo usan. El acero de planta se nombra por su número (w5, por ejemplo): ábralo desde {{ui:Colocar}} › {{ui:Acero de planta}}.
- {{ui:Quitar}} saca un perfil que nada usa. Con cualquier otro, la barra de estado indica cuántos miembros, escaleras y registros de acero de planta lo usan, y se queda.
- El perfil de un miembro bloqueado, o de una pieza soldada a uno, no cambia hasta que lo desbloquee.
- Con {{ui:Guardar en Mis perfiles}} marcado al guardar, el perfil corregido ocupa también el lugar del anterior en Mis perfiles. Los demás modelos conservan el que tienen.
- Los miembros copiados antes de dar otro nombre a su perfil traen consigo el perfil anterior al pegarlos.
- Un panel de armazón hace perfiles propios (TIM… y LGS…). Si cambia las medidas de uno, el panel no se coloca de nuevo hasta que dé otro nombre a su perfil cambiado.
- En una sesión en vivo, si dos personas cambian a la vez el mismo perfil, o una lo quita o le cambia el nombre mientras la otra coloca un miembro con él, la segunda edición se retira y se le avisa a esa persona.

## Guardar un perfil para modelos nuevos

{{ui:Mis perfiles}}, debajo del formulario, es su propia lista de perfiles personalizados. Se guarda en este navegador, en esta computadora, no en un archivo de modelo ni en su cuenta.

- Un perfil agregado con {{ui:Guardar en Mis perfiles}} marcado entra en la lista. Cada modelo nuevo, incluido el que DetailCraft abre al iniciarlo, empieza con todos ellos en sus listas de perfiles.
- Un perfil que ya está en un modelo pero no en la lista tiene un botón {{ui:Guardar}} a su lado.
- En un modelo que no tiene uno de sus perfiles (un archivo antiguo, por ejemplo), elija {{ui:Usar aquí}} para agregarlo.
- {{ui:Quitar}} saca un perfil de la lista. Los modelos que ya lo usan conservan su propia copia.
- Un modelo que abre conserva los perfiles guardados en su archivo. Abrir un archivo nunca cambia su lista.
- Un nombre que ya está en la lista con dimensiones distintas se rechaza: dé al nuevo otro nombre.
- Si borra los datos del sitio en el navegador, o usa otro navegador o computadora, la lista empieza vacía. Una ventana privada no puede conservarla; la aplicación lo indica.
