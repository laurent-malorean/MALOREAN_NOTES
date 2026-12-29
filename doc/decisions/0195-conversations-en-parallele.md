# 0195 — Plusieurs conversations répondent en même temps, chacune avec son brouillon

- **Date** : 2026-12-29
- **Statut** : acceptée. Remplace « Un seul tour à la fois » des fiches 0032 (onglets de conversation) et 0176, et « un seul programme en cours à la fois » de la fiche 0190.

## Contexte

Pendant que Claude répondait dans un onglet de conversation, les autres refusaient d'envoyer : l'utilisateur ne pouvait pas lancer un second travail. De plus, la zone du message était commune à tous les onglets : un texte écrit dans l'un apparaissait dans les autres.

## Décision

- **Un tour par onglet de conversation**, sans limite sur leur nombre, pour Claude Code comme pour Codex. Un onglet qui répond n'envoie rien de plus avant la fin de sa réponse.
- **Chaque tour a un numéro** (`TurnId`), donné par l'interface à l'envoi. Rust le rend avec chaque événement (`TurnEventItem`), et `stop_claude` et `stop_codex` le reçoivent : une réponse va à son onglet, « Arrêter » ne vise que l'onglet montré. Le numéro est tiré de l'heure : une page rechargée ne reprend pas celui d'un tour encore en cours.
- **Un programme par tour** (`AssistantProgram`). Attendre la fin de l'un ne retient pas les autres.
- **Une connexion ou une déconnexion reste seule** : refusée pendant un tour, et aucun tour ne commence pendant elle.
- **Chaque tour a sa clé des outils de l'application et son garde-fou du web** : une page lue dans une conversation ne retient pas les modifications d'une autre.
- **Le brouillon appartient à l'onglet** (`ConversationTab.draft`) : gardé quand un autre onglet ou un autre espace de travail est montré, jeté quand l'onglet est fermé, perdu au relancement comme les conversations. Changer de compte oublie les conversations, pas le message en cours d'écriture. Les notes jointes et les réglages du tour restent communs.
- **Une conversation inchangée n'est pas redessinée** : la réponse d'un autre onglet ne ramène pas en bas celle qu'on lit.

## Conséquences

- Deux conversations peuvent modifier la même note en même temps. L'historique des versions garde les états précédents (fiche 0030) ; rien ne les coordonne.
- La limite d'utilisation de l'abonnement est commune : plusieurs réponses à la fois l'atteignent plus vite.
