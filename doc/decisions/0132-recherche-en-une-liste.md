# 0132 — Recherche en une liste : deux sections, filtres par type, aperçu, extraits propres

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécification** : `doc/specs/recherche-en-fenetre.md`. Modifie les fiches 0051 (deux colonnes) et 0093 (sections par type) ; reprend la section « 2. Recherche » du rapport d'audit de l'interface.

## Contexte

Le rapport d'audit note : titres de colonnes en franglais (« Recherche match », « Recherche idées »), extraits qui montrent le fichier brut, moitié droite vide quand le modèle de sens manque, aucun fond assombri, aucune aide au clavier. Le rapport se contredit : son texte parle d'un bouton « Mots exacts / Par le sens » à deux positions, sa maquette montre les deux recherches en même temps dans une seule liste.

## Décisions

- **Une liste, deux sections, pas de bascule.** On suit la maquette : l'utilisateur a voulu dès le départ (spécification du 24/11) voir les deux résultats d'un coup sans changer de mode. « Contient « mot » · N » (les mots, même règle et même tri) puis « Proche par le sens · N de plus » (le sens, sans les contenus déjà trouvés par les mots). Un contenu trouvé des deux façons n'apparaît qu'une fois, dans la section des mots, avec « aussi proche par le sens » ; deux résultats sont le même quand ils ont le même chemin et le même nœud. La fusion se fait dans l'interface (état pur) : Rust garde deux commandes, `search_notes` et `search_notes_by_meaning`.
- **Les sections par type (0093) deviennent des filtres.** Des puces avec compteurs sous le champ (Tout, Canvas, Cartes mentales, Cahiers, CRM, Agendas 12, Notes), dans l'ordre des anciennes sections ; seulement les types qui ont des résultats ; le compteur compte les deux sections. La table des familles de l'état reste la seule table type → famille.
- **Fond assombri sans fenêtre modale.** La fenêtre reste non bloquante (`dialog.show()`, fiche 0051) : le champ de la bande du haut doit rester utilisable pour continuer de taper. Un calque (`search-backdrop`) sous la bande du haut et sous la fenêtre assombrit le reste ; un clic dessus ferme. La teinte vient d'une variable du thème (`--search-backdrop`), pas de la palette des dix couleurs.
- **Pas de nouveau raccourci.** Cmd+K existe déjà (le lien, fiche du choix du lien) ; la commande « Rechercher dans toutes les notes » met le curseur dans le champ sans raccourci propre. Le champ n'affiche donc pas d'indication « ⌘K » : on ne promet que ce qui existe.
- **Clavier dans le champ.** Flèches haut et bas changent le résultat choisi (le premier par défaut), Entrée l'ouvre, Cmd+Entrée l'ouvre dans un nouvel onglet : c'est ce que fait Cmd+clic (fiche 0043), il n'y a pas de « colonne » à part ; le pied de fenêtre dit « ⌘↩ ouvrir dans un nouvel onglet » et non « dans une colonne ».
- **Extraits propres : une seule règle, dans le domaine.** `domain::plain_text` (texte propre) retire l'en-tête YAML, les commentaires `<!-- -->`, les marques Markdown, les puces, réduit les liens à leur texte. Il sert l'extrait des mots (`search`), l'extrait du sens (`Excerpt::of_segment`) et l'aperçu d'un résultat. Le nettoyage est en Rust parce que l'extrait y est construit et que le surlignage repose sur les places des mots dans le texte nettoyé ; l'interface n'a rien à nettoyer. L'outil de recherche de Claude lit les mêmes extraits : ils sont plus propres, rien d'autre ne change. (Les extraits bruts du rapport venaient du faux Rust des parcours, qui garde le texte entier.)
- **Aperçu.** Un champ `preview` (début du texte propre, `PLAIN_PREVIEW_LENGTH` caractères, lignes gardées, titre répété retiré) s'ajoute au résultat de recherche (`SearchResult`, `SearchResultItem`) ; l'interface l'affiche sous le titre du résultat choisi.
- **Dates relatives** : « il y a 2 min », « il y a 3 h », « hier », « 24 nov. », par `Intl.RelativeTimeFormat` et `Intl.DateTimeFormat` dans `ui/src/i18n/dates.ts` ; jamais de date ISO.
- **Le sens manque** : la section du bas devient une ligne-bouton « Recherche par le sens indisponible — télécharger le modèle » (Réglages > Index) ; calcul en cours, erreur, aucun résultat gardent leur texte.

## Conséquences

- Disparaissent les clés « Recherche match », « Recherche idées », « Ouvrir Réglages > Index » et le titre de section avec nombre (`recherche-section-titre`) ; les anciens titres de sections deviennent les libellés des puces (`recherche-filtre-…`, « Cahiers » au lieu de « Cahiers de recherche », plus court).
- Une note ne dit plus « Note » à droite de son titre : l'icône de type et la puce « Notes » le disent ; les autres types gardent leur nom sous le titre.
- La capture `assets/captures/recherche.png` montre la nouvelle fenêtre (30/11) ; l'ancienne maquette à deux colonnes `doc/specs/recherche-en-fenetre.png`, devenue fausse, est supprimée.

## Contrôles

Tests Rust du texte propre, de l'extrait et de l'aperçu ; tests de l'état (fusion, doublons, familles, filtre, choix) ; tests d'écran (`search-window`, `search-results`) ; parcours Playwright de la fenêtre (fond, filtres, clavier, aperçu, sens absent) ; scénario `search.ts` de l'essai de l'application réelle.
