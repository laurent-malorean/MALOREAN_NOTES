# 0160 — Le menu des liens retrouve un nom sans parcourir tous les contenus

- **Date** : 2026-12-02
- **Statut** : acceptée (demande de l'utilisateur le 02/12)
- **Complète** les fiches 0016 (liens par le titre), 0155 (banc de mesure) et 0159 (liens entrants dans l'index). Aucun changement de format d'index.
- **Spécification** : aucune ne change : le comportement vu par l'utilisateur est identique.

## Constat (mesuré)

Le banc de mesure (fiche 0155) trouvait le menu des liens à 6,3 ms pour 1 000 notes et 665 ms pour 10 000 notes : dix fois plus de notes, cent fois plus de temps. Le menu ne relisait déjà aucun fichier : il prend les résumés des notes dans l'index (titres, chemins, types, dates). Le temps allait à la **construction du lien à écrire** : pour chaque contenu, `LinkIndex::written` retrouvait le contenu en parcourant tous les autres, puis résolvait son nom en parcourant de nouveau tous les contenus (pour savoir si le nom seul le désigne ou s'il faut préciser le dossier). Le coût était donc proportionnel au carré du nombre de contenus. Il touchait aussi chaque résolution de lien (une note qui en écrit dix : dix parcours de tous les contenus), les liens entrants et les favoris, qui passent par la même résolution.

Après la correction : 2,7 ms et 35 ms (série calme). Décomposition mesurée à 10 000 notes après la correction (charge de 5,5) : lecture des résumés dans l'index 9,5 ms, construction de la table des noms 9,3 ms, lien à écrire de chaque contenu 14 ms. Avant la correction, ce dernier poste représentait presque tout le temps (environ 600 ms).

## Décision

1. **`LinkIndex` garde deux tables bâties une fois**, à sa construction : les contenus par nom (le nom ramené à ses mots sans majuscule ni accent, et s'il s'agit d'un canvas) et la place de chaque chemin. Retrouver les contenus qui portent un nom, retrouver un contenu par son chemin et savoir si un contenu est un cahier de recherche ne parcourent plus tous les contenus.
2. **La règle ne change pas, elle n'est toujours écrite qu'à un endroit** (le domaine, `LinkIndex`) : mêmes noms comparés, même ordre des contenus homonymes (l'ordre reçu), même traitement du dossier écrit, du titre qui contient un `/`, du nom de canvas, du numéro d'entrée et du contenu qui porte lui-même le lien. L'application (`LinkChoices`), l'écran, les liens entrants, les favoris et les outils MCP appellent la même chose.
3. **Preuve d'équivalence** : un test (`links_equivalence_tests.rs`) garde, comme étalon, le parcours de tous les contenus tel qu'il se faisait, et vérifie que la résolution (avec et sans contenu d'origine, avec numéros d'entrée) et le lien à écrire sont les mêmes sur un espace riche (homonymes, canvas, cahiers, titres à `/`, accents, noms vides) et sur des espaces tirés au hasard. Il a été écrit et passé sur l'ancien code avant la correction.
4. **Le filtrage de ce qui est tapé** (côté écran) n'est pas touché : mesuré à 10 000 contenus, 10 à 37 ms par lettre selon la requête (Node, hors WebView) ; sous le seuil où une frappe se sent. Il reste à surveiller si l'espace dépasse 10 000 notes.
5. **Réponse tardive** : déjà couverte, rien à ajouter. Le menu compte ses ouvertures et ignore la liste d'une ouverture fermée entre-temps (curseur parti, autre note montrée, éditeur détruit) ; tests `link-menu.browser.test.ts`.

## Ce qui ne change pas pour l'utilisateur

Propositions, tri (le plus récent d'abord), libellés (dont « Action · titre » des fiches du CRM), filtrage par ce qui est tapé (casse, accents), limite de résultats, canvas, liens qui précisent le dossier quand deux contenus portent le même nom.

## Mesures

Voir `doc/developpement/performance.md` (section « Menu des liens : avant et après »).
