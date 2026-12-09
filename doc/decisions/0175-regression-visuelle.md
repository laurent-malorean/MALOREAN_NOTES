# 0175 : la régression visuelle, seize photos de référence comparées à chaque fin de fonction

- **Date** : 2026-12-09
- **Statut** : acceptée (décidée par l'utilisateur le 04/12/2026, lancée le 09/12/2026)
- **Complète** la fiche 0164 (design system) et la fiche 0049 (barrière de commit, fin de fonction).

## Constat

Les parcours vérifient ce que fait l'interface et mesurent quelques rectangles, couleurs et débordements ; rien ne voit qu'un écran a changé d'aspect sans le vouloir (une bordure disparue, un espacement doublé, une couleur de jeton reprise par erreur dans un autre thème). Le catalogue vivant du design system montre les composants un par un, pas les écrans assemblés, et ses captures ne sont comparées à rien.

## Décision

- **Huit écrans, deux thèmes, seize photos de référence** : l'éditeur avec la liste des notes, les Réglages (catégorie « Affichage »), la recherche (fenêtre de recherche avec ses résultats et l'aperçu), une carte mentale, un canvas, un CRM (Kanban), un agenda 12 (grille), un cahier de recherche (entrées et zone de saisie). Chacun en thème clair et en thème sombre, choisis comme le ferait l'utilisateur (le réglage « Apparence » gardé par la fenêtre).
- **Outil** : Playwright et sa comparaison de photos (`toHaveScreenshot`), dans WebKit, déjà employés par les parcours : aucune dépendance ajoutée. Le catalogue vivant (Vitest) n'est pas repris : il ne montre pas les écrans assemblés.
- **Où** : `ui/e2e/visuel/` (les écrans et leurs gestes, `ecrans.ts` ; le contrôle, `regression-visuelle.spec.ts`), avec sa propre configuration (`ui/playwright.visuel.config.ts`, autre port que les parcours) ; les parcours l'écartent (`testIgnore`), sinon ils le joueraient deux fois (normal et lecture ralentie). Les photos sont dans `ui/e2e/visuel/photos/`, une par écran et par thème (`editeur-clair.png`, `crm-sombre.png`…), sans suffixe de moteur ni de système : seul WebKit sur Mac est photographié.
- **Ce qui est figé** : les données (le faux Rust des parcours, `ui/e2e/fake-backend.ts`, sur un espace de travail écrit dans `ecrans.ts`) ; l'heure de la fenêtre (lundi 30 novembre 2026, 10 h, heure de Paris : le « aujourd'hui » du cahier, les retards du CRM et l'agenda en dépendent) ; le fuseau (Europe/Paris) ; la langue (français) ; la taille de la fenêtre (1100 × 700, une des trois de référence) ; la densité de pixels (1 : les photos pèsent quatre fois moins qu'en Retina, et un décalage d'un point se voit encore) ; les animations coupées et le curseur clignotant caché au moment de la photo ; les polices, celles du Mac. Chaque photo est prise quand l'écran est dans son état final (élément attendu affiché), et Playwright attend deux images identiques de suite avant de comparer.
- **Seuil : zéro.** Aucun pixel de différence permis (`maxDiffPixels: 0`, `threshold: 0`). Mesuré le 09/12/2026 : chaque photo rejouée 5 fois (85 comparaisons en tout, preuve comprise), machine chargée par trois autres agents (charge moyenne de 46 à 116) : 0 échec. Une photo instable se stabilise par les données ou l'attente d'un état, jamais par un seuil plus large.
- **Taille** : 1 711 064 octets pour les seize photos (de 77 Ko pour un canvas à 150 Ko pour la recherche), versionnées avec le code.
- **Où le contrôle se joue** : dans `scripts/ci.sh --fonction`, après les parcours (étape « régression visuelle »), par `scripts/regression-visuelle.sh`. Pas dans la barrière de commit : mesuré seul de 16 à 19 s sous charge, trop près des 20 s fixées comme limite, et il tournerait dans la barrière en même temps que les contrôles Rust.
- **Durée ajoutée à `--fonction`** : de 16 à 19 s mesurées (serveur de l'interface compris).
- **Accepter un changement voulu** : `scripts/regression-visuelle.sh --accepter` remplace les photos qui diffèrent (et écrit celles qui manquent), puis compare de nouveau (une photo acceptée qui ne se retrouve pas au passage suivant est un écran instable) et liste les photos changées, à regarder avant de les commiter avec le changement. Un argument de plus va à Playwright (`-g crm` pour un seul écran). Sans `--accepter`, une photo manquante est un échec, jamais écrite en silence.
- **Lire un échec** : pour chaque écran changé, la photo attendue, la photo obtenue et leur différence sont dans `build/test-results-visuel/`.
- **Preuve qu'un vrai changement est vu** : un test du contrôle change, dans la page seulement, un jeton du thème hors palette (la couleur des bordures, `--border`, de `#e2dfd7` à `#d9d5cb`, une teinte voisine) et vérifie que la comparaison avec la photo de l'éditeur échoue. Il est sauté pendant une acceptation (il écrirait la photo changée). `ui/src/theme.css` n'est jamais touché : la palette des 10 couleurs est intouchable. Vérifié aussi à la main le 09/12/2026 : un mot changé dans la note de l'éditeur fait échouer les deux photos de l'éditeur (624 et 642 pixels différents) et le script sort en échec.

## Hors périmètre (non fait)

Les autres tailles de fenêtre (900 × 600, 1500 × 900), les autres langues, les états de survol et de focus, les fenêtres natives du Mac. La photo du vrai moteur de l'application (l'essai de l'application réelle, fiche 0054) : elle dépendrait de la fenêtre et de l'écran du Mac. Une mise à jour de macOS ou de WebKit qui change le rendu des polices fera échouer toutes les photos : on les accepte alors d'un coup, après les avoir regardées.
