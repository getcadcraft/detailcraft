---
title: Detallar una estructura en conjunto con TeamWork
summary: Qué cambia en DetailCraft mientras está en una sesión de TeamWork desde CadCraft Studio: los miembros, las conexiones y las cimentaciones de todos en un mismo modelo, su propio deshacer, y unirse desde un navegador en la misma red.
keywords: en vivo, live teamwork, studio en vivo, juntos, colaborar, sesión, compartir en vivo, unirse, miembros, conexiones, cursor, puntero, verse unos a otros, nombres, color, selección, deshacer, anfitrión
from: 22b1de62
---

## Qué aprenderá

Qué le sucede a un modelo cuando varias personas lo detallan al mismo tiempo. CadCraft Studio inicia y une la sesión de TeamWork (Compartir, Unirse); esta página trata sobre el modelo en sí.

## Todos trabajan a la vez

Agregue y edite miembros, conexiones, cimentaciones, escaleras y pernos como de costumbre. Sus propias ediciones se muestran de inmediato; las de los demás aparecen un momento después de que las hacen.

- **Dos personas cambian un mismo miembro:** configuraciones distintas (una el perfil, la otra el punto final) se conservan ambas; si es la misma configuración, queda el cambio más reciente.
- **Una conexión en un miembro que alguien acaba de borrar** se retira, y la barra de estado indica por qué.
- Las rejillas, los niveles y las fases quedan con quien los cambió por última vez.
- Lo que alguien guarda en **Propiedades del dibujo** o **Razones de diseño**, o escribe en **Hojas de cálculo**, también llega a todos, y en una sesión {{key:Mod+Z}} lo deshace como un solo paso. Las razones de diseño y las hojas de cálculo quedan con quien las cambió por última vez.
- La geometría construida, las marcas de pieza y el programa se calculan en cada ventana a partir del mismo modelo, así que coinciden.

## Vea a los demás

Cada persona de la sesión tiene un color propio. Usted ve el puntero de cada persona como una flecha de su color con su nombre al lado, sobre el miembro o la placa que está señalando, y un recuadro punteado de su color alrededor de los miembros, conexiones, cimentaciones y escaleras que haya seleccionado.

Los punteros, los nombres y las selecciones existen solo durante la sesión: nunca se guardan en el archivo ni entran en el deshacer de nadie. Se desplazan suavemente hasta donde está cada persona, así que siguen fluidos incluso con una conexión lenta.

## Deshacer deshace su propio trabajo

{{key:Mod+Z}} deshace su última edición y deja en paz las de los demás. Cuando alguien cambió lo mismo después, no se deshace nada y la barra de estado indica quién lo hizo.

Guardar el archivo no cuenta como un cambio de ese tipo. Aunque varios hayan guardado, cada quien puede deshacer su propio acero, y **Último guardado**, **Último guardado por** y **Guardados** en **Propiedades del dibujo** se quedan como están.

## Unirse desde un navegador

Un compañero de equipo sin Studio puede escanear la imagen bajo el código del anfitrión con un teléfono, una tableta o una computadora en la misma red. DetailCraft se abre en el navegador y se llena con el modelo del anfitrión cuando el anfitrión le permite entrar. Un enlace de invitación permite que alguien se una desde otra red: el anfitrión necesita un asiento del Plan Team Cloud para la aplicación, los demás se unen gratis, y el enlace solo funciona mientras la sesión del anfitrión esté abierta.

## Cuando termina la sesión

Solo el anfitrión guarda el modelo. Los demás conservan una copia sin guardar: guárdela si quiere conservarla.
