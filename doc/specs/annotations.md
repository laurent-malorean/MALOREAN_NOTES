# Annoter le texte d'une note

Spécification fonctionnelle (07/12/2026), demandée par l'utilisateur : annoter des passages d'une note, comme les commentaires de Notion ou de Google Docs, mais sans discussion. **À valider par l'utilisateur** : les points marqués « proposé » n'ont pas encore été tranchés. Ce document se lit seul. Le format écrit dans le fichier est décrit dans `doc/format/note.md` (« Annotations »), seule référence sur ce point.

## 1. Besoin

Marquer des parties d'une note et y attacher une remarque courte, pour soi : « à vérifier », « source ? », « à reprendre ». Ce n'est pas une discussion : pas d'auteur, pas de date, pas de réponse, pas de résolution. Le fichier reste du Markdown lisible partout.

## 2. Comportement

### 2.1 Annoter un passage

- **Qui** : seules les **notes ordinaires** s'annotent. Un cahier de recherche (lecture seule), une carte mentale, un canvas et un CRM ne s'annotent pas : ils n'ont ni raccourci ni choix de menu pour annoter.
- **Comment** (proposé) : on sélectionne un passage dans le texte, puis « Annoter » (clic droit sur la sélection, palette de commandes « Annoter la sélection », ou **Cmd+Maj+M**, libre aujourd'hui). Le passage est aussitôt surligné et une carte d'annotation vide s'ouvre dans le panneau, le curseur dans son texte. Entrée enregistre, Échap abandonne : une annotation abandonnée vide ne laisse rien dans la note.
- **Un seul bloc** : la sélection doit tenir dans un seul bloc (un paragraphe, une puce, un titre…). Une sélection qui touche deux blocs est **refusée** : « Annoter » est grisé, et sa bulle d'aide dit pourquoi (« Sélectionnez un passage dans un seul paragraphe »). Rien n'est découpé.
- **Pas dans un bloc de code**, ni sur un passage qui en chevauche un autre : « Annoter » est grisé, avec la raison en bulle d'aide. Sélectionner exactement un passage déjà annoté ouvre son annotation au lieu d'en créer une.
- **Sans sélection** (curseur seul), « Annoter » est grisé.

### 2.2 Le panneau des annotations

- **Toujours montré** pour une note annotable, à droite du texte, dans la colonne de la note. Il n'a pas de bouton pour le cacher. Il se range à côté du plan de la note, qui reste un affichage à part (Cmd+Maj+O).
- **Une carte par annotation**, dans l'ordre où les passages apparaissent dans le texte. Chaque carte montre le passage cité (une ligne, coupé avec « … » s'il est long) et le texte de l'annotation.
- **Panneau vide** : une note sans annotation montre un court texte d'invite (« Aucune annotation. Sélectionnez un passage, puis Annoter. »).
- **Clic sur une carte** : le texte défile jusqu'au passage, qui est mis brièvement en évidence. **Clic dans un passage surligné** : la carte correspondante est mise en évidence dans le panneau, et le panneau défile jusqu'à elle.
- **Au clavier** : les cartes sont atteintes par Tab ; Entrée sur une carte la modifie ; Cmd+Maj+M dans un passage annoté ouvre son annotation.
- Le panneau suit l'onglet actif de la colonne, comme le plan.

### 2.3 Modifier, supprimer

- **Modifier** : un clic dans le texte d'une carte le rend modifiable ; Entrée ou un clic ailleurs enregistre, Échap annule. Un retour à la ligne tapé est écrit comme une espace (une annotation tient sur une ligne dans le fichier).
- **Supprimer** : un bouton « Supprimer l'annotation » sur la carte (bouton-icône avec son nom et sa bulle d'aide). Le surlignage disparaît, **le texte du passage reste**. Pas de confirmation : l'historique des versions de la note permet de revenir en arrière.
- **Si le texte du passage est supprimé** (le passage entier est effacé en tapant), l'annotation devient orpheline et est retirée avec lui, aussitôt.
- **Si le passage est modifié** (on tape à l'intérieur), l'annotation le suit. **Si on tape juste avant ou juste après**, le texte tapé n'est pas dans le passage.
- Chaque geste (annoter, modifier, supprimer) s'enregistre comme toute frappe dans la note : même enregistrement automatique, même historique des versions.

### 2.4 Recherche

- **La recherche trouve une note par le texte de ses annotations**, comme par son contenu (recherche par mots et recherche par le sens).
- Un résultat trouvé grâce à une annotation le dit (« Dans une annotation ») et montre l'extrait de l'annotation.
- Le **texte propre** d'une note (extrait, aperçu, sens) ne contient ni `==`, ni renvois, ni définitions : le passage y est du texte ordinaire.

### 2.5 Dans le fichier

- Le format est celui de `doc/format/note.md` : `==passage==[^a-xxxx]` dans le texte, `[^a-xxxx]: annotation` en fin de note. Aucun autre fichier, aucune base : l'annotation voyage avec la note (copie, export, synchronisation, versions).
- Une note qui n'a aucune annotation n'est jamais réécrite par cette fonction.
- Une annotation écrite à la main dans ce format est lue comme les autres.

### 2.6 Maquette

```text
┌─ Courses ──────────────────────────────────┬──────────────────────────┐
│ # Compte rendu client                      │ ANNOTATIONS              │
│                                            │ ┌──────────────────────┐ │
│ Le client a refusé ▒le devis de mars▒ pour │ │ « le devis de mars » │ │
│ des raisons de budget.                     │ │ Vérifier si c'est le │ │
│                                            │ │ prix ou le délai.  🗑 │ │
│ ▒Premier point▒ du plan…                   │ └──────────────────────┘ │
│                                            │ ┌──────────────────────┐ │
│                                            │ │ « Premier point »    │ │
│                                            │ │ À détailler.       🗑 │ │
│                                            │ └──────────────────────┘ │
└────────────────────────────────────────────┴──────────────────────────┘
```

## 3. Hors périmètre de la première version

- **Claude et le serveur MCP** : aucun outil pour lire, ajouter, modifier ou supprimer une annotation (à reprendre si le coût s'avère faible). Les outils existants voient le texte brut de la note, marques comprises.
- Annoter plusieurs blocs, des annotations qui se chevauchent, des réponses, des auteurs, des dates, des couleurs, « résoudre » une annotation, annoter un cahier de recherche, une carte mentale, un canvas ou un CRM.

## 4. Textes

Les textes de l'interface (« Annoter », « Annoter la sélection », « Supprimer l'annotation », « Annotations », l'invite du panneau, les raisons de « Annoter » grisé, « Dans une annotation ») sont à écrire dans les six catalogues (`locales/`), jamais en dur.

## 5. Vérifié

À écrire avec le plan de test.
