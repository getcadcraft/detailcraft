---
title: Sélectionner par fenêtre, déplacer, pivoter, symétrie, modifier plusieurs
summary: Tracez une fenêtre pour sélectionner, faites glisser les pièces sélectionnées pour les déplacer, déplacez, pivotez ou appliquez une symétrie à la sélection (ou à une copie), ou modifiez le profil, le matériau, la position ou la rotation de plusieurs barres à la fois.
keywords: lasso, clôture, sélection à main levée, glisser, glisser-déposer, déplacer en glissant, accrochage, fenêtre, capture, sélection par cadre, sélectionner plusieurs, déplacer, pivoter, symétrie, retourner, copier, modifier plusieurs, plusieurs barres, profil, matériau, position, rotation, variable, ligne de grille
from: 3898a008
---

Chacune de ces opérations est une seule étape d'annulation : un seul {{key:Mod+Z}} les reprend toutes.

## Sélectionner avec une fenêtre

- Dans {{ui:Plan}} et {{ui:Altitude}}, glissez avec le bouton gauche depuis un espace vide. Dans {{ui:3D}}, maintenez {{key:Shift}} et glissez (un glissement simple fait tourner le modèle).
- Glissez **vers la droite** pour une fenêtre : elle prend ce qui est entièrement à l'intérieur, tracée d'un trait plein.
- Glissez **vers la gauche** pour une fenêtre de capture : elle prend tout ce qu'elle touche, tracée en pointillés.
- Maintenez {{key:Shift}} au début du glissement pour ajouter à la sélection au lieu de la remplacer.
- Un plan ou une élévation ne propose que ce qu'il montre : les pièces coupées au-dessus du plan, ou plus loin que la [profondeur](topic:elevation-depth) de la ligne de grille de l'élévation (1 m, sauf si vous la modifiez), ne sont pas sélectionnées.
- {{key:Esc}} pendant le glissement abandonne la fenêtre.

### Lasso

Choisissez **Lasso** sous {{ui:Sélection par glissement}} dans les [paramètres de DetailCraft](topic:settings) : le même glissement trace alors une ligne à main levée au lieu d'un rectangle.

- Son premier mouvement latéral détermine le mode de sélection : **vers la droite**, ce qui est entièrement à l'intérieur (trait plein) ; **vers la gauche**, ce qui est touché (pointillés).
- Appuyez sur {{key:Space}} pendant le glissement pour basculer entre intérieur, touchant et **clôture** : une ligne ouverte qui prend tout ce qu'elle croise (pointillés, orange).
- {{key:Shift}} pour ajouter, et {{key:Esc}} pour abandonner, fonctionnent comme pour la fenêtre.

:::touch
Sur un écran tactile, un doigt fait un panoramique de la vue Plan et Altitude comme avant ; sélectionnez les pièces en les touchant.
:::

Dans {{ui:Plan}} et {{ui:Altitude}}, faites un panoramique avec le bouton droit ou le bouton du milieu lorsque l'outil {{ui:Sélectionner}} est actif.

## Faire glisser des pièces pour les déplacer

1. Sélectionnez d'abord les pièces (clic, {{key:Shift}}+clic ou fenêtre).
2. Appuyez sur l'une des pièces sélectionnées et glissez. Toute la sélection se déplace ; un contour en pointillés indique où elle va.
3. Relâchez pour la poser. {{key:Esc}} avant de relâcher remet tout en place.

- En {{ui:3D}} et {{ui:Plan}}, les pièces se déplacent dans le niveau. Maintenez {{key:Mod}} au début du glissement en {{ui:3D}} pour les déplacer de haut en bas à la place.
- En {{ui:Altitude}}, elles se déplacent dans l'élévation : le long de la ligne de grille, et de haut en bas.
- La pièce que vous tenez s'accroche à une intersection de grille lorsque son extrémité arrive à quelques pixels de l'une d'elles (l'intersection s'allume, et la barre d'état la nomme). Ailleurs, le déplacement se fait par pas de 10 mm.
- Appuyer sur une pièce non sélectionnée fait toujours tourner ou déplacer la vue : un glissement ne déplace jamais rien par accident.
- Le glissement est une seule étape d'annulation, comme {{ui:Déplacer}}. Les connexions suivent leurs barres.

## Modifier une propriété sur plusieurs barres

Sélectionnez deux barres ou plus. Sous **Modifier sur toutes les barres** dans le panneau {{ui:Propriétés}} :

- {{ui:Profil}}, {{ui:Position}} : pour les poutres, poteaux et contreventements parmi elles.
- {{ui:Épaisseur de platine (mm)}} et {{ui:Largeur de plaque (mm)}} : pour les platines.
- {{ui:Matériau}} et {{ui:Rotation (°)}} : pour toutes.

Un champ affiche **Variable** lorsque les barres ne sont pas d'accord. Choisissez ou saisissez une valeur, et chaque barre concernée la prend ; la barre d'état indique combien ont changé et combien ont gardé la leur.

Les champs numériques du panneau {{ui:Propriétés}} acceptent aussi un calcul : `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. Un calcul illisible est refusé, et la barre d'état indique où se trouve l'erreur.

## Déplacer, pivoter ou appliquer une symétrie

Sélectionnez des barres et des semelles (une seule suffit aussi), puis utilisez **Déplacer, pivoter, symétrie** dans le panneau {{ui:Propriétés}}. Les connexions ne sont pas déplacées seules : elles suivent leurs barres. Si vous déplacez une poutre sans son poteau, la barre d'état indique combien de connexions relient maintenant une pièce déplacée à une pièce restée en place, et [Problèmes](topic:troubleshooting) signale si elles ne s'ajustent plus.

- **Déplacer :** saisissez x, y et z en millimètres, puis choisissez {{ui:Déplacer}}. Ou choisissez {{ui:Choisir deux points}} (ou appuyez sur {{key:M}}) : cliquez sur l'intersection de grille de départ, puis sur celle d'arrivée. Un contour en pointillés suit le pointeur.
- **Pivoter en plan :** saisissez l'angle (sens antihoraire, vu d'en haut) et choisissez autour de quoi pivoter : le milieu de la sélection, ou une intersection de grille. Les poteaux pivotent avec l'ossature.
- **Symétrie :** choisissez une ligne de grille. L'image miroir est le même profilé retourné : un profilé en I garde ses ailes, un profilé en U est tourné dans l'autre sens (son dessus et son dessous s'échangent), et les trous et échancrures suivent la pièce.
- Cochez **Garder l'original (faire une copie)** pour laisser la sélection en place et déplacer, pivoter ou appliquer une symétrie à une copie. Ses connexions la suivent lorsque {{ui:Copier les platines d'extrémité et de pied avec leurs éléments}} est activé dans les [paramètres de DetailCraft](topic:settings).

La rotation s'effectue autour d'une verticale, et la symétrie dans un plan vertical : les niveaux restent horizontaux, et les semelles restent verticales.
