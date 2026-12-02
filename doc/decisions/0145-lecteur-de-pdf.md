# 0145 — Un lecteur de PDF dans la note, dessiné par pdf.js

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécification** : `doc/specs/lecteur-de-pdf.md`. Complète les fiches 0136 (bulles d'aide) et 0054 (essai de l'application réelle). (Le numéro 0144 demandé était déjà pris par « La fiche d'une personne… en panneau ».)

## Contexte : ce que l'application faisait

- **Joindre un PDF** (collé ou glissé, ou par l'outil MCP) : Rust le copie dans le dossier de pièces jointes de la note (`<note>.assets/`, 50 Mo au plus, nom `document-AAAA-MM-JJ-HHMM.pdf` pour un PDF collé, nom d'origine pour un PDF glissé) et rend le lien Markdown `[nom.pdf](note.assets/nom.pdf)` (`AttachmentName::link_in`) ; l'éditeur l'insère (`ui/src/editor/attachments.ts`). Une image reçoit au contraire `![](…)`, que l'éditeur dessine (`ImageWidget`).
- **L'affichage d'un PDF** : le lien n'était que du texte, le clic sur son texte (ou Cmd+clic) l'ouvrait avec l'application par défaut du Mac (`open_link_target`). Aucune miniature, aucune page.
- **La capture de l'utilisateur** montrait `![](nom.assets/image-3807.jpg)` : un JPEG (nom d'un fichier glissé, pas un nom de l'application) qui était une capture d'une page de PDF, donc une petite image sans pagination ni zoom. Ce n'est pas un PDF joint : le besoin est celui d'un lecteur.

## Décision

- **Le lecteur remplace, dans l'éditeur, toute ligne qui ne contient qu'un lien (ou une image) vers un PDF relatif** (`ui/src/editor/pdf/pdf-block.ts`). Le fichier de la note ne change pas, le format non plus (`doc/format/note.md` le dit). Une décoration de bloc, fournie par un champ d'état (CodeMirror interdit les blocs aux extensions de vue), comme l'aperçu en direct : sur la ligne où l'on écrit (éditeur actif, curseur ou sélection sur la ligne), le Markdown reste visible. L'état du focus vient de `EditorView.focusChangeEffect`.
- **Le moteur est pdf.js** (`pdfjs-dist`, Apache-2.0, version « legacy » car la construction vise Safari 16 / macOS 13), dessinant dans des `canvas`. Il est chargé à la demande (import dynamique : le poids n'entre pas dans le démarrage), avec son processus de travail pris dans l'application (`?url` de Vite) : aucun CDN, aucune requête réseau ; le PDF est lu par `fetch` sur le protocole des fichiers de l'application (`asset:`, déjà permis par `connect-src`).
- **Le lecteur est à nous** (`pdf-reader.ts`) : barre d'outils, zoom, clavier, bulles d'aide, thème. pdf.js ne fournit que le dessin (`pdf-engine.ts`, seul module qui le connaît). Pages à la résolution de l'écran (`devicePixelRatio`, réduit si la surface passe 16 millions de pixels, limite de WebKit), seules les pages visibles et voisines sont dessinées (`IntersectionObserver`), le dessin est annulé et libéré quand la page s'éloigne.

## Mesure et choix du moteur

- **Moteur PDF de macOS dans le WebView** (WebKit/PDFKit), mesuré dans WebKit (Playwright, `<embed>`, `<object>` et `<iframe>` vers un PDF) : un PDF s'affiche dans `<embed>` et `<object>`, mais **sans barre d'outils, sans nombre de pages, sans API de page ni de zoom** accessibles à la page (le fragment `#page=2&zoom=50` n'a rien changé, l'`<iframe>` restait blanc). Il faudrait en plus élargir la politique de sécurité (`frame-src`, `object-src`) et rien ne dit que le plug-in lise le protocole `asset:`. Il ne répond donc pas à la demande (« passer les pages, zoomer » depuis une barre d'outils à nous). Rejeté.
- **Rendu côté Rust** (pdfium ou PDFKit par `objc2`) : une dépendance native lourde (binaire pdfium, ou liaisons Objective-C), des images à transporter par IPC à chaque zoom et à chaque page, un travail de cache et de pixels Retina que le navigateur fait déjà. Rejeté pour le coût ; reste possible plus tard si pdf.js ne suffit pas.
- **pdf.js** : zoom et pages pilotables par un programme, rendu net, Apache-2.0 (la CI ne contrôle que les licences Rust : `deny.toml` accepte déjà Apache-2.0 ; côté npm, `pdfjs-dist` est sous Apache-2.0, son seul « optional dependency » `@napi-rs/canvas` (MIT, binaire pour Node) ne sert pas dans la fenêtre et n'est jamais chargé). Retenu. Mesuré : le chargement dans WebKit se fait sans erreur, le dessin d'une page à deux pixels par point donne la résolution attendue (test d'écran sur le PDF d'essai).

## Limites connues (voir la spécification § 9)

- **Politique de sécurité** (`default-src 'self'`, ni `wasm-unsafe-eval` ni `script-src` élargi) : pdf.js est lancé sans WebAssembly (`useWasm: false`), et sans ses polices standard, tables de caractères ni décodeurs de secours (non livrés) : les images JPEG 2000 et JBIG2 et les polices CJK non incluses ne s'affichent pas. Les polices des PDF courants sont incluses dans le PDF ; les polices standard non incluses (Helvetica…) retombent sur celles du Mac. Élargir la politique, ou livrer ces fichiers (≈ 3 Mo), est une décision à prendre si le besoin apparaît.
- **Pas de couche de texte** : le texte du PDF n'est ni sélectionnable ni cherchable ; les liens du PDF ne sont pas cliquables.
- **La taille de chaque page est lue à l'ouverture** (toutes les pages, pour poser la mise en page) : sur un PDF de milliers de pages, une courte attente avant l'affichage.

## Conséquences

- `package.json` : `pdfjs-dist`. Le lien Markdown d'un PDF seul sur sa ligne est suivi d'une ligne neuve au collage ou au glissé (le lecteur se montre sans que le curseur ait à partir).
- Le Cmd+clic sur le texte d'un lien de PDF seul sur sa ligne n'existe plus (la ligne est le lecteur) : son bouton « Ouvrir dans l'application par défaut » le remplace ; les liens dans une phrase sont inchangés.
- L'essai de l'application réelle joue deux scénarios (lecture d'un PDF de trois pages, PDF protégé) et refuse toute requête bloquée par la politique de sécurité ; ses deux PDF d'essai (`ui/test-support/essai/lecteur.pdf`, `lecteur-protege.pdf`, créés pour l'occasion, libres de droits) sont copiés dans l'espace de travail de l'essai.
