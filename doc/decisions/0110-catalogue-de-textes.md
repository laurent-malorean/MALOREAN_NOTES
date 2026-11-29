# 0110 — Un catalogue de textes unique, au format Fluent, rangé par module

Date : 28/11/2026. Spécification : `doc/specs/multilingue.md`.

## Contexte

Tous les textes que voit l'utilisateur sont écrits en français, en dur, dans le code. Mesure faite le 28/11 (comptage des chaînes qui contiennent une lettre accentuée ou deux mots, hors tests ; c'est un minimum : l'inventaire exact, plus bas, remplace ces chiffres) :

- interface TypeScript : au moins 845 chaînes dans 142 fichiers (les plus chargés : colonne Claude, commandes, menus, canvas, mise en page, réglages de branchement) ;
- Rust : 79 messages d'erreur (`#[error("…")]`) dans le domaine et l'application, traduits en message pour l'interface à un seul endroit (`crates/api/src/error.rs`, `ApiError { message }`) ;
- le domaine porte des textes qui entrent dans les fichiers de l'utilisateur ou y sont reconnus : « Sans titre » et `sans-titre` (`title.rs`, `file_name.rs`, `export.rs`) et 192 noms de pays français (`agenda_12/country_names.rs`) ;
- la barre des menus est celle de l'interface : l'interface envoie ses textes à Rust (`install_menu`).

## Inventaire exact (mesuré le 28/11/2026)

`node scripts/inventaire-textes.mjs` liste et compte les textes ; `--detail` donne chaque texte avec son fichier et sa ligne, `--json` le bilan pour un programme. Ses cas sont joués par `scripts/test-inventaire-textes.sh` (barrière et fin de fonction). Il fixe la liste des fichiers de `locales/fr/`. Ses chiffres remplacent ceux du contexte, qui étaient un minimum.

