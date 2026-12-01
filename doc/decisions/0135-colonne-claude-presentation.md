# 0135 — Présentation de la colonne Claude Code : compte dans un menu, titre pleine largeur, saisie en un cadre

- **Date** : 2026-11-30
- **Statut** : acceptée
- **Fiche reprise** : `0032-colonne-claude-code.md` (sections « Compte Claude », « Barre de saisie », « Onglets de conversation »). Reprend le chantier 4 (« Colonne Claude ») du rapport d'audit de l'interface.

## Contexte

L'audit relève quatre défauts de la colonne Claude Code : le titre de la conversation est tronqué (« Nouvelle conversati… ») alors que la colonne est large ; l'adresse e-mail du compte s'affiche en permanence en tête de colonne ; les pastilles sous la saisie sont petites et peu claires (« 0 agent » n'apporte rien quand il vaut zéro, une note jointe n'est qu'un titre suivi d'une croix, « + » ne dit rien) ; le bouton d'envoi est un petit rond isolé, loin de la zone du message.

## Décision

- **Titre pleine largeur.** Un onglet de conversation garde au moins la largeur `--claude-tab-width` et s'étire pour remplir la barre : seul, son titre a toute la colonne ; à plusieurs, ils se partagent la place, et au-delà de ce que la colonne peut tenir la barre défile comme avant (flèches, pavé tactile). Le titre ne se tronque (« … ») que s'il est vraiment plus long que sa place.
- **Le compte dans un menu.** Le nom de la colonne, « Claude Code », en tête, devient un bouton à petit chevron : un clic ouvre le **menu du compte** sous l'en-tête, un second clic, un clic ailleurs ou Échap le ferme (Échap rend le focus au bouton). Le menu contient ce que contenait l'ancien bloc repliable, sans rien de plus : « Compte Claude · adresse · organisation » (ou « non connecté », « vérification… »), « Changer de compte » et « Se déconnecter » (ou « Se connecter »), la progression d'une connexion, l'adresse de connexion et « Copier le lien », « Annuler la connexion », le rappel que le compte vaut pour tout le Mac. Il s'ouvre de lui-même pendant une connexion ou une déconnexion et à leur fin, pour que la progression et l'issue se voient (comme l'ancien bloc qui se dépliait). L'adresse e-mail n'est plus montrée tant qu'on n'ouvre pas le menu ; elle reste gardée seulement à l'écran (fiche 0032).
- **Pastilles lisibles.** Une note jointe se lit « Note jointe : Levures » (croix inchangée, nom accessible « Retirer « Levures » du message » inchangé). « + » se lit « + Joindre une note ». La pastille des sous-agents n'apparaît que pendant qu'au moins un sous-agent travaille (« ● 1 agent ») et disparaît à zéro ; la carte des agents en tête de colonne, elle, reste là dès qu'un sous-agent a été lancé, et se déplie d'un clic. Les autres pastilles (modèle et effort, durée, limite, contexte) ne changent pas.
- **Saisie en un seul cadre.** Le texte du message, les pastilles et le bouton d'envoi sont dans un même cadre arrondi, qui prend la couleur d'accent quand on écrit. Le bouton d'envoi (devenu carré d'arrêt pendant la réponse) est en bas à droite, dans le cadre, à la hauteur de la dernière rangée de pastilles. Même ordre de tabulation qu'avant : menu du compte, nouvelle conversation, masquer, onglets, message, pastilles, envoyer.
- **Inchangés** : l'envoi et l'arrêt, Entrée et Maj+Entrée, le focus dans la zone du message à l'ouverture, les conversations multiples, les serveurs MCP cochés, l'état « Claude Code indisponible » (et son message qui renvoie à « Se connecter », désormais dans le menu du compte), tous les noms accessibles existants.

## Écarté

- Un bouton d'historique des conversations (la maquette en montrait un) : ce serait une autre fonction ; seuls les onglets et « Nouvelle conversation » existent.
- Renommer la colonne « Claude » (la maquette l'écrit ainsi) : le nom de l'ontologie reste « Claude Code ».
- Ouvrir le menu du compte de lui-même quand Claude Code n'est pas connecté : le message d'indisponibilité dit déjà de cliquer sur « Se connecter » ; à décider par l'utilisateur après essai.

## Conséquences

- Textes : deux clés nouvelles, `claude-note-jointe-etiquette` (« Note jointe : ») et `claude-compte-menu-aide` (bulle d'aide du nom de la colonne), en six langues ; « + Joindre une note » reprend la clé existante `claude-joindre-note` ; aucune clé n'est devenue inutile.
- Les captures de la documentation qui montrent la colonne Claude Code (si elles existent) sont à refaire.
- À vérifier à la main : titre pleine largeur avec un onglet, puis avec plusieurs ; menu du compte (ouvrir, fermer au clic ailleurs et à Échap, changer de compte, se déconnecter) ; note jointe, « + Joindre une note », pastille des agents qui apparaît seulement quand un sous-agent travaille ; bouton d'envoi dans le cadre, carré d'arrêt pendant une réponse ; Entrée et Maj+Entrée.

## Contrôles

Tests d'écran de la colonne, du menu du compte et de la barre de saisie ; parcours Playwright (`claude-account`, `claude-input-bar`, `claude-tabs`, `claude-column-width`) ; essai de l'application réelle si ses scénarios touchent la colonne ; contrôle du catalogue de textes (six langues, aucun texte en dur de plus).
