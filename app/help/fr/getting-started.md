---
title: Premiers pas avec DetailCraft
summary: Ce que fait DetailCraft aujourd'hui, comment l'ouvrir, et un premier modèle, des grilles jusqu'à un plan d'atelier, en dix minutes.
keywords: démarrer, premier modèle, introduction, détaillage acier, armatures, démarrage rapide, tutoriel, présentation
from: d51cc711
---

DetailCraft est l'application de détaillage de l'acier et des armatures de la famille CadCraft. Vous construisez un modèle 3D d'une ossature en acier sur des grilles et des niveaux, vous le connectez, et vous obtenez ce dont l'atelier a besoin : repères de pièces et d'assemblages, nomenclature, plans d'atelier d'une seule pièce, fichiers NC DSTV, modèle IFC, et tableau de ferraillage pour les semelles.

Cette version est précoce. Elle fait peu de choses, mais les fait avec soin plutôt que tout à la fois. Lisez [Ce qui n'est pas encore disponible](topic:not-built-yet) avant de planifier un vrai travail autour d'elle.

## Ce qu'elle fait aujourd'hui

- Grilles et niveaux que vous saisissez, en millimètres.
- Poteaux, poutres, contreventements et platines issus de catalogues de profilés publiés (AISC W, S, C, L, HSS et Pipe ; IPE, HEA, HEB et UPN européens ; UB, UC, PFC, EA, UEA, SHS, RHS et CHS britanniques), ainsi que vos propres profilés paramétriques.
- Deux connexions : une platine d'extrémité boulonnée entre une poutre et une semelle de poteau, et une platine de pied de poteau avec quatre tiges d'ancrage. Chacune peut être copiée sur tous les joints semblables.
- Trous et échancrures saisis par position.
- Semelles isolées rectangulaires avec nappe inférieure et barres d'attente.
- Repères de pièces et d'assemblages qui se mettent à jour d'eux-mêmes après chaque modification.
- Exports : IFC4, fichiers NC DSTV (profilés en I et platines), nomenclature en CSV, tableau de ferraillage en CSV, et un PDF de plan d'atelier d'une pièce.

## Ouvrir DetailCraft

1. Ouvrez DetailCraft dans un navigateur de bureau : Chrome, Edge, Firefox ou Safari. Voir [Navigateurs et ordinateurs](common:browsers).
2. Attendez que l'écran se remplisse. La barre d'état en bas indique : « Prêt. Ouvrez l'Exemple, ou définissez les grilles et les niveaux et commencez à placer des barres. »

La vue du modèle a besoin de graphismes 3D (WebGL). Si le milieu de l'écran indique « Ce navigateur n'a pas pu démarrer les graphismes 3D (WebGL) », voir [Dépannage](topic:troubleshooting#the-3d-view-is-missing).

:::note
Vos modèles restent sur votre ordinateur. L'ouverture d'un modèle le lit dans le navigateur, et l'enregistrement télécharge un fichier. Rien n'est téléversé. Le stockage cloud n'est pas encore disponible. Voir [Où vont vos fichiers](common:your-files). Pour utiliser DetailCraft sans connexion plus tard, choisissez une fois, pendant que vous êtes en ligne, {{ui:Enregistrer pour le hors ligne}} dans la barre d'application ; voir [Travailler hors ligne](common:offline).
:::

:::offline
Vous êtes hors ligne. DetailCraft ne fonctionne sans connexion que s'il a d'abord été enregistré pour un usage hors ligne : le bouton {{ui:Enregistrer pour le hors ligne}} de la barre d'application doit alors afficher {{ui:Prêt hors ligne}}. Voir [Travailler hors ligne](common:offline).
:::

## Regarder d'abord l'exemple

Le moyen le plus rapide de voir ce que DetailCraft produit est l'ossature d'exemple.

1. Choisissez {{ui:Exemple}} dans le groupe {{ui:Fichier}} de la barre d'outils.
2. La vue affiche une ossature à deux travées : six poteaux avec platines de pied, quatre poutres avec platines d'extrémité, un contreventement et sept semelles avec armatures.
3. Cliquez sur une poutre. Le panneau {{ui:Propriétés}} à droite affiche son repère de pièce, sa longueur de coupe, son poids et les trous réalisés par les platines d'extrémité.
4. Ouvrez l'onglet {{ui:Nomenclature}} en bas pour voir chaque repère de pièce avec son nombre et son poids.

Le parcours [Explorer l'ossature d'exemple](topic:sample-model) la détaille pièce par pièce.

## Votre premier modèle

Un nouveau modèle comporte déjà des grilles 1 à 3 par A à B espacées de 6000 mm, et deux niveaux : Niveau 1 à 0 et Niveau 2 à 4000.

1. Choisissez {{ui:Nouvelle}}. Si le modèle courant contient des modifications, DetailCraft demande d'abord s'il faut les enregistrer.
2. Choisissez {{ui:Plan}} au-dessus de la vue. La liste des niveaux à côté choisit le Niveau 1.
3. Choisissez {{ui:Poteau}} dans la barre d'outils, ou appuyez sur {{key:C}}.
4. Cliquez sur l'intersection de grille A/1. Un poteau W12x50 apparaît du Niveau 1 au Niveau 2. La barre d'état indique où il a été placé.
5. Cliquez sur B/1, A/2 et B/2 pour en placer trois autres.
6. Choisissez le Niveau 2 dans la liste des niveaux, puis choisissez {{ui:Poutre}} ou appuyez sur {{key:B}}.
7. Cliquez sur A/1, puis sur A/2. Une poutre W16x26 relie les deux têtes de poteau, son dessus d'acier sur le niveau.
8. Appuyez sur {{key:Esc}} pour revenir à {{ui:Sélectionner}}, puis cliquez sur la poutre.
9. Choisissez {{ui:Platines d'extrémité}} dans le groupe {{ui:Connexions}}. Les deux extrémités reçoivent une platine d'extrémité boulonnée, la poutre est raccourcie pour s'ajuster, et la première platine d'extrémité est maintenant sélectionnée.
10. Cliquez à nouveau sur la poutre.
11. Choisissez {{ui:Plan d'atelier}} dans le groupe {{ui:Sortie}}. Un aperçu du plan d'atelier de la poutre s'ouvre. Choisissez {{ui:Télécharger le PDF}}.
12. Appuyez sur {{key:Mod+S}} pour enregistrer le modèle. Le navigateur télécharge `Untitled.detailcraft`.

Renommez le modèle dans le champ {{ui:Nom}} en haut à gauche avant d'enregistrer, afin que le fichier et chaque export portent son nom.

## Pour aller plus loin

- [Visite de l'écran](topic:workspace)
- [Définir les grilles et les niveaux](topic:grids-and-levels)
- [Se déplacer dans la vue 3D](topic:navigate-3d), avec une souris, un pavé tactile ou un écran tactile
- [Venir d'un autre logiciel de détaillage](topic:coming-from), si vous connaissez un grand logiciel de détaillage
- [Utiliser cette aide](common:help)
