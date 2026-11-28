# 0118 — Une erreur porte une clé de texte et des paramètres, l'interface la traduit

Date : 29/11/2026. Suite de la fiche 0110 (catalogue de textes) ; spécification : `doc/specs/multilingue.md`.

## Contexte

`ApiError` portait un message français déjà écrit : les `#[error("…")]` des cas d'usage (73 en français, tous dans `application`) et les `Display` des refus du domaine (nom invalide, saisie vocale, CRM, agenda 12…) étaient rendus en une phrase par `crates/api/src/error.rs`, que l'interface affichait telle quelle. Une phrase écrite par Rust ne peut pas changer de langue. Les mêmes erreurs partent aussi vers les IA par les outils MCP (`said(error)` lit le message) : elles ont besoin d'un texte lisible.

## Décision

- **Un texte d'erreur** (`domain::ErrorText`) : une clé de `locales/<langue>/erreurs.ftl` (préfixe `erreurs-`) et des paramètres nommés, tous des textes (un nombre est mis en forme par Rust ; un paramètre numérique à plusieurs formes s'ajoutera avec le premier pluriel d'erreur). Une erreur qui sait le dire implémente `domain::HasErrorText` ; la correspondance variante → clé est un `match` sans cas par défaut, le compilateur refuse une variante oubliée. Les paramètres ont des noms français (`nom`, `chemin`, `raison`…), comme ceux de l'interface.
- **`ApiError { key, params }`** est ce que l'interface reçoit (type TypeScript régénéré : `{ key: string, params: Record<string, string> }`). Elle garde aussi, **hors de l'envoi** (`#[serde(skip)]`, `#[ts(skip)]`), un champ `message` : la phrase française que les outils MCP rendent aux IA et que les journaux et les tests lisent. Il vient du `Display` de l'erreur d'origine : les `#[error("…")]` restent donc tels quels à l'étape 1 (ils passeront en anglais technique à l'étape 2, avec les outils MCP). Les outils MCP n'ont rien à changer.
- **L'interface** traduit à un seul endroit, `errorMessage` du pont (`ui/src/bridge/index.ts`) : `t(key, params)`. Une erreur sans clé (erreur de l'interface, refus de Tauri) dit son message ; une clé que le catalogue ne connaît pas (défaut du code, que la CI refuse) dit « erreur interne : clé » plutôt que de lever une exception dans un gestionnaire d'erreur.
- **Refus réservés aux IA** (remplacement de texte, lecture, gestes sur une carte mentale ou un canvas, espace non autorisé pour les IA) : jamais vus de l'utilisateur, ils restent des phrases d'outil (étape 2) ; leur texte d'erreur est `erreurs-detail` (`{ $detail }`, la phrase telle quelle). Même clé pour une cause technique.
- **Une cause technique reste une cause** : « stockage indisponible : { $raison } », « le téléchargement du modèle a échoué ({ $raison }) »… La phrase est traduite, la raison (message du système, d'une bibliothèque) est insérée telle quelle.

## Contrôles

- `scripts/controle-textes.mjs` lit le code Rust de production : toute clé `erreurs-…` écrite doit être dans `locales/fr/erreurs.ftl`, et les paramètres envoyés (`ErrorText::new("clé").with("nom", …)`) doivent être ceux que le texte nomme ; une clé du catalogue qu'aucun code n'écrit est refusée (comme pour l'interface ; `outils-mcp.ftl` reste contrôlé à part). La clé dynamique de `errorMessage` porte le marqueur `// t-dynamique : clé envoyée par Rust (erreurs-…)`. Preuves : `scripts/test-controle-textes.sh`.
- Un test de contrat (`crates/api/src/error_catalog_tests.rs`) joue un exemple de chaque erreur : le texte du catalogue rempli par ses paramètres est **mot pour mot** le message français de Rust (preuve du « français à l'identique »), les paramètres envoyés sont ceux du texte, et le catalogue n'a aucune clé sans exemple.
- Côté interface, le pont est testé avec les clés réelles du catalogue : même phrase qu'avant.

## Mesure (29/11/2026)

- 132 clés dans `erreurs.ftl`, pour 23 types d'erreur (6 dans `application`, 17 dans `domain`) et 16 erreurs propres à `api`.
- Par couche : `application` 68 clés (les 73 `#[error("…")]` en français, moins ceux qui renvoient à un type du domaine ou des IA et ceux de l'état de Claude Code, qui passe par un DTO) ; `domain` 48 clés (nom ou chemin invalide, empreinte, version, pièce jointe, cahier de recherche, saisie vocale et raccourci, CRM, agenda 12) ; `api` 15 clés propres (`error.rs`, réglages de macOS, brancher une IA) ; plus `erreurs-detail`.

## Ce qui reste (hors de cette fiche)

- Les états rendus par les DTO, qui ne passent pas par `ApiError` : `ClaudeStatusItem::Unavailable.reason`, l'état de la recherche par le sens, les événements de la saisie vocale, la liste des serveurs MCP. Même mécanisme à y appliquer (un champ clé + paramètres à la place du texte).
- Le détail d'un canvas invalide (`CanvasError`, une cause en français lue dans le fichier) et les causes techniques de l'infrastructure (« lecture de … », « le relais s'est arrêté ») : la phrase est traduite, la cause est insérée telle quelle.
- La date d'une version disparue (`la version du 18 novembre 2026 à 14:30`) est mise en forme par le domaine : à confier à `Intl` avec la tâche des dates.
