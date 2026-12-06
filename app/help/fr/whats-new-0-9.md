---
title: Nouveautés de la version 0.9 (antérieure)
summary: Dimensions d'acier britanniques du Blue Book et cornières inégales, plans d'atelier de chaque pièce dans un seul PDF, Mes profils pour les profilés personnalisés, P-Delta et fréquences propres, charges de vent ASCE 7, site sismique et combinaisons, et curseurs en direct avec Suivre.
keywords: nouveautés 0.9, version antérieure, nouveautés, notes de version, journal des modifications, 0.9, acier britannique, blue book, ub, uc, pfc, shs, rhs, chs, cornière inégale, plan d'atelier, plans d'atelier, jeu de feuilles, repère de pièce, pdf, mes profils, profil personnalisé, p-delta, second ordre, fréquence propre, éléments finis, masse modale, charge de vent, asce 7, sismique, classe de site, usgs, combinaisons de charges, lrfd, asd, live, curseurs, suivre, personnes, info-bulles, changements, 0.8, 0.8.1, version, nouvelles fonctions, montage, grue, tableau de charge, film, pilote automatique, assemblages, ferraillage, encombrement, fondation, semelle, radier, tassement, ossature, bois, ossature légère, liste de débit, constructibilité, accès soudure, fournisseur, stock, délai, ce qui casse en premier, béton, sismique, dalle, langues, assistant
from: 35494642
---

Ce qui a changé dans DetailCraft 0.9, par rapport à la 0.8. La 0.9 apporte les profilés d'acier britanniques, un plan d'atelier pour chaque pièce d'un seul coup, un onglet {{ui:Analyse}} élargi pour les ossatures, et une vue des curseurs des uns et des autres lorsque vous travaillez à plusieurs.

## Nouveautés

### Acier britannique et plans d'atelier

