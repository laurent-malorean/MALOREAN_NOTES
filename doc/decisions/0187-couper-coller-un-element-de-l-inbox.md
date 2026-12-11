# 0187 — Couper puis coller un élément de l'Inbox : une marque, le presse-papiers du Mac comme témoin

- **Date** : 2026-12-11
- **Statut** : acceptée (décision de l'agent chargé du couper-coller de l'Inbox, dans le cadre de la spécification validée `doc/specs/inbox.md` § 8.2 et de sa maquette)
- **Format** : `doc/format/inbox.md` § 7.

## Contexte

On coupe un seul élément de l'Inbox à la fois ; il reste dans l'Inbox, marqué « coupé », jusqu'à ce qu'on le colle (⌘V) dans une note, ou dans la zone de saisie d'une entrée de cahier de recherche (texte et adresse web seulement). Ailleurs, ⌘V garde son comportement normal. Couper un autre élément ou **copier autre chose** retire la marque. Le collage, lui, existait déjà côté Rust (`paste_inbox_item` : le Markdown à insérer, l'élément à la corbeille, une image ou un PDF copié dans les pièces jointes de la note visée) ; restait à savoir, dans la fenêtre de WebKit, quand un ⌘V est celui de l'élément coupé.

WebKit ne laisse lire le presse-papiers qu'au moment d'un collage (l'évènement `paste` porte son texte) ; le lire à un autre moment depuis la page fait apparaître une bulle « Coller » du Mac. Une copie faite dans une autre application ne prévient pas la page.

## Décision

- **Couper pose un témoin dans le presse-papiers du Mac**, par Rust (`copy_plain_text`) : le texte de l'élément (un texte), son adresse (une adresse web) ou le nom de son fichier (une image, un PDF). Coller ailleurs, même dans une autre application, donne donc quelque chose de sensé.
- **L'élément est toujours coupé tant que le texte brut du presse-papiers est ce témoin.** Une seule règle, appliquée à trois moments :
  - au **⌘V** dans l'éditeur d'une note ou dans la zone de saisie d'une entrée de cahier : le texte collé (lu dans l'évènement, sans bulle) est comparé au témoin ; égal, l'élément est collé par `paste_inbox_item` ; différent, la marque est retirée et le collage reste ordinaire ;
  - quand la **fenêtre de l'application reprend la main** (on revient d'une autre application) : Rust relit le texte brut du presse-papiers (`clipboard_plain_text`, nouveau, sans bulle) ; s'il n'est plus le témoin, la marque est retirée ;
  - à toute **copie faite dans l'application** (évènements `copy` et `cut` de la page) : la marque est retirée tout de suite.
- **Une seule marque à la fois**, gardée par l'interface (`InboxCut`), jamais écrite sur le disque ; elle tombe aussi avec un changement d'espace de travail. ⌘V sur l'écran de l'Inbox même n'ajoute pas l'élément coupé une seconde fois.
- **La règle du collage reste dans Rust** : où un élément se colle (note, événement d'agenda 12, reporting, IN, OUT : toutes les sortes ; cahier de recherche : texte et adresse web), et ce qu'il y devient. L'interface ne décide rien : un refus de Rust (image dans un cahier, contenu qui ne reçoit pas) est montré dans une notification orange, l'élément reste dans l'Inbox, toujours coupé. Un cahier montré en lecture ne reçoit rien dans son texte : seule sa zone de saisie colle.
- **Enregistrement de la note visée** : avant d'appeler Rust, ce qui est tapé dans la note est enregistré (comme pour une pièce jointe collée), pour viser son vrai nom. Rust n'écrit pas le texte de la note : il ne copie qu'une pièce jointe dans son dossier et rend le Markdown ; l'éditeur l'insère au curseur, et l'enregistrement ordinaire de la frappe l'écrit. Aucun conflit avec l'enregistrement en cours ; si une autre note est montrée entre-temps (réponse tardive), le Markdown n'est pas inséré ailleurs.
- **Le collage ne s'annule pas vers l'Inbox** : ⌘Z retire le texte inséré ; l'élément est à la corbeille, d'où il se restaure comme une note.

## Conséquences

- Couper remplace le contenu du presse-papiers, comme « Couper » partout sur le Mac.
- Copier dans une autre application le même texte que le témoin garde la marque (cas sans conséquence : coller colle alors l'élément, ce qui est le geste attendu).
- Une réponse de collage arrivée après le changement de note laisse l'élément dans la corbeille sans l'insérer : il s'y retrouve comme une note supprimée.
