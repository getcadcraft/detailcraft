---
title: Venir d'un autre logiciel de détaillage
summary: Comment les habitudes d'un logiciel complet de détaillage se retrouvent dans DetailCraft, et les différences qui déroutent les détailleurs expérimentés.
keywords: changer de logiciel, migrer, familier, flux de travail, comparaison, différences, numérotation, composants, catalogue, dessins, habitudes
from: febdada4
---

Si vous détaillez dans Tekla Structures, la plupart de DetailCraft vous paraîtra familier : grilles, niveaux, profilés issus d'un catalogue, pièces et assemblages, connexions, numérotation, fichiers NC, IFC. L'échelle est très différente : Tekla Structures est un système de production complet, tandis que DetailCraft est une petite application de navigateur, récente, qui réalise quelques tâches de bout en bout. Cette page indique où vos habitudes restent valables et où elles ne le sont pas.

:::tip
Si vos mains connaissent le ruban de Tekla Structures, choisissez le style de menu {{ui:Ruban acier}} dans {{ui:Paramètres}} › {{ui:DetailCraft}} › {{ui:Menus, touches et souris}} : onglets Modélisation, Détaillage, Édition, Dessins, Fabrication et Vue, et le bouton du milieu fait un panoramique. Si vous venez d'AutoCAD et aimez taper des commandes, {{ui:Dessin classique}} ajoute une ligne de commande (BEAM, COLUMN, ENDPLATE, ZOOM …). Voir [Menus, touches et souris](topic:menus-keys-and-mouse).
:::

## Repère rapide

