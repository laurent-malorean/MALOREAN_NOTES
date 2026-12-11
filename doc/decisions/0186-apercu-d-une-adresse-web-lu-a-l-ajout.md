# 0186 — L'aperçu d'une adresse web est lu une fois, à l'ajout, dans des bornes courtes

- **Date** : 2026-12-11
- **Statut** : acceptée (décision de l'agent chargé de l'aperçu des adresses web, dans le cadre de la spécification validée `doc/specs/inbox.md` § 7)
- **Format** : `doc/format/inbox.md` § 3.2.

## Contexte

Une adresse web jetée dans l'Inbox montre l'image, le titre, le début et le nom du site de sa page. La spécification veut que la page soit lue **une seule fois, à l'ajout**, et que l'aperçu ne dépende plus du site ensuite ; un site qui bloque ou un réseau absent laisse l'adresse seule, sans message d'erreur. L'ajout vient de l'écran (coller une adresse) et de l'outil des IA `add_to_inbox` : la même règle doit servir les deux. L'application n'avait jusque-là qu'un accès à Internet, le téléchargement des modèles de sens (`reqwest` bloquant, déjà dans les dépendances).

## Décision

- **Un port, un adaptateur** : l'application déclare `WebPages` (lire une page, lire une image ; un échec ne rend rien, jamais une erreur) ; l'infrastructure le fait par HTTP(S) avec `reqwest` (`HttpWebPages`), **sans nouvelle dépendance**. Une session sans lui (`NoWebPages` : tests, essai) garde l'adresse seule.
- **Une seule règle, au cas d'usage `AddToInbox`** : seule une adresse **collée** (écran) ou donnée en `text` (outil des IA) est lue ; un texte écrit dans le champ « Écrire » ne l'est jamais. Ce qu'on tire du HTML est une règle pure du domaine (`domain::inbox::read_page`) : titre (Open Graph, Twitter, puis `<title>`), résumé (Open Graph, Twitter, `description`, puis le début des paragraphes de `<article>`, de `<main>` ou de la page), nom du site (Open Graph, `application-name`, puis le nom de la machine sans `www.`), image (Open Graph, Twitter, rendue absolue). Chaque texte est mis sur une ligne, ses entités remplacées, coupé à 200 (titre), 300 (résumé : environ trois lignes de la carte) et 80 caractères (site).
- **Bornes de la lecture** (`WEB_BOUNDS`) : 5 secondes pour une lecture entière (connexion, redirections, réception), une page de 2 Mo et une image de 5 Mo au plus, 5 redirections au plus. Une page doit être du HTML (`text/html`, `application/xhtml+xml`), une image une image ; la copie n'est gardée que pour PNG, JPEG, GIF et WebP (pas de SVG, qui peut porter un script), sous le nom `apercu.<ext>`, dans les pièces jointes de l'élément.
- **Vie privée** : aucun cookie gardé ni envoyé (le client n'a pas de magasin de cookies), aucun identifiant ; le site reçoit l'adresse demandée, l'adresse IP du Mac et un nom d'agent générique (`MALOREAN-Notes`). Rien de la page ni de l'adresse ne va au journal technique : seule la cause d'un échec y est écrite. **Jamais le Mac lui-même ni le réseau local** (`localhost`, `.local`, `.internal`, un nom sans point, une adresse IP de boucle, privée, de lien local ou non précisée, en IPv4 comme en IPv6), ni avant ni après une redirection : une IA qui ajoute une adresse ne fait pas lire à l'application une page qui n'est pas publique, pour la retrouver ensuite dans l'en-tête de l'élément. Le nom n'est pas résolu avant la lecture : un nom public qui pointe vers le réseau local n'est pas arrêté (limite assumée).
- **Moment de la lecture** : l'ajout attend la lecture (5 secondes au plus pour la page, autant pour l'image), **hors du fil de l'interface** (les commandes de Rust tournent en arrière-plan). L'élément est écrit une seule fois, complet ; l'écran le montre à la réponse, comme tout ajout. C'est le plus simple qui respecte la règle des réponses tardives : un écran fermé ou un autre espace de travail ouvert entre-temps ignore la réponse (l'élément est dans l'Inbox), et aucune seconde écriture ne court après un élément qu'on aurait déjà coupé, collé ou supprimé. Une copie de l'image qui ne s'écrit pas laisse l'élément avec son titre et son résumé ; la carte montre alors l'icône de la sorte.

## Conséquences

- L'écran et les IA ajoutent une adresse par le même cas d'usage : même lecture, mêmes bornes, mêmes refus.
- Coller une adresse peut prendre jusqu'à une dizaine de secondes avant que l'élément paraisse, sur un site lent ; l'écran ne fige pas.
- Les tests ne touchent jamais le réseau : le cas d'usage se joue avec un faux Internet en mémoire (`FakeWebPages`), l'adaptateur avec un faux serveur local (permis seulement par sa construction de test).
