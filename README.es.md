<img src="screenshots/icon.svg" alt="" width="64" height="64">

# DetailCraft

<sub>[English](README.md) · **Español**</sub>

Modélalo una vez. Cada plano de taller sigue.

**[Sitio web](https://getcadcraft.com/apps/detailcraft) | [Úsalo en el navegador](https://getcadcraft.com/use/detailcraft) | [Descargar CadCraft Studio](https://getcadcraft.com/download#studio) | [Ayuda y tutoriales](https://getcadcraft.com/tutorials/detailcraft) | [Novedades](https://getcadcraft.com/news) | [Sugerir una función](https://getcadcraft.com/suggest)**

[![DetailCraft 0.15](screenshots/paper.png)](https://getcadcraft.com/use/detailcraft)

<sub>DetailCraft 0.15 en el navegador, tema oscuro. [Otra vista](screenshots/model.png).</sub>

DetailCraft es la aplicación de detallado de acero estructural y acero de refuerzo de la familia [CadCraft](https://getcadcraft.com): elementos y conexiones de acero estructural, colocación de refuerzo y tablas de doblado, planos de taller y archivos NC desde un solo modelo.

## Pruébalo en un minuto

Nada que instalar: funciona en el navegador y sus archivos permanecen en su computadora.

1. Abra [getcadcraft.com/use/detailcraft](https://getcadcraft.com/use/detailcraft).
2. Elija **Ejemplo** en el grupo **Archivo** de la barra de herramientas: se abre un pórtico de acero de dos vanos en 3D.
3. Haga clic en una viga: el panel **Propiedades** muestra su marca de pieza, longitud de corte, peso y agujeros.

¿Quiere algo para ejecutar? [EXAMPLES.md](EXAMPLES.md) tiene 2 ejemplos con el archivo, los pasos y lo que debería ver ([lista de materiales del pórtico de ejemplo](examples/detail-bill-of-materials/) es un buen punto de partida).

## Consíguelo

CadCraft Studio lleva las ocho aplicaciones en el escritorio. La edición de navegador es la misma aplicación en archivos planos para su propio servidor.

| Plataforma | Estado |
|---|---|
| [Navegador](web/) | 0.15.0: `detailcraft-browser-edition-v0.15.0.zip` en [Releases](https://github.com/getcadcraft/detailcraft/releases), o constrúyala desde un clon ([BUILDING.md](BUILDING.md#the-browser-edition)) |
| Escritorio: [Windows](windows/), [Linux](linux/) | En [CadCraft Studio 0.15.0](https://github.com/getcadcraft/studio/releases/tag/studio-v0.15.0) (instalador, `.deb`, AppImage); aún sin firma de código |
| [macOS](macos/) | En [CadCraft Studio 0.15.0](https://github.com/getcadcraft/studio/releases/tag/studio-v0.15.0) (imagen de disco universal, firmada y notarizada por Apple) |
| [Android](android/) | El APK de Studio, en la [página de descarga](https://getcadcraft.com/download#studio) |
| [iPad](ios/) | De la App Store cuando se publique; aún no está en la tienda |

## El resto de la familia

DetailCraft es una de las ocho aplicaciones que comparten un mismo programa de escritorio, [CadCraft Studio](https://github.com/getcadcraft/studio): [CadCraft](https://github.com/getcadcraft/cadcraft), [BimCraft](https://github.com/getcadcraft/bimcraft), [ModelCraft](https://github.com/getcadcraft/modelcraft), [MarkupCraft](https://github.com/getcadcraft/markupcraft), [TakeoffCraft](https://github.com/getcadcraft/takeoffcraft), [CivilCraft](https://github.com/getcadcraft/civilcraft) y [PartCraft](https://github.com/getcadcraft/partcraft).

## Trabaja en él

```sh
node devshell/serve.mjs     # Node 20.19 o posterior, sin paquetes; luego abra http://127.0.0.1:8000/
npm test                    # las pruebas de la aplicación; las bibliotecas se descargan por versión exacta
```

`app/` es el código en desarrollo (el mismo código en todas las plataformas; cada versión publicada es una etiqueta), `web/` `windows/` `linux/` `macos/` `ios/` `android/` contienen lo que se distribuye o lo que lo compila en cada una, `devshell/` lo ejecuta sin el sitio web (`devshell/README.md`), `tests/` y `fixtures/` son sus pruebas y archivos de ejemplo públicos. Cómo contribuir: [CONTRIBUTING.md](CONTRIBUTING.md); compilar desde el código fuente: [BUILDING.md](BUILDING.md).

## Licencia

Apache License 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Las bibliotecas y sus licencias: [THIRD_PARTY.md](THIRD_PARTY.md). De dónde procede el código: [PROVENANCE.md](PROVENANCE.md). Los nombres son marcas registradas; un fork debe cambiar de nombre: [TRADEMARKS.md](TRADEMARKS.md).
