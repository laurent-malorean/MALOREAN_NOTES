# 0184 — Nuits de mutation : les travaux macOS en deux nuits, moins de parties

- **Date** : 2026-12-10
- **Statut** : acceptée (décision de l'agent chargé du regroupement, à confirmer par les deux prochaines nuits mesurées)
- **Complète** les fiches 0059 (mutation par groupes sur GitHub), 0149 (recalibrage de l'api) et 0182 (borne mémoire) ; la fiche 0053 (rejeu des dépassements) est inchangée.

## Contexte : les nuits du 08 et du 09/12/2026, mesurées sur GitHub

Mesures lues par l'API de GitHub (travaux, étapes, annotations et journaux de chaque travail) sur les exécutions `mutation` du 08/12 (118 travaux) et du 09/12 (120 travaux).

- **Linux n'a aucun problème** : les 23 travaux `domain` et `application` ont tous eu leur machine (jusqu'à 17 et 20 en même temps) et ont fini en 107 et 46 minutes.
- **macOS est le goulot** : 97 travaux (`infrastructure`, `api`, `app`), **jamais plus de 5 en même temps** (limite des machines macOS gratuites). Le 09/12, 73 ont tourné (1 869 minutes de machine étalées sur 8 h 46) ; **22 n'ont jamais eu de machine**. Le 08/12 : 64 ont tourné (1 560 minutes sur 8 h 05), **29 sans machine**.
- **Cause des annulations** : ces travaux n'ont aucune étape ; GitHub les annule avec « The job was not acquired by Runner of type hosted even after multiple attempts », et l'avis « Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times ». **Le premier abandon arrive 5 h 53 (09/12) et 6 h 19 (08/12) après le départ** ; d'autres travaux restés en file obtiennent encore une machine jusqu'à 8 h 34 après. Ce n'est ni la coupure de 150 minutes, ni `cancel-in-progress` (le travail n'en a pas), ni une limite de durée de l'exécution : c'est l'attente trop longue d'une machine macOS.
- **Ce qu'il faudrait pour tout jouer en une nuit** : au débit mesuré (api : 1,25 minute de machine par erreur listée, départ et rejeu compris ; infrastructure : 0,43), les 1 588 erreurs listées de l'api, les 1 173 d'`infrastructure` et les 60 d'`app` demandent environ **2 550 minutes de machine macOS, soit 8 h 30 avec 5 machines**.
- **Moins de groupes ne suffit pas** : la part fixe d'un travail macOS est petite (compilation de départ : 3,3 minutes pour l'api, 4,5 pour `infrastructure` ; installation : quelques secondes, cargo-mutants est en cache). Même en supprimant toutes les compilations de départ, il resterait plus de 7 heures : au-delà du premier abandon.

Durées mesurées par travail le 09/12 (journaux de cargo-mutants) :

- api, 63 travaux de 20 erreurs au plus : 24,8 minutes en moyenne (départ 3,3, passe 21,9, rejeu 2,5), de 9,6 à 82,8 (`api-autres-39sur40` : 15 dépassements, rejeu de 54 minutes, tous restés dépassements).
- `infrastructure`, 9 travaux : 31,5 minutes en moyenne (départ 4,5), de 15,7 à 45,8 (61 le 08/12 pour `infrastructure-notes`).
- domaine, 17 travaux : 33,7 minutes en moyenne ; `application`, 5 travaux : 35,6 minutes, dont 15,9 de rejeu ; `app` : 18,4.

## Décision

