# 0193 — Claude publie des artifacts depuis sa colonne

- **Date** : 2026-12-29
- **Statut** : acceptée. Complète les fiches 0032 (autorisations de Claude) et 0105.

## Contexte

L'utilisateur veut l'outil des artifacts de Claude Code dans la colonne Claude Code, comme dans VS Code. La colonne ne donne à Claude qu'une liste fermée d'outils, où il n'était pas. Le nommer ne suffit pas : Claude Code l'éteint par défaut quand il est lancé avec `-p`, ce que dit sa documentation (<https://code.claude.com/docs/en/artifacts>).

## Décision

- **`Artifact` est offert et permis d'office** (`--tools`, `--allowed-tools`), et allumé par la variable `CLAUDE_CODE_ARTIFACT=1`, posée pour un tour seulement.
- **`ArtifactComments` et `ArtifactData`**, que Claude Code ajoute de lui-même à côté, sont cachés (`--disallowed-tools`) : seule la publication est ouverte.
- **Un crochet, à chaque tour** (`artifact_guard`), même quand le garde-fou du web est levé, lit l'action demandée :
  - supprimer est toujours refusé : c'est définitif, et l'outil est permis d'office ;
  - lire ou lister compte comme une lecture du web (l'artifact peut venir d'un autre) ;
  - le reste, dont publier, est retenu une fois le web lu, comme une modification de note.
- **Les liens web d'une réponse s'ouvrent dans le navigateur** (colonnes Claude Code et Codex) : un clic n'y faisait rien, le lien d'un artifact n'aurait servi à rien. Une autre cible (fichier, `javascript:`) n'ouvre rien.

## Limite connue

`CLAUDE_CODE_ARTIFACT` n'est pas dans la documentation de Claude Code : elle a été lue dans le programme installé. Si une version cesse de la connaître, Claude n'a plus l'outil et le reste de la colonne ne change pas.

Les conditions de Claude Code valent aussi : compte claude.ai avec abonnement, artifacts permis par l'organisation.

## Mesuré le 29/12/2026 (Claude Code 2.1.311, ce Mac)

- `--tools …,Artifact` sans la variable : l'outil n'est pas offert ; `enableArtifact` passé par `--settings` ne l'allume pas ; avec la variable, il l'est.
- Une page publiée : privée, lien rendu ; son brouillon est écrit dans le dossier temporaire de Claude Code, rien dans l'espace de travail.
- Avec le crochet : la suppression demandée est refusée, la lecture passe, la publication qui la suit est retenue.
