---
title: Nouveautés de la version 0.7 (antérieure)
summary: Vérifications de calcul des profilés en I d'acier avec des combinaisons de charges de l'ASCE 7 ou de l'EN 1990, et vérifications des barres selon AISC 360 ou EN 1993-1-1, export USD du modèle d'acier, outil d'assistant pour l'USD, ruban acier à grands et petits boutons, panneaux qui se rangent et boîtes de dialogue déplaçables.
keywords: nouveautés 0.7, version antérieure, notes de version, journal des modifications, modifications, 0.7, version, nouvelles fonctions, vérifications de calcul, calcul de l'acier, taux d'utilisation, combinaisons de charges, ASCE 7, EN 1990, AISC 360, EN 1993-1-1, eurocode, annexe nationale, charge d'exploitation de toiture, flèche admissible, usd, usda, usdc, usdz, openusd, assistant, mcp, ruban acier, ruban, bouton fractionné, unités, compacte, panneaux, boîtes de dialogue, portugais
from: 1e25f25c
---

Ce qui a changé dans DetailCraft 0.7, par rapport à la 0.6. L'analyse de l'ossature de la 0.6 a maintenant une seconde étape : la vérification des barres d'acier selon un code de calcul.

## Nouveautés

### Onglets (0.7.1)

- **Deux profilés en I qui se rejoignent selon un angle**, comme un genou de portique ou un faîtage : sélectionnez les deux, choisissez {{ui:Onglet}} dans le menu {{ui:Plus}} du groupe {{ui:Connexions}}, et les deux extrémités sont coupées sur le plan qui divise l'angle en deux. Les platines d'extrémité boulonnées ensemble et les raidisseurs d'âme sont des cases à cocher dans la nouvelle boîte de dialogue Onglet, dont les champs numérotés correspondent à un dessin de votre assemblage, réalisé pendant la saisie. L'onglet suit les barres lorsqu'elles se déplacent, et se retrouve dans les dessins, les fichiers NC (coupes biaises), l'IFC et la nomenclature. Voir [Onglets](topic:mitres).

### Vérifications de calcul

