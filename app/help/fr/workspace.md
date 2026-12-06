---
title: Visite de l'écran
summary: Chaque barre, chaque panneau et chaque onglet de DetailCraft, par son nom à l'écran, et à quoi chacun sert.
keywords: écran, disposition, barre d'outils, panneaux, propriétés, barre d'état, rapports, interface, ui, onglets
from: fb2d9153
---

DetailCraft remplit la fenêtre du navigateur sous la barre d'application. De haut en bas : la barre d'outils, puis trois colonnes (le panneau {{ui:Modèle}}, la vue, le panneau {{ui:Propriétés}}), puis les onglets de rapport, puis la barre d'état.

## La barre d'application

La fine barre tout en haut appartient au site CadCraft, et non au modèle. Elle affiche le nom et la version de l'application, un lien vers {{ui:À propos de DetailCraft}}, {{ui:Aide}} (ou {{key:F1}}) pour cette aide, {{ui:Enregistrer pour le hors ligne}}, le bouton de mode d'écran et le commutateur {{ui:Papier}} / {{ui:Modèle}}.

- {{ui:Enregistrer pour le hors ligne}} garde DetailCraft, sa vue 3D et cette aide dans votre navigateur, afin qu'il s'ouvre sans connexion. Il affiche {{ui:Prêt hors ligne}} une fois enregistré ; cliquez alors dessus pour {{ui:Enregistrer à nouveau (obtenir la version la plus récente)}} ou {{ui:Supprimer la copie hors ligne}}. Voir [Travailler hors ligne](common:offline).
- {{ui:Papier}} donne un écran clair, et {{ui:Modèle}} un écran sombre. La vue 3D suit aussitôt ; rien dans votre modèle ne change.
- Le bouton de mode d'écran et {{key:Ctrl+Shift+F}} font défiler normal, plein écran et plein écran avec les barres masquées. {{key:Ctrl+Shift+F}} utilise la touche Contrôle sur tous les ordinateurs, Mac compris. Les barres masquées reviennent lorsque vous pointez le bord supérieur de l'écran (ou que vous le touchez). {{key:Esc}} quitte le plein écran.

## La barre d'outils

La barre d'outils comporte cinq groupes ; {{ui:Fichier}} et {{ui:Édition}} viennent en premier. Dans une disposition à rangées d'outils, à boîte à outils ou à jeux d'outils, un groupe {{ui:Vue}} suit. Survolez un bouton pour voir ce qu'il fait et sa touche.

