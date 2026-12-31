---
title: Dépannage
summary: Ce que signifient les messages de DetailCraft et ce qu'il faut faire, depuis une vue 3D absente jusqu'aux connexions qui ne se réalisent pas.
keywords: problème, erreur, ne fonctionne pas, aide, réparer, message, refusé, webgl, vide, avertissement, impossible, incident
from: a5dc1615
---

La plupart des refus sont expliqués dans la barre d'état en bas de l'écran, ou dans l'onglet {{ui:Problèmes}}. Lisez-les d'abord. Les messages ci-dessous sont cités tels que DetailCraft les affiche.

## La vue 3D est absente

**« Ce navigateur n'a pas pu démarrer les graphismes 3D (WebGL). Le modèle, les rapports et les exports fonctionnent toujours. »**

Le navigateur n'a pas pu démarrer WebGL, les graphismes 3D avec lesquels DetailCraft dessine.

1. Mettez le navigateur à jour vers sa dernière version.
2. Activez l'accélération matérielle et redémarrez le navigateur (voir ci-dessous).
3. Mettez à jour le pilote graphique, ou essayez un autre navigateur. Les bureaux à distance et les machines virtuelles n'ont souvent pas WebGL.
4. En attendant, vous pouvez toujours travailler : placez des barres avec le formulaire {{ui:Ajouter par trame}}, lisez les rapports et exportez. Seul le clic dans la vue nécessite WebGL.

:::chromium
Pour activer l'accélération matérielle, ouvrez **Paramètres, Système** et activez **Utiliser l'accélération graphique lorsqu'elle est disponible**, puis relancez.
:::

:::firefox
Pour activer l'accélération matérielle, ouvrez **Paramètres, Général, Performances**, décochez **Utiliser les paramètres de performances recommandés**, puis cochez **Utiliser l'accélération matérielle lorsqu'elle est disponible**. Redémarrez Firefox.
:::

:::safari
Safari a WebGL activé par défaut. Mettez macOS à jour si la vue ne démarre toujours pas, et vérifiez qu'aucune extension ne le bloque.
:::

Plus d'informations dans [Navigateurs et ordinateurs](common:browsers).

## Le clic dans la vue ne fait rien

- **Aucune intersection près du clic.** Les outils de pose ne s'accrochent qu'aux intersections de grille. Un clic loin de tout point ne fait rien. Rapprochez-vous jusqu'à ce que le point s'allume.
- **L'outil est {{ui:Sélectionner}} et vous avez cliqué dans un espace vide.** Cela vide la sélection.
- **Vous avez glissé.** Un appui et un relâchement séparés de plus de quelques pixels forment un glissement : il fait tourner ou déplacer la vue.
- **La pièce est coupée.** En {{ui:Plan}} et {{ui:Altitude}}, l'acier situé hors de la coupe est masqué et ne peut pas être cliqué. Passez en {{ui:3D}}.
- **L'intersection est au mauvais niveau.** En {{ui:3D}}, des intersections de plusieurs niveaux peuvent se superposer à l'écran ; le clic prend la plus proche. Utilisez {{ui:Plan}} ou {{ui:Altitude}}.

## Messages de pose

| Message | Que faire |
|---|---|
| Il n'existe pas de niveau au-dessus du Niveau 2 que le poteau puisse atteindre. Ajoutez d'abord un niveau. | Ajoutez un niveau dans {{ui:Niveaux}}, ou cliquez sur un niveau inférieur |
| Choisissez une autre intersection pour l'autre extrémité. | Vous avez cliqué deux fois sur le même point |
| Les deux extrémités sont le même point. | Dans {{ui:Ajouter par trame}}, les choix « De » et « À » sont identiques |
| Ajoutez des lignes de grille à gauche pour poser des barres. | Le modèle n'a pas de lignes de grille dans une direction |
| Profil inconnu « … » | Le profil n'est pas dans le catalogue ni dans les profils personnalisés du modèle. Choisissez-en un dans la liste |
| Saisissez un nombre. | Un champ numérique est resté vide ou contient du texte |

## Les connexions ne se réalisent pas

### « Cette poutre ne se termine pas sur un axe de poteau. »

Les platines d'extrémité exigent que l'extrémité de la poutre soit exactement sur l'axe d'un poteau vertical, entre son pied et son sommet (à 1 mm près). Vérifiez les {{ui:Extrémités (x, y, z mm)}} de la poutre et la position du poteau.

### « Cette poutre rejoint une âme de poteau ou arrive selon un angle »

