---
title: Utiliser DetailCraft avec un assistant IA
summary: Laissez votre propre assistant IA ou script lire le modèle, ses pièces, ses problèmes et ses conflits, ajouter des barres et des connexions, enregistrer et exporter (USD aussi) : autorisations, connexion via CadCraft Studio, et journal d'activité.
keywords: ia, assistant, agent, mcp, model context protocol, script, automatisation, pièces, conflits, connexions, autorisations, déconnexion, activité, annuler
from: d2220e3a
---

## Ce que vous allez apprendre

Comment laisser un assistant IA (ou un script que vous avez écrit) travailler avec DetailCraft, et comment décider de ce qu'il a le droit de toucher.

DetailCraft n'a **pas d'IA propre** et n'envoie rien nulle part. Vous apportez l'assistant : tout programme qui parle le Model Context Protocol (MCP). DetailCraft ne lui fournit que des outils, et vous choisissez lesquels.

## Activer

1. Ouvrez {{ui:Paramètres}} (l'engrenage de la barre d'application, ou {{key:Mod+,}}) et allez dans l'onglet {{ui:DetailCraft}}.
2. Sous {{ui:Assistants}}, cochez **Autoriser les assistants IA et les scripts à utiliser DetailCraft**. Cette option est désactivée tant que vous ne la cochez pas.
3. Choisissez ce qu'il peut faire : **Lecture** est cochée au départ ; cochez **Édition**, **Enregistrer (S)** ou **Exporter** seulement lorsque vous en avez besoin.

Les outils hors des autorisations cochées ne sont pas proposés à l'assistant ; s'il en demande un malgré tout, DetailCraft le refuse et l'inscrit dans le journal d'activité. Désactiver l'interrupteur met fin à toutes les connexions d'un coup.

## Connecter votre assistant

Les assistants se connectent via **CadCraft Studio** sur votre ordinateur : Studio lance un petit serveur que seul cet ordinateur peut atteindre, protégé par un jeton qu'il crée à chaque démarrage. Dans Studio, choisissez {{ui:Connecter un assistant}} et copiez l'adresse et le jeton dans votre assistant (Studio affiche les réglages exacts à coller). Ne partagez jamais le jeton.

:::note
Un onglet de navigateur ne peut pas ouvrir de connexion pour un assistant : dans les applications en navigateur, l'interrupteur n'a aucun effet tant que vous n'utilisez pas CadCraft Studio sur votre ordinateur.
:::

## Vous restez maître

- **Chaque modification est une étape d'annulation**, étiquetée comme étant celle de l'assistant (par exemple « Assistant : ajouter une poutre », « Assistant : ajouter des goussets »). {{key:Mod+Z}} reprend en bloc la dernière modification de l'assistant. La commande `undo` de l'assistant ne reprend que ses propres étapes, jamais les vôtres, sauf s'il le demande explicitement.
- **Il attend votre tour.** Pendant que vous placez une barre, déplacez des pièces ou collez, DetailCraft refuse les modifications de l'assistant et lui demande de réessayer.
- **Vous savez quand il est connecté.** Un bouton dans la barre d'application indique le nom de l'assistant lorsqu'il est connecté ; cliquez dessus pour voir ce qu'il peut faire, ou pour le **déconnecter**.
- **Activité.** {{ui:Paramètres}} › {{ui:DetailCraft}} › {{ui:Assistants}} › {{ui:Activité}} liste chaque appel : quand, quel outil, réussi ou refusé. {{ui:Enregistrer le journal}} en garde une copie.

## Ce que peut demander un assistant

Toutes les longueurs sont en millimètres, les points `[x, y, z]` avec z vers le haut, comme dans le modèle.

