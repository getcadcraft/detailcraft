---
title: Se déplacer dans la vue 3D
summary: Faire tourner, faire un panoramique et zoomer avec une souris, un pavé tactile ou un écran tactile, et quand utiliser plutôt le plan et l'altitude.
keywords: orbite, rotation, panoramique, zoom, naviguer, vue, caméra, pavé tactile, tactile, plan, altitude, ajuster, souris
from: f3734c22
---

La vue a trois modes, choisis dans la barre de vue au-dessus : {{ui:3D}}, {{ui:Plan}} et {{ui:Altitude}}. Les boutons de la souris font des choses différentes en 3D et en Plan et Altitude ; lisez donc les deux tableaux.

## En 3D

:::mouse
| Pour | Faites ceci |
|---|---|
| Tourner autour du modèle | Glisser avec le bouton gauche |
| Faire un panoramique | Glisser avec le bouton droit, ou maintenir {{key:Shift}} et glisser avec le bouton gauche |
| Zoomer | Tourner la molette, ou glisser de haut en bas avec le bouton du milieu (molette enfoncée) |
| Sélectionner une pièce | Cliquer dessus (un clic qui bouge de moins de quelques pixels) |
| Voir tout le modèle | Le bouton d'ajustement à l'extrémité droite de la barre de vue |
:::

:::touch
| Pour | Faites ceci |
|---|---|
| Tourner autour du modèle | Glisser avec un doigt |
| Faire un panoramique | Glisser avec deux doigts |
| Zoomer | Pincer avec deux doigts |
| Sélectionner une pièce | Taper dessus |
| Voir tout le modèle | Le bouton d'ajustement à l'extrémité droite de la barre de vue |
:::

Le ViewCube en haut à droite (sous la barre de vue) tourne avec le modèle : cliquez sur une face, une arête ou un coin pour regarder depuis là, faites-le glisser pour tourner, ou cliquez sur son bouton maison pour revenir au point de départ. Voir [Le ViewCube](topic:view-cube).

Le modèle tourne autour du centre de la vue, et la molette zoome vers le centre de la vue, et non vers le pointeur. Pour observer de près un coin, amenez-le d'abord au centre par un panoramique, puis zoomez.

## En Plan et Altitude

Ces vues regardent le modèle bien en face et ne peuvent pas tourner.

:::mouse
| Pour | Faites ceci |
|---|---|
| Faire un panoramique | Glisser avec le bouton gauche ou le bouton droit |
| Zoomer | Tourner la molette, ou glisser de haut en bas avec le bouton du milieu |
| Sélectionner une pièce | Cliquer dessus |
:::

:::touch
| Pour | Faites ceci |
|---|---|
| Faire un panoramique | Glisser avec un doigt |
| Zoomer | Pincer avec deux doigts (glisser avec deux doigts fait aussi un panoramique) |
| Sélectionner une pièce | Taper dessus |
:::

## Sur un pavé tactile de Mac

:::mac
- **Zoom :** balayer vers le haut ou le bas avec deux doigts, ou pincer. Les deux gestes atteignent la vue comme un zoom.
- **Tourner (3D) :** appuyez sur le pavé tactile et glissez avec un doigt. Si vous utilisez le tapotement pour cliquer, un double tapotement suivi d'un glissement fonctionne aussi, lorsque le glissement est activé dans **Réglages système, Accessibilité, Contrôle du pointeur, Options du trackpad**.
- **Panoramique (3D) :** maintenez {{key:Shift}} et glissez. Maintenir {{key:Ctrl}} ou {{key:Mod}} pendant le glissement fait aussi un panoramique. Un clic à deux doigts est un clic droit, mais glisser avec lui est peu commode sur un pavé tactile.
- **Panoramique (Plan et Altitude) :** glissez simplement.
- Une Magic Mouse n'a pas de bouton du milieu : utilisez le glissement avec {{key:Shift}} pour faire un panoramique, et un balayage sur sa surface pour zoomer.
:::

Pour en savoir plus sur le clic droit et le panoramique sans souris : [Touches, souris et pavés tactiles](common:keys).

## Plan et Altitude facilitent la pose

En {{ui:3D}}, des intersections situées à des niveaux différents peuvent se superposer à l'écran, et un clic va au point le plus proche. En {{ui:Plan}} et {{ui:Altitude}}, seuls les points du niveau ou de la ligne de grille que vous regardez peuvent être choisis.

1. Choisissez {{ui:Plan}}, puis un niveau dans la liste à côté des boutons. La vue regarde ce niveau de haut ; tout ce qui est à plus de 1.5 m au-dessus est masqué.
2. Ou choisissez {{ui:Altitude}}, puis une ligne de grille lettrée (« Grille A », « Grille B » …). La vue regarde cette ligne bien en face ; seul l'acier situé dans sa profondeur est affiché (1 m de chaque côté, sauf si vous [définissez une autre profondeur](topic:elevation-depth)). Une case {{ui:Profondeur}} apparaît dans la barre de vue.

Les élévations ne sont que sur les lignes de grille lettrées. Pour travailler sur une ligne de grilles numérotées (un portique de A à B), utilisez {{ui:3D}}, ou posez par saisie dans le formulaire {{ui:Ajouter par trame}}. Voir [Placer poteaux, poutres et contreventements](topic:place-members#place-by-grid-without-clicking).

## Sélection

- Cliquez sur une pièce pour la sélectionner. Elle prend la couleur de surbrillance, et le panneau {{ui:Propriétés}} l'affiche.
- Cliquez dans un espace vide, ou appuyez sur {{key:Esc}}, pour vider la sélection.
- L'acier prime sur le béton : un clic sur un poteau à l'intérieur d'une semelle transparente sélectionne le poteau. Cliquez sur la semelle à l'écart du poteau, ou sur l'une de ses barres, pour sélectionner la semelle.
- Cliquer sur un boulon ou une platine d'extrémité sélectionne sa connexion.
- En Plan et Altitude, les pièces coupées ne peuvent pas être cliquées.
- Maintenez {{key:Shift}} (ou {{key:Ctrl}}, ou {{key:Mod}}) et cliquez pour ajouter une pièce à la sélection ou l'en retirer ; {{key:Mod+A}} sélectionne tout. Il n'existe pas encore de sélection par fenêtre (tracer un cadre). Ce que vous pouvez faire avec plusieurs pièces : [Copier, coller et dupliquer](topic:copy-paste).

Vous pouvez aussi sélectionner depuis les listes : cliquez sur un repère dans {{ui:Repères de pièces}} à gauche, sur un repère de pièce dans l'onglet {{ui:Nomenclature}}, ou sur {{ui:Sélectionner}} à côté d'une ligne de {{ui:Problèmes}}.

## Si la vue semble incorrecte

- Vous avez perdu le modèle ? Choisissez le bouton d'ajustement.
- La vue est vide ou grise avec un message sur WebGL : voir [Dépannage](topic:troubleshooting#the-3d-view-is-missing).
- Tout fonctionne encore sans la vue 3D, sauf le clic dedans : les panneaux, rapports et exports fonctionnent tous, et {{ui:Ajouter par trame}} pose les barres par saisie.
