# 0054 — Essai de l'application réelle : l'application joue elle-même ses scénarios

- **Date** : 2026-11-24
- **Statut** : acceptée, demande de l'utilisateur
- **Complète** les fiches 0004 (stratégie de tests), 0049 (CI) ; naît de cinq défauts de la semaine passés sous des tests verts.

## Contexte

Les tests d'interface (Vitest dans WebKit, Playwright) parlent à un faux Rust. Ils ne passent jamais par la vraie application : fenêtre de recherche écrasée à hauteur zéro dans WKWebView, export PNG refusé (le corps brut de l'IPC de Tauri devenait du JSON à la bascule sur `postMessage`), image exportée aux nœuds décalés (`foreignObject`), ajout d'une image dans un canvas qui n'ajoute rien, et plus généralement le chemin réel IPC, fichiers, protocole des fichiers. Aucun test vert ne les voyait.

## Décision

Un **mode d'essai** : l'application construite pour l'essai (le vrai `.app`, le vrai WKWebView, la vraie IPC, le vrai Rust, de vrais fichiers) joue elle-même des scénarios au démarrage, mesure ce qu'elle montre, écrit un rapport JSON lisible et quitte. Aucun clic humain.

- **Activation** : deux variables d'environnement au lancement, `MALOREAN_ESSAI` (fichier du rapport) et `MALOREAN_ESSAI_ESPACE` (dossier de l'espace de travail temporaire). Sans elles, même l'application d'essai se comporte normalement.
- **Le code d'essai n'est pas dans l'application livrée** : côté Rust, la fonctionnalité Cargo `essai` de la crate `app` (module `essai.rs`, ses commandes et le branchement dans `main.rs`) ; côté interface, la constante de compilation `__ESSAI__` (Vite, tirée de `MALOREAN_ESSAI_BUILD=1`) qui garde un `import()` dynamique : faux, la branche et le dossier `ui/src/essai/` disparaissent du paquet. `scripts/test-essai-application.sh` le prouve (aucune commande d'essai dans l'interface normale). Un chargement dynamique « inerte » n'aurait pas suffi : le code serait resté dans l'application.
- **Isolation de l'utilisateur** : le script construit avec un autre identifiant (`com.malorean.notes.essai`) et un autre nom de produit. Préférences, dossier de données, index et stockage web de l'essai sont donc séparés de ceux de l'utilisateur, et refaits à neuf à chaque essai. Les espaces de travail sont dans un dossier temporaire ; rien ne vient de `data_fake`. Seul le modèle de sens de l'utilisateur est cloné (lecture seule chez lui) pour que la colonne « idées » puisse répondre.
- **Commandes de l'essai (Rust, fonctionnalité `essai`)** : `essai_settings` (les deux emplacements, ou rien), `essai_write_report` (écriture d'un coup : fichier voisin puis renommage), `essai_read_file` (lit un fichier du disque, en base64, pour mesurer ce que Rust a écrit), `essai_write_file` (écrit un fichier du disque comme une autre application, le Finder qui dépose un fichier : le suivi des fichiers doit le voir seul), `essai_remove_file` (supprime un fichier du disque comme une autre application) et `essai_list_folder` (les noms de ce que contient un dossier du disque, cachés compris : la graphie réelle d'un nom sur un disque qui ignore la casse), `essai_set_destination` et un remplacement de `choose_export_file`, `essai_quit`. Les boîtes de dialogue natives de macOS ne se pilotent pas : la fenêtre d'enregistrement est remplacée (si l'environnement demande un essai) par la réponse donnée avant le geste ; le choix de fichier du canvas est un point de remplacement de l'interface (`fileChoice` dans `app/canvas-host.ts`), inerte par défaut. Le rapport le répète : **ces boîtes ne sont pas couvertes**.
- **Scénarios** (`ui/src/essai/scenarios/`) : ils appellent le vrai pont (`ui/src/bridge`) et les vraies commandes, agissent comme l'utilisateur (boutons de la barre du canvas, événements du pointeur sur les ronds de liaison, bouton « Exporter en image »), et mesurent le DOM réel (rectangles, styles calculés, `naturalWidth`, `elementFromPoint`) et les fichiers. Une vérification ratée n'arrête pas le scénario, une erreur oui ; un scénario bloqué échoue au délai de 90 s. Pas d'adaptation d'un scénario pour le faire passer : un défaut de l'application se lit dans le rapport.
- **Rapport** : `version`, durée, fenêtre réelle (taille, moteur), ce qui n'est pas couvert, et par scénario : statut, vérifications (nom, réussie ou non, mesure), mesures, notes, erreur. `scripts/essai-rapport.mjs` le rend lisible et rend le code de sortie : 0 tout réussi, 1 un échec, 2 rapport illisible.
- **Script** : `scripts/essai-application.sh` construit l'interface d'essai (`build/ui-dist-essai`) puis le `.app` (`tauri build --features essai`, mêmes commandes que `doc/developpement/architecture.md`), prépare les espaces de travail, lance le programme avec les variables, attend le rapport (délai de 300 s par défaut, puis arrêt du processus), l'affiche. Code de sortie : 0, 1, ou 2 sans rapport. **Une fenêtre de l'application s'ouvre quelques secondes sur l'écran de l'utilisateur.**
- **Hors de la barrière et de `--fonction`** : la construction du `.app` est longue. C'est un contrôle à lancer à la demande avant une livraison. Seules ses preuves (`scripts/test-essai-application.sh`, avec une fausse application) passent dans la barrière quand un script change.

## Ce que l'essai ne couvre pas

- Les boîtes de dialogue natives (choix de fichier, enregistrement), l'impression, le presse-papiers du Mac.
- Les gestes réels du clavier et de la souris : ils sont simulés par des événements du pointeur, pas par le système.
- Le thème clair ; la fenêtre en plein écran ; les autres tailles d'écran (la fenêtre a la taille de `tauri.conf.json`).
- Le téléchargement d'un modèle de sens, Claude Code, l'aide à l'écriture.

## Conséquences

- `ui/src/main.ts` gagne une ligne (le chargement conditionnel) ; sa limite de 150 lignes est tenue en fusionnant les deux lignes de commentaire du haut.
- La logique de l'essai (`runner`, `png`, `conduct`, `wait`, `report`) est testée par Vitest ; `index.ts` et `scenarios/` sont exclus de la couverture et de la mutation : leurs scénarios sont eux-mêmes le test.

## Premiers constats (24/11/2026)

- Sur le code d'avant la correction des pièces jointes (`394d7da`), l'essai voyait : `attach_file` refusé (« le fichier à joindre n'a pas été reçu en entier »), donc aucune carte image ajoutée au canvas, ni flèche, ni réouverture complète.
- Sur `main` après cette correction : ajout d'une image, flèche, réouverture, export de la carte mentale, pièce jointe d'une note et fenêtre de recherche (sombre, 400 notes) réussissent.
- Reste un défaut que seule la vraie application montre : l'export PNG du canvas dessine **sans ses images**. `fetch` d'une image du protocole des fichiers est refusé dans la vraie fenêtre (« Load failed » ; la politique de sécurité du contenu n'ouvre que `img-src` aux adresses `asset:`), et `canvas-image.ts` avale l'erreur et laisse l'image vide.
- Corrigé le 24/11 par la branche `canvas-export-images` : la politique de sécurité du contenu ouvre `connect-src` aux adresses `asset:` et l'export refuse une image illisible (fiche 0052). Essai réel : 7 scénarios réussis, la carte image du canvas exporté est dessinée (36 502 points, au moins 19 200 attendus).

## Scénarios instables : outils de diagnostic et premières mesures (04/12/2026)

Constat du 03/12 : des scénarios échouent un essai sur dix environ, puis passent aux suivants, sans changement de code.

- **Rejouer quelques scénarios** : `ESSAI_SCENARIOS="partie|autre partie" scripts/essai-application.sh` ne joue que les scénarios dont le nom contient l'une des parties (sans tenir compte des majuscules) ; un filtre qui ne retient rien est une erreur. Avec `ESSAI_APPLICATION=<programme>` le `.app` déjà construit est relancé sans reconstruction. Chaque passage ouvre la vraie fenêtre sur l'écran : à borner.
- **Ce que le rapport dit désormais d'un échec** : l'état de la fenêtre (visibilité, focus, délai de la prochaine image dessinée) au début et à la fin de chaque scénario, et, pour un scénario échoué, un relevé de l'écran (onglets, éditeur, cartes mentales, CRM, lecteurs de PDF, messages). Il permet de distinguer une fenêtre dont le dessin est retenu d'un état qui n'arrive pas.
- **Mesures** (la machine, chargée ou non) : les trois scénarios les plus signalés, joués seuls, réussissent 16 fois sur 16 ; le jeu complet de 38 scénarios dure 13 à 20 s et échoue 24 % du temps avant correction (6 passages sur 25), toujours sur un scénario différent. Les échecs sont des états qui n'arrivent pas en 20 s, jamais des attentes de quelques centaines de millisecondes : rallonger le délai ne les corrigerait pas. La fenêtre est visible, sans focus, et ses images se dessinent en moins de 20 ms au début et à la fin des scénarios échoués : l'hypothèse d'une fenêtre masquée dont le dessin est retenu est écartée.
- **Cause établie, corrigée** : « CRM : glisser une carte » attendait « une carte dans la colonne Progress » alors que la colonne en avait déjà une ; la vérification suivante lisait la colonne avant son redessin. Le scénario attend désormais l'état voulu (deux cartes). Deux échecs sur 25 passages avant la correction, aucun sur 85 passages après.
- **Cause non établie** : l'ouverture d'un contenu (CRM, carte mentale, canvas, note avec lecteur de PDF) qui n'aboutit pas à l'écran en 20 s, une fois sur 15 à 30 passages, sur des scénarios différents. À reprendre avec le relevé de l'écran de l'échec ; piste non vérifiée : deux chargements de colonne qui se chevauchent (`load` d'un panneau de note).


## Scénario bloqué : journal et rapport partiel (09/12/2026)

Constat du 09/12 : 4 essais sur 10 s'arrêtaient au délai du script (300 s) sans rapport ; le journal ne disait pas quel scénario se jouait, et le délai de 90 s d'un scénario, compté par une minuterie de la page, ne suffit pas quand WebKit retient cette page.

- **Journal de l'essai** : l'interface prévient Rust du début et de la fin de chaque scénario (`essai_scenario_started`, `essai_scenario_finished`) et de chaque changement de visibilité de la page (`essai_visibility`) ; Rust l'écrit ligne à ligne dans `journal-essai.txt`, à côté du rapport : temps écoulé depuis le lancement, nom du scénario, statut et durée, visibilité de la page et focus. Le script le garde avec le rapport, même sans rapport. Ce n'est pas le journal technique (fiche 0153), qui ne garde ni nom ni valeur.
- **Rapport partiel** : au début de chaque scénario, l'interface donne à Rust le rapport à écrire s'il ne finit jamais (les scénarios déjà joués, puis celui-ci, échoué, « scénario bloqué »). Un fil de Rust, indépendant des minuteries de la page, surveille le scénario en cours : au-delà de 120 s, il écrit ce rapport partiel et quitte. Le script lit alors un rapport qui nomme le scénario bloqué au lieu d'un arrêt muet.
- La cause des blocages du 09/12 (la page d'essai, ouverte hors de l'écran visible, tenue pour cachée par WebKit) et sa correction (la page d'essai reste vue) : fiche 0181.

## Vérifications rendues automatiques (09/12/2026, branche `verifications-automatiques`)

Dix vérifications avaient été laissées « à tester à la main ». Les scénarios ajoutés les jouent dans la vraie fenêtre, sur le vrai disque du Mac (qui ignore la casse) :

- **Listes** (`lists.ts`) : puce, « 1. », « 10. », cases à cocher, sous-élément, liste citée et sous-puces d'une entrée de cahier qui passent à la ligne : chaque rangée suivante est mesurée à l'aplomb du premier caractère du texte ; le texte de l'éditeur et le fichier ne changent pas. L'aspect, en clair et en sombre à 900 × 600 : la régression visuelle (fiche 0175).
- **Noms de fichiers** (`files-case.ts`) : `été.png`, `ÉTÉ.png` puis `été.png` en forme décomposée, déposés sur le texte par un vrai `drop` (la commande seulement si la fenêtre ne sait pas fabriquer le glisser, et le rapport le dit) : `été.png`, `ÉTÉ-2.png`, `été-3.png`, trois contenus intacts. `Clients.MD` et une fiche déposés par `essai_write_file` : le fichier devient `Clients.md`, le dossier des fiches reste hors de la liste des dossiers, le CRM s'ouvre avec sa fiche.
- **Corbeille** (`trash-case.ts`) : un CRM jeté par le menu du clic droit, confirmé, avec une note voisine et une note ordinaire déposée dans le dossier de ses fiches ouvertes : seul l'onglet du CRM se ferme. `Travail` puis `travail` jetés : `travail 2` ; `Travail` restauré sur `travail` : fusion, la note de même nom suffixée, aucun texte remplacé.
- **Fiches de CRM** (`crm-fiche-title.ts`) : personne, entreprise, projet et action renommés par les gestes du CRM, puis leur titre changé dans le texte : les noms de fichiers ne changent pas.
- **Renommage manqué** (`rename-failure.ts`) : un dossier de pièces jointes orphelin porte le nom que demande le nouveau titre tapé ; le texte est enregistré, la note garde son chemin, l'avertissement n'est ajouté qu'une fois en trois enregistrements.
- **Annotations, colonne divisée** (`annotations-split.ts`) : une note de 300 paragraphes et 30 annotations, mode machine à écrire, colonne divisée : la hauteur annoncée du texte de chaque colonne reste à moins de 20 % de celle mesurée ligne à ligne, le bout du texte est atteint, la ligne en cours reste au milieu quand on écrit. Annoter par le clic droit, la palette et Cmd+Maj+M : `annotations-typed.ts`. Annoter pendant une relecture de la note (`annotations-reload.ts`, fiche 0183) : l'annotation en attente, son texte écrit, une autre application change un autre paragraphe ; après la relecture, la carte en attente et son texte sont toujours là, et sa validation écrit le passage dans la version relue (le fichier garde les deux changements).
- **Journal** (`journal.ts`) : un espace de travail à lui, avec un dossier `journal` et le réglage `Journal` : deux fois « Note du jour » par la palette écrivent une seule note dans `journal`, aucun dossier `Journal`, aucune erreur ; le journal puis le reporting réglés dans le dossier des fiches d'un CRM : un refus qui nomme le dossier ; l'espace de l'essai est rouvert à la fin.

## Écran inutilisable : détection par plusieurs signaux, sortie 3 (10/12/2026, branche `detection-verrouillage`)

Constat : le 10/12 à 00:08, la fenêtre de connexion de macOS était au premier plan, mais la clé `CGSSessionScreenIsLocked` (seul signal lu jusque-là, par `ioreg`) manquait : l'essai s'est lancé sans rien dire et s'est bloqué. Sur ce Mac (macOS 26), la clé n'apparaît pas dans le dictionnaire de la session : relevé à 04:30, session déverrouillée, `IOConsoleUsers` ne contient que `kCGSSessionOnConsoleKey = Yes`, `kCGSessionLoginDoneKey = Yes` et les identifiants ; `CGSessionCopyCurrentDictionary` (lu par JavaScript d'`osascript`, Python n'ayant pas `Quartz`) rend les mêmes clés. Sur Apple Silicon, `IODisplayWrangler` n'a plus d'état d'alimentation (`pmset -g powerstate IODisplayWrangler` : « Failed to get power state information »).

Décision : l'écran est **inutilisable** si l'un de ces signaux le dit, chacun suffit seul :

- la clé `CGSSessionScreenIsLocked` vaut vrai (`ioreg -n Root -d1 -a`) : « écran verrouillé » ;
- l'application au premier plan (`lsappinfo front`) est `com.apple.loginwindow` : « écran verrouillé (fenêtre de connexion de macOS au premier plan) » ;
- l'économiseur tourne (`ScreenSaverEngine`, ou `com.apple.ScreenSaver.Engine` au premier plan) : « économiseur d'écran actif » ;
- l'écran principal dort (`CGDisplayIsAsleep(CGMainDisplayID())` par `osascript -l JavaScript`, 80 ms) ou l'état est illisible : « écran éteint ».

Le script refuse de lancer l'application (après `ESSAI_ATTENTE_ECRAN` secondes d'attente, 0 par défaut) et l'arrête dès que l'écran devient inutilisable en route, avec la raison et la **sortie 3** (2 reste « pas de rapport » : délai, plantage, rapport illisible). Rien n'est assoupli : un état illisible refuse. Preuves : `scripts/test-essai-application.sh`, avec de faux `ioreg`, `lsappinfo`, `osascript` et `pgrep` (la clé absente comme sur ce Mac, chaque signal seul, verrouillé en route par la clé ou par la fenêtre de connexion, attente réussie et attente épuisée).

Mesures (Mac Apple Silicon, 10/12) : à 04:30, session déverrouillée, Mac inactif depuis 81 min (`HIDIdleTime`), écran allumé : premier plan `org.mozilla.firefox`, `CGDisplayIsAsleep` = 0, `IOMobileFramebufferShim` de l'écran intégré `CurrentPowerState` = 1, aucun `ScreenSaverEngine`, clé de verrouillage absente. Le journal de `loginwindow` date les verrouillages : déverrouillé à 22:59:46 le 09/12, verrouillé à 01:14:35 (« kLWLockFromDisplayDim », écran éteint par la veille de l'affichage) et déverrouillé à 02:59:21 ; il ne montre aucun verrouillage autour de 00:08. Les signaux bruts de l'état verrouillé n'ont pas été relevés (l'écran n'a pas été verrouillé exprès : d'autres travaux pouvaient s'en servir).

Reste ouvert : l'essai de nuit qui dépasse ses 300 s sans rapport, Mac inactif depuis une cinquantaine de minutes, session non signalée verrouillée. Le journal de l'alimentation montre l'écran éteint et rallumé plusieurs fois cette nuit-là (`pmset -g log`, « Display is turned off/on ») : un écran éteint est désormais refusé ou arrête l'essai en le disant ; si le dépassement revient écran allumé et déverrouillé, la cause est ailleurs.



## Messages d'échec : presse-papiers refusé, note illisible, note supprimée (10/12/2026, branche `essai-qualite-du-code`)

Deux corrections du 09/12 (le canvas dit quand le presse-papiers refuse de copier une adresse ; une note ouverte dite « supprimée » seulement si elle est introuvable) n'avaient pas été vues dans la vraie fenêtre. `failure-messages.ts` les joue, chaque échec provoqué pour de vrai :

- **Presse-papiers refusé** : « Copier l'adresse » au clic droit d'une carte de page web. La vraie fenêtre refuse l'écriture d'elle-même : le geste de l'essai est un événement simulé, sans activation de l'utilisateur, et WebKit refuse (« The request is not allowed by the user agent… »). Le scénario observe la réponse réelle du presse-papiers sans la remplacer et la vérifie (un presse-papiers qui accepterait ferait échouer la vérification, avec une note : le refus ne serait plus provoqué). Le message « L'adresse n'a pas pu être copiée dans le presse-papiers. » est montré une fois, en erreur. Le presse-papiers du Mac reste hors de l'essai : une copie acceptée n'est pas couverte.
- **Note illisible** : une note ouverte reçoit, par `essai_write_file`, des octets qui ne sont pas de l'UTF-8 : l'erreur de lecture est montrée, jamais « supprimée », le texte reste dans l'éditeur. Les droits du fichier (`chmod 000`) ne sont pas employés : l'octet illisible suffit et ne demande aucune commande de plus.
- **Note supprimée** : le fichier d'une note ouverte est supprimé par `essai_remove_file` : « supprimée » (avertissement), aucune erreur, le texte reste.
- Chaque scénario ferme ensuite l'onglet de sa note et les messages qu'il a fait naître : le scénario du journal, qui suit, compte les messages montrés.

Défaut trouvé : une note ouverte supprimée du disque n'était jamais dite « supprimée » dans la vraie application ; la fenêtre montrait trois fois « la note … n'existe pas ». La relecture des colonnes demande d'abord les liens entrants de la note, que Rust refuse pour une note absente ; ce refus coupait la relecture avant le message. Les faux Rust des tests rendaient une liste vide : ils refusent maintenant comme Rust, et la colonne vide ses liens entrants pour une note introuvable (fiche 0014). Essai complet après correction : 61 scénarios réussis sur 61.

Deux défauts restés sous ces scénarios (10/12, branche `note-ouverte-messages`) : une note supprimée était dite « supprimée » deux fois (le suivi des fichiers annonçait deux changements), et l'onglet d'une note devenue illisible prenait le titre « �t� » tiré de la liste. Les scénarios comptent désormais chaque message (une seule fois) et lisent le titre de l'onglet. Rendus plus stricts, ils ont montré un troisième défaut : l'erreur « illisible » venait deux fois des liens entrants, que Rust refusait pour une note illisible, et la note elle-même n'était jamais relue. Corrections et règle : fiche 0014.
