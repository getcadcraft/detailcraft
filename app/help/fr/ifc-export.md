---
title: Exporter en IFC pour la coordination
summary: Écrire un fichier IFC 4.3 ou IFC4 de tout le modèle, acier, boulons, semelles et armatures, à partager avec les architectes, les ingénieurs et d'autres logiciels.
keywords: ifc, ifc4, ifc 4.3, ifc4x3, version ifc, ifc2x3, bim, export, import, importer ifc, trous, boulons, ouvertures, boulons en vrac, fixations, coordination, échange de modèles, step, openbim, conflit, visionneuse
from: 04c2af1a
---

L'export IFC écrit tout le modèle sous forme d'un seul fichier IFC, IFC 4.3 ou IFC4, que les logiciels BIM et les visionneuses IFC peuvent ouvrir.

## Exporter

1. Choisissez {{ui:IFC}} dans le groupe {{ui:Sortie}}.
2. Choisissez la {{ui:Version IFC}} : {{ui:IFC 4.3 (ADD2)}} ou {{ui:IFC4 (ADD2 TC1)}}. La dernière option choisie est mise en évidence.
3. Le navigateur télécharge `<name>.ifc`. Pour IFC4, la barre d'état indique ce qui a été inclus, par exemple « Export IFC4 : 25 pièces, 88 fixations, 7 semelles, 132 barres. »

IFC 4.3 est d'abord écrit en IFC4, puis converti en 4.3, chaque valeur étant vérifiée par rapport au schéma 4.3. Rien n'est omis sans être signalé : lorsque la conversion a quelque chose à dire, la barre d'état indique le nombre de notes et les premières.

Si le modèle ne comporte ni pièces, ni semelles, ni barres, la barre d'état indique « Rien à exporter pour l'instant. »

## Contenu du fichier

| Dans DetailCraft | Dans le fichier IFC |
|---|---|
| Chaque niveau | Un étage de bâtiment (IfcBuildingStorey), sous un projet, un site et un bâtiment uniques |
| Grilles | Un IfcGrid avec ses axes et ses étiquettes |
| Poteaux, poutres, contreventements | IfcColumn, IfcBeam, IfcMember (contreventement), chacun une extrusion d'une forme de profilé standard avec ses dimensions réelles |
| Platines, platines d'extrémité, platines de pied | IfcPlate |
| Trous et échancrures | Ouvertures (IfcOpeningElement) découpées dans la pièce |
| Une barre et ses platines soudées | Un assemblage (IfcElementAssembly) étiqueté avec le repère d'assemblage |
| Boulons et tiges d'ancrage | IfcMechanicalFastener, avec diamètre et longueur |
| Semelles | IfcFooting (semelle isolée), avec le béton comme matériau |
| Chaque barre | IfcReinforcingBar, avec son repère de barre, son diamètre, sa section et sa longueur, balayée le long de son axe réel avec de vrais arcs aux coudes |

Le libellé de chaque pièce est son repère de pièce. Chaque élément porte aussi un ensemble de propriétés « DetailCraft » avec ses repères, son profilé et son poids. Chaque élément se place dans l'étage le plus haut situé à son point le plus bas, ou en dessous. Les matériaux sont regroupés par nuance.

## Identifiants stables pour les réexports

Chaque identifiant IFC (GlobalId) est calculé à partir du nom du modèle et de l'identifiant propre de l'élément dans le modèle. Exportez deux fois le même modèle, et les identifiants correspondent : les logiciels qui comparent des versions peuvent ainsi repérer ce qui a changé.

:::warning
Renommer le modèle modifie tous les identifiants. Gardez le même nom de modèle entre les émissions d'un projet.
:::

## Vérifier

Les fichiers IFC de DetailCraft sont relus par un lecteur IFC indépendant dans sa suite de tests. Les logiciels diffèrent dans leur lecture de l'IFC : ouvrez donc le fichier dans le logiciel de votre équipe avant de vous y fier. L'application BimCraft de CadCraft ouvre aussi les fichiers IFC.

## Pas encore

- Importer des connexions, des semelles et des armatures depuis un fichier IFC. {{ui:Importer un IFC}} importe les poutres, poteaux, barres, platines, grilles, niveaux, trous, échancrures et boulons, et liste ce qui a été omis.
- Données analytiques ou de calcul de structure.
- Tout ce qui dépasse la vue de référence IFC4.

## Importer

{{ui:Importer un IFC}} dans le groupe {{ui:Fichier}} (ou déposer un fichier `.ifc` sur la vue) crée un nouveau modèle à partir d'un fichier IFC2X3 ou IFC4 :

- **Poutres, poteaux, barres (contreventements) et platines** dont le corps est un seul profilé extrudé que DetailCraft connaît, associé au catalogue ou conservé comme profilé personnalisé ; **grilles** et **niveaux** issus de la grille et des étages du fichier.
- **Trous :** chaque ouverture circulaire (IfcOpeningElement) percée dans une pièce importée, perpendiculaire à l'une des faces de la pièce : âme ou ailes d'un profilé en I ou en U, parois d'un tube, une platine, les branches d'une cornière. Un trou traversant les deux parois d'un tube n'est importé qu'une fois.
- **Échancrures :** une ouverture rectangulaire qui occupe toute la largeur d'un profilé en I ou en U, depuis une extrémité, vers le bas depuis le dessus ou vers le haut depuis le dessous.
- **Boulons :** chaque IfcMechanicalFastener ou IfcFastener, avec son diamètre, sa longueur, sa nuance et sa nature (boulon ou tige d'ancrage), en tant que **boulon en vrac**. Les boulons en vrac apparaissent dans la vue, la nomenclature et l'export IFC, et restent en place lorsque vous déplacez des barres. Le panneau {{ui:Propriétés}}, sans sélection, les compte et propose {{ui:Retirer les boulons en vrac}} pour les cas où vous ajoutez des connexions à la place.

Le rapport liste tout le reste par classe, avec la raison de l'omission : murs et dalles, semelles et barres, trous oblongs, trous dans les tubes ronds, connexions (un fichier IFC contient leurs platines et boulons, pas la règle qui les a produits).