1. **Nuits de mutation** (mot de l'ontologie) : chaque machine a son nombre de nuits dans `scripts/mutation-groupes.json` (`machines.<machine>.nuits`). Linux : 1 (tout chaque nuit) ; macOS : **2**. Le travail de rang k d'une machine (k compté à partir de 0, dans l'ordre de la matrice) joue la nuit (k modulo ses nuits) + 1 : les parties d'un même groupe alternent, les deux nuits sont équilibrées à un travail près. Chaque entrée de la matrice dit sa nuit (champ `nuit`).
2. **La nuit du jour** : sans groupe nommé, le travail GitHub joue `nuit-<k>`, avec k = (jours depuis le 1er janvier 1970 modulo 2) + 1 (`scripts/mutation-groupes.sh nuit <jour>`), soit tous les travaux Linux et la moitié des travaux macOS. À la demande (onglet Actions), l'entrée « groupe » accepte toujours un groupe ou une partie, et en plus `nuit-1` ou `nuit-2`. Chaque travail macOS est donc muté une nuit sur deux.
3. **Moins de travaux macOS (97 avant, 84 après, 42 par nuit)** :
   - api : parties de **25 erreurs listées au plus** au lieu de 20 (`erreurs_max_par_partie`) : `api-autres` 33 parties (793 erreurs listées le 10/12), `api-session` 8 (188), `api-commandes` 8 (168), `api-outils-lecture` 8 (178), `api-claude-reglages` 6 (119), `api-outils-ecran` 5 (111), `api-codex` 2 (31) : 70 travaux au lieu de 83 ;
   - `infrastructure` : deux fusions de petits groupes, `infrastructure-calcul-historique` (calcul des vecteurs, garde du web, surveillance, historique des versions : 19 et 16 minutes mesurées, 75 erreurs) et `infrastructure-claude` (lancement et flux de Claude Code : 31 et 18 minutes, 110 erreurs) ; `infrastructure-autres` a grandi (559 erreurs listées le 10/12, 335 le 09/12) : 6 parties au lieu de 4 ; 13 travaux.
4. **Durées attendues** : une partie de l'api, environ 31 minutes (25 x 1,25), jusqu'à environ 105 minutes quand beaucoup de dépassements passent au rejeu (au même taux que le pire du 09/12) : sous la coupure de 150 minutes, gardée. `infrastructure` : de 18 à 64 minutes par travail. Par nuit, au débit mesuré : **1 302 et 1 367 minutes de machine macOS, soit 4 h 20 et 4 h 33 avec 5 machines**, contre 5 h 53 avant le premier abandon mesuré. La cible « 15 à 40 minutes par groupe » reste celle de Linux ; sur macOS, la mesure donne environ 30 minutes en moyenne.
5. **Plafonds vérifiés** par `scripts/test-ci-mutation-groupes.sh` (barrière quand un script de la mutation change, et `--fonction`) : au plus `travaux_max_par_nuit` travaux d'une machine par nuit (**44 pour macOS** : 44 x 30 minutes / 5 machines = 4 h 24 ; **30 pour Linux**) ; chaque machine a ses nuits ; chaque travail joue une seule nuit de sa machine (une machine à 1 nuit : chaque nuit), la réunion des nuits est la matrice entière, sans doublon ; la nuit du jour ; une nuit inconnue est refusée ; la répartition est vérifiée sur un fichier de groupes d'essai ; le travail GitHub joue la nuit du jour sans groupe nommé ; l'api en parties de 25 erreurs au plus (avec la liste de cargo-mutants quand il est là). Un groupe neuf qui fait dépasser le plafond fait échouer la preuve : grossir les parties, ou passer à 3 nuits.

## Dépassements persistants : lesquels restent attendus après la borne mémoire

Le relevé « environ 25 » était celui d'une nuit plus ancienne : les journaux des 08 et 09/12 donnent **163 dépassements persistants différents** (le rejeu n'en a fait passer que 4 sur 225 rejoués, dont 3 dans `app-autres`). Les deux nuits ont joué sans la borne mémoire (fiche 0182, du 10/12). Classement par lecture de l'erreur introduite et du code (non rejoué : la mutation n'est pas jouée sur le Mac pour ce travail) :

