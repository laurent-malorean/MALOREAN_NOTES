# 0141 — Corrections des écarts de l'audit : bouton rouge de la carte mentale, recherche du CRM, valeur de départ du réglage du web

- **Date** : 2026-12-01
- **Statut** : acceptée
- **Spécifications** : `doc/specs/carte-mentale.md` (suppression d'une idée), `doc/specs/crm.md` (listes Personnes et Entreprises), `doc/specs/reglages-en-colonne.md` (catégorie Claude). Fiche voisine : 0032 (le garde-fou du web et son réglage).

## Contexte

Trois retours d'un audit de la documentation et de l'interface.

## Décisions

- **Carte mentale : le bouton « Supprimer » de la confirmation se lit.** La confirmation d'une idée qui a des descendants posait sur son bouton rouge (`.danger`, fond `--danger`) une règle qui mettait aussi le texte en `--danger` : rouge sur rouge, libellé invisible en thème clair comme en thème sombre. La règle propre à la carte mentale ne pose plus que `color: var(--on-danger)`, le jeton déjà employé par `.danger`. Aucune couleur ajoutée, la palette n'est pas touchée. Les autres boutons rouges (confirmation de la corbeille, « Vider définitivement », « Supprimer » de la fenêtre d'une action du CRM) étaient lisibles : un parcours les mesure maintenant tous, en clair et en sombre (contraste du libellé sur le fond d'au moins 4,5).
- **CRM : les invites des recherches de listes sont entières.** « Rechercher une entreprise » et « Rechercher une personne » étaient coupées (« Rechercher une entrepris ») : le champ de 12 rem, moins ses marges et la loupe, laissait moins de place que le texte. Les champs de recherche des listes (`.crm-search.crm-list-search`) ont une largeur minimale de 18 rem. Un parcours vérifie les trois recherches du CRM (Kanban, Personnes, Entreprises) dans les six langues aux fenêtres de 900 sur 600, 1100 sur 700 et 1500 sur 900 : le texte d'invite écrit dans le champ ne le fait pas défiler.
- **Réglage « Après avoir lu une page web, Claude doit-il demander avant de modifier mes notes ? » : valeur de départ « Oui, il demande mon accord » (modifications retenues).** Enquête : l'écran montrait la vraie valeur, pas un défaut d'affichage. La valeur effective au premier lancement était « Non, il modifie » (`DEFAULT_SETTINGS.claudeChangesAfterWeb = "allow"`, choix de la fiche 0032 : « cherche, puis crée la note » était insupportable avec l'accord à chaque fois), alors que `doc/produit.md` et le README promettaient des modifications retenues jusqu'à l'accord, et que la valeur par défaut côté Rust (`ChangesAfterWeb::HeldBack`) est « retenues ». La valeur de départ passe à « Oui, il demande mon accord » (la plus sûre, l'accord de la documentation) ; le choix « Non, il modifie » reste offert. Côté Rust rien ne change : une session qui n'envoie pas d'autorisation reste retenue.

## Conséquences

- Seuls les lancements sans réglage gardé voient la nouvelle valeur : dès qu'un réglage est changé, l'application garde tous les réglages (dont celui-ci) ; un utilisateur qui les a déjà touchés garde sa valeur.
- Mis à jour : `doc/ontology.md` (ligne du réglage), `doc/decisions/0032-colonne-claude-code.md` (renvoi), `doc/guide/ia.md`, `doc/guide/reglages.md`, `doc/produit.md`, `README.md`.
- Tests : `ui/e2e/danger-buttons.spec.ts` (boutons rouges, clair et sombre), `ui/e2e/crm-search-placeholders.spec.ts` (invites, six langues, trois tailles), `ui/src/state/settings.test.ts`, `ui/src/screens/settings-view.browser.test.ts` et `ui/src/app/claude-column.browser.test.ts` (valeur de départ), `ui/e2e/claude-web.spec.ts` (le parcours des modifications retenues part du premier lancement, sans réglage posé).
- Point à décider : si l'utilisateur préfère que Claude modifie sans rien demander par défaut, remettre `"allow"` dans `DEFAULT_SETTINGS` et corriger `doc/produit.md`, `README.md` et les trois tests de valeur de départ.