- **Combinaisons de charges selon le code.** Dans l'onglet {{ui:Analyse}}, le nouveau bloc {{ui:Vérifications de calcul}} a un {{ui:Code de calcul}} : ASCE 7 + AISC 360 (US, LRFD) ou EN 1990 + EN 1993-1-1 (Eurocode). Indiquez le type de chaque cas de charge (permanente, d'exploitation, charge d'exploitation de toiture (nouvelle), neige, vent, séisme), appuyez sur {{ui:Créer les combinaisons}}, et DetailCraft écrit les combinaisons de résistance et de service du code à partir de vos cas. Les combinaisons que vous avez saisies vous-même restent. Voir [Créer les combinaisons](topic:design-checks#make-the-combinations).
- **Valeurs de l'annexe nationale.** Pour l'Eurocode, les coefficients commencent aux valeurs recommandées ; {{ui:Valeurs de l'annexe nationale}} vous permet de saisir celles de votre pays, et elles sont enregistrées dans le modèle. Voir [Créer les combinaisons](topic:design-checks#make-the-combinations).
- **Vérifier les barres.** {{ui:Vérifier les barres}} contrôle chaque profilé en I d'acier pour la traction, la compression avec flambement, la flexion avec déversement, le cisaillement, la flexion avec effort normal, et la flèche par rapport à la {{ui:Flèche admissible}} que vous définissez. Le tableau indique le taux d'utilisation de chaque barre, la vérification qui gouverne et sa combinaison ; les barres sont colorées sur le modèle (bleu, vert, ocre, rouge, gris pour non vérifié). Voir [Vérifier les barres](topic:design-checks#check-the-members).
- **Dans le rapport.** {{ui:Rapport (PDF)}} et {{ui:Rapport (CSV)}} ajoutent les éditions des codes, les réglages, le taux d'utilisation par barre et chaque article utilisé. Voir [Le rapport](topic:design-checks#the-report).
- **Une aide tant qu'un ingénieur ne l'a pas vérifiée.** Elle n'utilise que les efforts du premier ordre. Les tubes, cornières, profilés en U, formes soudées et éléments élancés ou de classe 4 affichent « non vérifié », avec la raison ; la torsion, les connexions et le béton ne sont pas vérifiés. Voir [Ce qui n'est pas vérifié](topic:design-checks#what-is-not-checked).

### USD

- **Exporter le modèle d'acier en USD.** {{ui:USD}} dans le groupe {{ui:Sortie}} écrit le modèle en {{ui:Texte (.usda)}}, {{ui:Binaire (.usdc)}} ou {{ui:Paquet (.usdz)}} pour les logiciels de rendu et l'assemblage de scènes : chaque assemblage contient ses pièces, chaque pièce est son profilé développé sur sa longueur avec les échancrures découpées, et chacune porte son repère, son profil, sa nuance, sa longueur et son poids. Les trous de boulons, boulons, soudures et semelles ne figurent pas dans les maillages USD. Voir [Exporter le modèle d'acier en USD](topic:usd).

### Assistants IA

- **USD pour les assistants.** Votre propre assistant, connecté via CadCraft Studio, peut exporter le modèle en USD (`usd_export`), et dans Studio l'écrire dans un dossier que vous avez autorisé. Voir [Ce que peut demander un assistant](topic:use-with-ai-assistants#what-an-assistant-can-ask-for).

## Modifications

- **Le ruban acier** a des boutons grands et petits : un grand {{ui:Poutre}} à côté de petits {{ui:Poteau}}, {{ui:Contreventement}} et {{ui:Platine}} dans {{ui:Modélisation}} › {{ui:Barres}} ; un grand {{ui:Platines d'extrémité}} dans {{ui:Détaillage}} › {{ui:Connexions}}, avec {{ui:Éclissage}} et {{ui:Gousset}} partageant un seul bouton fractionné ; un grand {{ui:Coller}} dans {{ui:Édition}} › {{ui:Presse-papiers}}, avec {{ui:Coller à la même position}} et {{ui:Dupliquer}} derrière la flèche du groupe. {{ui:Fabrication}} › {{ui:Échange}} a {{ui:Exporter USD}} à côté d'IFC. Les autres styles de menu sont identiques. Voir [Menus, touches et souris](topic:menus-keys-and-mouse#the-three-styles).
- [Analyser l'ossature](topic:frame-analysis) renvoie maintenant aux vérifications de calcul, et ses combinaisons peuvent être créées par le code.

## Dans toutes les applications

- **Unités.** {{ui:Paramètres}} › {{ui:Général}} › {{ui:Unités}} propose une liste pour chacune des grandeurs : longueur, surface, volume, angle et pente, avec les tailles exactes que donnent les définitions des unités (le pied US est une unité à part). Désactivez les unités que vous n'utilisez jamais, et elles quittent les listes ; mettez-en une en favori, et les nouveaux travaux démarrent avec elle. Un fichier garde toujours sa propre unité. Les champs propres à DetailCraft ne suivent pas encore les listes : ses longueurs se saisissent toujours en millimètres. Voir [Unités, valeurs saisies et listes d'unités](common:unit-lists).
- **Une mise en page plus dense et des panneaux qui se rangent.** {{ui:Paramètres}} › {{ui:Général}} › {{ui:Densité de la mise en page}} › {{ui:Compacte}} fait tenir davantage à l'écran (les écrans tactiles et les téléphones gardent leurs gros boutons). Chaque panneau latéral a une fine barre de titre : faites-la glisser pour ancrer ou détacher le panneau, déposez-le sur la barre d'un autre panneau pour partager un cadre sous forme d'onglets, épinglez-le pour qu'il se range vers le bord, ou masquez-le et ramenez-le depuis le bord. Voir [Disposer les panneaux](common:arrange-panels#make-the-layout-denser).
- **Les boîtes de dialogue se déplacent.** Faites glisser une boîte de dialogue par sa barre de titre pour la sortir du dessin ; elle revient là où vous l'avez laissée. Double-cliquez sur la barre de titre pour la recentrer. Voir [Déplacer une boîte de dialogue](common:arrange-panels#move-a-dialog).
- **Recettes pour assistants IA.** Dix demandes types pour votre propre assistant (mettre un dessin en ordre, tracer un jeu, vérifier des dessins, poser des questions sur un modèle, totaliser un métré, essayer une variante de pièce…), chacune avec les outils qu'elle appelle et les autorisations nécessaires, et chacune rejouée par nos tests. Les applications ne contiennent aucune IA. Voir [Recettes pour assistants IA](common:assistants-recipes).
- **Langues.** **Português (Portugal)** est nouveau dans {{ui:Paramètres}} › {{ui:Général}} › {{ui:Langue}}. Lui, **Português (Brasil)**, **Español (México)** et **Bahasa Indonesia** disposent désormais de tous les mots des applications, sous forme de brouillons non relus par un locuteur natif. Les rubriques d'aide sont en anglais.
- **CadCraft Studio** indique pourquoi une vérification de mise à jour a échoué (pas encore de fichier pour votre système, pas de réseau, signature incorrecte) au lieu d'un simple « Terminé », et cesse de faire revenir une carte Nouveautés que vous avez fermée tant qu'une version plus récente n'est pas disponible.

## Non disponible dans cette version

- **La 0.7 n'est pas signée par code.** La signature de code et le paquet Microsoft Store ont été reportés à la 0.8, car la validation du certificat n'a pas encore abouti. Vérifiez le SHA-256 à côté de chaque fichier sur getcadcraft.com/download. Sous Windows, si SmartScreen bloque le programme d'installation, choisissez {{ui:Informations complémentaires}}, puis {{ui:Exécuter quand même}}. Sur un Mac, la première fois, faites un clic droit sur CadCraft Studio et choisissez {{ui:Ouvrir}}. CadCraft Studio n'est pas encore dans un magasin d'applications, et il n'existe pas encore de version iPad ni iPhone.
- Les angles et pentes de {{ui:Unités}} sont enregistrés, mais aucune case ne les lit encore.
- **Les vérifications de calcul n'ont pas encore été relues par un ingénieur.** Nos tests les comparent avec des valeurs de tableaux imprimés et des formules calculées à la main, et non encore avec des exemples résolus d'un guide de calcul. Jusqu'à une relecture, elles sont une aide : vérifiez à la main les barres importantes.
- Les vérifications de calcul utilisent les efforts du premier ordre (sans effets du second ordre) et ne vérifient que les profilés en I. Non réalisés : tubes, cornières, profilés en U, formes soudées, éléments élancés (AISC) ou de classe 4 (Eurocode) en flexion, torsion, voilement par cisaillement combiné à la flexion, connexions, fatigue, feu, dispositions sismiques et béton. Une barre élancée en compression sort des vérifications de compression, et la barre affiche « passe, partiellement vérifiée ».
- L'analyse de l'ossature est encore du premier ordre et linéaire, et n'a pas encore été essayée par un ingénieur sur un vrai chantier.
- Les boulons, trous de boulons, soudures et semelles ne figurent pas dans l'export USD.

Tout le reste figure dans [Ce qui n'est pas encore disponible](topic:not-built-yet).