- **Désormais attrapés, attendu** : les boucles qui n'avancent plus dans un texte et remplissent une liste ou un texte de sortie à chaque tour : lecteur JSON (chaîne, échappement, tableau : `+=` devenu `-=` ou `*=`), texte brut (`plain_text.rs` : liens, `link_at` qui rend toujours la même position), liens (`links.rs`, `links_spans.rs`), adresses web, coupe du texte (`writing.rs`). La borne les arrête en quelques secondes : attrapées. À confirmer sur la prochaine nuit.
- **Boucles sans fin qui restent des dépassements, attendues** (la mémoire ne grandit pas, la borne n'y peut rien) :
  - la recherche d'un nom ou d'un identifiant libre qui ne trouve jamais (`file_name.rs` : nom suivi de `-2`, `-3`… et comparaison des noms ; `attachment_name.rs` ; `unique_title.rs` ; identifiant neuf d'un canvas, `canvas_edit.rs`, et nombre au hasard rendu constant, `random.rs`, `canvas_edit_input.rs`) : 28 erreurs ; chaque candidat est jeté avant le suivant ;
  - les lecteurs qui sautent seulement des caractères (`json.rs` : espaces et chiffres, `+=` devenu `*=`) ;
  - le calcul des jours du CRM (`crm/day.rs`, 10 erreurs) : une période qui n'atteint jamais sa fin ; attrapé si la boucle du test remplit une liste de jours, dépassement sinon.
- **Attentes sans fin, attendues** (aucune boucle de calcul : le test attend un état que l'erreur supprime, la borne n'y change rien) : réponse du calcul du sens (`meaning_worker.rs`, 11), connexion, envoi et arrêt de Claude, téléchargement d'un modèle (api, 9), verrous des notes et gestes en cours jamais libérés (`note_locks.rs`, `note_guard.rs`, `memory_gestures.rs`, `fs_gestures.rs`), écritures supprimées qu'un test attend (cas d'usage du canvas, du CRM, des étiquettes, de l'historique ; `fs_note_store.rs`), horloge arrêtée (`system_clock.rs`), socket jamais libérée, arrêt de Claude Code ; et les 18 branches supprimées du catalogue des outils du CRM et de l'agenda 12, qui font paniquer la description d'un outil dans le serveur des outils pendant que le test attend sa réponse.

Ces dépassements ne sont pas des survivants (fiche 0053) : ils avertissent, sans faire échouer le groupe.

## Conséquences

- Les deux prochaines nuits disent si tout tient : aucun travail « sans bilan » faute de machine, durée de la partie macOS sous 5 heures. Le résumé dit les groupes de la nuit seulement : les travaux macOS de l'autre nuit n'y figurent pas, ni comme réussis ni comme manquants.
- Un survivant de l'api ou d'`infrastructure` peut être connu deux nuits plus tard au lieu d'une.
- Linux est inchangé : 23 travaux chaque nuit.

## Points laissés à l'utilisateur

- **Trois nuits au lieu de deux** pour macOS (une valeur dans `scripts/mutation-groupes.json`, et la preuve qui la fixe) si un travail macOS est encore abandonné : environ 2 h 50 par nuit, chaque travail une nuit sur trois.
- **Le rejeu des dépassements sur macOS** (fiche 0053) : mesuré sur deux nuits, 4 dépassements passés sur 225 rejoués, pour 185 minutes de machine macOS la nuit du 09/12 (301 en tout). Le garder, le limiter (par exemple aux groupes de moins de 5 dépassements) ou le retirer sur macOS libérerait environ 15 % de la nuit macOS.
- **Essayer l'api sur Linux** (fiche 0149, point ouvert) : une exécution à la demande d'un groupe de l'api sur `ubuntu-latest`, à lancer depuis l'onglet Actions (le jeton du projet ne peut pas lancer un travail). Si ses tests passent, la limite de 5 machines macOS ne concerne plus que `infrastructure` et `app`.
