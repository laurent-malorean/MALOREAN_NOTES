# 0144 — La fiche d'une personne ou d'une entreprise s'ouvre dans un panneau à droite du CRM, comme la fenêtre d'une action

- **Date** : 2026-12-01
- **Statut** : acceptée
- **Spécification** : `doc/specs/crm.md` § 9 (fiches), § 8 (panneau), § 10, § 12 (recherche et liens). Complète les fiches 0062 (fenêtre d'une action) et 0063 (fiches d'entreprise et de personne) ; reprend le mécanisme de la recherche vers le CRM ajouté pour les actions et les projets.

## Contexte

Une fiche de personne ou d'entreprise s'ouvrait dans un onglet de la colonne d'édition, comme une note, alors que la fenêtre d'une action est un panneau à droite du CRM. Passer d'une liste du CRM à une fiche changeait donc de contenu (nouvel onglet, la liste disparaît derrière), contrairement à une action. L'utilisateur a demandé le même geste pour les deux, y compris depuis la recherche.

## Décision

- **La fiche est montrée dans un panneau**, le même que la fenêtre d'une action (fixe, toute la hauteur, 600 points au plus, défile, clic à côté ou Échap le ferme). Le contenu de la fiche ne change pas : le dessin est partagé (`FicheRender`), seul l'hôte change.
- **Un seul panneau à la fois** (fiche ou fenêtre d'action) : en ouvrir un ferme l'autre. Une action ouverte depuis une fiche (clic sur une ligne, « Nouvelle action ») remplace donc le panneau de la fiche ; le lien vers la fiche d'une personne dans la fenêtre d'une action remplace la fenêtre. Choix : le plus simple, et le même que « une fenêtre d'action en remplace une autre » ; l'empilement obligerait à rendre le curseur et Échap au panneau du dessous.
- **Le CRM possède le panneau** : l'écran du CRM lit le CRM, le donne au panneau (`update`) et fait lui-même les gestes de la fiche (écrire, relire). La liste derrière se met à jour avec la fiche, la fiche avec un changement venu d'ailleurs, et le panneau se ferme si la fiche n'existe plus (suppression comprise). Fermer le panneau enregistre ce qui est tapé (le champ qui a le curseur le quitte).
- **Les étiquettes** de la fiche (qui étaient la barre d'étiquettes de la colonne) sont le même champ dans le panneau, lues et écrites par le chemin du fichier de la fiche, comme pour une note.
- **Recherche** : `CardToReveal` couvre aussi la personne et l'entreprise (`crmPerson`, `crmCompany`) ; le CRM s'ouvre (son onglet de l'application, ou le même CRM déjà ouvert) sur Personnes ou Entreprises, panneau ouvert. Cmd+clic et les choix du clic droit placent le CRM comme pour une action. Une personne ou une entreprise qui n'existe plus dans le CRM : pas de panneau, le message « Cette fiche n'existe plus. ».
- **Liens `[[…]]`** vers une personne ou une entreprise : `followLink` lit la fiche, et si son CRM est lisible, ouvre le CRM et lui fait montrer la fiche. CRM introuvable (ou fichier rangé comme une fiche sans en être une) : la fiche s'ouvre comme une note, comme avant.
- **Repli conservé** : `FichePane`, l'écran de la fiche à la place de l'éditeur d'une colonne (même dessin, `FicheRender`), reste pour une fiche ouverte comme une note par un autre chemin (liens entrants, récentes, CRM introuvable). Il n'est plus ce que le CRM et la recherche ouvrent.

## Conséquences

- Remplace la phrase de la spécification « Une fiche d'entreprise ou de personne s'ouvre dans un onglet d'une colonne d'édition, comme une note, à la place de l'éditeur de texte » et celle de la recherche (« Un clic ouvre une entreprise ou une personne dans sa fiche »).
- Le lien vers la fiche d'une personne est toujours proposé dans la fenêtre d'une action (il dépendait de l'hôte).
- Les parcours qui ouvraient l'onglet d'une fiche (étoile cachée, absence de « Renommer… » sur l'onglet) sont remplacés par leur équivalent pour le panneau ; une fiche n'a plus d'onglet quand le CRM l'ouvre.
- Les captures `fiche-personne.png` et `fiche-entreprise.png` de la spécification sont refaites (panneau ouvert, `MAQUETTES=… npx playwright test e2e/crm-fiches.spec.ts`, ramenées à 1600 x 960).
