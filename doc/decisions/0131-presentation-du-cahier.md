# 0131 — Présentation du cahier de recherche et en-tête YAML replié dans toute note

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Spécification** : `doc/specs/entree-de-cahier.md` (§ 2 et § 2 quater). Complète les fiches 0041 (cahier dans l'éditeur), 0095 (numéros), 0097 (barres), 0111 (saisie vocale) et la ligne « Propriétés » de l'agenda 12 (spécification `doc/specs/agenda-12.md` § 4.2).

## Contexte

L'audit de l'écran (rapport de l'utilisateur, chantiers 1 et 4) relève que l'en-tête YAML (`--- type: cahier-de-recherche ---`) est montré en clair, que trois formats de date coexistent dans le cahier, et que la zone de saisie occupe un quart de la hauteur, même vide, avec une consigne longue. L'utilisateur demande de reprendre la présentation du cahier, **en gardant la saisie collée au bas de l'écran** (la maquette la plaçait à la suite du fil), et que l'en-tête YAML ne soit visible dans aucune note.

## Décision

- **Le fichier ne change pas** (`doc/format/cahier-de-recherche.md`) : titres d'année, de mois et de jour, entrées `- HH:MM - texte`. Tout est affichage, par des décors de CodeMirror ; le texte de l'éditeur, son contenu et son enregistrement sont inchangés.
- **Badge du cahier** : l'en-tête du cahier est remplacé (décor de bloc) par une pastille « Cahier de recherche » à la couleur du type (`typeColorVariable("researchNotebook")`, aucune couleur nouvelle) et « N entrées · lecture seule » (pluriel Fluent). Le nombre est celui des entrées que Rust rend (`entries_in_text`), pas un recomptage de l'écran ; tant qu'il manque, seule la pastille est montrée.
- **Intertitre par jour** : pour chaque jour qui a des entrées, les lignes vides et les titres d'année et de mois qui le précèdent, son titre de jour et les lignes vides qui le suivent sont remplacés par un seul intertitre. Le jour vient de l'ancre de la première entrée du jour (rendue par Rust), pas du titre français : jour de la semaine et mois sont écrits dans la langue de l'interface (`ui/src/i18n/dates`), l'année n'est ajoutée que si ce n'est pas l'année en cours. Aucun format `AAAA-MM-JJ` à l'écran. Un jour sans titre de jour dans le fichier (cahier édité à la main) n'a pas d'intertitre.
- **Heure en marge** : le début `- HH:MM - ` de chaque entrée est remplacé par l'heure seule, en gris, dans une colonne de largeur fixe ; les lignes suivantes de l'entrée ont le même retrait. Barre et numéro d'entrée inchangés.
- **Saisie collée en bas, compacte** (hauteur revue le 29/12/2026 : 5 lignes quand elle est vide, et une poignée de hauteur, voir `doc/specs/entree-de-cahier.md` § 2) : la zone reste le panneau du bas de l'éditeur (comme avant). Une ligne quand elle est vide, elle grandit avec le texte jusqu'à 8 lignes puis défile ; le micro (même saisie vocale que celui de la bande du haut : l'application le peint et le lance par la même logique, `voice-input`) et « Ajouter l'entrée » sont dans la zone, à droite. Au-dessus, un intertitre « Aujourd'hui · Lundi 30 novembre » remplace la consigne et la phrase de lecture seule. **⌘↩ ajoute l'entrée** ; ce raccourci n'existait pas, aucun raccourci existant n'est changé. Le comportement d'ajout (datée à l'instant, rangée sous son jour, aucune correction) est inchangé.
- **En-tête YAML replié dans toute note** : la ligne « Propriétés » de l'agenda 12 (un décor de bloc qui remplace l'en-tête, un clic le déplie ou le replie) vaut pour **toute note de l'éditeur de texte qui a un en-tête** (`ui/src/editor/properties.ts`, avant `agenda-event-properties.ts`) ; le cahier de recherche, lui, a son badge et pas de ligne. Replié, l'en-tête est protégé (une frappe, un collage ou un remplacement qui l'atteindrait est refusé, le curseur ne s'y arrête pas) ; sans en-tête, aucune ligne ; la note s'ouvre toujours repliée, l'état n'est pas gardé. Le curseur d'une note qu'on ouvre est au début du texte visible (juste après l'en-tête replié) et ne s'arrête jamais dans l'en-tête replié (en montant, ou par une sélection programmée, il passe au début du texte visible) : une frappe y serait refusée. La ligne « Propriétés » est un bloc avec du rembourrage, jamais une marge (l'éditeur ne compte pas la marge d'un bloc : les clics sur les lignes suivantes seraient décalés d'une ligne). Les cartes mentales, canvas et CRM, qui ont leur propre écran, ne changent pas.

## Écarté

- La zone de saisie à la suite du fil (maquette de l'audit) : refusée par l'utilisateur, la saisie reste collée en bas.
- Un compte d'entrées recompté par l'écran : le numéro et le nombre viennent de Rust (fiche 0095), un seul calcul.
- Un nouveau texte pour « lecture seule » seul : la pastille n'a ce texte qu'avec le nombre d'entrées.

## Conséquences

- La capture `assets/captures/cahier-de-recherche.png` montre le nouvel écran (30/11) ; l'ancienne maquette `entree-de-cahier.png`, devenue fausse, est supprimée.
- À vérifier à la main : badge, intertitres de jour, heure en marge, saisie collée en bas qui grandit, micro, ⌘↩, ligne « Propriétés » dans une note ordinaire.
