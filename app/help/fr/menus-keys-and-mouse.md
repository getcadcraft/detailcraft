---
title: Menus, touches et souris
summary: Choisissez un style de menu qui correspond à votre façon de travailler, donnez à une commande votre propre touche, déplacez des commandes entre les onglets du ruban, et réglez ce que font la molette et les boutons de la souris.
keywords: style de menu, menus, ruban, barre d'outils, ligne de commande, raccourcis clavier, touches de raccourci, touches, personnaliser, réaffecter, souris, molette, inverser, sens du zoom, bouton du milieu, bouton droit, panoramique, orbite, exporter, importer, changer de logiciel, familier, dessin classique, ruban acier
from: b388f564
---

Les commandes de DetailCraft sont les mêmes quelle que soit la façon dont vous les atteignez. Un **style de menu** décide seulement de leur emplacement à l'écran, de leur nom affiché et des touches qui les lancent. Choisissez-en un dans {{ui:Paramètres}} ({{key:Mod+,}}) › {{ui:DetailCraft}} › {{ui:Menus, touches et souris}} ; le changement est immédiat, et ce navigateur s'en souvient.

## Les trois styles

| Style | Ce que vous obtenez |
|---|---|
| {{ui:DetailCraft}} | La barre d'outils propre à DetailCraft (Fichier, Édition, Placer, Connexions, Sortie) et ses touches à une lettre : {{key:V}} sélectionner, {{key:B}} poutre, {{key:C}} poteau, {{key:R}} contreventement, {{key:P}} platine, {{key:F}} semelle, {{key:S}} escalier. Le point de départ. |
| {{ui:Dessin classique}} | Pour ceux qui tapent des commandes : un petit ruban ({{ui:Accueil}}, {{ui:Vue}}, {{ui:Sortie}}) et une ligne de commande. Tapez BEAM, COLUMN, BRACE, PLATE, FOOTING, STAIR, ENDPLATE, BASEPLATE, SHEARTAB, SPLICE, GUSSET, U (annuler), ZOOM, PLAN, 3D, DRAWINGS, NC ou HELP, puis appuyez sur {{key:Enter}} ; {{key:Enter}} sur rien répète la dernière commande, {{key:Esc}} l'efface. Commencez à taper n'importe où, et les lettres vont à la ligne de commande. Le bouton du milieu fait un panoramique ; en 3D, {{key:Shift}} et le bouton du milieu font une orbite, et un glisser avec le bouton gauche ou droit ne fait rien. |
| {{ui:Ruban acier}} | Des onglets disposés comme dans les logiciels de détaillage de l'acier : {{ui:Modélisation}} (barres, béton, escaliers), {{ui:Détaillage}} (connexions), {{ui:Édition}}, {{ui:Dessins}} (dessins et rapports), {{ui:Fabrication}} (fichiers NC, IFC) et {{ui:Vue}}, avec un menu {{ui:Fichier}} et des boutons rapides à droite. Les touches à une lettre restent. Le bouton du milieu fait un panoramique ; en 3D, le bouton gauche fait une orbite. |

Chaque style conserve {{key:Mod+Z}}, {{key:Mod+Y}}, {{key:Mod+S}}, {{key:Mod+O}}, {{key:Mod+C}}, {{key:Mod+X}}, {{key:Mod+V}}, {{key:Mod+Shift+V}}, {{key:Mod+D}} et {{key:Mod+A}}. Les rubans portent aussi les boutons {{ui:3D}}, {{ui:Plan}}, {{ui:Altitude}} et {{ui:Ajuster}} de la barre de vue.

:::tip
Une touche qui appartient à la disposition propre à DetailCraft, mais que votre style a attribuée à une autre commande, ne fait rien, et la ligne d'état indique où se trouve sa commande (« Dans Mon ruban acier, Poteau est Ctrl+Alt+C »). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} et les flèches gardent toujours leur sens ; et pendant qu'une barre est à moitié posée ou qu'une copie suit le pointeur, les lettres appartiennent à DetailCraft.
:::

## Ce que change le style

