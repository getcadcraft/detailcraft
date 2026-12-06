---
title: Touches et actions de la souris
summary: Chaque raccourci clavier, et chaque action de souris, pavé tactile et écran tactile de DetailCraft, d'après le code.
keywords: clavier, raccourcis, touches de raccourci, touches, souris, pavé tactile, tactile, ctrl, commande, aide-mémoire
from: ba5e1e54
---

Comment les touches sont écrites dans cette aide : [Touches, souris et pavés tactiles](common:keys). Sur un Mac, {{key:Mod}} est la touche Commande ; ailleurs, c'est Ctrl.

## Outils

Ces raccourcis fonctionnent lorsque le curseur n'est pas dans un champ de texte ou de nombre.

| Touche | Fait |
|---|---|
| {{key:V}} | {{ui:Sélectionner}} |
| {{key:B}} | {{ui:Poutre}} |
| {{key:C}} | {{ui:Poteau}} |
| {{key:R}} | {{ui:Contreventement}} |
| {{key:P}} | {{ui:Platine}} |
| {{key:F}} | {{ui:Semelle}} |
| {{key:S}} | {{ui:Escalier}} |
| {{key:M}} | Déplace la sélection en choisissant deux intersections de grille ([Sélectionner par fenêtre, déplacer, pivoter, symétrie, modifier plusieurs](topic:select-and-change)) |
| {{key:Esc}} | Abandonne une fenêtre de sélection en cours de glissement, ou remet en place les pièces glissées ; annule un déplacement, le premier point d'une poutre, d'un contreventement ou d'une platine, ou un collage ; appuyez à nouveau pour revenir à {{ui:Sélectionner}} ; dans {{ui:Sélectionner}}, vide la sélection. Si le menu {{ui:Plus}} est ouvert, le ferme |
| {{key:Delete}} ou {{key:Backspace}} | Supprime la sélection (tout ce qui est sélectionné, en une seule étape d'annulation) |

## Fichier et édition

| Touche | Fait |
|---|---|
| {{key:Mod+S}} | Enregistre le modèle (téléchargement). Fonctionne même pendant la saisie dans un champ |
| {{key:Mod+O}} | Ouvre un modèle. Fonctionne même pendant la saisie dans un champ |
| {{key:Mod+Z}} | Annuler (hors des champs de texte ; dans un champ, annule votre saisie) |
| {{key:Mod+Y}} ou {{key:Mod+Shift+Z}} | Rétablir |

## Copier et coller

Ces raccourcis fonctionnent lorsque le curseur n'est pas dans un champ de texte ou de nombre ; là, ils copient, collent et sélectionnent votre texte comme d'habitude. Chaque collage, coupe, duplication ou suppression est une étape d'annulation. Plus d'informations : [Copier, coller et dupliquer](topic:copy-paste).

| Touche | Fait |
|---|---|
| {{key:Mod+C}} | {{ui:Copier}} les barres et semelles sélectionnées (avec leurs trous, échancrures et connexions) |
| {{key:Mod+X}} | {{ui:Couper}} : copie la sélection, puis la supprime |
| {{key:Mod+V}} | {{ui:Coller}} : la copie suit le pointeur ; cliquez sur une intersection de grille pour la poser |
| {{key:Mod+Shift+V}} | {{ui:Coller à la même position}} : aux coordonnées d'origine de la copie |
| {{key:Mod+D}} | {{ui:Dupliquer}} : une copie immédiate, décalée du montant défini dans les [paramètres de DetailCraft](topic:settings) |
| {{key:Mod+A}} | {{ui:Tout sélectionner}} : chaque barre, connexion et semelle |
| {{key:Esc}} | {{ui:Désélectionner tout}} |

Si vous avez sélectionné du texte sur la page (dans un tableau de rapport, par exemple) et rien dans le modèle, {{key:Mod+C}} copie le texte, comme d'habitude.

{{ui:Nouvelle}}, {{ui:Exemple}} et les exports n'ont pas de touches ; utilisez la barre d'outils.

Aucune de ces touches n'agit tant qu'une boîte de dialogue (l'aperçu du plan d'atelier ou une question) est ouverte.

## Champs et panneaux

| Touche | Fait |
|---|---|
| {{key:Enter}} ou {{key:Tab}} | Applique une valeur saisie (chaque modification est une étape d'annulation) |
| {{key:Enter}} dans un champ {{ui:Grilles}}, {{ui:Niveaux}}, {{ui:Profil personnalisé}}, de trou ou d'échancrure | Identique à cliquer sur le bouton de ce formulaire |
| {{key:Left}} {{key:Right}} | Passe d'un onglet {{ui:Problèmes}}, {{ui:Nomenclature}} ou {{ui:Tableau de ferraillage}} à l'autre, lorsqu'un onglet a le focus |
| {{key:Esc}} | Ferme l'aperçu du plan d'atelier ou une boîte de question (identique à {{ui:Annuler}}) |

## Écran et aide

| Touche | Fait |
|---|---|
| {{key:Ctrl+Shift+F}} | Passe en boucle entre normal, plein écran et plein écran avec les barres masquées. Contrôle sur tous les ordinateurs, Mac compris |
| {{key:Mod+,}} | Ouvre {{ui:Paramètres}} ([Paramètres de DetailCraft](topic:settings)) |
| {{key:Esc}} | Quitte le plein écran |
| {{key:F1}} | Ouvre cette aide |

## Souris

| Action | En 3D | Dans Plan et Altitude |
|---|---|---|
| Clic | Sélectionne une pièce, ou la pose à l'intersection la plus proche lorsqu'un outil de pose est actif (ou la colle à cet endroit pendant un collage) | Identique |
| {{key:Shift}}, {{key:Ctrl}} ou {{key:Mod}} et clic | Ajoute la pièce à la sélection, ou l'en retire | Identique |
| Appuyer sur une pièce sélectionnée et glisser | Déplace la sélection dans le niveau ; avec {{key:Mod}} maintenu, de haut en bas | Déplace la sélection (dans Altitude : le long de la ligne et de haut en bas) |
| Glisser avec le bouton gauche | Fait tourner le modèle | Avec {{ui:Sélectionner}} : une fenêtre de sélection (vers la droite : entièrement à l'intérieur ; vers la gauche : touchant). Pendant la pose : panoramique |
| {{key:Shift}} et glisser avec le bouton gauche | Avec {{ui:Sélectionner}} : une fenêtre de sélection, ajoutée à la sélection. Pendant la pose : panoramique | Avec {{ui:Sélectionner}} : une fenêtre de sélection, ajoutée à la sélection |
| {{key:Ctrl}} ou {{key:Mod}} et glisser avec le bouton gauche | Panoramique | Rien |
| Glisser avec le bouton droit | Panoramique | Panoramique |
| Molette | Zoom vers le centre de la vue | Zoom |
| Glisser avec le bouton du milieu | Zoom | Avec {{ui:Sélectionner}} : panoramique. Sinon, zoom |
| Déposer un fichier `.detailcraft` sur l'application | L'ouvre | L'ouvre |

Un clic ne compte que si le pointeur se déplace de moins d'environ 5 pixels entre l'appui et le relâchement ; un déplacement plus long est un glissement.

## Pavé tactile

| Action | Fait |
|---|---|
| Glissement à deux doigts vers le haut ou le bas, ou pincement | Zoom |
| Appuyer et glisser | Fait tourner (3D) ou panoramique (Plan et Altitude) |
| {{key:Shift}} et appuyer et glisser | Panoramique en 3D |
| Clic à deux doigts | Clic droit (il n'y a pas de menu dans la vue) |

## Tactile

Sur une tablette ou un écran tactile :

| Action | Fait |
|---|---|
| Tape | Sélectionne une pièce, ou la pose à l'intersection de grille la plus proche lorsqu'un outil de pose est actif (une pression à moins d'environ la largeur d'un doigt compte) |
| Appui long sur une pièce | L'ajoute à la sélection, ou l'en retire (ce que fait {{key:Shift}}+clic avec une souris) |
| Un doigt sur une pièce sélectionnée, puis glisser | Déplace la sélection, en s'accrochant aux intersections de grille |
| Un doigt ailleurs | Fait tourner le modèle (3D) ou panoramique (Plan et Altitude) |
| Deux doigts | Pincer pour zoomer, se déplacer ensemble pour faire un panoramique |

Boutons, listes et champs sont plus grands lorsque l'écran est uniquement tactile. Les fenêtres de sélection nécessitent une souris ; avec les doigts, tapez et faites un appui long.

## Raccourcis conservés par le navigateur

Certains raccourcis appartiennent au navigateur, et aucune page ne peut les utiliser, par exemple {{key:Mod+W}} (fermer l'onglet), {{key:Mod+T}} (nouvel onglet) et {{key:Mod+N}} (nouvelle fenêtre). Si {{key:Mod+Y}} ouvre l'historique du navigateur au lieu de rétablir, utilisez {{key:Mod+Shift+Z}}.

Les raccourcis n'atteignent DetailCraft que si la page a le clavier. Si une touche ne fait rien, ou si le navigateur agit à sa place, cliquez d'abord dans une zone vide de la fenêtre DetailCraft (par exemple après avoir saisi du texte dans la barre d'adresse).

## Où se trouve la commande Déplacer

Il n'existe pas de commande Déplacer : sélectionnez une pièce et faites-la glisser dans le niveau (maintenez {{key:Mod}} pour la faire glisser de haut en bas), ou modifiez son {{ui:Début}} et sa {{ui:Fin}} dans {{ui:Propriétés}}.