Ou dans {{ui:Problèmes}} : « Les poutres qui se raccordent à l'âme d'un poteau ne sont pas encore disponibles : faites pivoter le poteau de 90° ou utilisez une autre connexion. »

La poutre se raccorde à l'âme du poteau. Sélectionnez le poteau et réglez {{ui:Rotation (°)}} sur 90, puis réessayez. Les assemblages biais ne sont pas encore disponibles.

### « Les platines d'extrémité ne sont prévues que pour les poutres de niveau (cette poutre est inclinée). »

Les deux extrémités de la poutre doivent être à la même hauteur.

### « Les platines d'extrémité exigent une poutre droite (rotation 0). »

Réglez la {{ui:Rotation (°)}} de la poutre à 0.

### « Les platines d'extrémité exigent une poutre en I. » / « … un poteau en I. »

Seuls les profilés en I (W, IPE, HEA, HEB ou un I personnalisé) acceptent les platines d'extrémité.

### « L'extrémité de la poutre n'est plus sur l'axe du poteau. »

Vous avez déplacé la poutre ou le poteau après avoir ajouté la connexion. Remettez-le en place, ou supprimez la connexion.

### « Les connexions réduisent cette barre à rien. »

Les connexions aux deux extrémités rognent la barre au-delà de sa longueur, par exemple une poutre très courte entre deux poteaux profonds. Vérifiez les extrémités de la barre et l'épaisseur des platines.

### « Aucun autre assemblage semblable … n'est sans connexion. »

{{ui:Semblable}} ne copie que vers les nœuds ayant le même profil de poutre, le même profil de poteau et le même type de connexion (poutre contre une semelle), qui n'ont pas encore de connexion.

### « Les deux extrémités ont déjà des connexions. » / « Ce poteau a déjà une platine de pied. »

Sélectionnez la connexion existante pour la modifier, ou supprimez-la d'abord.

## Avertissements dans l'onglet Problèmes

Les avertissements n'empêchent pas une connexion ou une semelle d'être réalisée : ils vous demandent de la vérifier. Ceux de distance au bord et d'entraxe utilisent les minimums du tableau 3.3 de EN 1993-1-8 (bord 1.2 × trou, pas 2.2 × trou, entraxe 2.4 × trou). Si votre projet suit d'autres règles, l'avertissement peut ne pas s'appliquer ; DetailCraft ne dimensionne pas les connexions.

« un trou est hors de l'extrémité de la pièce » signifie que la valeur x d'un trou est inférieure à 0 ou supérieure à la longueur de coupe. Rappelez-vous que x se mesure depuis le début de la coupe, après que les connexions ont raccourci la pièce.

## Les modifications de semelle sont refusées

| Message | Que faire |
|---|---|
| L'enrobage ne laisse aucune place aux barres dans cette semelle. | Agrandissez la semelle ou réduisez l'enrobage |
| La semelle est trop peu profonde pour deux nappes de barres dans l'enrobage. | Rendez-la plus profonde, ou réduisez l'enrobage |
| Les barres d'attente ne tiennent pas dans la semelle avec un enrobage de 75 mm. | Moins de barres d'attente, un espacement plus serré, ou une semelle plus grande |
| L'espacement des barres doit être de 50–1000 mm. | Saisissez un espacement dans cette plage |
| La longueur doit être de 300–50000 mm. | Les dimensions de semelle sont limitées : longueur et largeur de 300 à 50000, profondeur de 150 à 10000 |

## Les grilles et niveaux sont refusés

| Message | Que faire |
|---|---|
| Grilles numérotées : donnez un écartement entre chaque paire de lignes (4). | Comptez vos intervalles : cinq lignes font quatre écartements |
| Grilles lettrées : les écartements doivent être des millimètres positifs. | Ni zéros, ni négatifs, ni texte |
| Grilles numérotées : les étiquettes de grille doivent être différentes. | Deux lignes ont la même étiquette |
| 60 lignes de grille au maximum dans chaque sens. | Divisez le modèle |
| Gardez au moins un niveau. | Vous avez supprimé toutes les lignes de niveau |
| Chaque niveau doit avoir un nom. / Deux niveaux s'appellent « … ». | Donnez à chaque niveau un nom différent |

## L'ouverture d'un fichier échoue

| Message | Cause |
|---|---|
| DetailCraft ouvre ses propres modèles (.detailcraft, ou un ancien .detailcraft.json). L'import IFC n'est pas encore disponible. | Le fichier n'est pas un fichier `.detailcraft` ni `.json` |
| Ce n'est pas un modèle DetailCraft (pas du JSON). | Le fichier est endommagé, ou c'est un autre JSON |
| Ce n'est pas un modèle DetailCraft. | Un fichier JSON d'un autre programme |
| Ce modèle a été enregistré par un DetailCraft plus récent (format 2). | Ouvrez-le dans le DetailCraft plus récent qui l'a enregistré |
| Ce fichier est trop volumineux pour être un modèle DetailCraft. | Plus de 50 Mo |