- **Profilés d'acier britanniques.** Les listes de profilés contiennent désormais 976 dimensions issues du Steel for Life Blue Book : UB, UC, PFC, EA, UEA, CHS, SHS et RHS, les profilés creux formés à froid étant gardés à part (leurs noms commencent par CF). Les noms s'écrivent famille en premier, comme UB305x165x40 ou SHS100x100x5.0, et la saisie telle que l'écrivent les plans fonctionne aussi : 305x165x40 UB, L100x100x10, SHS100x5. Voir [Catalogue des profilés](topic:profile-catalog).
- **Cornières inégales.** Les cornières UEA gardent leurs deux branches à travers l'IFC en entrée et en sortie, et dans les fichiers NC ; un miroir retourne la pièce bout pour bout.
- **Chaque plan d'atelier d'un coup.** Choisissez {{ui:Plan d'atelier}} dans le groupe {{ui:Sortie}} sans rien sélectionner. La fenêtre liste chaque repère de pièce, prévisualise l'un quelconque, et {{ui:Tout télécharger}} enregistre un seul PDF avec une page par repère, chacune intitulée « Feuille 3 sur 42 ». {{ui:Télécharger le PDF}} enregistre celle que vous regardez. Les profilés en U, les cornières et les profilés creux ont désormais aussi leurs feuilles. Voir [Produire des plans d'atelier](topic:shop-drawings).
- **Mes profils.** Un profilé personnalisé peut désormais être gardé pour chaque nouveau modèle. Dans le formulaire Profil personnalisé, laissez {{ui:Garder dans Mes profils}} coché ; la liste {{ui:Mes profils}} en dessous propose {{ui:Garder}}, {{ui:Utiliser ici}} et {{ui:Retirer}}. La liste est conservée dans ce navigateur (jusqu'à 200), et non dans votre compte. Voir [Platines et profilés](topic:plates-and-profiles).

### Analyse

- **Second ordre (P-Delta).** Cochez {{ui:Second ordre (P-Delta)}} à côté de Lancer dans l'onglet {{ui:Analyse}}, et les efforts normaux agissent sur l'ossature déformée. Les platines et les planchers rigides restent au premier ordre, avec un avertissement. Voir [Efforts, réactions et flèches](topic:frame-analysis).
- **Fréquences propres.** Le bloc {{ui:Éléments finis : fréquences propres}} sous les résultats trouve les premiers modes du même modèle, avec la période et la masse modale effective, et montre un mode sur le modèle. Voir [Efforts, réactions et flèches](topic:frame-analysis).
- **Charges de vent et site sismique.** Trois nouveaux blocs dans l'onglet {{ui:Analyse}} : {{ui:Charges de vent (procédure directionnelle ASCE 7)}}, {{ui:Site et système sismiques (ASCE 7)}} et {{ui:Combinaisons de charges ASCE 7}}. Voir [Vent, site sismique et combinaisons ASCE 7](topic:wind-seismic-combinations).

### Travail à plusieurs

- **Curseurs et noms.** Dans une session Live, le pointeur de chaque personne est dessiné dans le modèle avec son nom et sa couleur, et ce qu'elle a sélectionné reçoit un cadre.
- **Suivre une personne.** Ouvrez {{ui:Personnes}} dans la session et choisissez {{ui:Suivre}} sur un nom ; votre vue suit la sienne. L'hôte peut choisir {{ui:Demander à tous de me suivre}}. Voir [Suivre une personne dans une session Live](topic:follow-in-live).

### Dans toutes les applications

- Les info-bulles sont des info-bulles Bootstrap, la carte d'accueil a un bouton de fermeture, les bandeaux d'onglets défilent latéralement lorsqu'ils ne tiennent pas, et l'onglet du navigateur affiche le document ouvert suivi de DetailCraft et CadCraft.

## Corrigé

- Un profilé personnalisé était perdu lorsque vous commenciez un nouveau modèle.
- Les profilés en U, les cornières et les profilés creux manquaient dans l'ensemble des plans d'atelier.

## Limites réelles

- Les blocs de vent, de séisme et d'éléments finis sont des aides à la vérification. Votre ingénieur examine les résultats ; ce ne sont pas une vérification selon un code. La recherche USGS a été testée sur une maquette, et non sur le service en ligne.
- Les éléments finis et le P-Delta ont été vérifiés par rapport à des réponses calculées à la main et en formes fermées, et non sur un vrai bâtiment. L'analyse au flambement n'est pas réalisée.
- Aucun fabricant britannique n'a encore essayé les profilés britanniques, et les fichiers NC des cornières inégales n'ont pas encore été exécutés sur une machine.
- L'ensemble des plans d'atelier n'existe qu'en PDF.
- Les langues autres que l'anglais sont des brouillons de traduction automatique.
- Les programmes d'installation Windows ne sont pas signés (Informations complémentaires, puis Exécuter quand même) ; l'image disque macOS n'est pas notariée (clic droit, puis Ouvrir).

Les modifications antérieures figurent dans les notes des versions 0.8 et 0.8.1 plus bas sur cette page.

## Antérieur : 0.8 et 0.8.1

Ce qui a changé dans DetailCraft 0.8 (1er novembre 2026) et 0.8.1 (2 novembre 2026), par rapport à la 0.7. La 0.7 vérifiait les barres d'acier ; la 0.8 planifie les levages, propose les connexions, vérifie les fondations et les armatures, et élabore des murs, planchers et toitures en bois et en ossature légère.

### Nouveautés

**Montage**

- **Plan de montage et film.** Dans l'onglet {{ui:Montage}}, décrivez une grue (où elle se tient, son crochet le plus haut, le gréement qui n'est pas dans le tableau) et saisissez les lignes de son tableau de charge. DetailCraft lève le modèle un assemblage à la fois, dans l'ordre des phases et niveau par niveau, et vérifie chaque levage par rapport au tableau à son rayon et à la marge que vous avez définie. {{ui:Enregistrer le film}} écrit un seul fichier HTML qui se lit hors ligne dans n'importe quel navigateur, y compris sur un téléphone. Les levages hors tableau, au-delà ou trop hauts figurent dans {{ui:Problèmes}}. C'est un plan établi à partir de vos chiffres, pas un plan de levage. Voir [Plan de montage et film](topic:erection-movie).

**Connexions**

- **Pilote automatique des connexions.** L'onglet {{ui:Pilote automatique}} examine chaque nœud sans connexion et en propose une d'après les profilés : platines de pied, pattes de cisaillement, platines d'extrémité pour les poutres que vous marquez comme poutres à moments, éclissages et goussets. Donnez une charge uniforme ou un effort tranchant à une extrémité, et le nombre de boulons suit la résistance de calcul du boulon. {{ui:Tout ajouter}} ajoute les propositions en une seule étape d'annulation. Ce sont des valeurs de départ à revoir, pas un calcul de connexion.
- **Vérifications de constructibilité.** {{ui:Problèmes}} signale un boulon qu'une clé ne peut pas atteindre, des boulons trop serrés pour la douille, des cordons d'angle hors de leurs limites de dimension, et des profilés creux qui retiennent l'eau. L'accès de soudure est nouveau : un cordon d'angle tout autour qu'une torche de soudeur ne peut pas atteindre est signalé avec la pièce qui gêne et la part du cordon touchée. Voir [Vérifications de constructibilité](topic:constructability).

**Fondations et armatures**

- **Vérifications des fondations.** L'onglet {{ui:Fondation}} vérifie les semelles, les semelles combinées et les radiers sur le sol que vous décrivez : portance, glissement et renversement sous charges de service ; flexion, cisaillement, poinçonnement, ancrage et armatures minimales sous charges majorées (ACI 318-19). Un poteau près d'un bord ou d'un angle est vérifié avec la section coupée par le bord de la semelle. Le tassement vient du module du sol, un radier souple est résolu sur des ressorts à partir d'un module de réaction, et les groupes de pieux et les murs de soutènement ont leurs propres panneaux. Les charges de poteaux peuvent être saisies ou prises depuis l'{{ui:Analyse}}. Voir [Vérifications des fondations](topic:foundation-checks).
- **Carte de congestion des armatures.** L'onglet {{ui:Congestion}} dessine une carte de chaleur de chaque semelle vue d'en haut : là où les barres ne laissent pas assez de place au béton pour descendre, selon la règle d'espacement libre et, si vous les donnez, le plus gros granulat et la tête de vibreur. Voir [Carte de congestion des armatures](topic:rebar-congestion).

**Ossature et approvisionnement**

- **Ossature bois et ossature légère.** L'onglet {{ui:Ossature}} élabore des panneaux de murs, de planchers et de toitures avec chaque pièce, une liste de débit, le stock à acheter et un plan d'atelier à l'échelle. {{ui:Placer comme barres}} met les pièces dans le modèle, et {{ui:Feuilles PDF}} enregistre une feuille par panneau. Les dimensions, l'entraxe et les linteaux sont de votre ressort : DetailCraft ne vérifie pas qu'ils portent la charge. Voir [Panneaux d'ossature bois et légère](topic:framing-panels).
- **Stock fournisseur et délais.** L'onglet {{ui:Approvisionnement}} lit une liste de stock d'un fournisseur (CSV) et indique, pour chaque section que la liste de débit achète, s'il y en a assez en stock et combien de temps dure l'attente. Les manques et les sections en retard figurent dans {{ui:Problèmes}}. Rien n'est commandé. Voir [Stock fournisseur et délais](topic:supplier-stock).

**Analyse et calcul**

- **Ce qui casse en premier ?** Dans l'onglet {{ui:Analyse}}, le bouton trouve la combinaison de résistance qui gouverne, la barre la plus faible, la marge de croissance des charges avant que la première barre n'atteigne sa limite, et la platine d'extrémité ou la patte de cisaillement la plus faible là où la résistance au cisaillement des boulons est connue. Il faut d'abord les combinaisons et un code de calcul. L'écrasement, le cisaillement de bloc, les soudures et l'effet de levier ne sont pas vérifiés. Votre assistant connecté peut demander la même chose. 
- **En direct.** Cochez {{ui:Live : recalculer après chaque modification}} et l'ossature est recalculée après chaque modification.
- **Béton, plus loin.** Un poteau élancé dans une ossature à nœuds fixes est dimensionné pour son moment amplifié (ACI 318-19 6.6.4.5). La période sismique peut être prise à partir de l'analyse, par la méthode de Rayleigh. Une dalle faite de platines reçoit l'acier que chaque nappe requiert d'après ses moments, ainsi que l'effort tranchant à sens unique. Voir [Vérifier les éléments en béton et produire les charges sismiques](topic:concrete-and-seismic).
- **À vérifier par un ingénieur.** Les résultats de fondation, de béton et de « Ce qui casse en premier » sont des aides. Les charges de vent ne sont pas réalisées.

**Dans toutes les applications**

- **Langues.** L'aide est disponible en 54 langues. Celles autres que l'anglais sont des brouillons automatiques jusqu'à ce qu'un locuteur natif les relise ; dix sont nouvelles (lituanien, letton, bosniaque, marathi, télougou, albanais, afrikaans, filipino, swahili, ouzbek).
- **Lignes de la barre d'outils.** {{ui:Paramètres}} › {{ui:Général}} › {{ui:Lignes de la barre d'outils}} choisit le retour à la ligne, 2 lignes ou 1 ligne. Une barre qui tient déjà reste telle quelle ; le reste défile latéralement.
- **Grille des propriétés.** Les champs de la semelle utilisent la grille commune : catégories repliables et densité compacte. Les calculs saisis, comme 2*450, fonctionnent toujours.
- **Périphériques de saisie.** Pavé tactile, stylet, souris 3D, manette et MIDI peuvent piloter les applications. Voir [Se déplacer dans la vue 3D](topic:navigate-3d).
- **Panneau Problèmes.** Les avertissements des nouvelles vérifications ci-dessus apparaissent dans le même panneau {{ui:Problèmes}} qu'auparavant.
- **Connecter votre IA.** Votre propre assistant, connecté via CadCraft Studio, fonctionne avec les huit applications et ne voit que ce que vous autorisez. La connexion en un clic, le connecteur hébergé et votre propre clé API dans Studio restent à venir. Voir [Utiliser DetailCraft avec un assistant IA](topic:use-with-ai-assistants).

### Corrigé dans la 0.8.1

- **Langues dans Studio.** Studio et les éditions empaquetées peuvent changer de langue à l'exécution ; auparavant, elles étaient en anglais seulement. Ce n'est pas encore testé sur toutes les plateformes : dites-nous si la langue ne change pas.
- **Sélection par fenêtre croisée.** Les programmes d'installation 0.8.1 contiennent déjà le bon comportement de sélection par fenêtre de la version web 0.8 ; un programme d'installation plus ancien ne l'avait pas.
- **Tablettes en portrait.** La hauteur de grille restante est donnée au canevas, et la mise en page des feuilles commence à 760 px ou moins.

### Non disponible dans cette version

- **L'envoi du NC vers une machine** n'est pas publié.
- **Les charges de vent** pour le béton ne sont pas réalisées, et les vérifications du béton et des fondations sont à revoir par un ingénieur.
- **Signature de code.** Les programmes d'installation Windows et le .dmg macOS ne sont pas signés : Windows peut afficher un avertissement, et macOS demande un clic droit, puis Ouvrir.

Les modifications antérieures figurent dans [Nouveautés de la version 0.7](topic:whats-new-0-7).
