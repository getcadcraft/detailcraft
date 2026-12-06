---
title: Paramètres de DetailCraft
summary: Démarrez les nouvelles barres en profilés américains ou européens, définissez le décalage de Dupliquer, choisissez si les copies emportent leurs connexions, et affichez ou masquez les boulons dans la vue 3D.
keywords: paramètres, préférences, format de feuille, format de papier, dessins, options, acier, aisc, en, européen, profilés américains, profilés métriques, profilé par défaut, nuance, s355, a992, décalage de duplication, décalage de collage, copier les connexions, boulons, tiges d'ancrage, masquer les boulons, réinitialiser, rechercher dans les paramètres, trouver un paramètre
from: 78049982
---

Ouvrez {{ui:Paramètres}} avec l'engrenage de la barre d'application, ou avec {{key:Mod+,}}. Le premier onglet, {{ui:DetailCraft}}, contient les paramètres propres à cette application ; {{ui:Général}} regroupe ceux que partagent toutes les applications CadCraft (thème, barre d'outils, panneaux). Les paramètres de DetailCraft n'existent que dans l'application : vous les modifiez ici, ils prennent effet immédiatement, et ce navigateur s'en souvient. Ils ne sont pas enregistrés dans votre fichier de modèle.

## Nouvelles barres

Les profilés et nuances avec lesquels démarrent les outils de pose :

| Outil | Profilés américains (AISC), A992 | Profilés européens (EN), S355 |
|---|---|---|
| {{ui:Poutre}} | W16x26, A992 | IPE300, S355 |
| {{ui:Poteau}} | W12x50, A992 | HEB200, S355 |
| {{ui:Contreventement}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Platine}} | A36 | S355 |

Les profilés américains sont le point de départ. Le choix européen utilise un HEA160 pour les contreventements, car le catalogue EN de DetailCraft ne comporte pas encore de profilés creux ([Catalogue des profilés](topic:profile-catalog)). Vous pouvez toujours choisir n'importe quel profilé et toute nuance pour la prochaine pièce, dans le panneau {{ui:Propriétés}} pendant qu'un outil de pose est actif. Les barres déjà dans le modèle gardent leur propre profilé et leur propre nuance.

## Dupliquer et coller

- **Décalage (mm)** : x, y et z. {{ui:Dupliquer}} ({{key:Mod+D}}) place la copie à cette distance de l'original, et le formulaire {{ui:Coller par décalage (mm, depuis l'original)}} part de cette valeur. Elle vaut au départ 6000, 0, 0 : une travée de 6 m le long des grilles numérotées. Réglez-la sur l'entraxe de vos travées, ou sur une hauteur d'étage en z pour copier un plancher à l'étage supérieur.
- **{{ui:Copier les platines d'extrémité et de pied avec leurs éléments}}** (activé au départ) : une connexion ne suit une copie que si chacune des barres qu'elle relie est copiée. Désactivez-le pour copier barres et semelles sans leurs connexions, par exemple pour essayer une autre connexion sur la copie.

Voir [Copier, coller et dupliquer](topic:copy-paste).

## Vue 3D

**Afficher les boulons et les tiges d'ancrage** (activé au départ). Désactivez-le pour les masquer dans la vue et voir les trous et les platines d'un nœud chargé. Les boulons masqués ne peuvent pas être cliqués ; cliquez sur la platine pour sélectionner la connexion. La nomenclature, les dessins et tous les exports incluent toujours chaque boulon et chaque tige.

## Indicateur de coin

Ce qui s'affiche dans le coin de la vue 3D : **ViewCube** (le point de départ ; en haut à droite — cliquez sur une face, une arête ou un coin pour regarder depuis là, faites-le glisser pour faire une orbite, faites glisser son anneau de boussole pour tourner le modèle), **Icône d'axes** (un petit repère X, Y, Z en bas à gauche qui tourne avec la vue : X en rouge, Y en vert, Z en bleu) ou **Aucun**. Seulement en {{ui:3D}} ; {{ui:Plan}} et {{ui:Altitude}} n'affichent ni l'un ni l'autre. Voir [Le ViewCube](topic:view-cube).

## Réinitialiser

{{ui:Réinitialiser les paramètres de DetailCraft}} en bas de la boîte de dialogue remet tout ceci à l'état de départ (profilés américains, décalage 6000, 0, 0, connexions copiées, boulons affichés), ainsi que les réglages de {{ui:Général}}.

## Dessins

**Format de feuille** : format sur lequel sont produits les dessins d'ensemble et les plans d'atelier, en paysage : A4, A3 (le point de départ), A2, A1, ANSI B, ANSI C ou ANSI D. Les fenêtres {{ui:Dessins}} et de plan d'atelier ont la même liste. Voir [Plans généraux et plans d'assemblage](topic:drawings).

## Armatures

- **Noms de barres ASTM** : #3 à #11, ou les soft-metric #10 à #36 pour les mêmes barres.
- **Codes de forme du tableau de ferraillage** : S, L, U de DetailCraft ; types ACI 315 ; ou codes de forme BS 8666. Voir [Référence des armatures](topic:rebar-reference).

## Sélection par glissement

**Rectangle** (comme avant) ou **Lasso** : une ligne à main levée, avec {{key:Space}} pour basculer entre intérieur, touchant et clôture pendant le glissement. Voir [Sélectionner par fenêtre](topic:select-and-change#select-with-a-window).

## Rechercher dans les paramètres

Tapez dans la case **Rechercher dans les paramètres**, en haut de {{ui:Paramètres}} (ou appuyez sur {{key:Ctrl+F}} pendant que Paramètres est ouvert), pour trouver un réglage sans savoir dans quel onglet ou quelle section il se trouve. La recherche porte sur le nom du réglage, son texte d'aide et le nom de la section où il se trouve, dans les deux onglets. Chaque mot saisi affine la liste ; une section dont le nom correspond affiche tout ce qu'elle contient. Pendant la recherche, la liste des sections s'efface et chaque résultat s'affiche à la suite, les parties repliées qui contiennent un résultat étant dépliées. Si rien ne correspond, Paramètres affiche « Aucun paramètre ne correspond ». Appuyez sur {{key:Esc}} pour vider la case (appuyez à nouveau pour fermer Paramètres), ou choisissez un onglet pour revenir à la vue normale.
