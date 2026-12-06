---
title: Ce qui n'est pas encore disponible
summary: Ce que cette version précoce de DetailCraft ne peut pas faire, et ce qu'il faut faire à la place aujourd'hui.
keywords: limites, limitations, manquant, feuille de route, non pris en charge, à venir, prévu, solution de contournement, à faire
from: 4128e89b
---

DetailCraft est une version précoce. Cette page liste ce qu'il ne fait pas encore, pour que vous puissiez planifier autour. Rien ici n'est une promesse de date.

## Modélisation

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Étirer une extrémité d'une barre | Modifiez {{ui:Début}} ou {{ui:Fin}} sous {{ui:Extrémités (x, y, z mm)}} dans le panneau {{ui:Propriétés}} |
| Un filtre de sélection (seulement les poutres, seulement un profilé) | Tracez une fenêtre, puis {{key:Shift}}+clic pour retirer des pièces |
| Réseau d'une sélection ; rotation autour d'un axe incliné ; symétrie dans un plan incliné | Copiez et collez-la à un décalage, ou {{ui:Dupliquer}} ; la rotation et la symétrie fonctionnent en plan ([Sélectionner par fenêtre, déplacer, pivoter, symétrie, modifier plusieurs](topic:select-and-change)) |
| Points hors grille lors d'un clic | Placez sur la grille, puis saisissez les coordonnées de fin |
| Élévations sur les lignes de grille numérotées ; vues enregistrées ; plans de travail | Utilisez {{ui:3D}}, ou {{ui:Ajouter par trame}} |
| Trous dessinés comme de vraies coupes dans la vue 3D | Les trous apparaissent comme des bouchons sombres ; ils sont réels dans chaque export |
| Échancrures arrondies ou inclinées, autres coupes et accessoires | Échancrures carrées sur les profilés en I uniquement |
| Trous que vous ajoutez aux cornières et aux tubes ronds | Les trous de cornières ne viennent que des [goussets de contreventement](topic:brace-gussets) |
| Saisie en unités impériales | Saisissez en millimètres (25.4 mm par pouce) |
| Modifier ou supprimer un profilé personnalisé | Ajoutez un profilé corrigé sous un nouveau nom |

## Escaliers

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Mains courantes, paliers, plinthes, marches en caillebotis, escaliers hélicoïdaux et à retour | Volées droites seulement ; voir [Escaliers](topic:stairs) |
| Coupes d'extrémité des limons contre les planchers | Limons à coupe droite ; coupez-les dans votre logiciel d'atelier |

## Connexions

DetailCraft réalise six connexions : un gousset de contreventement (voir [Goussets de contreventement](topic:brace-gussets)) ; un éclissage boulonné entre deux pièces d'un même profilé en I (voir [Éclissages](topic:splices)) ; un onglet entre deux profilés en I qui se rejoignent selon un angle, coupe seule ou avec platines d'extrémité boulonnées (voir [Onglets](topic:mitres)) ; une platine d'extrémité boulonnée, affleurante ou prolongée, depuis une poutre en I de niveau et droite vers une semelle ou une âme de poteau en I ; des pattes de cisaillement depuis une poutre (droite, biaise ou inclinée) vers une semelle ou une âme de poteau ; et une platine de pied de poteau avec quatre tiges d'ancrage.

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Platines d'extrémité biaises ou inclinées | Utilisez les [pattes de cisaillement](topic:shear-tabs), qui acceptent les poutres biaises et inclinées |
| Cornières d'attache ; plats de remplissage d'éclissage, et éclissages entre tailles différentes ; goussets d'angle soudés à la poutre et au poteau, goussets chanfreinés | Détaillez-les dans un autre logiciel, ou ajoutez les platines et trous à la main comme pièces en vrac ; voir [Éclissages](topic:splices), [Goussets de contreventement](topic:brace-gussets) |
| Raidisseurs de platine de pied chanfreinés ou effilés ; trous de coulis ; logement de semelle pour une clavette de cisaillement | Raidisseurs rectangulaires ; voir [Platines de pied](topic:base-plates) |
| Goussets d'about ; onglets soudés bout à bout ; raidisseurs dans le prolongement des ailes de l'autre pièce | Un [onglet](topic:mitres) avec platines d'extrémité et raidisseurs d'âme, ou une coupe d'onglet simple ; ajoutez les autres platines à la main comme pièces en vrac |
| Vérifications de calcul des connexions (résistance) | Vérifiez les connexions avec les calculs de votre ingénieur ; DetailCraft ne signale que la distance au bord et l'entraxe |
| Trous oblongs | Trous ronds seulement |

## Analyse

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Vérifications de calcul au-delà des profilés en I d'acier : tubes, cornières, profilés en U, formes soudées, éléments élancés ou de classe 4, torsion, connexions ; béton : élancement en balancement, torsion, dispositions sismiques, dalles et voiles | L'onglet {{ui:Analyse}} vérifie les profilés en I d'acier selon AISC 360 ou EN 1993-1-1 ([Vérifier les barres d'acier selon un code de calcul](topic:design-checks)) ; le reste est signalé « non vérifié » ; un ingénieur examine l'ensemble |
| Analyse au flambement, vibrations | Le second ordre est seulement P-Delta (élastique) ; pas d'analyse au flambement. Les analyses modale, spectrale, temporelle et de poussée progressive sont dans l'onglet {{ui:Analyse}} |
| Vérifications de calcul approuvées par un ingénieur | Elles sont une aide jusqu'à cette approbation : vérifiez deux ou trois barres à la main ou dans le logiciel de votre ingénieur avant de vous y fier |
| Charges de plancher, de vent et de neige calculées à partir des surfaces | Placez les charges sur les barres à la main, en kN/m ou kN |
| Décalages de barres, nœuds excentrés, contreventements ne travaillant qu'en traction, platines et semelles dans l'ossature | Les barres sont analysées sur leurs lignes de travail ; les contreventements reprennent la traction et la compression |