Lorsqu'un fichier s'ouvre avec des avertissements tels que « 2 barres non valides ont été omises. », le reste du modèle est correct. N'écrasez pas l'original avant d'avoir vérifié ce qui a été omis.

## Exports

| Message | Cause |
|---|---|
| Rien à exporter pour l'instant. | {{ui:IFC}} avec un modèle vide |
| Aucun profilé en I ni platine pour écrire des fichiers NC. | Seuls des profilés en U, des cornières ou des tubes sont dans le modèle |
| Non écrit (seulement profilés en I et platines pour l'instant) : … | Ces repères ne sont ni des profilés en I ni des platines ; les autres ont été écrits |
| Aucune semelle, donc aucune barre à planifier. | {{ui:Ferraillage}} sans semelles |
| … caractère(s) hors de la police du PDF imprimé(s) en « ? ». | Le nom du modèle ou une nuance contient des caractères que la police du PDF ne possède pas |

{{ui:Plan d'atelier}} grisé : le modèle n'a pas encore de pièces.

## Les téléchargements n'apparaissent pas

Chaque enregistrement et chaque export est un téléchargement du navigateur. Vérifiez la liste des téléchargements de votre navigateur. Si le navigateur demande avant de télécharger plusieurs fichiers, ou bloque les téléchargements de ce site, autorisez-les. Dans Safari, vérifiez le bouton des téléchargements dans la barre d'outils.

## Les touches ne fonctionnent pas

- Le curseur est dans un champ de texte ou de nombre : les touches d'outils et {{key:Delete}} sont ignorées là, pour que vous puissiez saisir. Appuyez sur {{key:Tab}} ou cliquez dans la vue.
- Une boîte de dialogue est ouverte : fermez-la d'abord.
- Le navigateur a le clavier (par exemple la barre d'adresse) : cliquez dans DetailCraft.
- {{key:Ctrl+Shift+F}} utilise Contrôle même sur un Mac.

## Problèmes hors ligne

Le bouton {{ui:Enregistrer pour le hors ligne}} de la barre d'application indique l'état de la copie hors ligne. Fonctionnement de l'enregistrement : [Travailler hors ligne](common:offline).

| Le bouton affiche | Ce que cela signifie | Que faire |
|---|---|---|
| {{ui:Enregistrer pour le hors ligne}} | Pas encore de copie hors ligne dans ce navigateur | Choisissez-le en étant en ligne |
| Enregistrement 5 sur 20 | L'enregistrement est en cours | Attendez {{ui:Prêt hors ligne}} ; gardez l'onglet ouvert |
| {{ui:Prêt hors ligne}} | DetailCraft, sa vue 3D, tous les exports et cette aide fonctionnent sans connexion | Rien. Cliquez dessus pour {{ui:Enregistrer à nouveau (obtenir la version la plus récente)}} ou {{ui:Supprimer la copie hors ligne}} |
| {{ui:Enregistrement impossible}} | Certains fichiers n'ont pas été téléchargés | Vérifiez votre connexion, puis cliquez dessus pour réessayer |
| {{ui:Hors ligne indisponible}} | Cette fenêtre ne peut pas garder de copie hors ligne : les fenêtres privées et certains ordinateurs gérés le bloquent | Utilisez une fenêtre normale, ou travaillez en ligne |

Si vous êtes hors ligne et que le bouton n'affiche pas {{ui:Prêt hors ligne}}, ne rechargez pas et ne fermez pas l'onglet : ce qui a été chargé continue de fonctionner. Enregistrez votre modèle avec {{key:Mod+S}} et attendez de retrouver la connexion.

## Travail non enregistré

Si le navigateur demande s'il faut quitter la page, DetailCraft a des modifications non enregistrées. Choisissez de rester, puis appuyez sur {{key:Mod+S}}. Tant que le modèle contient des modifications non enregistrées, DetailCraft garde une copie dans ce navigateur. Si l'onglet ou le navigateur s'arrête avant que vous n'enregistriez, la prochaine ouverture de DetailCraft demande **Récupérer votre travail ?** : récupérez la copie ou abandonnez-la. Voir [Récupérer votre travail](common:recover).

## Toujours bloqué ?

Notez ce que vous avez fait et le message exact, puis signalez-le via la [page d'assistance](https://getcadcraft.com/support).
