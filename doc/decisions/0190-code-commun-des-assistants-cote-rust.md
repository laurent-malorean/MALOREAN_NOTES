# 0190 — Le code commun de Claude Code et de Codex, côté Rust

- **Date** : 2026-12-11
- **Statut** : acceptée (qualité du code, sans changement de comportement ; complète la fiche 0176). Un programme par tour depuis la fiche 0195.

## Contexte

La colonne Codex (fiche 0176) a été construite en recopiant ce que faisait déjà la colonne Claude Code : deux erreurs jumelles (`ClaudeError`, `CodexError`), deux façons de tenir le programme en cours (lancer, un seul à la fois, attendre, arrêter, se connecter, se déconnecter), deux faux en mémoire, deux contrats de test, deux tours vus depuis l'interface, deux fois la description du relais des outils de l'application et le libellé « serveur · outil », deux fois les petites lectures des lecteurs de flux. Environ 400 à 500 lignes en double, et autant d'endroits où corriger une même cause.

## Décision

- **Une seule erreur d'assistant** : `AssistantError` (couche application) porte l'`Assistant` dans chaque cas (introuvable, occupé, arrêté, parti sans bilan, déconnexion ou connexion échouée). Ses messages et ses clés du catalogue `erreurs.ftl` sont ceux d'avant, à la lettre : rien ne change vu de l'écran ni des IA (un test fixe les douze messages et les douze clés).
- **Un programme d'assistant commun** : `AssistantProgram` (`crates/infrastructure/src/assistant_program.rs`) tient le programme trouvé parmi les possibles, l'environnement réduit, un seul programme en cours (tour ou connexion), son lancement, son attente, son arrêt, la raison lue sur sa sortie d'erreur, la connexion et la déconnexion. `ClaudeCodeCli` et `CodexAppServer` ne gardent que ce qui leur est propre (options et flux de `claude`, protocole de `codex app-server`). Tuer un programme au mieux (`kill_at_best`) et vider sa sortie (`drain`) n'y existent qu'une fois, aussi pour la saisie vocale : quatre exceptions aux règles en moins.
- **Le relais des outils de l'application** (`AppToolsRelay`) et sa description vivent au même endroit ; Codex part de cette description et y ajoute ce qu'il lui faut. Le libellé « serveur · outil » vient d'une seule fonction du domaine (`tool_label`). Les petites lectures des deux lecteurs de flux (texte, identifiant d'action, pourcentage arrondi) sont dans `stream_values`.
- **Des faux et un contrat communs** : les deux faux assistants partagent leur tour et leur connexion (`fake_assistant`) ; le contrat des tours (`assistant_contract`) est joué à l'identique sur les deux faux et sur les deux adaptateurs, chaque colonne y ajoutant ce qui lui est propre (compte de Claude, modèles et serveurs de Codex). De même, le contrat de session (`assistant_turn_tests`) joue chaque test du tour vu depuis l'interface (espace de travail, assistant introuvable, conversation continuée, tour seul et arrêté, notes modifiées) sur les deux colonnes.
- **Un tour d'assistant commun dans la session** (`play_assistant_turn`) : espace de travail ouvert, assistant introuvable, serveurs permis relus à chaque message, outils de l'application ouverts jusqu'à la fin du tour (gardés par le garde-fou de l'application pour Codex), chaque événement et chaque note modifiée donnés à l'interface.
- **`emit_or_warn`** : envoyer un événement à l'interface, ou le dire au journal, n'est écrit qu'une fois pour les commandes (dix endroits ; la commande de menu, qui journalise en erreur, garde son propre bloc). Le journal y garde une phrase fixe, « événement non transmis à l'interface » (fiche 0153) ; le champ `operation` (`send-claude-event`, `send-sign-in-address`…) dit toujours lequel.
- **Les deux listes « lire le web » concordent** : un test vérifie que chaque outil que les crochets de Claude Code comptent comme une lecture du web l'est aussi pour le garde-fou de l'application (`WebWatch`), que les outils de Claude Code qui ne lisent pas le web ne le sont pour aucun des deux, et qu'un outil d'un serveur MCP extérieur permis l'est pour les deux.

## Conséquences

- Une correction du lancement, de l'arrêt ou de la connexion d'un assistant se fait à un seul endroit et vaut pour les deux.
- Un troisième assistant n'aurait à écrire que son lancement propre, son lecteur de flux et ses textes.
- Les types de l'écran et du MCP ne changent pas : aucun contrat vu de l'extérieur n'est touché.
