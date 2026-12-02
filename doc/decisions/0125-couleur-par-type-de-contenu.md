# 0125 — Une couleur par type de contenu dans la liste des notes

Date : 29/11/2026. Spécification : `doc/specs/repere-de-type.md`.

## Décision

- Chaque élément de la liste des notes porte un **repère de type** : une ligne verticale arrondie de 3 px, à gauche, de la couleur de son type de contenu.
- **Le type vient de l'index** : `NoteListItem` reçoit `contentType` (le `ContentTypeItem` que la recherche et les liens entrants envoient déjà). L'interface ne devine rien à partir du contenu.
- **Une seule table** `TYPE_COLORS` (`ui/src/state/type-colors.ts`), type de contenu → nom d'une couleur de la palette existante (`PALETTE`, `--palette-<nom>` du thème, les mêmes valeurs en clair et en sombre) : note ardoise (jaune avant la décision du 30/11/2026, voir « Constat »), cahier de recherche bleu, carte mentale vert, canvas orange, CRM et ses fiches rose, agenda 12 et ses événements turquoise. Changer une couleur, c'est changer une ligne de la table. Aucune couleur n'est créée : on réutilise la palette.
- Un type inconnu, à venir, l'entrée et le nœud (jamais listés) prennent la couleur de la note.
- La table est typée sur `ContentTypeItem` sans l'entrée ni le nœud : un type de plus dans `ContentType::FILES` (donc dans le type partagé) fait échouer la compilation tant qu'il n'a pas sa couleur.
- **Mise en page** : le repère est un pseudo-élément placé dans le retrait gauche existant de l'élément (`--type-mark-inset`, `--type-mark-margin`, `--type-mark-width` dans le thème) ; le texte ne bouge pas. Pas de bulle ni d'attribut d'accessibilité : repère décoratif.

## Preuves

- Rust : `crates/api/tests/ipc_commands/note_list_types.rs` (le type de chaque élément de la liste).
- Interface : `ui/src/state/type-colors.test.ts` (chaque type d'un fichier a une couleur de la palette, deux familles n'en partagent pas, inconnu = note), `ui/src/screens/notes-list.browser.test.ts`.
- Parcours : `ui/e2e/type-mark.spec.ts` (une note de chaque type : couleur, largeur, arrondi, place du texte, survol, sélection, thèmes clair et sombre).

## Constat

- Le jaune de la palette (`#e3c400`) est peu contrasté sur le fond clair de la liste (environ 1,7 sur 1) ; il reste lisible comme repère de 3 px mais la couleur ne porte jamais seule l'information.
- **Décision de l'utilisateur le 30/11/2026 : la note prend l'ardoise** (`#64748b`, contraste 4,8 sur 1 sur fond blanc, couleur libre de la palette : aucune valeur de la palette n'est modifiée). Le jaune reste dans la palette, pour les fonctions qui l'emploient.
- **Le 29/11/2026 le jaune avait été foncé (`#c99a00`) par erreur, puis rétabli le 30/11/2026** : la palette est commune à plusieurs produits et seul l'utilisateur décide de la modifier (règle dans `CLAUDE.md` et `doc/specs/carte-mentale.md`). Tout changement de la teinte du repère de la liste est à demander à l'utilisateur.

## Suite

- **Fiche 0137 (30/11/2026)** : la ligne verticale (le repère) disparaît de la liste des notes ; l'icône de type (même dessin que la fenêtre de recherche) la remplace, à la même couleur, tirée de la même table `TYPE_COLORS`. Les variables `--type-mark-width`, `--type-mark-inset` et `--type-mark-margin` du thème sont supprimées ; `--type-mark-color` reste le nom de la couleur de l'icône dans la fenêtre de recherche.