| Vous avez l'habitude de | Dans DetailCraft |
|---|---|
| Créer des grilles avec des coordonnées dans une boîte de dialogue | {{ui:Grilles}} dans le panneau de gauche : étiquettes et écarts entre les lignes, et non des coordonnées absolues. Les lignes numérotées suivent un sens, les lignes lettrées l'autre |
| Des niveaux comme coordonnées Z des grilles | Une liste {{ui:Niveaux}} distincte, un nom et une altitude par ligne, appliquée avec {{ui:Appliquer les niveaux}} |
| Placer des points n'importe où avec des accrochages | Les clics ne s'accrochent qu'aux intersections de la grille. Les points hors grille se saisissent dans {{ui:Extrémités (x, y, z mm)}} d'une barre |
| Les commandes de poteau, de poutre et de platine | {{ui:Poteau}} ({{key:C}}), {{ui:Poutre}} ({{key:B}}), {{ui:Contreventement}} ({{key:R}}), {{ui:Platine}} ({{key:P}}), {{ui:Semelle}} ({{key:F}}) |
| La boîte de propriétés d'une pièce (double-clic sur une pièce) | Un clic suffit : le panneau {{ui:Propriétés}} à droite est toujours actif ; il n'y a ni boîte de dialogue ni bouton Modifier ou Appliquer |
| Position dans le plan, réglages de rotation et de profondeur | {{ui:Position}} (dessus de l'acier, centré ou dessous sur la ligne) et {{ui:Rotation (°)}}. Pas de décalages horizontaux séparés |
| Le catalogue de profilés | Une liste fixe de 2,311 dimensions publiées (AISC W, S, C, L, HSS, Pipe ; européens IPE, HEA, HEB, UPN ; UK UB, UC, PFC, EA, UEA, SHS, RHS, CHS et profilés creux formés à froid), plus des platines paramétriques et vos propres sections {{ui:Profil personnalisé}} |
| Le catalogue de matériaux | Sept nuances dans une liste : A992, A36, A572 Gr 50, A500 Gr C, S235, S275, S355 |
| Appliquer un composant de connexion et sa boîte de dialogue | Sélectionnez la poutre, choisissez {{ui:Platines d'extrémité}}. Les réglages apparaissent dans le panneau {{ui:Propriétés}}. Seules deux connexions existent (platine d'extrémité sur semelle de poteau, platine de pied) |
| Auto-connexion, ou copie d'un joint vers des joints semblables | Sélectionnez une connexion, choisissez {{ui:Appliquer aux semblables (n)}} |
| Numérotation avec séries et numéros de départ | Aucune commande : les repères se mettent à jour d'eux-mêmes après chaque modification, avec les préfixes fixes c, b, br, p et C, B, BR, P |
| Boîtes de dialogue de boulons et de trous | Les trous se saisissent par face et position. Les boulons ne viennent que des connexions |
| Outils de coupe, d'ajustage et de découpe par polygone | Échancrures (dessus ou dessous, à l'une ou l'autre extrémité) sur les profilés en I uniquement. Les réductions de connexion sont automatiques |
| Rapports et modèles | Trois rapports fixes dans des onglets en bas, et des téléchargements CSV |
| Création de dessins et liste des dessins | Un plan d'atelier par repère de pièce, tous produits en une fois, prévisualisés puis téléchargés en un seul PDF ou feuille par feuille. Rien n'est conservé ni modifié |
| Export de fichiers NC | {{ui:Fichiers NC}} : un fichier DSTV par repère de pièce, uniquement profilés en I et platines, archivé en ZIP |
| Export IFC | {{ui:IFC}} : IFC4 de tout le modèle, avec les armatures |
| Armatures dans toute pièce en béton | Armatures uniquement dans les semelles isolées rectangulaires, diamètres de barres américains, avec nappe inférieure et barres d'attente |
| Modèle enregistré dans un dossier de projet, multi-utilisateur | Un fichier `.detailcraft` que vous téléchargez. Mono-utilisateur, sur votre ordinateur |
| Historique d'annulation | {{key:Mod+Z}} et {{key:Mod+Y}}, jusqu'à 200 étapes, conservées jusqu'à l'ouverture ou la création d'un autre modèle |

## Différences qui déroutent

### Les repères changent d'eux-mêmes

Il n'y a pas d'étape de numérotation. Les repères sont recalculés après chaque modification : ils sont toujours à jour, mais ils peuvent aussi être renumérotés. Ajoutez un poteau, et le c3 d'hier peut devenir c4. Il n'existe pas d'« historique de numérotation » pour conserver les anciens repères. Terminez le modèle, puis produisez la nomenclature, les fichiers NC et les plans d'atelier ensemble, à partir d'un seul fichier enregistré.

### Le bouton central de la souris zoome, il ne fait pas de panoramique

Dans la vue 3D : le glisser avec le bouton gauche fait tourner, le glisser avec le bouton droit fait un panoramique, la molette zoome, et le glisser avec le bouton central zoome aussi. Maintenir {{key:Shift}} en glissant avec le bouton gauche fait aussi un panoramique. La molette zoome vers le centre de la vue, et non vers le pointeur. Il n'y a pas de choix du centre de rotation : le modèle tourne autour du centre de la vue. Voir [Se déplacer dans la vue 3D](topic:navigate-3d).

### Les poteaux sont orientés d'une façon par défaut

À la rotation 0, les ailes d'un poteau sont orientées le long de la direction des grilles numérotées. Les poutres qui courent entre des lignes lettrées se raccordent à l'âme, et les platines d'extrémité y sont refusées (« Les poutres qui se raccordent à l'âme d'un poteau ne sont pas encore disponibles »). Faites pivoter ces poteaux de 90° avant d'ajouter des connexions.

### Élévations uniquement sur les lignes lettrées

{{ui:Altitude}} regarde seulement le long des lignes de grille lettrées. Il n'y a pas de vues le long des lignes numérotées, ni de vues enregistrées, ni de plans de travail. Utilisez {{ui:3D}} ou {{ui:Ajouter par trame}} pour les portiques sur les lignes numérotées.

### Sélection, copie et déplacement

Sélectionnez plusieurs pièces avec {{key:Shift}}+clic ou {{key:Mod+A}}, puis copiez, coupez, collez (sur une intersection de grille, à un décalage saisi ou sur place) et dupliquez-les, connexions comprises ([Copier, coller et dupliquer](topic:copy-paste)). Il n'existe ni sélection par fenêtre, ni filtre de sélection, ni déplacement, ni symétrie, ni réseau. Les propriétés se modifient une barre à la fois, dans le panneau {{ui:Propriétés}}.

### Les grilles n'entraînent pas les barres

Les barres conservent leurs coordonnées lorsque vous modifiez l'écartement des grilles : rien ne suit les lignes de grille. Modifiez la grille avant de placer l'acier, ou modifiez ensuite les coordonnées d'extrémité de chaque barre.

### Les connexions ne sont pas dimensionnées

Les deux connexions placent platines, trous, boulons et soudures à partir des valeurs que vous donnez. Il n'existe aucune vérification de calcul, seulement des avertissements de distance au bord et d'entraxe (selon EN 1993-1-8 tableau 3.3).

### Les trous ne sont pas percés dans la vue 3D

Les trous apparaissent comme des bouchons sombres. Ce sont de vrais trous dans les fichiers NC, les plans d'atelier et le fichier IFC. Les échancrures sont découpées dans la vue.

### Les poids sont bruts

Le poids de l'acier ne déduit ni les trous ni les échancrures, et le poids des boulons n'est pas inclus.

### Millimètres seulement

Tout est saisi et affiché en millimètres, même pour les profilés AISC. Les noms de profilés gardent leur forme publiée (W12x50, HSS6x6x1/4).

### Aucun dessin à gérer

Il n'y a ni liste de dessins, ni éditeur de dessins, ni plans généraux, ni dessins d'assemblage. Un plan d'atelier est produit à votre demande puis téléchargé ; pour le modifier, changez le modèle et produisez-le à nouveau.

### L'application fonctionne dans un navigateur

Enregistrer télécharge un fichier. Les raccourcis clavier que le navigateur réserve pour lui-même ne peuvent pas être utilisés. Vos modèles ne quittent jamais votre ordinateur : voir [Où vont vos fichiers](common:your-files).

## Ce qu'il faut continuer à faire dans votre logiciel actuel

Aujourd'hui, DetailCraft convient aux petites ossatures, à la vérification d'une idée, à l'enseignement, ou à la production de fichiers NC et de plans d'atelier pour des travaux simples de poutres et de poteaux. Gardez les connexions complexes, les plans généraux, les plans de montage, les projets multi-utilisateurs et tout ce qui figure dans [Ce qui n'est pas encore disponible](topic:not-built-yet) dans le logiciel que vous utilisez aujourd'hui.