| Outil | Autorisation | Ce qu'il fait |
|---|---|---|
| `app_info`, `model_describe` | Lecture | Le modèle ouvert : grilles, niveaux, phases, barres par type et profil, connexions, semelles, escaliers, pièces, poids d'acier, problèmes |
| `parts_list` | Lecture | Repères de pièces avec profil, matériau, longueur de coupe, nombre, poids, phase et repères d'assemblage ; par type, profil, repère ou phase |
| `problems_list` | Lecture | Ce que liste l'onglet {{ui:Problèmes}}, chacun avec son objet |
| `clash_check` | Lecture | La [vérification des conflits](topic:clash-check), avec sa tolérance et ses phases |
| `selection_get` | Lecture | Ce que vous avez sélectionné |
| `selection_set` | Édition | Sélectionne des barres, connexions, semelles ou escaliers (par identifiant ou repère de pièce) pour vous les montrer ; ne modifie rien |
| `member_add` | Édition | Une poutre, un poteau, un contreventement ou une platine entre deux points |
| `connection_add` | Édition | Platines d'extrémité, pattes de cisaillement, platines de pied, éclissages ou goussets là où les barres données se rejoignent, comme le font les boutons {{ui:Connexions}} |
| `connection_get` | Lecture | Une connexion par identifiant : son type, les barres qu'elle relie, et chaque paramètre tel que le panneau de droite l'affiche (millimètres, nuances) ; utilisez ces noms avec `connection_set` |
| `connection_set` | Édition | Modifie des paramètres d'une ou plusieurs connexions par identifiant, comme le fait le panneau de droite. Les noms inconnus pour cette connexion sont listés comme ignorés, et les problèmes relevés sur les connexions modifiées sont renvoyés |
| `connection_delete` | Édition | Supprime des connexions par identifiant ; les barres restent |
| `member_set` | Édition | Modifie une barre : points de début et de fin, profil, matériau, rotation, position (dessus, milieu, dessous), nom ou phase. Les champs omis sont conservés |
| `member_delete` | Édition | Supprime des barres par identifiant ; leurs connexions partent avec elles |
| `footing_add` | Édition | Une semelle isolée en béton armé, comme le fait l'outil {{ui:Semelle}} : point central, dessus, longueur, largeur, profondeur, rotation, béton, armatures de nappe et barres d'attente |
| `footing_set` | Édition | Modifie une semelle (les champs de `footing_add` ; nappe et barres d'attente sont fusionnées avec ce qu'elle a) |
| `bolt_add` | Édition | Boulons en vrac ou tiges d'ancrage : pour chacun, son diamètre, sa longueur, sa nuance, son type (boulon ou tige d'ancrage), le point de tête et l'axe (la direction de la tête vers la pointe) |
| `undo` | Édition | Annule les dernières étapes de l'assistant |
| `model_save` | Enregistrer (S) | {{ui:Enregistrer (S)}} de DetailCraft. Avec un `path` (un fichier `.detailcraft` dans un dossier autorisé), c'est un Enregistrer sous, et les enregistrements suivants vont là ; un modèle sans fichier a besoin d'un chemin |
| `model_export` | Exporter | IFC, fichiers NC, nomenclature, tableau de ferraillage, fichier KISS ou liste de débit, comme le font les boutons {{ui:Sortie}} |
| `usd_export` | Exporter | Le modèle d'acier en USD (.usda, .usdc ou .usdz), comme l'écrit {{ui:Sortie}} › {{ui:USD}} (voir [Exporter le modèle d'acier en USD](topic:usd)) ; dans Studio, il peut écrire le fichier dans un dossier que vous avez autorisé |

## Sur un serveur sans écran

Studio peut fonctionner sur un ordinateur Linux sans écran : `cadcraft-studio --headless --root ~/jobs --allow read,edit,save,export`. Il n'est pas nécessaire d'ouvrir les paramètres ni de choisir un dossier : les applications se lancent d'elles-mêmes. Votre assistant ouvre DetailCraft avec `studio_apps_open`, lit le modèle (`model_describe`, `parts_list`), ajoute des barres et des connexions, et écrit l'OpenUSD (`usd_export`) dans le dossier `--root`. Il ne peut atteindre que ce dossier, et seulement ce que `--allow` désigne. Les étapes complètes, la ligne de commande et la façon dont un assistant se connecte sont dans l'aide de Studio : **Exécuter Studio sur un serveur sans écran** (dans la fenêtre d'accueil de Studio, appuyez sur {{key:F1}}).

## En cas de problème

- **L'assistant ne voit aucun outil DetailCraft :** vérifiez que l'interrupteur est activé dans cette fenêtre, et que la fenêtre est ouverte dans Studio.
- **« needs the edit permission »** (ou enregistrement, exportation) : cochez l'autorisation sous {{ui:Assistants}}, puis relancez la demande.
- **« The person is placing a member » :** terminez ce que vous faites (ou appuyez sur {{key:Esc}}), puis laissez l'assistant réessayer.
- **Erreurs « 401 » ou « token » :** le jeton a changé (Studio a redémarré, ou {{ui:Nouveau jeton}}). Copiez le nouveau jeton dans les réglages de l'assistant.

## Commencer par ce qu'il peut faire, et les longs travaux

Avant de commencer, un assistant connecté via Studio peut demander une vue d'ensemble : quelles applications sont ouvertes et acceptent les assistants, ce que vous avez autorisé dans chacune, ce que les outils de chaque application peuvent lire, modifier, enregistrer ou exporter (une ligne pour chacun), lesquels ne font que vérifier, les unités que l'application utilise, les scénarios prêts à l'emploi qui vont avec, et les outils qui vont ensemble (par exemple : essayer une modification avec un aperçu d'abord, puis lancer une vérification). Cette vue d'ensemble est établie à partir de ce que les applications et vos modules complémentaires autorisés offrent à l'instant, si bien qu'elle n'est jamais périmée.

L'assistant est aussi informé lorsque cette liste change. Lorsque vous ouvrez une application, activez ou désactivez des assistants, modifiez ce qui est autorisé, ou autorisez ou retirez les outils d'un module complémentaire, un assistant connecté avec la commande de connexion de Studio en est averti en quelques secondes, et demande lui-même la nouvelle liste. Celui qui se connecte par adresse et jeton voit le changement la prochaine fois qu'il la demande.

Les longs travaux indiquent leur avancement et peuvent être arrêtés. Lorsqu'un assistant abandonne l'attente d'un appel long, Studio cesse aussi d'attendre et demande à l'application de s'arrêter. Une modification déjà en cours est menée à son terme, jamais laissée à moitié faite, si bien qu'elle reste une étape que vous pouvez annuler. Les notes d'avancement parviennent aux assistants qui utilisent le serveur en ligne de commande ; par Studio, ce n'est pas encore le cas.

## Voir aussi

- [Recettes pour assistants IA](common:assistants-recipes) : exemples détaillés, chacun avec les outils qu'il appelle.
