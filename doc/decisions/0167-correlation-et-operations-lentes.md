# 0167 — Identifiant de corrélation et opérations lentes dans le journal technique

- **Date** : 2026-12-04
- **Statut** : acceptée
- **Complète** la fiche 0153 (journal technique). Spécification : `doc/specs/journal-technique.md` (puces « Retrouver une action » et « Opérations lentes »).

## Contexte

Une même action de l'utilisateur (enregistrer une note) traverse plusieurs couches (commande, cas d'usage, verrou, écriture, index). Le journal technique écrivait les événements de chaque couche sans les relier : après un incident, rien ne disait quels événements venaient de la même action. Et une opération qui réussit mais devient très lente (un disque qui peine) ne laissait aucune trace.

## Décisions

1. **Un numéro de corrélation, posé une seule fois, à l'entrée.** `application::with_correlation` joue un travail dans un span `correlation` dont le champ `correlation` est un nombre (compteur du processus, il repart de 1 à chaque lancement ; la ligne de démarrage sépare les lancements). Il est posé à deux endroits : `in_background` (`crates/api/src/commands/background.rs`), par où passent 139 des 152 commandes de l'interface (les 13 autres n'ouvrent qu'une fenêtre, un menu ou lisent une constante), et `Session::answer_app_tools`, par où passe chaque ligne du protocole des outils des IA (Claude Code et IA extérieures). Aucune signature n'est changée : les événements émis par n'importe quelle couche, sur le fil de l'action, portent le numéro tout seuls. Les événements d'un fil que l'action lance elle-même (le calcul de sens en arrière-plan) ne le portent pas : leur travail survit à l'action.
2. **Le journal garde du span ce seul champ, et seulement un nombre.** `TechnicalLogLayer` lit le champ `correlation` à la création du span (`ALLOWED_SPAN_FIELDS`) et ne garde que lui, et que s'il est un entier positif : un texte, un titre, un chemin donné à un span ne passe pas. Le numéro est écrit sur chaque ligne de l'action (`"correlation": 42`). Le span est de niveau `ERROR` pour passer le filtre de niveau du journal (`MALOREAN_LOG=warn` retirerait un span `INFO` et les événements perdraient leur numéro) ; ce n'est pas une erreur.
3. **Le mot « corrélation », pas « action ».** « Action » dit déjà l'action du CRM et l'action de Claude (ontologie) : un troisième sens aurait prêté à confusion.
4. **Les opérations lentes : une ligne seulement au-delà du seuil.** `OperationTimer` (application) lit le port `Uptime` (minuteur qui ne recule jamais, déjà utilisé par le modèle de sens) avant et après l'opération et n'écrit, au-delà du seuil, qu'un avertissement `operation` (nom fixe), `result = "slow"`, `duration_ms` (nombre). Pas d'horloge réelle dans la couche : l'assemblage donne `SystemUptime` à la session (`Session::with_uptime`), les tests un `SteppingUptime` (durée simulée, sans attendre) ; sans minuteur, aucune mesure. `slow_enough` est une fonction pure (strictement au-dessus du seuil). La mesure vit dans la session (couche `api`), qui possède ces opérations ; le domaine n'y touche pas.
5. **Seuils, d'après `doc/developpement/performance.md` (10 000 notes) :**
   - ouverture d'un espace de travail : **10 s** (61 ms index à jour, 6,2 s la première fois qui construit l'index : normal, donc au-dessus) ;
   - reconstruction de l'index : **30 s** (6,1 s à 10 000 notes, 375 ms à 1 000) ;
   - recherche par les mots : **1 s** (au plus 94 ms ; dix fois la pire mesure) ;
   - enregistrement d'une note : **500 ms** (au plus 22,4 ms ; plus de vingt fois).
   Les seuils sont des constantes nommées avec leur raison (`crates/application/src/slow_operations.rs`) ; le test les épingle. Ils sont ceux de Rust, sans réglage.
6. **Le contrôle de la barrière suit** : `scripts/controle-journal-technique.sh` autorise `duration_ms` pour un événement, refuse dans un span tout champ autre que `correlation`, refuse `span!` et `#[instrument]` (qui écrirait les arguments d'une fonction en champs). Ses preuves : `scripts/test-controle-journal-technique.sh`.

## Conséquences

- Retrouver une action : chercher son numéro dans les fichiers du jour (`grep '"correlation":42'`) ; une ligne « opération lente » donne sa durée.
- Un seul point d'entrée par canal : une nouvelle commande qui passe par `in_background` a son numéro sans rien faire ; une commande qui ne passe pas par `in_background` (fenêtres, constantes) n'en a pas.
- Limites : le numéro n'est pas unique entre deux lancements (le journal porte une ligne de démarrage avec la version) ; la durée est celle de l'opération dans la session, pas celle du pont Tauri ni de l'affichage ; la recherche par le sens, l'indexation en arrière-plan et le calcul des vecteurs ne sont pas mesurés ; une opération qui attend longtemps un verrou est mesurée avec son attente (c'est ce qu'on veut savoir).
- Écarté : passer l'identifiant dans les signatures ; un `#[instrument]` par commande ; une dépendance de génération d'identifiants aléatoires (un compteur suffit) ; mesurer toute opération (le journal ne raconte pas un cas normal).