Un style change plus que l'emplacement des boutons. Il peut aussi changer vos raccourcis clavier et ce que font les boutons de la souris. Sous les cartes de style, {{ui:Paramètres}} décrit ce que fait le style choisi : ce qui est affiché à l'écran, ce que fait un glissement en 3D, quels boutons font un panoramique, la molette et le clavier. La disposition de l'écran sous {{ui:Paramètres}} › {{ui:Général}} › {{ui:Disposition}} est un choix distinct : une disposition dont le nom contient « Ruban » n'est pas la même chose qu'un style de menu en ruban.

:::tip
**Un glissement gauche ne fait plus tourner le modèle 3D ?** {{ui:Dessin classique}} le fait volontairement, comme les logiciels qu'il imite. Dans ce style, maintenez {{key:Shift}} et glissez avec le bouton du milieu pour faire une orbite, ou utilisez le ViewCube. Pour retrouver l'orbite par glissement gauche, choisissez le style propre à l'application (la première carte), ou cliquez sur {{ui:Personnaliser…}}, ouvrez {{ui:Souris}} et réglez le bouton gauche sous {{ui:Glisser dans les vues 3D}} sur orbite.
:::

## Personnaliser

1. Choisissez le style le plus proche de ce que vous voulez, puis cliquez sur {{ui:Personnaliser…}}.
2. Dans {{ui:Touches et menus}}, trouvez une commande (la zone de recherche aide). {{ui:Ajouter une touche}}, puis appuyez sur la touche, ou sur deux touches successives pour une touche à deux lettres. Cliquez sur une touche pour la retirer.
3. Avec un ruban, {{ui:Emplacement}} déplace la commande vers un autre onglet et un autre panneau, vers le menu {{ui:Fichier}}, ou vers {{ui:Touches seulement}}.
4. Dans {{ui:Souris}}, réglez la molette, les boutons qui font un panoramique dans le plan et les élévations, et ce que fait chaque bouton dans la vue 3D.
5. Donnez-lui un nom, puis cliquez sur {{ui:Enregistrer (S)}}.

Enregistrer un style intégré crée votre propre copie (« Mon ruban acier ») ; le style intégré ne change jamais. Une touche attribuée à deux commandes s'affiche en rouge, et doit être corrigée avant l'enregistrement.

## Souris

- **Molette** : {{ui:Faire défiler vers le haut zoome en avant}} (le point de départ) ou {{ui:Faire défiler vers le haut zoome en arrière}}, et la vitesse. Un pincement sur le pavé tactile zoome toujours dans le sens de vos doigts.
- **Panoramique dans le plan et les élévations avec** : le bouton du milieu, le bouton droit, ou les deux. Avec l'outil {{ui:Sélectionner}}, le bouton gauche trace toujours une fenêtre de sélection.
- **Glisser dans la vue 3D** : {{ui:Propre à chaque vue}} conserve les boutons de DetailCraft (gauche : orbite, milieu : zoom, droit : panoramique). Ou réglez chaque bouton sur orbite, panoramique, zoom ou rien ; {{key:Shift}} avec un bouton d'orbite ou de panoramique inverse les deux.

## Emportez-le avec vous

{{ui:Exporter}} enregistre le style utilisé dans un petit fichier `.ccinput.json` ; {{ui:Importer…}} en ajoute un, depuis un autre ordinateur ou d'un collègue. Un fichier importé ne peut désigner que les commandes propres à DetailCraft : tout le reste est omis et compté dans la ligne d'état. {{ui:Supprimer ce style}} retire l'un de vos propres styles.

:::note
Ces réglages restent dans ce navigateur. {{ui:Utiliser ce style dans toutes les applications}}, sous les cartes de style, fait que chaque application s'ouvre dans son style correspondant (sa propre barre d'outils, un ruban ou Dessin classique), avec les modifications que vous avez faites dans chacune. DetailCraft n'a pas de style à barre de menus : lorsqu'une autre barre de menus est choisie pour toutes les applications, DetailCraft garde sa propre barre d'outils.
:::

Voir aussi : [Touches et actions de la souris](topic:keyboard) · [Paramètres de DetailCraft](topic:settings) · [Venir d'un autre logiciel de détaillage](topic:coming-from)
