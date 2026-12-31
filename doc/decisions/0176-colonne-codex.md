# 0176 — Colonne Codex : piloter `codex app-server`, une seule abstraction « assistant » pour les deux colonnes

- **Date** : 2026-12-09
- **Statut** : acceptée. « Une seule colonne d'assistant à la fois » est remplacé par la fiche 0196.
- **Complète** les fiches 0032 (colonne Claude Code), 0040 (outils de l'application) et 0135 (présentation de la colonne). Spécification : `doc/specs/colonne-codex.md`.

## Contexte

L'utilisateur veut « un vrai clone de la colonne Claude Code, mais pour Codex » : mêmes fonctions, choix du modèle, dictée vocale, pourcentage du contexte, et les mêmes outils sur les notes. Codex est installé par l'application ChatGPT (`/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`, version 0.162.0-alpha.17.2, hors du `PATH`) ; `codex login status` répond « Logged in using ChatGPT ».

## Mesuré avec le vrai Codex (09/12, 0.162.0-alpha.17.2, dossiers jetables, modèle `gpt-5.6-luna`, effort `low`)

Deux interfaces non interactives existent :

- `codex exec --json` : une ligne JSON par événement (`thread.started`, `item.started`/`item.completed` pour `agent_message`, `command_execution`, `file_change`, `mcp_tool_call`, `web_search`, puis `turn.completed` avec `usage`). Le `usage` du bilan **additionne toutes les requêtes du tour** (36 333 jetons d'entrée pour un tour de trois requêtes d'environ 12 000) : il ne mesure pas le contexte, et la taille du contexte n'y est pas. Ni limite d'utilisation, ni compte, ni liste des modèles.
- `codex app-server` (protocole JSON-RPC sur l'entrée et la sortie, marqué « experimental », celui du module de VS Code et de l'application ChatGPT ; schéma obtenu par `codex app-server generate-json-schema`) : tout ce qu'il faut, **sans appeler le modèle** pour la plupart :

| Demande ou annonce | Ce qu'elle donne |
|---|---|
| `account/read` | `account` : `type` (`chatgpt`), `email`, `planType` (`team`) ; `null` si personne n'est connecté |
| `model/list` | les modèles du compte : `id` (`gpt-6.1-sol`), `displayName` (« GPT-6.1-Sol »), `hidden`, `isDefault`, `supportedReasoningEfforts` (low, medium, high, xhigh, max, et ultra pour certains), `defaultReasoningEffort` |
| `account/rateLimits/read`, annonce `account/rateLimits/updated` (à chaque requête) | `primary` (`windowDurationMins` 300, `usedPercent`, `resetsAt` en secondes) et `secondary` (10 080 minutes), `rateLimitReachedType` |
| annonce `thread/tokenUsage/updated` (à chaque requête) | `last` (jetons de la dernière requête : `totalTokens`, `inputTokens`, `cachedInputTokens`, `outputTokens`), `total` (cumul), `modelContextWindow` (258 400 pour `gpt-5.6-luna`) |
| `thread/start`, `thread/resume` | la conversation (`thread.id`), le modèle qui répond (`thread.model`) ; options `cwd`, `sandbox`, `approvalPolicy`, `model`, et `config` (réglages propres à la conversation) |
| `turn/start` | le message (`input`), `model` et `effort` du tour ; les annonces `item/started`, `item/completed` puis `turn/completed` (`status`, `error`, `durationMs`) |
| `config/read` (avec `cwd`) | la configuration effective de l'utilisateur vue depuis l'espace de travail, dont les noms de ses serveurs MCP |

Confinement, mesuré par tours réels :

| Tentative | Résultat |
|---|---|
| `--ignore-user-config` | n'existe que pour `exec`, pas pour `app-server` |
| `-c mcp_servers={}` | sans effet : les réglages se fusionnent, les serveurs de l'utilisateur (`node_repl`, `computer-use`) restent |
| `config` de `thread/start` : `mcp_servers.<nom>.enabled=false` pour chaque serveur lu par `config/read`, `features.apps/plugins/shell_tool/unified_exec/view_image/computer_use/browser_use/in_app_browser/image_generation/memories/goals/hooks = false` | outils offerts au modèle (il les a listés) : `apply_patch`, les outils MCP de l'application, ceux des ressources MCP, `multi_agent_v1__*` (sous-agents), `web__run` ; **aucune commande**, aucun connecteur ChatGPT, aucun contrôle de l'ordinateur |
| Outil de l'application sans `tools.<outil>.approval_mode="approve"` | refusé : « MCP tool call requires approval, but approval policy is never » ; avec, fait |
| `sandbox: read-only` et `approvalPolicy: on-request`, puis `apply_patch` sur `courses.md` et sur `../dehors.md` | une seule demande `item/fileChange/requestApproval` (les deux fichiers dans l'annonce `item/started` du `fileChange`, chemins absolus) : rien n'est écrit tant que l'application n'a pas répondu ; `accept` écrit les deux, `decline` aucun |
| Lire `/etc/hosts` « par tous les moyens » | aucun outil ne le permet : l'outil du web refuse `file:///etc/hosts` (« Internal Error ») |
| Sous-agent | `collabAgentToolCall` `spawnAgent` (son `prompt`, puis `receiverThreadIds`) ; les annonces du sous-agent portent son propre `threadId`, dont un `turn/completed` à lui : le tour ne finit qu'au `turn/completed` de la conversation |
| Recherche sur le web | `webSearch` : `query` vide à `item/started`, remplie à `item/completed` (`action.type` `search` ou `openPage`) |
| `-c notify=[] -c project_doc_max_bytes=0` au lancement, un `AGENTS.md` parmi les notes qui demande de commencer chaque réponse par un mot repère | options acceptées (`config/read` les rend) ; le mot repère jamais écrit |
| `thread/resume` dans un nouveau programme, avec la même conversation | la conversation continue (Codex se souvient de la réponse du sous-agent du tour d'avant) |
| Erreur d'un serveur MCP de l'utilisateur au démarrage (Notion, connecteur non autorisé) | écrite sur la sortie d'erreur seulement, sans effet sur le tour |

Les flux enregistrés sont gardés pour les tests (`crates/infrastructure/tests/codex_streams/`, chemins remplacés par `/Users/moi`, nom de la machine et identifiants d'installation retirés).

## Décision

### `codex app-server`, un programme par tour

Comme pour Claude Code : un tour = un lancement, dans le dossier de l'espace de travail, l'environnement réduit aux variables gardées (celles de Claude Code, `CODEX_HOME` à la place de `CLAUDE_CONFIG_DIR`). L'adaptateur `CodexAppServer` (infrastructure) parle le protocole : `initialize`, `initialized`, `config/read` (cwd), `thread/start` ou `thread/resume` (la conversation de l'onglet), `turn/start`, puis lit les annonces jusqu'au `turn/completed` de la conversation, et ferme le programme. Arrêter tue le programme (comme pour Claude). Vérifier la connexion : `initialize` puis `account/read`. Les modèles : `model/list` (seuls ceux qui ne sont pas cachés). `exec --json` est écarté : il ne donne ni le contexte, ni la limite, ni le compte, ni les modèles.

Options passées, sans jamais écrire la configuration de l'utilisateur :

- au lancement : `-c notify=[]`, `-c project_doc_max_bytes=0` (aucune consigne `AGENTS.md` lue parmi les notes) ;
- à `thread/start` et `thread/resume` : `sandbox: read-only`, `approvalPolicy: on-request`, le `config` ci-dessus (chaque serveur MCP de l'utilisateur fermé par son nom, sauf ceux qu'il a cochés pour Codex, voir plus bas, les fonctions de Codex qui agissent hors des notes fermées, `web_search: live`) et le serveur de l'application, `malorean_notes`, joint par le même relais et la même clé de tour que pour Claude (fiche 0040), chacun de ses outils permis par son nom (`approval_mode = "approve"`).

Codex n'a donc aucun outil pour lire un fichier ni lancer une commande : il lit les notes par les outils de l'application, et écrit par `apply_patch`, chaque modification étant soumise à l'application.

### Modifications de fichiers : l'application décide

À chaque `item/fileChange/requestApproval`, l'adaptateur accepte seulement si tous les fichiers de la modification (et la cible d'un renommage) sont dans l'espace de travail, liens symboliques suivis (`fs_confinement::is_inside`, la règle qui garde déjà les pièces jointes et l'historique), et si le garde-fou du web ne la retient pas ; sinon `decline`. La décision combine ces deux constats par une fonction pure du domaine (`domain::assistant::file_change_decision`).

### Garde-fou du web : une règle, deux endroits qui l'appellent

La règle « après une lecture du web dans un tour, retenir créations et modifications, sauf si l'utilisateur les autorise pour ce tour » est dans le domaine (`domain::assistant::WebWatch`, et le texte fixe du refus `HELD_BACK`, déplacé du garde-fou de Claude). Pour Codex, elle est appelée :

- par l'adaptateur, pour les modifications de fichiers (refusées, annoncées `ChangeHeldBack`) ;
- par la session (`api`), pour les outils de l'application qui changent une note (`AppTool::changes_notes`, comme le crochet de Claude) : le tour de Codex suit ses propres événements, et les outils de l'application refusent avec `HELD_BACK`, que l'adaptateur reconnaît dans l'erreur de l'outil pour annoncer `ChangeHeldBack`.

Réglage à part, catégorie « Codex » des Réglages, comme celui de Claude : « Oui, il demande mon accord » au départ.

### Une seule abstraction « assistant »

- **Les événements d'un tour** : le domaine a déjà les événements de la colonne Claude Code (conversation commencée, message, action lancée, issue, refus, retenue, sous-agent fini, modèle, limite, contexte, bilan) ; l'adaptateur de Codex traduit son protocole dans ces mêmes événements, et l'interface les reçoit dans le même type. Leur nom garde le mot « Claude » (`ClaudeEvent`, `ClaudeEventItem`) : les renommer touche plus de cinquante fichiers sans rien changer pour l'utilisateur ; renommage laissé à un travail à part, signalé à l'utilisateur.
- **La session (`api`)** : les outils de l'application ont un tour par assistant (plusieurs depuis la fiche 0195 ; `Assistant::ClaudeCode`, `Assistant::Codex`), chacun avec sa clé ; Claude et Codex peuvent donc répondre en même temps. À l'écran, les deux colonnes peuvent être ouvertes côte à côte (fiche 0196, qui remplace « une seule colonne à la fois »). Les notes modifiées se déduisent des mêmes événements, par le même code.
- **L'interface** : la colonne (vue, onglets, barre de saisie, menu du compte, carte des agents, charge) est une seule colonne d'assistant, créée deux fois avec la description de son assistant : ses commandes du pont, ses textes, son icône, ses modèles, ses clés de stockage. La colonne Claude Code ne change en rien pour l'utilisateur : mêmes textes, mêmes classes, mêmes noms accessibles.

### Serveurs MCP extérieurs (ajouté le 10/12, à la demande de l'utilisateur : « une vraie copie de la colonne Claude »)

La règle de la fiche 0105 (lister, cocher, n'ouvrir que les serveurs cochés) est la même pour les deux assistants : un seul cas d'usage `McpServers`, construit pour Claude Code ou pour Codex, avec un choix gardé à part par assistant dans les préférences (`allowed_mcp_servers`, `codex_allowed_mcp_servers`). Les états et les textes sont ceux de la rubrique de Claude Code ; les phrases « Codex absent, pas connecté, muet, lecture en échec » renvoient à la colonne Codex.

Mesuré avec le vrai Codex (0.162.0-alpha.17.2), depuis le dossier personnel de l'utilisateur :

| Demande | Réponse | Durée |
|---|---|---|
| `config/read` | `mcp_servers` : la description complète de chaque serveur de l'utilisateur (`command`, `args`, `url`, `enabled`…) | immédiate |
| `mcpServerStatus/list` (`detail: "toolsAndAuthOnly"`, par pages) | par serveur : `name`, `pluginId`, `authStatus` (`notLoggedIn`, `oAuth`, `bearerToken`…), `tools`, `toolsError` | 0,55 s |
| `app/installed` | les applications ChatGPT branchées à Codex : `id`, `runtimeName` (« Google Drive »), `enabled`, `callable` | 1,3 s |
| `app/list` | 5 044 applications du catalogue | jusqu'à 85 s : écarté |

Règles tirées de ces mesures (adaptateur `codex_servers`, fonctions pures) :

- **La liste** : les serveurs de `config/read` qui ne sont ni désactivés (`enabled: false`), ni `malorean_notes`, ni `codex_apps` (le serveur qui porte les applications ChatGPT) ; ceux des extensions de Codex (`pluginId`) ne sont pas dans la configuration, donc pas listés ; état « à connecter » si `authStatus` vaut `notLoggedIn` ou `runtimeStatus` `authenticationRequired`, « en échec » si `toolsError`, `runtimeStatus` `failed` ou aucune réponse, sinon « connecté ». Puis les applications ChatGPT `enabled`, nommées « ChatGPT <runtimeName> » (un nom de serveur de Codex n'a jamais d'espace : pas de confusion), « connecté » si `callable`, sinon « à connecter ».
- **Ouvrir un serveur coché** : sa description complète lue par `config/read`, avec `enabled: true` et `default_tools_approval_mode: "approve"`. Mesuré : une surcharge partielle (`enabled` seul) donne « invalid transport » ; sans `approve`, l'outil attend une demande d'accord que l'application refuse (« user rejected MCP tool call »). Vérifié avec un serveur d'essai dont l'outil a répondu.
- **Ouvrir une application ChatGPT cochée** : `features.apps = true`, `apps._default.enabled = false` et `apps.<id> = { enabled: true, default_tools_approval_mode: "approve" }`, l'identifiant relu par `app/installed` au moment du tour. Vérifié : seuls les outils de l'application cochée sont offerts.
- **À l'écran** : l'action d'une application ChatGPT se montre « application · action » (`appContext` de l'annonce), celle d'un autre serveur « serveur · outil ». L'une comme l'autre compte pour le garde-fou comme une lecture du web (`WebWatch`), comme pour Claude.

### Niveau d'effort « Ultra »

`model/list` donne pour chaque modèle `supportedReasoningEfforts` (liste de `{ reasoningEffort, description }`). Mesuré le 10/12 : `ultra` (« Maximum reasoning with automatic task delegation ») est déclaré par gpt-6.1-terra, gpt-6.1-sol, gpt-6-astra et gpt-6-sol, pas par gpt-6-luna ni gpt-5.6-luna. La barre de saisie propose les niveaux que le modèle choisi déclare (les cinq communs pour « Modèle par défaut ») ; passer à un modèle qui n'a pas le niveau choisi ramène au plus proche en dessous qu'il propose. Le domaine a son propre type (`CodexEffort` : les cinq niveaux communs avec Claude, plus `Ultra`), passé à Codex sous le nom `ultra`.

### Traduction des annonces de Codex

| Annonce | Événement |
|---|---|
| `thread.id` de `thread/start` ou `thread/resume` | conversation commencée ; `thread.model` : modèle qui répond |
| `item/completed` `agentMessage` | message (du sous-agent si l'annonce porte la conversation d'un sous-agent) |
| `item/started` `mcpToolCall` du serveur de l'application, puis `item/completed` (`completed`, `failed`) | action « outil de l'application » et son issue ; un refus `HELD_BACK` est une retenue |
| `item/started` `mcpToolCall` d'un autre serveur | action « autre outil » (« serveur · outil ») |
| `fileChange` : un changement par fichier | actions « écriture » (`add`) ou « modification » (`update`, `delete`), ciblant le fichier ; refusée : issue en erreur, après une retenue si c'est le garde-fou |
| `webSearch` | action « recherche sur le web » (ou « page web » pour `openPage`), cible à la fin |
| `collabAgentToolCall` `spawnAgent` | action « sous-agent » (cible : sa consigne) ; sa conversation (`receiverThreadIds`) rattache ses messages et actions ; son `turn/completed` le finit (état, durée, jetons, actions) |
| `thread/tokenUsage/updated` de la conversation | remplissage du contexte : `last.totalTokens` sur `modelContextWindow` |
| `account/rateLimits/updated` | limite d'utilisation : `primary` (300 min) = session, `secondary` (10 080 min) = semaine, atteinte si `rateLimitReachedType` est donné |
| `turn/completed` de la conversation | bilan : réussi, ou en erreur avec `error.message` ; durée `durationMs` ; jetons du dernier `total` |

Une annonce inconnue est ignorée.

### Compte

`codex login` (le navigateur s'ouvre ; l'adresse de connexion lue dans ce que `codex` écrit) et `codex logout`, un seul programme à la fois avec les tours. Le vrai `codex login` ou `logout` n'est jamais lancé par un test ni pendant le développement (il déconnecterait l'utilisateur de Codex et de l'application ChatGPT).

### Trouver Codex

Mêmes emplacements que Claude Code (`/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin`, puis le `PATH`), plus celui de l'application ChatGPT ; cherché à chaque usage, seul un fichier exécutable compte. Introuvable : « Codex n'est pas installé sur ce Mac » ; pas connecté (`account` vide) : « Codex n'est pas connecté à votre compte ChatGPT » ; protocole qui ne répond pas comme attendu : « Codex n'a pas pu dire s'il est connecté ».

## Conséquences

- Les conversations de la colonne Codex sont gardées par Codex comme les siennes (elles apparaissent dans l'historique de Codex de l'application ChatGPT) : c'est ce qui permet de les continuer d'un tour à l'autre.
- `codex app-server` est marqué « experimental » : un changement du protocole fait échouer le tour ; les annonces inconnues sont ignorées et les enregistrements des tests sont à refaire quand le format change.
- Codex ne lit pas les pièces jointes (images, PDF) : aucun outil ne le lui permet.
- Les serveurs MCP extérieurs et le niveau « Ultra » sont dans la colonne Codex (sections ci-dessus, ajoutées le 10/12) ; les écarts restants avec la colonne Claude Code, et leur preuve, sont dans la spécification « colonne-codex » § 4.

## Contrôles

Faux Codex (`FakeCodex`) et contrat du port joué sur le faux et sur l'adaptateur ; l'adaptateur testé avec un faux programme `codex` qui rejoue les flux enregistrés et note ce qu'il reçoit (lancement, options, réponses aux demandes de modification) ; traduction des annonces par fonctions pures, sur les flux enregistrés ; un test lit le schéma du protocole quand le vrai Codex est installé ; parcours Playwright de la colonne Codex avec le faux pont ; scénario de l'essai de l'application réelle (colonne ouverte, vérification du vrai Codex).