**Interface (`ui/src`, code de production, sans les tests, les types générés ni l'essai de l'application réelle)** : **1057 textes dans 147 fichiers au départ**, avant tout déplacement vers le catalogue. Un texte est une chaîne ou un gabarit du code qui n'est pas dans un contexte technique (import, type, clé, comparaison, sélecteur, nom d'attribut, tracé, classe CSS, HTML ou CSS) et qui a la forme d'un texte : une lettre accentuée, un guillemet français, au moins deux mots dont le premier est capitalisé, un mot capitalisé seul, ou un mot seul écrit là où l'utilisateur le lit (texte d'un bouton, info-bulle, étiquette). Ce que le code n'écrit pas en toutes lettres (texte assemblé, mot minuscule seul hors de ces emplacements) n'est pas vu : le chiffre est celui du contrôle de la CI, pas une preuve qu'il n'y a rien d'autre. Par module (un module = un fichier de `locales/fr/`) :
  - `agenda.ftl` : 62 textes dans 11 fichiers ;
  - `cahier-de-recherche.ftl` : 10 textes dans 2 fichiers ;
  - `canvas.ftl` : 73 textes dans 7 fichiers ;
  - `carte-mentale.ftl` : 27 textes dans 5 fichiers ;
  - `claude.ftl` : 182 textes dans 15 fichiers ;
  - `commandes.ftl` : 68 textes dans 3 fichiers ;
  - `corbeille.ftl` : 6 textes dans 1 fichier ;
  - `crm.ftl` : 191 textes dans 25 fichiers ;
  - `ecriture.ftl` : 27 textes dans 6 fichiers ;
  - `editeur.ftl` : 20 textes dans 9 fichiers ;
  - `espaces.ftl` : 34 textes dans 7 fichiers ;
  - `etiquettes.ftl` : 11 textes dans 3 fichiers ;
  - `export.ftl` : 9 textes dans 4 fichiers ;
  - `fenetre.ftl` : 9 textes dans 2 fichiers ;
  - `historique.ftl` : 9 textes dans 2 fichiers ;
  - `liens.ftl` : 12 textes dans 6 fichiers ;
  - `menus.ftl` : 76 textes dans 5 fichiers ;
  - `notes.ftl` : 23 textes dans 6 fichiers ;
  - `notifications.ftl` : 16 textes dans 3 fichiers ;
  - `recherche.ftl` : 8 textes dans 3 fichiers ;
  - `reglages.ftl` : 131 textes dans 16 fichiers ;
  - `saisie-vocale.ftl` : 53 textes dans 6 fichiers.

**Rust (`crates/`, code de production)** : 94 attributs `#[error("…")]`, dont 73 en français (et non 79 comme estimé). Tous les textes français du code de production, par nature :

- `erreur` : 73 (tous dans `application`) : les messages des erreurs typées, que `crates/api/src/error.rs` traduit en message pour l'interface ;
- `message` : 147 (`domain` 92, `api` 25, `infrastructure` 18, `application` 10, `app` 2) : refus et textes d'état que l'utilisateur peut lire (nom invalide, erreur de lecture d'un fichier, saisie vocale) ;
- `pour-ia` : 222 (`api` 199, `domain` 23) : descriptions et refus des outils MCP, consignes données aux modèles ; destinés aux IA, ils sont passés en anglais (étape 2, fait) et ne vont pas dans le catalogue de l'utilisateur ; les consignes données aux modèles de l'aide à l'écriture (`writing.rs`) restent en français : elles suivent la langue de travail, pas les outils MCP ; de même les deux textes que la colonne Claude envoie à Claude lui-même (autoriser les modifications retenues par le garde-fou du web, début de la liste des notes jointes) : ils sont au catalogue (`claude-consigne-autoriser-modifications`, `claude-consigne-notes-jointes`), dans la langue de travail, et non écrits en dur ;
- `journal` : 33 et `garde-fou` : 30 : jamais vus de l'utilisateur, jamais traduits ;
- `fichier` : 3, écrits dans les fichiers de l'utilisateur : `Sans titre` (`title.rs`, `export.rs`) et `sans-titre` (`file_name.rs`) ;
- noms de pays écrits en français dans le domaine : 249 (`agenda_12/country_names.rs` : les 249 pays de la norme ISO 3166-1, et non 192 comme estimé).

**Fichiers de `locales/fr/`** : `commun.ftl`, `erreurs.ftl`, `outils-mcp.ftl` et les 22 modules de l'interface ci-dessus (25 fichiers en tout). Le découpage des fichiers de l'interface en modules est dans `scripts/lib/modules-de-textes.mjs`.

## Décision

- **Un seul catalogue pour tout le produit**, à la racine : `locales/<langue>/<module>.ftl`, langues `fr`, `en`, `pt-BR`, `it`, `es`, `de`. Il n'appartient ni à `ui/` ni à un crate.
- **Format Fluent (`.ftl`)** : ses implémentations officielles existent en Rust (`fluent-bundle`) et en JavaScript (`@fluent/bundle`), avec la même syntaxe et les mêmes règles de pluriel. Choisi plutôt que du JSON : en JSON, les pluriels et les paramètres se réécrivent des deux côtés et doivent être testés pour donner le même résultat. Défaut accepté : outillage de traduction moins répandu.
- **Découpage par module**, sur le modèle de `ui/src/app/` ; plus `commun.ftl` (mots partagés), `erreurs.ftl` et `outils-mcp.ftl` (résumés des outils). Un module de plus ne touche qu'un fichier par langue.
- **Clés en ASCII**, en français, sans accent (Fluent n'accepte pas les accents dans un identifiant) : `reglages-titre`, `note-supprimee`. Forme `module-élément-nature`. La langue de référence est `fr` ; tout texte manquant retombe sur `fr`.
- **L'interface affiche tout.** Le catalogue est chargé à la construction (import Vite) : aucun accès au disque au lancement. Un module `ui/src/i18n/` offre une seule fonction de traduction (clé, paramètres).
- **Rust ne lit le catalogue que pour ce qu'il écrit dans les fichiers de l'utilisateur** (nom par défaut d'une note, d'un événement, d'un export), embarqué à la compilation. Tout autre texte que Rust doit « dire » est envoyé à l'interface sous forme de clé et de paramètres.
- **Erreurs** : les cas d'usage rendent déjà une erreur typée. `ApiError` porte désormais une clé et des paramètres, au lieu d'un message ; l'interface traduit. Les `#[error("…")]` restent, en anglais technique, pour les journaux et les tests Rust.
- **Langue choisie** : gardée dans `preferences.json` (Rust), `auto` par défaut. Changer de langue recharge la fenêtre (pas de bascule à chaud : les textes sont lus à la construction des écrans).
- **Dates, nombres, noms de pays** : par `Intl` du WebView, selon la langue (réalisé le 29/11/2026, fiche 0120) ; les 249 noms de pays français restent dans le domaine (recherche, outils des IA) et l'interface les montre tels quels en français, par `Intl.DisplayNames` dans les autres langues.
- **Reconnaissance des noms par défaut** : une seule liste, tirée du catalogue, de tous les « sans titre » de toutes les langues (`sans-titre`, `untitled`, `sem-titulo`, `senza-titolo`, `sin-titulo`, `ohne-titel`).
- **Outils MCP** : descriptions pour l'IA en anglais, dans le code de l'outil ; résumé humain d'une phrase par outil dans le catalogue ; un contrôle de CI refuse un outil sans résumé dans chaque langue.
- **Contrôles de CI** : mêmes clés dans toutes les langues, clés utilisées présentes et clés présentes utilisées, mêmes paramètres, aucun texte en dur dans `ui/src` (compte qui ne peut que baisser puis zéro, comme un seuil de couverture).

## Socle de l'interface (réalisé le 28/11/2026)

- **Bibliothèque** : `@fluent/bundle` 0.19.1, licence Apache-2.0 (la même que celle déjà acceptée pour les crates dans `deny.toml`, compatible avec la licence AGPL du projet), aucune dépendance. Les marques d'isolation de Fluent sont coupées (`useIsolating: false`) : elles ne servent qu'aux langues de droite à gauche, hors périmètre, et un texte doit rester comparable à l'octet à l'ancien texte français.
- **Chargement** : `ui/src/i18n/catalog-files.ts` lit `locales/*/*.ftl` par `import.meta.glob` en import brut (`?raw`, avide), par l'alias Vite `@locales` (`vite.config.ts`, `vitest.stryker.config.ts`, qui tiennent aussi pour la copie de `ui/` que joue Stryker : `scripts/ui-mutations.sh` donne le vrai dossier dans `MALOREAN_LOCALES`). Le catalogue est donc dans le paquet de l'application, joué à l'identique par Vitest, Playwright, `vite build` et Stryker. Ce fichier est exclu de la mutation : `import.meta.glob` n'accepte que des arguments écrits en toutes lettres.
- **Fonction de traduction** : `t(clé, paramètres)` (`ui/src/i18n/index.ts`), sur le traducteur pur `createTranslator` (`translator.ts`, testé sans disque). Paramètres `{ $nom }`, pluriels et choix par les sélecteurs Fluent (règles de pluriel de la langue par `Intl.PluralRules`). Une clé qui manque dans la langue retombe sur `fr` ; une clé absente de `fr`, un paramètre manquant ou deux fichiers qui portent la même clé sont des erreurs du code (levées, jamais montrées comme un texte troué).
- **Rien de figé à l'import (29/11)** : la langue se choisit au démarrage, après le chargement des modules ; un `t(…)` lu au niveau d'un module serait donc figé dans la langue de référence. Tout texte d'un module est lu par une fonction ou un accesseur, à l'usage. Le contrôle de la CI refuse un `t(…)` hors d'une fonction ; `ui/src/i18n/frozen-texts.browser.test.ts` le prouve à l'exécution (tous les modules sont chargés sous une langue d'essai où chaque texte vaut `⟦clé⟧`, puis la langue revient au français : une valeur exportée qui garde la marque était figée).
- **Clés** : le préfixe d'une clé est le nom de son fichier (`saisie-vocale-titre` dans `saisie-vocale.ftl`, `commun-reessayer` dans `commun.ftl`) : toutes les clés d'une langue forment un seul espace de noms, sans collision possible.
- **Module pilote** : l'onglet « Saisie vocale » des réglages (`ui/src/screens/voice-setting.ts`, `locales/fr/saisie-vocale.ftl`, `commun.ftl`) ; ses tests d'avant passent sans modification, un test d'affichage (`voice-setting-catalog.browser.test.ts`) montre que l'écran suit la langue et retombe sur le français.

## Contrôles de CI (réalisés le 28/11/2026)

`scripts/controle-textes.mjs`, joué par la barrière quand `ui/` ou `locales/` change et par la fin de fonction (`check_texts` de `scripts/ci.sh`). Il refuse :

- un fichier du catalogue qu'on ne peut pas lire en entier (une ligne que Fluent écarte), une clé mal formée, une clé qui n'a pas le nom de son fichier pour préfixe, une clé écrite deux fois dans une langue ;
- une langue qui n'a pas exactement les clés du français (manquantes ou en trop) ;
- une clé dont les paramètres (`$nom`, sélecteurs compris) ne sont pas les mêmes dans toutes les langues ;
- un `t("clé")` dont la clé n'est pas au catalogue français, ou dont la clé n'est pas écrite en toutes lettres (deux branches d'une condition sont admises) ; une clé du catalogue qu'aucune chaîne de `ui/src` ou de `crates/` n'écrit (`outils-mcp.ftl` est contrôlé à part, voir plus bas) ;
- un mot ou un court libellé (moins de 3 mots) écrit dans deux clés du français : il va une seule fois dans `commun.ftl`, sauf exception justifiée (`scripts/doublons-textes-exceptions.json`, un couple de clés et la raison) ; une exception qui ne correspond plus à un doublon est refusée aussi ; `erreurs.ftl`, `fichiers.ftl` et `outils-mcp.ftl` ne sont pas comparés, et seul le français de référence l'est (deux mots français différents peuvent se traduire pareil) ;
- un outil MCP déclaré en Rust (`crates/domain/src/app_tools.rs`) qui n'a pas de résumé dans chaque langue du catalogue, ou un résumé qui ne correspond à aucun outil : la clé d'un résumé est `outils-mcp-` suivi du nom de l'outil, tirets à la place des soulignés (`outils-mcp-read-note`) ; la clé que Rust envoie à l'interface (`list_app_tools`) se lit par un `t(clé)` dynamique, marqué `// t-dynamique : clé envoyée par Rust (outils-mcp-…)` ;
- un texte en dur de plus : le compte de chaque module (`scripts/lib/textes-interface.mjs`, la même définition que l'inventaire) ne dépasse pas `scripts/textes-en-dur.json`, qui part du compte mesuré au départ et ne fait que baisser, comme un seuil de couverture. À la fin de fonction (`--serre`), le seuil doit être exactement le compte : on le baisse dans le commit qui déplace les textes. Un seuil par module (une ligne chacun) limite les conflits quand plusieurs branches migrent des modules différents.

`scripts/test-controle-textes.sh` joue les scénarios de preuve sur un petit dépôt fabriqué : le contrôle réussit sur un catalogue sain et échoue, avec son message, pour chaque cas ci-dessus. Seuil de départ (après le module pilote) : 1 039 textes en dur, contre 1 057 au départ.

## Clôture de l'étape 1 (réalisée le 29/11/2026)

- **Textes en dur : zéro** dans tous les modules (`scripts/textes-en-dur.json`), `node scripts/controle-textes.mjs --serre` réussit. Exceptions justifiées dans `scripts/lib/textes-interface.mjs`, qui ne sont pas des textes : les noms de modificateurs du raccourci écrit (`Ctrl`, `Cmd`, `Maj`, `Alt`, `Cmd droite`…), un format gardé dans les préférences dont l'écran montre les symboles du Mac, et le nom du format `PDF`. Une valeur écrite dans un fichier de l'utilisateur reste une valeur : le canal `réseau social` d'une action du CRM s'écrit ainsi dans le fichier, son nom à l'écran est la clé `crm-canal-reseau-social` ; les identifiants des onglets des réglages (`Favoris`, `Index`) sont gardés d'un lancement à l'autre et ne s'affichent pas.
- **Le journal** : « Journal » est un nom par défaut lu par Rust (fiche 0119), comme « Sans titre ».
- **Les deux textes envoyés à Claude** (autoriser les modifications retenues, début de la liste des notes jointes) sont au catalogue, dans la langue de travail.
- **Rien de figé à l'import** : voir « Socle de l'interface ».

## Mise en commun des mots (réalisée le 29/11/2026)

À l'étape « français à l'identique », chaque module avait recopié les mots partagés sous son préfixe. `scripts/doublons-textes.mjs` les repère (même valeur, casse et ponctuation comprises) ; ils ont été réunis dans `commun.ftl`, qui passe de 2 à 86 clés, et le catalogue français de 1 158 à 1 039 clés, sans aucune différence visible.

- **Réunis** : les boutons et actions (Annuler, Supprimer, Fermer, Créer, Modifier, Retirer, Renommer, Restaurer, Remplacer, Enregistrer, Ajouter, Aide, Clore, Copier…), les mots du menu Édition et de la réserve de la saisie vocale, les noms de types de contenu (`commun-type-note`, `-cahier-de-recherche`, `-carte-mentale`, `-canvas`, `-crm`, `-agenda-12`, et les types du CRM : entreprise, personne, projet, action), les libellés de commandes, de menus et de titres de fenêtre qui nomment la même action (Corbeille, Placer dans la corbeille, Nouvelle note, Réglages, Plein écran, Liens entrants, Notes proches, Trier par…), les mots de l'agenda, du CRM et des réglages (Aujourd'hui, Mois précédent, Date, Titre, Couleur, Affichage, Favoris). Dans les réglages, le nom d'un onglet et le titre de sa partie ne font plus qu'une clé.
- **Gardés séparés, avec une exception qui dit pourquoi** : deux sens ou deux contextes qui peuvent se traduire autrement (« Annuler » renoncer et défaire, `commun-defaire` ; « Rechercher » chercher dans la note et dans toutes les notes ; « Format » ; « Tout afficher » ; « Notes » champ du CRM et section de recherche ; « Moyenne » selon le nom accordé ; l'état d'un serveur, d'un agent ou d'une action et le titre de son groupe), les noms des activités d'outils MCP de la colonne Claude (phrases d'activité, pas des commandes), les noms proposés ou écrits dans les fichiers de l'utilisateur (« Favoris » proposé, « Cahier de recherche » titre initial), les textes d'erreur envoyés par Rust (`erreurs.ftl`, hors périmètre de la comparaison). Deux exceptions sont provisoires (titre et bouton de fermeture de l'écran des réglages) : ce fichier est modifié par une autre branche, à remplacer par `commun-reglages` et `commun-fermer` après sa fusion.
- **Textes de trois mots et plus** : non contrôlés ; ceux dont le sens est le même partout ont été réunis aussi (Placer dans la corbeille, Copier en Markdown, Exporter en image…).

## Conséquences

- Les tests existants vérifient des textes français : ils restent valides à l'étape « français à l'identique » et deviennent la preuve d'absence de changement. Les parcours en anglais et en portugais sont rejoués avec leur langue.
- Aucune mutation spécifique : les chaînes déplacées dans le catalogue sortent du champ des mutants de littéraux ; les tests de langue et les contrôles de CI les remplacent.
- Le format des fichiers de l'utilisateur ne change pas (`doc/format/`).
