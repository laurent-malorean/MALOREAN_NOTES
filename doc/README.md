# Documentation de MALOREAN Notes

## À la racine

- [`produit.md`](produit.md) : vision, principes et périmètre de l'application.
- [`ontology.md`](ontology.md) : le vocabulaire, un seul mot par notion, employé partout (écrans, documents, code, tests).

## Hors de `doc/`

- [`../locales/`](../locales/) : le catalogue de textes de l'application, un seul pour tout le produit : `locales/<langue>/<module>.ftl` (format Fluent), `fr` d'abord ; décisions : [`decisions/0110-catalogue-de-textes.md`](decisions/0110-catalogue-de-textes.md), spécification : [`specs/multilingue.md`](specs/multilingue.md).

## Dossiers

- [`guide/`](guide/README.md) : **pour utiliser l'application** : le guide de l'utilisateur, écrit pour quelqu'un qui découvre le produit (démarrer, ranger et retrouver, les notes, la carte mentale, le cahier de recherche, le canvas, le CRM, les IA, les Réglages), avec des captures d'écran de l'application.
- [`specs/`](specs/) : les spécifications fonctionnelles validées, une par fonction : ce que voit et fait l'utilisateur. **Destinées à l'équipe de développement** (elles décrivent le comportement attendu, avec le détail des cas et des règles) ; pour utiliser l'application, voir le guide.
- [`format/`](format/) : les formats de fichier, seule description de ce que l'application lit et écrit sur le disque :
  - [`espace-de-travail.md`](format/espace-de-travail.md) : l'organisation d'un espace de travail (dossiers, pièces jointes, corbeille, historique des versions, noms de fichier) ;
  - [`note.md`](format/note.md) : la note Markdown, son en-tête, ses liens, la note du jour et les modèles ;
  - [`cahier-de-recherche.md`](format/cahier-de-recherche.md) : le cahier de recherche et ses entrées datées ;
  - [`carte-mentale.md`](format/carte-mentale.md) : la carte mentale, une liste à puces ;
  - [`canvas.md`](format/canvas.md) : le canvas, au format ouvert JSON Canvas ;
  - [`crm.md`](format/crm.md) : le CRM et ses fiches (entreprises, personnes, projets, actions) ;
  - [`agenda-12.md`](format/agenda-12.md) : l'agenda 12, ses événements et leurs archives ;
  - [`reporting.md`](format/reporting.md) : le reporting de la semaine, son dossier par année et le nom de son fichier ;
  - [`in-out.md`](format/in-out.md) : l'IN/OUT, son dossier et le fichier d'un IN ou d'un OUT ;
  - [`inbox.md`](format/inbox.md) : l'Inbox, son dossier et le fichier d'un élément (texte, adresse web, image, PDF).
