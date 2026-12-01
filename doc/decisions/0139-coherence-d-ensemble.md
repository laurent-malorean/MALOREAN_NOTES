# 0139 — Cohérence d'ensemble : dates du CRM avec leur jour de la semaine, un seul bouton « + Nouveau »

- **Date** : 2026-12-01
- **Statut** : acceptée
- **Spécifications** : `doc/specs/crm.md` (cartes, Ma semaine, lignes d'actions), `doc/specs/barre-laterale-et-liste.md` (créer un contenu), `doc/specs/bulles-d-aide.md`. Reprend la section « Cohérence d'ensemble » du rapport d'audit de l'interface. Remplace, pour la création d'un contenu depuis la liste des notes, le « + » de création de note, le chevron et l'appui prolongé ; la fiche 0136 (bulles d'aide) garde son mécanisme, le bouton « + Nouveau » n'a plus de raccourci.

## Contexte

Les cartes du CRM écrivaient « 26 nov. » : sans le jour de la semaine, il fallait compter pour savoir si l'échéance tombait un lundi ou un vendredi. En tête de la liste des notes, deux boutons voisins (un « + » qui créait une note et un petit chevron qui ouvrait le menu des autres contenus) se lisaient comme un seul contrôle ; l'appui prolongé sur le « + » ouvrait le même menu, sans rien qui l'annonce.

## Décisions

- **Dates du CRM : jour de la semaine abrégé.** « jeu. 26 nov. » ; l'année s'ajoute quand ce n'est pas l'année en cours (« mer. 31 déc. 2025 »). Le formateur est unique (`shortDay`, `ui/src/state/crm-days.ts`) et sert aux cartes du Kanban, de Ma semaine et aux lignes d'actions des listes (Personnes, Entreprises, Projets, fiches) : une même date s'écrit partout de la même façon. Il passe par `Intl.DateTimeFormat` (`ui/src/i18n/dates.ts`), donc suit la langue de l'interface (« Thu, Nov 26 » en anglais). Le titre de Ma semaine (« Semaine du 23 nov. au 29 nov. ») garde le jour et le mois seuls (`dayMonth`) : les deux bouts sont un lundi et un dimanche, le jour de la semaine répéterait la structure du titre. Les dates gardées dans les fichiers ne changent pas (`AAAA-MM-JJ`). La pastille « En retard de N jours » et « Aujourd'hui » ne changent pas.
- **Un seul bouton « + Nouveau ».** À droite du titre de la liste des notes, à la couleur d'accent (`--accent`, `--on-accent` ; aucune valeur de la palette des dix couleurs touchée), avec un petit chevron. Il ouvre le menu de création, qui garde les mêmes entrées et le même ordre : « Note » en premier (déjà là avec Cmd+N), puis modèle, cahier, carte mentale, canvas, CRM, agenda 12. Le bouton ne crée rien lui-même. Le « + » qui créait une note, le chevron séparé et l'appui prolongé (`LONG_PRESS_MS`) disparaissent. Le « + » des dossiers et celui des étiquettes ne changent pas.
- **Clavier.** Entrée, Espace ou ↓ ouvrent le menu avec le focus sur « Note » ; flèches, Entrée, Échap (qui rend le focus au bouton) : le même menu contextuel que les autres menus. Cmd+N crée toujours une note, sans passer par le menu.
- **Aide et nom.** Nom accessible « Nouveau contenu » (existant), texte visible « Nouveau » ; bulle d'aide `setHelp(bouton, « Nouveau contenu : note, modèle, cahier, carte mentale, canvas, CRM »)` sans raccourci, car Cmd+N crée une note et n'ouvre pas le menu. Le parcours `boutons-sans-nom` reste vert (un bouton qui a du texte n'est pas « sans nom », il garde malgré tout son `title`).

## Conséquences

- Catalogue, six langues : `fenetre-nouveau` ajoutée (« Nouveau », « New », « Novo », « Nuovo », « Nuevo », « Neu »), `fenetre-nouvelle-note-aide` retirée (plus rien ne l'utilise).
- Mots à `doc/ontology.md` : « Menu de création » réécrit ; « Jour court (CRM) » ajouté.
- `Layout.newNoteButton` et la dépendance `workspace` de `connectButtons` disparaissent ; les parcours qui cliquaient le bouton titré « Nouvelle note » passent par l'aide commune `newNote(page)` (`ui/e2e/journey.ts`), qui ouvre le menu et choisit « Note ».
- Les captures de la documentation qui montrent la liste des notes ou une carte du CRM montrent l'ancien écran : à refaire.

## Contrôles

Tests unitaires du formateur (six mois, année, langue anglaise) et des écrans du CRM ; tests d'écran du bouton, du menu, de la fenêtre ; parcours Playwright (`new-content-menu`, `boutons-sans-nom`, `crm`, `crm-lists`, `crm-fiches`, `columns`, `app`, `unique-title`) ; scénarios de l'essai de l'application réelle (`menu de création : bouton, entrées, canvas`, `menu de création : note`) ; contrôle du catalogue de textes.
