# 0194 — Claude connaît les capacités des artifacts

- **Date** : 2026-12-29
- **Statut** : acceptée. Complète les fiches 0032 (autorisations de Claude) et 0193 (artifacts).

## Contexte

La page d'un artifact peut avoir des capacités : commentaires partagés, données communes aux visiteurs, fichiers déposés. Claude les déclare en publiant, mais leur mode d'emploi est dans une compétence de Claude Code, `artifact-capabilities`. La colonne fermait toutes les compétences (`--disable-slash-commands`) : Claude répondait qu'il ne pouvait pas ajouter de commentaires partagés.

## Décision

- **L'outil `Skill` est offert**, et la seule compétence `artifact-capabilities` permise d'office (`Skill(artifact-capabilities)`).
- **`--disable-slash-commands` n'est plus passé** : il retire l'outil `Skill` même quand `--tools` le nomme. Ce qu'il fermait d'autre reste fermé :
  - un crochet, à chaque tour, refuse toute autre compétence : la permission seule ne suffit pas, Claude Code en charge certaines sans rien demander ;
  - un message qui commence par `/` est donné à Claude Code avec une espace en tête : il le lit comme un message, pas comme une commande.
- **Les fichiers de cette compétence sont lisibles à chaque message** (révision du 30/12) : `Read(//private/tmp/claude-*/bundled-skills/*/*/artifact-capabilities/**)` est permis d'office. Claude Code les pose hors de l'espace de travail et ne les ouvre que pendant le tour qui charge la compétence ; la colonne relance `claude` à chaque message, et la lecture était refusée dès le suivant. Rien d'autre ne s'ouvre hors de l'espace de travail.
- **`ArtifactComments` et `ArtifactData` restent cachés** : la page a des commentaires et des données partagés, mais Claude ne les lit pas et ne les remplit pas depuis la colonne.

## Mesuré le 29/12/2026 (Claude Code 2.1.311, ce Mac)

- Avec `--disable-slash-commands` et `Skill` dans `--tools` : l'outil n'est pas offert. Sans l'option : il l'est, et la compétence se charge.
- Sans le crochet, `dataviz`, `simplify`, `run` et `artifact-diagramming` se chargent sans autorisation. Avec lui, `dataviz`, `simplify` et `run` sont refusées, `artifact-capabilities` passe.
- `/context` lance la commande ; ` /context` est lu comme un message.
- Une compétence posée dans le `.claude/skills` de l'espace de travail reste inconnue (`--setting-sources ""`).
- Les fichiers de la compétence (`db.d.ts`, `comments.d.ts`), hors de l'espace de travail, sont lus sans refus pendant le tour qui charge la compétence.

## Mesuré le 30/12/2026 (Claude Code 2.1.311, ce Mac)

- La compétence chargée dans un message, `db.d.ts` lu dans le suivant (`--resume`) : refusé sans la règle de lecture, lu avec elle.
- Avec la règle, un fichier voisin hors de la compétence reste refusé, par son chemin direct comme par des `..` partis du dossier de la compétence.
