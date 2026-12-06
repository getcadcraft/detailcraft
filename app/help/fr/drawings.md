---
title: Plans généraux et plans d'assemblage
summary: Produire des plans, des élévations et un plan d'assemblage par repère d'assemblage à partir du modèle, sur des feuilles A4 à A1 ou ANSI B à D, les émettre avec des lettres de révision, et les télécharger en PDF, DWG ou DXF.
keywords: lignes cachées, suppression des lignes cachées, tirets, nuage de révision, nuages, triangle de révision, plan des tiges d'ancrage, tiges d'ancrage, tableau des tiges, tableau des platines de pied, implantation, émission, révision, rév, tableau des révisions, réémission, journal d'émission, transmittal, dwg, dxf, fichier CAO, exporter les dessins, dessins, plan général, pg, plan, élévation, plan d'assemblage, format de feuille, format de papier, a4, a3, a2, a1, ansi b, ansi c, ansi d, tabloid, 11 x 17, 22 x 34, pdf, impression, échelle, cartouche, réf. modèle
from: 79c5b0db
---

Choisissez {{ui:Dessins}} dans le groupe {{ui:Sortie}}. DetailCraft produit tout l'ensemble à partir du modèle tel qu'il est maintenant. Rien n'est stocké : modifiez le modèle, rouvrez {{ui:Dessins}}, et l'ensemble est produit à nouveau.

## Contenu de l'ensemble

- **Plans**, un par niveau comportant des éléments, vus d'en haut.
- **Élévations**, une par ligne de grille, avec les barres situées dans sa profondeur : 1 m de chaque côté, sauf si vous [définissez une autre profondeur](topic:elevation-depth). La feuille indique la profondeur sous son titre.
- **Le plan des tiges d'ancrage**, lorsque le modèle comporte des platines de pied : chaque platine de pied vue d'en haut avec son poteau et ses tiges d'ancrage, les grilles avec leurs cotes, un détail type de chaque schéma de tiges (BP1, BP2 …) avec l'entraxe des tiges et les distances aux bords, et deux tableaux : les tiges d'ancrage par repère (R1, R2 … : quantité, diamètre, longueur, saillie au-dessus de la platine, scellement, nuance) et les platines de pied par grille (poteau, schéma, platine, tiges, dessus de la platine). Un poteau hors grille est repéré par ses coordonnées.
- **Plans d'assemblage**, un par repère d'assemblage : vues de face, de dessus et de bout, cotes chaînées vers les trous et les bords de platine, liste des pièces, boulons et tiges en vrac, et notes de soudure et de trous. Chaque platine soudée porte un symbole de cordon d'angle dans la vue de face (AWS A2.4) : la flèche pointe vers l'assemblage, le triangle sous la ligne de repère indique le côté de la flèche, le chiffre à sa gauche est la dimension du cordon en mm, et un cercle au point où la flèche rejoint la ligne signifie tout autour.

**Lignes cachées.** Les plans et élévations omettent les traits d'une pièce là où une pièce entièrement située devant elle la recouvre (une poutre vue de bout derrière un poteau). Les plans d'assemblage tracent une platine en tirets là où la pièce principale la recouvre : derrière l'âme dans la vue de face (vue depuis le côté −u de la pièce), sous l'aile supérieure dans la vue de dessus. Les pièces situées à la même profondeur, ou dont les profondeurs se chevauchent, sont tracées en entier.

Chaque feuille porte un cartouche avec le numéro du dessin, l'échelle, le nom du modèle, la date, le numéro de feuille avec son format, et la réf. modèle : un code calculé à partir du modèle enregistré, afin qu'une impression puisse être rattachée au modèle dont elle provient.

## Choisir le format de feuille