| Groupe | Boutons | Ce qu'ils font |
|---|---|---|
| {{ui:Fichier}} | {{ui:Nouvelle}}, {{ui:Ouvrir}}, {{ui:Importer un IFC}}, {{ui:Enregistrer (S)}}, {{ui:Exemple}} | Démarrer un modèle, ouvrir un fichier `.detailcraft` enregistré (ou un ancien `.detailcraft.json`) ou un fichier IFC, en enregistrer un, ou ouvrir l'ossature d'exemple |
| {{ui:Placer}} | {{ui:Sélectionner}}, {{ui:Poutre}}, {{ui:Poteau}}, {{ui:Contreventement}}, {{ui:Platine}}, {{ui:Semelle}}, {{ui:Escalier}} | L'outil qu'utilisera le prochain clic dans la vue |
| {{ui:Connexions}} | {{ui:Platines d'extrémité}}, {{ui:Platine de pied}}, et dans {{ui:Plus}} : {{ui:Pattes de cisaillement}}, {{ui:Éclissage}}, {{ui:Gousset}}, {{ui:Semblable}} | Ajouter une connexion à la poutre, au poteau ou au contreventement sélectionné, ou copier la connexion sélectionnée vers chaque joint semblable |
| {{ui:Édition}} | {{ui:Annuler}}, {{ui:Rétablir}}, {{ui:Copier}}, {{ui:Coller}}, {{ui:Plus}} | Revenir en arrière et en avant dans les modifications ; copier la sélection et la coller. {{ui:Plus}} ouvre un menu avec {{ui:Couper}}, {{ui:Copier}}, {{ui:Coller}}, {{ui:Coller à la même position}}, {{ui:Dupliquer}}, {{ui:Supprimer}}, {{ui:Tout sélectionner}} et {{ui:Désélectionner tout}}, chacun avec sa touche |
| {{ui:Sortie}} | {{ui:IFC}}, {{ui:Fichiers NC}}, {{ui:Nomenclature}}, {{ui:Plan d'atelier}}, {{ui:Dessins}}, et dans {{ui:Plus}} : {{ui:Ferraillage}}, {{ui:Rapport de poids par phase}}, {{ui:Fichier KISS pour logiciel de fabrication}} | Télécharger un export, ou ouvrir les feuilles de dessin |

Les boutons et éléments de menu qui ne peuvent pas agir pour l'instant sont grisés, et le survol indique pourquoi. {{ui:Platines d'extrémité}} demande une poutre sélectionnée, {{ui:Platine de pied}} un poteau sélectionné, {{ui:Semblable}} une connexion sélectionnée, {{ui:Plan d'atelier}} un modèle avec des pièces, {{ui:Copier}} une barre ou une semelle sélectionnée, et {{ui:Coller}} suppose que quelque chose a été copié. Voir [Copier, coller et dupliquer](topic:copy-paste).

## Le panneau Modèle (à gauche)

- {{ui:Modèle}} : le {{ui:Nom}} du modèle. Il nomme chaque fichier que vous enregistrez ou exportez.
- {{ui:Grilles}} : les lignes de grille et leurs écartements, et {{ui:Appliquer les trames}}. Voir [Définir les grilles et les niveaux](topic:grids-and-levels).
- {{ui:Niveaux}} : une ligne par niveau (nom et altitude en mm), {{ui:Ajouter un niveau}} et {{ui:Appliquer les niveaux}}.
- {{ui:Profil personnalisé}} : créez votre propre section paramétrique. Fermé tant que vous ne l'ouvrez pas.
- {{ui:Repères de pièces}} : chaque repère de pièce du modèle avec son profilé, sa longueur et son nombre. Cliquez sur un repère pour sélectionner la première pièce qui le porte.

{{ui:Grilles}}, {{ui:Niveaux}} et {{ui:Profil personnalisé}} se replient : cliquez sur leurs titres.

## La vue (au milieu)

La vue montre le modèle en 3D. Au-dessus d'elle, la barre de vue comporte trois boutons et une liste :

- {{ui:3D}} : tournez librement autour du modèle.
- {{ui:Plan}} : regardez de haut un seul niveau. Une liste de niveaux apparaît à côté des boutons. Tout ce qui est à plus de 1.5 m au-dessus du niveau est masqué, afin que vous voyiez et cliquiez bien le niveau.
- {{ui:Altitude}} : regardez bien en face une ligne de grille lettrée (Grille A, Grille B …). Une liste de grilles lettrées apparaît. Seul l'acier situé dans sa profondeur est affiché (1 m de chaque côté, sauf si vous le réglez : {{ui:Profondeur}} dans la barre de vue). Voir [Définir la profondeur d'une élévation](topic:elevation-depth).
- Le bouton d'ajustement à l'extrémité droite de la barre de vue fait un zoom pour montrer le modèle entier.

De petits points marquent chaque intersection de grille à chaque niveau. Lorsqu'un outil de pose est actif, le point le plus proche du pointeur s'allume et la barre d'état le nomme, par exemple « A/2 au Niveau 1 ». Des couleurs distinguent les types de pièces : poteaux, poutres, contreventements et platines ont chacun leur couleur, les boulons et tiges une autre, les semelles sont transparentes et les armatures sont dessinées en tubes. Les trous apparaissent comme des bouchons sombres ; les échancrures sont découpées.

Pour tourner, faire un panoramique et zoomer : [Se déplacer dans la vue 3D](topic:navigate-3d).

Lorsque le modèle est vide, la vue affiche une courte liste « Démarrer un modèle ». Vous pouvez aussi déposer un fichier de modèle enregistré n'importe où sur la vue pour l'ouvrir.

## Le panneau Propriétés (à droite)

Ce que ce panneau montre dépend de ce que vous faites, et son titre l'indique : « Modèle », « Placer une poutre », « Poutre b2 », « Connexion de platine d'extrémité », « Platine de pied », « Semelle F1 », « 3 sélectionnés » ou « Coller ».

- **Rien de sélectionné :** un résumé du modèle (barres, connexions, semelles, pièces, repères, boulons, poids d'acier et d'armatures, grilles, niveaux).
- **Un outil de pose actif :** les options de la prochaine pièce (profil, matériau, position, rotation et, pour les poteaux, {{ui:Jusqu'à}}), un résumé du profilé choisi, et un formulaire {{ui:Ajouter par trame}} pour poser sans cliquer dans la vue.
- **Une barre sélectionnée :** son nom, son profil, son matériau, sa position, sa rotation, les coordonnées de ses deux extrémités, ses repères, sa longueur de coupe et son poids, ses trous et échancrures, et des boutons pour les connexions, son plan d'atelier et {{ui:Supprimer}}.
- **Une connexion sélectionnée :** chaque réglage de platine, de boulon et de soudure, les boulons et la soudure qu'elle crée, ses avertissements, et {{ui:Appliquer aux semblables}}.
- **Une semelle sélectionnée :** sa position et ses dimensions, la nappe inférieure, les barres d'attente, et les repères de barres qu'elle utilise.
- **Plusieurs éléments sélectionnés :** le nombre de barres de chaque type, de connexions et de semelles, leur poids d'acier, et {{ui:Copier}}, {{ui:Dupliquer}} et {{ui:Supprimer}}.
- **Collage :** ce qui se trouve dans le presse-papiers, et des formulaires pour coller selon un décalage saisi ou sur une intersection de grille choisie dans des listes.

Les champs numériques prennent effet lorsque vous appuyez sur {{key:Enter}} ou quittez le champ. Chaque modification est une étape que vous pouvez annuler.

## Les onglets de rapport (en bas)

- {{ui:Problèmes}} : tout ce que DetailCraft n'a pas pu réaliser ou vous demande de vérifier, avec un bouton {{ui:Sélectionner}} sur chaque ligne. L'onglet affiche le nombre entre crochets.
- {{ui:Nomenclature}} : pièces, assemblages, boulons et tiges d'ancrage, avec les poids et un lien {{ui:Télécharger le CSV}}. Cliquez sur un repère de pièce pour sélectionner cette pièce.
- {{ui:Tableau de ferraillage}} : chaque repère de barre de chaque semelle, avec un lien {{ui:Télécharger le CSV}}.

Lorsqu'un onglet a le focus, {{key:Left}} et {{key:Right}} passent d'un onglet à l'autre.

## La barre d'état

La barre en bas comporte trois parties : l'intersection de grille sous le pointeur pendant la pose, le dernier message (ce qui vient de se passer, ou la raison d'un refus), et les totaux en cours de pièces, de boulons, de poids d'acier et de poids d'armatures. Lorsqu'une action semble ne rien faire, lisez d'abord le message ici.

Le titre de l'onglet du navigateur commence par un point (•) tant que le modèle contient des modifications non enregistrées.

## Sur un écran étroit

En dessous d'environ 760 pixels de large, les colonnes s'empilent : barre d'outils, vue, barre d'état, {{ui:Propriétés}}, onglets de rapport, puis le panneau {{ui:Modèle}} en dernier. Faites défiler la page pour les atteindre. DetailCraft est conçu pour un écran de bureau ou d'ordinateur portable ; un téléphone permet de consulter, pas de détailler.
