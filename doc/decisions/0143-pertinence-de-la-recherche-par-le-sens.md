# 0143 — Pertinence de la recherche par le sens : un seuil de proximité, jamais une fiche réduite à son titre, « Rien de proche » et le plafond dits

- **Date** : 2026-12-01
- **Statut** : acceptée
- **Spécification** : `doc/specs/recherche-en-fenetre.md`. Complète les fiches 0042 (recherche par le sens), 0045 (cas d'usage) et 0132 (une liste, deux sections).

## Contexte

Dans la fenêtre de recherche, « CRM » donnait « Contient « CRM » : 0 — Aucune note trouvée » puis « Proche par le sens : 91 de plus » : 91 fiches du CRM (projets, entreprises, personnes, actions) dont aucune ne parle de CRM, la plupart sans aucun texte (extrait « » vide), et « Tout 100 » : le plafond de 100 résultats atteint sans que la liste le dise. Le résultat était du bruit.

## Cause, mesurée (1er décembre 2026, vrai modèle E5 petit sur ce Mac, via `CandleEmbedder`)

- **Aucun seuil.** `SearchByMeaning` demandait à l'index les 1 000 segments les plus proches (10 par note voulue, 100 notes) et les gardait tous, quelle que soit leur ressemblance : la liste était toujours pleine, même pour une question sans rapport. La seule coupure était le plafond.
- **Le texte calculé d'une fiche contient le chemin de son dossier.** Le vecteur d'un segment lit son titre complet, une ligne vide, puis son texte (`Segment::embedding_text`) ; le titre complet d'une fiche est celui de son CRM puis le sien (« CRM > Clément »). Une fiche sans texte donne tout de même un segment (« son titre »). Son texte calculé est donc « CRM > Clément » suivi de rien.
- **Un segment réduit à son titre ressemble à tout.** E5 resserre ses ressemblances (produit scalaire) entre 0,70 et 0,90 : le bruit n'est pas à 0 mais à 0,75-0,83. Les segments très courts sont les plus proches de n'importe quelle question. Mesures sur un espace de test (14 notes de `data_fake`, 137 segments, plus des fiches d'un CRM nommé « CRM ») :
  - question « CRM » : fiches sans texte de 0,868 à **0,903** (CMMS 0,903, Discuter Page Livrables 0,896, Acme 0,893, SMTI 0,893, Clément 0,892) ; la meilleure note qui a du texte et ne parle pas de CRM : 0,805 ;
  - mot inventé « zxqvw » : fiches sans texte jusqu'à **0,809**, contre 0,787 au mieux pour un segment qui a du texte ;
  - « voyage » : une fiche sans texte à 0,831, devant la note « Voyage à Lisbonne » (0,825) ; « dessert » : une fiche sans texte à 0,820 devant la recette (0,805).
  Les fiches sans texte étaient donc en tête de presque toutes les recherches, sans rien dire.
- **Les questions sans rapport n'atteignent pas 0,85 sur un segment qui a du texte.** Sur 18 questions autres que « CRM » (5 sans rapport avec l'espace de test, 13 avec une réponse) : « déclaration d'impôts » 0,842, « projet » 0,839, « physique quantique » 0,820, « football » 0,810, « zxqvw » 0,787 (le plus haut score sur un segment qui a du texte, pour chaque question) ; les questions qui ont une bonne réponse nette montent de 0,85 à 0,90 (« décisions prises en réunion » 0,890, « contact principal logiciel » 0,896, « rappeler un client pour un devis » 0,876, « tarte » 0,852, « planning » 0,851). Les questions d'un seul mot ou très vagues (« dessert aux fruits » 0,829, « citation sur la simplicité » 0,838) restent sous le seuil.
- **Extrait vide.** Pour une fiche, le titre de la note (« Clément ») n'est pas le début du titre complet (« CRM > Clément ») : l'extrait n'avait ni section ni texte, et l'interface l'entourait de guillemets, d'où « » vide.

## Décisions

- **Seuil de proximité : 0,85** (`domain::ranking::MIN_SIMILARITY`), demandé par le moteur (`Embedder::min_similarity`) : la valeur dépend de l'échelle des ressemblances du modèle. `CandleEmbedder` (E5) rend 0,85 ; un moteur qui ne dit rien (les faux des tests) n'a pas de seuil. `SearchByMeaning` écarte les segments sous le seuil (la liste de l'index est triée : ce qui passe est un début de liste). Choix : juste au-dessus du bruit le plus haut mesuré sur un segment qui a du texte (0,842), au prix de laisser dehors des ressemblances réelles mais faibles (0,82-0,84 sur des questions courtes). L'utilisateur a demandé du vrai proche plutôt que les cent plus proches quels qu'ils soient. Le seuil est appliqué au moment de la recherche : aucun changement de l'index, aucune reconstruction.
- **Une fiche réduite à son titre n'est jamais « proche »** : `nearest` (index de sens, en mémoire et SQLite) ne compte pas les segments sans texte et sans nœud (`domain::ranking::has_own_content`). Le sens ne peut plus proposer une fiche par son seul chemin de dossier ; les mots la trouvent par son titre. Un nœud de carte mentale sans détail compte : son titre est son contenu. Appliqué à la recherche, pas à l'écriture : les vecteurs déjà calculés restent en place.
- **Pas de seuil par modèle mesuré pour E5 grand.** Il n'est pas téléchargé sur ce Mac : même valeur par défaut (même famille, même entraînement), à mesurer quand il le sera.
- **« Rien de proche par le sens »** : quand la section du sens n'a aucune ligne (rien au-dessus du seuil, ou tout déjà trouvé par les mots), elle le dit à la place de « 0 de plus » + « Aucune note trouvée ». Clé de catalogue `recherche-rien-de-proche`, six langues.
- **Un extrait vide ne montre rien** : pas de ligne d'extrait, donc pas de guillemets vides. `Excerpt::of_segment` n'écrit plus de tiret pendant (« Levain — ») pour un segment sans texte : il garde la section seule.
- **Le plafond est dit** : une section qui atteint 100 résultats (`SEARCH_LIMIT`, `MAX_RESULTS` de Rust) montre sous ses lignes « 100 premiers résultats : précisez la recherche » (`recherche-plafond`, six langues). La section du sens n'en parle que si elle montre des lignes. Un résultat exactement égal au plafond le dit aussi : l'interface ne sait pas si la liste a été coupée, seulement qu'elle est pleine (pas de nouveau champ dans l'IPC).
- **Aussi pour l'outil de Claude** : `search_by_meaning` passe par le même cas d'usage ; il n'est plus rempli de notes sans rapport, et peut rendre moins de notes que `limit`, voire seulement celles des mots.

## Conséquences

- La section « Proche par le sens » est souvent vide ou courte : c'est voulu. Les questions longues et précises (une phrase) passent mieux le seuil que les mots isolés.
- Reste un cas que le seuil ne traite pas : une fiche qui a du texte porte toujours le nom de son CRM dans son titre complet, donc « CRM » ressemble à ses fiches (0,857-0,870 mesuré). Les retirer du texte calculé demande de recalculer l'index (décision à prendre, hors de cette fiche).
- Les notes proches d'une note (`related_notes`) ne changent pas.

## Contrôles

Tests Rust : seuil et segment sans texte du domaine, contrat de l'index de sens (mémoire et SQLite : une fiche sans texte n'est jamais trouvée, un nœud sans détail l'est), `SearchByMeaning` et recherche mixte (seuil, valeur exacte du seuil gardée), extrait sans tiret pendant, et, quand le vrai modèle est sur le Mac, les mesures ci-dessus (questions sans rapport sous 0,85, bonnes réponses au-dessus, titre seul à « CRM » au-dessus). Tests de l'état et de l'écran (plafond, « Rien de proche », extrait vide). Parcours Playwright `search-relevance.spec.ts` (le faux Rust applique la même règle que Rust).
