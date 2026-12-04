# 0168 — Dérive du projet : une mesure reproductible, un avertissement, jamais un refus

- **Date** : 2026-12-04
- **Statut** : acceptée
- **Voir** : `doc/developpement/derive.md` (chiffres, mode d'emploi), fiche 0155 (banc de performance, même principe de référence versionnée), fiche 0049 (la mutation n'est pas une barrière).

## Contexte

Le projet grossit vite (lignes, fichiers, outils MCP, commandes, exceptions aux règles) et aucun chiffre ne dit si cette croissance est voulue. Le script de statistiques personnel (`tmp/stats.py`) lit des fichiers hors dépôt pour mesurer le temps des agents : il n'est ni reproductible ni versionné.

## Décisions

1. **Une mesure qui ne lit que le dépôt** (`scripts/mesure-derive.sh`, logique dans `scripts/lib/mesure-derive.mjs`) : mêmes fichiers, mêmes octets. Les chiffres viennent du code : les outils MCP sont les variantes de `AppTool`, les commandes les entrées de `generate_handler!` ; les exceptions sont le total de `controle-exceptions.mjs --inventaire` (la logique de reconnaissance n'est pas recopiée). Lignes comptées comme les compte le contrôle de longueur ; test ou production se décide par le chemin, et pour le Rust aussi par les modules de tests écrits dans le fichier.
2. **Une référence versionnée** (`doc/developpement/derive-reference.json`), réécrite seulement par `--ecrire-reference`, sur demande de l'utilisateur : un script ne la met jamais à jour seul, sinon la dérive s'effacerait d'elle-même.
3. **Un avertissement, pas un contrôle** : une ligne par indicateur en hausse de plus de 15 % (strictement), code de sortie 0 quel que soit l'écart, référence absente ou illisible dite en une ligne. Lancé en fin de fonction et dans le résumé de la mutation de nuit, absent de la barrière de commit (la barrière reste rapide et ne refuse que ce qui est faux, pas ce qui grossit). Choisi plutôt qu'un seuil bloquant parce qu'une croissance voulue (une nouvelle fonction) ne doit pas faire échouer la CI et qu'un seuil sans décision humaine finit contourné.
4. **Preuves** : `scripts/test-mesure-derive.sh`, sur un dépôt factice, avec accord avec le vrai dépôt (nombre d'outils et de commandes).

## Conséquences

- Une nouvelle référence se commite avec la fonction qui l'explique, et `doc/developpement/derive.md` reprend ses chiffres.
- Un indicateur de plus (autre famille de fichiers, autre compte) s'ajoute à `scripts/lib/mesure-derive.mjs`, à `derive.md` et à son test, et à la référence.