Choisissez le format dans la liste en haut de la fenêtre {{ui:Dessins}} : {{ui:A4}}, {{ui:A3}}, {{ui:A2}}, {{ui:A1}}, {{ui:ANSI B}} (11 × 17 in), {{ui:ANSI C}} (17 × 22 in) ou {{ui:ANSI D}} (22 × 34 in). Toutes les feuilles sont en paysage. L'ensemble est produit à nouveau sur le nouveau format immédiatement, et le même format est utilisé pour les plans d'atelier. Il figure aussi dans les [paramètres de DetailCraft](topic:settings#drawings), et ce navigateur s'en souvient.

- Une feuille plus grande se dessine à une échelle plus grande. Les échelles sont toujours normalisées (1:10, 1:20, 1:25, 1:50, 1:100, et ainsi de suite).
- Le texte garde la même taille sur chaque feuille, afin de rester lisible à l'impression.
- Sur une petite feuille, un assemblage long et fin peut recevoir une échelle plus grande sur sa profondeur que sur sa longueur. Le titre de la vue indique alors les deux échelles, et ce sont les cotes qui font foi.

## Émettre les dessins et les révisions

La ligne au-dessus de l'aperçu indique où en est la feuille affichée : **Pas encore émise**, **Révision B émise … ; inchangée depuis**, ou, en rouge, **Modifiée depuis la révision B : réémission nécessaire**. La liste des feuilles signale les feuilles émises avec leur révision, et celles qui doivent être réémises.

- Saisissez l'objet de l'émission (il commence par « Émis pour fabrication ») et choisissez {{ui:Émettre cette feuille}}, ou {{ui:Émettre les feuilles modifiées}} pour chaque feuille nouvelle ou modifiée depuis sa dernière émission.
- La première émission d'une feuille est la révision A, puis B, C, et ainsi de suite (I et O sont sautés).
- Le cartouche affiche le numéro du dessin avec sa révision (« A-B1  rév B »), et un tableau des révisions à côté liste les dernières émissions : révision, date et description. Sur une petite feuille, il en affiche autant que possible.
- Une feuille « change » lorsque ce qu'elle représente change : une barre déplacée, un nouveau trou, un repère renuméroté. La date, le nombre de feuilles et le tableau des révisions lui-même ne comptent pas. Changer le format de feuille modifie toutes les feuilles.
- Le journal d'émission est enregistré dans le fichier du modèle, et l'émission est une seule étape d'annulation. Le [fichier KISS](topic:kiss-export) porte la dernière révision de chaque dessin.

### Nuages de révision

À partir de la deuxième émission d'une feuille, chaque pièce ou semelle modifiée est tracée dans un nuage de révision, avec un triangle de révision portant la lettre.

- Tant qu'une feuille a changé depuis sa dernière émission, les nuages montrent ce qui a changé depuis, avec la révision à venir dans le triangle (révision B émise et modifiée : les triangles indiquent C).
- Une fois émise, la feuille garde ses nuages pour cette révision, comme un jeu imprimé, jusqu'à la prochaine modification de la feuille.
- Chaque feuille n'entoure que les modifications qu'elle montre. Les plans et élévations ne tracent ni trous ni échancrures : ils entourent donc une barre déplacée, tournée ou redimensionnée, ou dont le repère a changé. Les plans d'assemblage et le plan des tiges d'ancrage entourent aussi les trous et échancrures nouveaux ou déplacés.
- Un repère renuméroté compte : lorsqu'une modification fait d'une poutre un nouvel assemblage, les poutres dont le repère a monté (B1 vers B2) sont entourées sur les plans et élévations.
- Une pièce supprimée ne laisse rien à entourer.
- Les feuilles émises avant l'arrivée des nuages de révision (DetailCraft 0.4) commencent à être entourées à partir de leur émission suivante.
- Les nuages figurent dans les téléchargements PDF, DXF et DWG, et ne comptent jamais eux-mêmes comme une modification.

## Télécharger

Choisissez le format dans la liste à côté des boutons, puis {{ui:Cette feuille}} pour la feuille affichée, ou {{ui:Toutes les feuilles}} pour l'ensemble.

- **PDF** : pour imprimer ou envoyer. {{ui:Toutes les feuilles}} produit un seul PDF, une page par feuille, chaque page au format choisi.
- **DWG**, aux formats 2018, 2013, 2010, 2007, 2004 ou 2000 : pour ouvrir les feuilles dans un logiciel de CAO. Choisissez un format plus ancien pour un logiciel plus ancien.
- **DXF (R12)** : la version que presque tous les logiciels de CAO ouvrent.

Un fichier DWG ou DXF est dessiné à taille réelle : une unité de dessin équivaut à un millimètre sur le papier, si bien qu'il s'imprime à 1:1 et que chaque vue garde l'échelle indiquée par son titre. Chaque plume a son propre calque : DC-OUTLINE, DC-THICK, DC-THIN, DC-HIDDEN, DC-CENTER, DC-GRID, et ainsi de suite, avec son épaisseur de trait (DWG) et ses tirets. Les textes sont du texte dans le style de texte DetailCraft (Arial). Les cotes sont les traits et chiffres que vous voyez, et non des objets de cotation. {{ui:Toutes les feuilles}} regroupe les fichiers DWG ou DXF dans une archive ZIP, un fichier par feuille.

:::note
Le DXF R12 n'a ni épaisseurs de trait ni remplissages : les calques gardent leur nom. Réglez donc les plumes par calque à l'impression, et les formes remplies sont omises (la barre d'état indique combien).
:::

Imprimez à 100 % (sans « ajuster à la page ») sur un papier du même format si vous voulez que les échelles annoncées soient respectées.