- [`mcp/`](mcp/) : les outils du serveur MCP offerts aux IA (la liste complète, puis une page par partie : paramètres, réponses, erreurs, exemples).
- [`decisions/`](decisions/) : les fiches des décisions d'architecture, numérotées ; la dernière, [`0187`](decisions/0187-couper-coller-un-element-de-l-inbox.md) : couper un élément de l'Inbox pose un témoin dans le presse-papiers du Mac, l'élément reste coupé tant que ce témoin y est, et Rust seul décide où il se colle (précédente : [`0186`](decisions/0186-apercu-d-une-adresse-web-lu-a-l-ajout.md) : l'aperçu d'une adresse web de l'Inbox est lu une fois, à l'ajout, dans des bornes courtes, sans cookies, jamais sur le réseau local ; avant : [`0185`](decisions/0185-element-de-l-inbox-une-note.md) : un élément de l'Inbox est une note, une image ou un PDF sa pièce jointe, son moment d'ajout dans l'en-tête ; avant : [`0184`](decisions/0184-nuits-de-mutation-macos.md) : la mutation de nuit joue sur macOS seulement ce qui dépend de macOS (l'api passe sur Linux, complément du 10/12), tout chaque nuit, pour qu'aucun travail ne soit abandonné faute de machine macOS (précédente : [`0183`](decisions/0183-relecture-de-la-note-sans-perte.md), une relecture de la note ouverte ne remplace que ce qui diffère et une lecture dépassée par un enregistrement est refaite, rien de ce qu'on annote n'est perdu ; avant : [`0182`](decisions/0182-borne-memoire-des-tests-de-la-mutation.md), chaque programme de test de la mutation est arrêté seul au-delà de 1,5 Go, une erreur qui boucle en remplissant une liste ne fait plus mourir la machine de GitHub ; avant : [`0181`](decisions/0181-essai-page-gardee-vue.md), l'application d'essai garde sa page vue de WebKit, même hors de l'écran visible ; avant : [`0180`](decisions/0180-compilation-depuis-zero.md), la compilation depuis zéro, chaque semaine sur GitHub, et la barrière qui joue tout sans modification ; avant : [`0177`](decisions/0177-ports-des-tests-choisis-au-lancement.md), aucun port réseau fixe pour les serveurs de test, plusieurs dossiers de travail testent en même temps ; avant : [`0176`](decisions/0176-colonne-codex.md), la colonne Codex à côté de la colonne Claude Code ; avant : [`0175`](decisions/0175-regression-visuelle.md), la régression visuelle, vingt-deux photos de référence comparées à chaque fin de fonction ; avant : [`0174`](decisions/0174-extension-markdown-reconnue-sans-casse-et-normalisee.md), l'extension Markdown se reconnaît sans tenir compte de la casse et se remet en `.md` ; avant : [`0173`](decisions/0173-pieces-jointes-comparees-comme-les-notes.md), les pièces jointes se comparent comme les notes ; avant : [`0172`](decisions/0172-dossiers-compares-sans-la-casse.md), les dossiers se comparent sans tenir compte de la casse ; avant : [`0171`](decisions/0171-creer-les-dossiers-d-un-chemin-par-une-seule-regle.md), les dossiers qui manquent sur un chemin se créent par une seule règle ; avant : [`0170`](decisions/0170-index-efface-sur-dommage-prouve.md), un index qui ne s'ouvre pas n'est effacé que sur dommage prouvé))).
- [`developpement/`](developpement/) : pour travailler sur le code :
  - [`architecture.md`](developpement/architecture.md) et son schéma [`architecture.svg`](developpement/architecture.svg) : couches, organisation du projet, parcours d'une action, liste des fiches de décision ;
  - [`code.md`](developpement/code.md) : les règles de qualité et leurs contrôles (TDD, couverture, mutation, temps de la CI) ;
  - [`ajouter-une-action.md`](developpement/ajouter-une-action.md) : ajouter une action de bout en bout (chaîne d'une action réelle jusqu'à son outil MCP), nombres écrits en dur, fichiers au plafond, où mettre les tests, ce que le code apprend ;
  - [`reprise-a-froid-2026-12-04.md`](developpement/reprise-a-froid-2026-12-04.md) : le journal des manques de la documentation trouvés par un développeur qui découvrait le projet, et l'endroit où chacun est traité ;
  - [`design-system.md`](developpement/design-system.md) : le design system de l'interface (fiche 0164) : variables du thème, composants, relevé des valeurs encore en dur ;
  - [`performance.md`](developpement/performance.md) : le banc de mesure de performance (comment le lancer, ce qu'il mesure) et les chiffres mesurés de référence, avec leur contexte ;
  - [`audit-erreurs-ignorees.md`](developpement/audit-erreurs-ignorees.md) : l'audit des erreurs ignorées (inventaire, classement, échecs partiels des opérations qui modifient des données, corrections, points à décider) ;
  - [`audit-exceptions.md`](developpement/audit-exceptions.md) : l'audit des exceptions aux règles (inventaire, preuves de nécessité, exceptions retirées, motifs réécrits, points à décider) ;
  - [`audit-code-mort.md`](developpement/audit-code-mort.md) : l'audit du code mort (méthode, ce qui a été supprimé avec la preuve, ce qui est conservé, points à décider) ;
  - [`audit-regles-metier.md`](developpement/audit-regles-metier.md) : l'audit des règles métier à plusieurs autorités (noms de notes et de dossiers, corbeille et restauration, dossiers des fiches d'un CRM et d'un agenda 12, pièces jointes : qui décide, qui contourne, ce qui est corrigé, points à décider) ;
  - [`derive.md`](developpement/derive.md) : la dérive du projet (fiche 0168) : mesure reproductible (lignes, fichiers, outils MCP, commandes, exceptions), référence versionnée, avertissement au-delà de 15 % sans jamais refuser ;
  - [`travail-en-branches.md`](developpement/travail-en-branches.md) : une branche et un dossier de travail par fonction ;
  - [`demarrer-depuis-zero.md`](developpement/demarrer-depuis-zero.md) : cloner, installer les outils, compiler et jouer les contrôles depuis un clone neuf ; prérequis nécessaires et facultatifs, ce que GitHub prouve déjà, temps mesurés ;
  - [`installer-sur-un-autre-mac.md`](developpement/installer-sur-un-autre-mac.md) : ouvrir l'application sur un autre Mac quand macOS la dit « endommagée » (quarantaine, signature locale).