## Armatures

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Poteaux ronds, spirales, poutres inclinées ou courbes, dalles autres que rectangulaires, voiles non droits | Poutres, poteaux, dalles et voiles rectangulaires ([Détailler le béton armé](topic:reinforced-concrete)) |
| Barres coudées dans un recouvrement, recouvrements décalés, recouvrements placés à votre choix | Recouvrements à pas égaux, toutes les barres recouvertes dans une même section (ACI classe B, EN α6 = 1.5) |
| Barres d'angle aux ouvertures, armatures de poinçonnement, dispositions sismiques (ACI 318-19 chapitre 18) | Chevêtres de chaque côté d'une ouverture ; vérifiez le reste vous-même |
| Lire les fichiers propres à un logiciel de calcul de structure | Exportez un IFC depuis ce logiciel : ses IfcReinforcingBar sont importées comme barres ([Barres depuis un fichier IFC](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Formes de barres au-delà de droite, un coude et un U ; types ACI 315 pour les barres droites et à un crochet | Les trois formes s'impriment selon BS 8666 00, 11, 21 ou ACI Type 2 ; voir [Référence des armatures](topic:rebar-reference) |
| Barres métriques autres que BS 4449 H8–H40 (par ex. CSA 10M–35M) | Noms de barres soft-metric ASTM #10–#36, ou barres BS |

## Dessins et exports

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Feuilles en portrait, A0, et feuilles à votre format ; vues générales sur grilles biaises | Feuilles A4 à A1 et ANSI B à D en paysage ([Plans généraux et plans d'assemblage](topic:drawings)) ; mettez le PDF à l'échelle pour imprimer sur un autre format |
| Symboles de soudure sur les plans d'atelier d'une seule pièce ; symboles autres que les cordons | Les plans d'assemblage portent les symboles de cordon d'angle ; le plan d'atelier donne la soudure sous forme de texte |
| Modifier un dessin dans l'application | Modifiez le modèle et reproduisez le dessin ; annotez le PDF dans une application PDF comme MarkupCraft |
| Dessins en DWG avec des objets de cotation, ou modèle à taille réelle dans l'espace objet avec les feuilles en présentations | Chaque feuille est un DWG ou DXF à taille réelle du papier, cotes sous forme de traits et de chiffres ([Plans généraux et plans d'assemblage](topic:drawings#download)) |
| Trous NC dans les tubes ronds, échancrures sur cornières et tubes ronds dans les fichiers NC | Non écrits ; voir [Champs du fichier NC](topic:nc1-fields) |
| Biseaux, marquages et contours intérieurs dans les fichiers NC | Aucun pour l'instant |
| Trous de boulons, boulons, soudures et semelles dans l'export USD | Ils sont dans les sorties IFC, NC et nomenclature ; voir [Exporter le modèle d'acier en USD](topic:usd) |
| Importer depuis un fichier IFC des connexions, semelles, trous oblongs ou rectangulaires, et trous dans les tubes ronds | {{ui:Importer un IFC}} importe les poutres, poteaux, barres, platines, grilles, niveaux, trous ronds, échancrures, boulons et barres d'armature ; son rapport liste ce qui a été omis |
| Mises en page de rapport personnalisées | Les trois fichiers CSV |

## Panneaux

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Déplacer les rapports en bas ({{ui:Problèmes}}, {{ui:Nomenclature}}, {{ui:Tableau de ferraillage}}) | Seuls les panneaux {{ui:Modèle}} et {{ui:Propriétés}} se déplacent. Voir [Disposer les panneaux](common:arrange-panels) |

## Travail à plusieurs et enregistrement

| Pas encore | Aujourd'hui, à la place |
|---|---|
| Synchronisation et enregistrement dans le cloud entre ordinateurs | Enregistrez des fichiers `.detailcraft` et partagez-les comme tout fichier. Le stockage cloud n'est pas encore disponible |
| Curseurs des autres personnes et étiquettes « en cours de modification » dans une session Live TeamWork ; grilles, niveaux et phases fusionnés élément par élément | Les modifications sont toujours fusionnées (grilles, niveaux et phases en bloc, la modification la plus récente l'emporte) ; voir [Détailler une structure à plusieurs, en direct](topic:work-live) |
| Liens d'invitation à une session Live TeamWork sur Internet | Rejoignez avec un code court sur le même réseau |

## Plateformes

- DetailCraft est conçu pour un écran de bureau, d'ordinateur portable ou de tablette. Il fonctionne aussi sur un téléphone : le modèle garde l'écran, et les panneaux et rapports s'ouvrent comme des feuilles depuis une barre en bas, mais la place pour les panneaux est réduite.
- L'utilisation hors ligne nécessite que DetailCraft ait d'abord été enregistré pour un usage hors ligne, avec {{ui:Enregistrer pour le hors ligne}} dans la barre d'application ; une fois qu'il affiche {{ui:Prêt hors ligne}}, tout ce qui figure dans cette version fonctionne sans connexion. Voir [Travailler hors ligne](common:offline).

Si l'un de ces manques bloque votre travail, dites-le-nous via la [page d'assistance](https://getcadcraft.com/support) : cela nous aide à décider de la suite à donner.
