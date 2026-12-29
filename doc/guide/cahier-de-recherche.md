# Le cahier de recherche

Le cahier de recherche est un carnet où l'on ajoute des observations datées, comme dans un cahier de laboratoire : une entrée, puis une autre en dessous, jamais l'inverse. Utilisez-le pour suivre une expérience, tenir le journal d'un chantier, noter l'avancement d'un projet ou consigner des essais, partout où l'ordre et la date comptent.

Sa règle est simple : **on n'écrit que tout en bas, et on ne modifie jamais ce qui est déjà écrit.** Une erreur se corrige par une nouvelle entrée, ce qui garde une trace honnête de ce que vous avez constaté et quand.

![Un cahier de recherche : le badge en haut, un intertitre par jour, le numéro et l'heure de chaque entrée, la zone de saisie collée en bas](captures/cahier-de-recherche/cahier.png)

## Pour commencer

1. Dans la liste des notes, cliquez sur « + Nouveau », puis sur « Cahier de recherche ». Vous pouvez aussi faire un clic droit sur un dossier et choisir « Nouveau cahier de recherche ».
2. Donnez-lui un titre (« Titre du nouveau cahier de recherche »), puis cliquez sur « Créer ».
3. Le cahier s'ouvre, vide. En bas de la page, une zone vous attend : « Écrire une entrée… (⌘↩ pour ajouter) ».
4. Tapez votre observation. Vous pouvez écrire sur plusieurs lignes : la zone montre 5 lignes et grandit avec votre texte, jusqu'à 8 lignes. Pour l'agrandir davantage, tirez vers le haut la ligne qui la sépare du cahier ; un double-clic sur cette ligne lui rend sa hauteur d'origine.
5. Cliquez sur « Ajouter l'entrée », ou tapez ⌘↩ (la touche ⌘ et la touche Entrée ensemble).
6. L'entrée apparaît en bas du cahier, à la date et à l'heure de maintenant. La zone se vide, prête pour la suivante.

![Le nom du nouveau cahier de recherche](captures/cahier-de-recherche/creation.png)

![Une entrée de deux lignes en cours d'écriture, au-dessus du bouton « Ajouter l'entrée »](captures/cahier-de-recherche/saisie.png)

## Lire son cahier

- **Un badge en haut** indique le type et le nombre d'entrées : « Cahier de recherche · 4 entrées · lecture seule ».
- **Un intertitre par jour** sépare les entrées : « LUNDI 9 NOVEMBRE ». L'année n'est ajoutée que si ce n'est pas l'année en cours. Plusieurs entrées du même jour partagent un seul intertitre.
- **L'heure de chaque entrée** est écrite en gris, à gauche de son texte.
- **Une barre verticale** longe chaque entrée, de sa première à sa dernière ligne, pour la distinguer de la suivante.
- **Un numéro** (« 0001 », « 0002 »…) est posé dans la marge, en face de chaque entrée. C'est la place de l'entrée dans le cahier. Il ne change jamais.
- **La zone de saisie reste collée en bas de la fenêtre**, où que vous lisiez dans le cahier. Au-dessus d'elle, une ligne dit où sera rangée votre entrée : « AUJOURD'HUI · MARDI 1ER DÉCEMBRE ».

## Citer une entrée depuis une autre note

Chaque numéro est un bouton qui copie une référence à l'entrée.

1. Dans le cahier, cliquez sur le numéro de l'entrée (par exemple « 0003 »). Le message « Référence copiée » s'affiche.
2. Dans une autre note, collez (⌘V). Il apparaît un lien, par exemple « Suivi du levain#0003 ».
3. Un clic sur ce lien ouvre le cahier, fait défiler jusqu'à l'entrée et la met brièvement en évidence.

![Une note qui cite l'entrée 0003 du cahier « Suivi du levain »](captures/cahier-de-recherche/lien.png)

Si le numéro n'existe pas, le cahier s'ouvre sans défiler et un message le dit : « Entrée 0007 introuvable dans ce cahier ».

## Dicter une entrée

Le bouton micro de la zone de saisie dicte dans la zone : vous parlez, le texte s'écrit. La dictée n'ajoute jamais l'entrée toute seule : relisez, puis cliquez sur « Ajouter l'entrée ». Les réglages de la dictée sont décrits dans [reglages.md](reglages.md).

## Raccourcis utiles

- ⌘↩ (dans la zone de saisie) : ajouter l'entrée.
- ⌘Y : historique des versions du cahier.

## Ce qu'il faut savoir

- **Le texte du cahier est en lecture seule.** Cliquer dans les entrées ou dans les titres ne permet pas de les changer. C'est voulu : il n'existe ni bouton « Corriger » ni commande pour modifier une entrée. Une erreur se rectifie par une nouvelle entrée.
- **On n'ajoute une entrée que depuis la page du cahier.** Il n'y a pas de commande « Ajouter au cahier » ailleurs dans l'application.
- **L'application range seule les entrées** sous le bon jour : elle crée l'intertitre du jour au besoin, daté du moment où vous cliquez sur « Ajouter l'entrée ».
- **Les étiquettes restent modifiables.** Le champ « + étiquette », sous l'onglet du cahier, fonctionne comme sur une note (voir [notes.md](notes.md)).
- **Chaque entrée se retrouve par la recherche**, seule, avec la mention « Entrée · titre du cahier ». Un clic ouvre le cahier sur cette entrée.
- Comme toute note, le cahier se renomme, se range dans un dossier, s'ajoute aux favoris (l'étoile en haut à droite), garde un historique des versions et se met à la corbeille.
- Une IA branchée à l'application peut ajouter une entrée à un cahier, et rien d'autre : elle ne peut pas modifier celles qui existent. Voir [ia.md](ia.md).

Pour aller plus loin : le format de fichier d'un cahier de recherche est décrit dans [doc/format/cahier-de-recherche.md](../format/cahier-de-recherche.md).
