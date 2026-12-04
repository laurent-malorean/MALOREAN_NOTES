# Application pour Mac Intel et macOS 13

Spécification fonctionnelle rédigée le 28/11, **validée par l'utilisateur le 28/11**. Ce document se lit seul.

> **Note du 04/12/2026** : la fabrication des `.dmg` et les Releases GitHub ont été supprimées (fiche 0083). Les passages sur les deux téléchargements et sur la Release ne sont plus en vigueur ; le macOS 13 minimum et le contrôle de la construction restent.

## 1. Idée

Aujourd'hui, l'application ne se télécharge que pour les Mac à puce Apple. Un Mac Intel plus ancien, comme le MacBook de 12 pouces sorti entre 2015 et 2017 (ni Air ni Pro), s'arrête à macOS 13 et ne peut pas l'installer. L'objectif : une version de l'application qui s'installe et fonctionne sur ce Mac, avec toutes les parties que ce Mac sait offrir, et des parties clairement indisponibles pour les autres.

## 2. Vocabulaire

- **Version pour Mac Intel** : l'application construite pour les Mac à processeur Intel.
- **Version pour Mac Apple Silicon** : l'application construite pour les Mac à puce Apple (celle d'aujourd'hui).
- **macOS minimum** : la plus ancienne version de macOS sur laquelle l'application s'installe. Elle passe à macOS 13 (Ventura) pour les deux versions.
- **Partie indisponible** : une partie de l'application que le Mac ne peut pas offrir (macOS trop ancien, puce non compatible, réglage désactivé). Elle est grisée et dit pourquoi.

Ces mots entrent dans `doc/ontology.md` avant le code.

## 3. Ce que l'utilisateur voit

- Chaque version publiée (Release GitHub) propose **deux téléchargements** :
  - `MALOREAN-Notes-<numéro>-aarch64.dmg` : Mac avec puce Apple ;
  - `MALOREAN-Notes-<numéro>-x86_64.dmg` : Mac avec processeur Intel.
- L'application a le même nom, la même icône et le même identifiant dans les deux : `MALOREAN Notes.app`. Seul le fichier à télécharger change.
- Comment choisir : menu Pomme, « À propos de ce Mac » : « Puce Apple M… » donne le fichier `aarch64`, « Processeur Intel » donne le fichier `x86_64`. La description de la Release le dit.
- Sur un macOS plus ancien que macOS 13, le Mac refuse d'ouvrir l'application avec son propre message.
- Application non signée par Apple, comme aujourd'hui : au premier lancement, clic droit sur l'application puis « Ouvrir ».

## 4. Ce qui marche sur un Mac Intel sous macOS 13

Tout ce qui ne dépend que de l'application elle-même :

- notes, cahiers de recherche, cartes mentales, canvas, CRM, agenda 12, favoris, historique, corbeille, recherche par les mots ;
- recherche par le sens (modèle local) : elle marche sur tout Mac, mais sa vitesse sur processeur Intel ancien et sa mémoire sont à mesurer (§ 7) ;
- serveur d'outils pour les IA (MCP) et colonne Claude Code : la colonne demande que Claude Code soit installé et connecté ; sa compatibilité avec macOS 13 est à vérifier sur le MacBook (§ 7).

## 5. Parties indisponibles

- **Aide à l'écriture** (Apple Intelligence) : demande macOS 26 et une puce Apple. Sur ce Mac, les trois actions (corriger, reformuler, résumer) sont grisées dans la barre des menus et dans le menu de la sélection, avec la raison : « Apple Intelligence demande macOS 26 ou plus récent ».
- **Saisie vocale** : demande macOS 26. Le micro est grisé, bulle d'aide « Saisie vocale : macOS 26 minimum ».
- Règle générale : une partie que le Mac ne peut pas offrir reste **visible mais grisée, avec sa raison** ; elle n'est jamais cachée et ne fait jamais planter l'application. Ces deux états existent déjà ; la règle vaut pour toute partie future qui dépend d'une version de macOS ou d'une puce.
- Il n'y a pas d'interrupteur à la main pour activer ou couper ces parties : l'état « indisponible » vient du Mac, pas d'un choix de l'utilisateur.

## 6. Ce qui ne change pas

- Le format des fichiers, les espaces de travail et les notes sont les mêmes sur les deux versions : un espace de travail se copie d'un Mac à l'autre sans rien convertir.
- L'index de recherche se recalcule sur chaque Mac.
- Les numéros de version sont les mêmes pour les deux fichiers d'une même Release.

## 7. Contrôles avant de dire « ça marche sur Intel »

À jouer à la main sur le MacBook, avec une version construite par la Release d'essai (la CI de GitHub ne joue pas les tests sur Intel) :

- l'application s'installe et s'ouvre (clic droit, « Ouvrir ») ;
- l'interface s'affiche entièrement (aucun élément cassé : le moteur web de macOS 13 est plus ancien que celui des Mac récents) ;
- créer, écrire, enregistrer et rouvrir une note ; créer un cahier de recherche, une carte mentale, un canvas, un CRM ;
- recherche par le sens : télécharger le modèle, indexer un espace de travail, relever **le temps** et **la mémoire utilisée** ; les seuils acceptables se fixent après cette mesure ;
- aide à l'écriture et saisie vocale : grisées avec la bonne raison, sans plantage ;
- colonne Claude Code : s'ouvre si Claude Code est installé.

Un point qui échoue devient un bug dans `todo.md`.

## 8. Hors périmètre

- Signature et notarisation Apple (inchangées : « De côté »).
- Un fichier unique pour les deux processeurs (binaire universel) : deux fichiers, voir la fiche 0115.
- Un macOS plus ancien que macOS 13.
- Un remplaçant pour l'aide à l'écriture ou la saisie vocale sur les Mac qui ne les ont pas.
- Tests automatiques sur un vrai Mac Intel.

## 9. Décidé : pas de panneau « Ce Mac »

Pas de panneau dans les Réglages qui listerait chaque partie et son état : les parties grisées disent déjà leur raison là où on les cherche.
