# Audit des erreurs ignorées

Révision de départ : `cfb3c09c` (branche `audit-erreurs-ignorees`, 04/12/2026). Objectif : chaque erreur significative a un comportement explicite, cohérent et testable, surtout quand une opération modifie des données. Vocabulaire : `doc/ontology.md`. Règles voisines : `doc/developpement/code.md` § 5 (erreurs), fiches 0028 (index reconstructible), 0058 (gestes en attente), 0146 et 0147 (stockage des notes, préférences abîmées), 0153, 0167 et 0169 (journal technique, corrélation, diagnostic).

## Méthode

- **Inventaire mécanique** sur le code de production seulement : une copie des sources où les modules `#[cfg(test)]`, les fichiers `*_tests.rs`, `testing/` et `tests/` sont retirés (345 fichiers Rust, environ 56 000 lignes ; 159 fichiers de test écartés). Interface : `ui/src` hors `*.test.ts`, `testing/`, `test-support/` (502 fichiers TypeScript).
- **Lecture du contexte** de chaque occurrence qui touche une écriture, une lecture de document ou une règle métier ; les autres sont comptées par famille.
- **Échecs partiels** : lecture des cas d'usage et des adaptateurs de chaque opération qui change des données (matrice plus bas), puis essai réel des échecs sur disque (dossiers en lecture seule) et avec des faux qui échouent.
- **Correction** limitée aux défauts sans ambiguïté, chacun avec le test qui échoue avant et passe après ; le reste est listé « à décider ».

## Chiffres de l'inventaire

Rust (production) :

- `let _ = …` : 0 (le lint `let_underscore_must_use` est en erreur) ; `let _nom = …` : 10, tous des gardes ou des restaurations à la sortie de portée (verrous, `Rest`, `Restore`, `DownloadSlot`) : légitimes.
- `.ok()` : 126, dont 51 en `.ok()?` (conversion d'une lecture en absence), 21 en instruction (`….ok();`, résultat jeté) et le reste en conversion d'analyse (`parse().ok()`).
- `unwrap_or_default()` : 44 ; `unwrap_or(` : 80 ; `unwrap_or_else(` : 89, dont 48 sont `PoisonError::into_inner` (verrou empoisonné repris : légitime, le verrou ne protège que des données qu'on relit).
- `map_err(|_| …)` : 27 ; `Err(_)` : 10 ; `if let Err` : 25 (tous journalisent ou propagent) ; `if let Ok` / `let Ok` : 18 ; `is_ok` / `is_err` : 13 ; `filter_map` : 55 ; `.flatten()` : 15 ; `drop(` : 15 ; fils lancés : 12.
- Par couche (lignes de production) : domaine 17 701, application 12 875, infrastructure 7 041, api 18 008, app 528.

TypeScript :

- `catch` sans nom : 59 (dont 32 au corps réduit à un commentaire qui dit pourquoi, 25 qui rendent une valeur, 1 qui relance, 1 qui ferme un panneau) ; `catch (error)` : 54 (tous vers `deps.error` / `events.error` / un message).
- `.catch(` : 93, dont 35 en `.catch(() => …)` et 35 dans `essai/` (scénarios de l'essai de l'application, où l'absence d'un élément est le résultat cherché) ; `void` devant une promesse : 125 ; `?? []`, `?? ""`, `?? 0`, `?? false`, `?? null` : 248 (non lus un à un : valeurs d'absence ordinaires).
- États d'attente (`saving`, `busy`, `preparing`…) : 3 passés à `true` avant un `await` ; tous remis à `false` après un échec (`finally`, ou un geste qui attrape lui-même l'erreur).

## Classement

- **Légitimes avec leur raison écrite** (la grande majorité) : le journal qui ne peut pas se plaindre de lui-même, le nettoyage best-effort d'un fichier temporaire, le tuyau fermé d'un programme extérieur, l'arrêt d'un processus déjà terminé, les verrous empoisonnés, les préférences de confort de l'interface dans le stockage du navigateur (32 `catch` commentés), l'index qui échoue sans faire échouer un changement de fichier déjà fait (fiche 0146, signalé « à reconstruire »), les préférences illisibles mises de côté en entier (fiche 0147, avertissement à l'écran), la lecture tolérante des documents (valeur d'en-tête illisible : absente à la lecture, texte du fichier jamais réécrit sur ce seul constat), les gestes en attente illisibles mis de côté et journalisés (fiche 0058, depuis le 09/12 ; retirés avant).
- **Justifiées par un commentaire ajouté** (4, interface) : `available` du renommage, `cardAt` de l'ouverture d'une fiche, `imageData` de la copie en texte mis en forme, `refresh` des étiquettes. Aucune ne change de comportement.
- **Corrigées** (4, section suivante).
- **À décider** (section dédiée).

## Défauts corrigés

Chacun a un test qui échoue avant et passe après (vérifié : les cinq tests du disque échouaient tous avant ; le test du journal échouait avec une liste d'événements vide).

- **Une note déplacée sans ses pièces jointes** (`crates/infrastructure/src/fs_note_store/moving.rs`). Déplacement, mise à la corbeille et restauration renomment le fichier de la note puis le dossier de ses pièces jointes. Si le second renommage échouait, la note était déjà partie : erreur rendue, pièces jointes restées derrière, impossible à réessayer (la note source n'existe plus). Maintenant la note revient à sa place, l'erreur des pièces jointes est rendue, et si la note ne peut pas revenir non plus le journal technique le dit (`move-note`, `rollback-failed`). Tests : `crates/infrastructure/tests/adapters/fs_partial_moves.rs` (trois : déplacement, corbeille, restauration).
- **Une restauration réussie annoncée comme un échec** (`prune_after_restore`, `fs_note_store.rs`). Après avoir remis une note ou un dossier, le stockage retire les dossiers vides de la corbeille ; une erreur de ce nettoyage défaisait en apparence la restauration. Pire : le cas d'usage s'arrêtait là, donc le titre renuméroté, les fiches d'un CRM restauré, l'historique et l'index n'étaient pas suivis. Maintenant le nettoyage est journalisé (`restore-from-trash`, `cleanup-failed`) et la restauration réussit. Tests : les deux autres de `fs_partial_moves.rs` (note, dossier).
- **Un retour en arrière du renommage d'un CRM avalé** (`rename_note.rs`). Si l'enregistrement échoue après que les fiches ont changé de dossier, elles sont remises sous l'ancien nom ; si cela échouait aussi, `.ok()` jetait l'erreur et les fiches restaient orphelines sans aucune trace. Maintenant le journal garde `rename-content`, `rollback-failed` avec le code d'erreur. Tests : le retour en arrière réussi (jusque-là sans test) et le retour raté qui écrit la ligne.
- **Une lecture refusée prise pour « pas de CRM »** (`owner_of` dans `crm_fiches.rs`). La règle « seules les fiches entrent dans le dossier des fiches d'un CRM » lisait le CRM propriétaire par `if let Ok` : si la lecture échouait (disque illisible, pas seulement note absente), la règle cessait de s'appliquer et une note ordinaire pouvait y entrer. Maintenant seule l'absence du CRM vaut absence ; toute autre erreur est rendue (stockage indisponible). Test : `a_crm_that_cannot_be_read_does_not_open_its_folder_of_fiches_to_an_ordinary_note`.

Outils de test ajoutés (support, pas de production) : `InMemoryNoteStore::fail_folder_moves_to` et `fail_reads_of`.

Mutation ciblée des fonctions de production touchées : `moving.rs` (3 erreurs introduites, 3 attrapées), `prune_after_restore` (attrapée), `owner_of` et `fiche_folder_around` (2 attrapées, 5 non compilables), `rename_text` (4 attrapées, 1 non compilable) : aucun survivant. Les autres erreurs de `FsNoteStore::move_note`, `restore_note` et `restore_folder` portent sur des conditions que ce travail n'a pas changées ; elles n'ont pas été rejouées.

## Matrice des opérations qui modifient des données

Pour chaque ligne : ce qui est déjà fait quand l'étape suivante échoue, ce que l'utilisateur voit, et si le réessai est sûr. L'index est toujours reconstructible (fiche 0028) ; l'historique des versions ne l'est pas.

- **Enregistrement d'une note** (écriture atomique, puis renommage du fichier si le titre a changé, puis index).
  - Erreur possible : le renommage échoue après l'écriture.
  - Déjà fait : le texte est enregistré sous l'ancien nom, l'index l'a suivi.
  - Comportement : l'enregistrement réussit ; le texte est écrit, la note garde son ancien chemin (valide), les liens vers ses pièces jointes restent sur l'ancien nom, et le résultat dit le nom que le titre demandait (`renamingFailed`) ; l'écran le dit une fois par note, l'outil `replace_in_note` par un champ `warning`. Décidé et fait le 04/12 (voir « Décisions prises après l'audit »).
  - Tests : `save_note.rs` (cinq), `replace_in_note.rs` (deux), `rename_note.rs` (le menu « Renommer… » reste un échec), `session/saving.rs` (quatre), `ui/src/app/saving.test.ts` (trois).
- **Index après changement de fichier** : l'échec n'annule jamais le changement ; l'état « à reconstruire » est posé, journalisé une fois, affiché. Test : `indexed_store_failure_tests.rs`. Conforme.
- **Renommage d'un contenu** (version gardée, fiches d'un CRM déplacées, enregistrement + renommage).
  - Erreur possible : l'enregistrement échoue après le déplacement des fiches.
  - Comportement : fiches remises sous l'ancien nom ; échec rendu. Corrigé : l'échec du retour est maintenant journalisé. Test : `rename_note.rs` (deux nouveaux).
- **Déplacement de note** (renommage du fichier, pièces jointes, historique, index).
  - Pièces jointes qui ne suivent pas : corrigé (retour de la note).
  - Historique qui ne suit pas : traité le 09/12, le déplacement réussit, le journal le dit, les versions sont rattachées au prochain déplacement (voir « à décider »).
- **Mise à la corbeille d'une note** (réécriture des liens si le nom change, fiches, déplacement, historique, index).
  - Déplacement qui échoue après la réécriture des liens : la note garde des liens vers le nom prévu dans la corbeille ; le réessai les trouve déjà réécrits et finit proprement. Le texte d'avant est gardé en version par la réécriture. Dégradé récupérable ; pas de test de cette panne.
  - Pièces jointes qui ne suivent pas : corrigé.
- **Restauration** : corrigée comme ci-dessus (la suite du cas d'usage s'exécute maintenant). Restauration d'un dossier entier : élément par élément, un échec au milieu laisse la partie déjà remise et le reste dans la corbeille ; le réessai reprend (les noms pris reçoivent un suffixe). Dégradé récupérable.
- **Vider la corbeille** : fichiers puis historique de la corbeille ; si l'historique échoue, des versions orphelines restent dans `.trash/.history/` (effacées au prochain vidage). Sans perte.
- **Pièce jointe** (écriture atomique par lien, puis lien dans la note par l'éditeur) : le fichier peut exister sans lien si l'enregistrement de la note échoue ; sans perte, la pièce jointe reste utilisable. Les liens sont insérés pour les fichiers réussis même si un autre échoue (l'erreur est montrée).
- **Historique des versions** : une version qui ne se garde pas est journalisée et n'empêche pas l'action ; les versions en attente prises à la fermeture sont perdues pour la session si leur garde échoue (voir « à décider »). L'écriture d'une version utilise un nom temporaire par version, pas un nom aléatoire (la règle de la fiche 0146 parle d'un nom unique).
- **Gestes du CRM** (plusieurs notes) : gardés avant d'être appliqués, terminés à l'ouverture suivante ou avant le geste suivant (fiche 0058) ; c'est le mécanisme de reprise attendu, sans transaction.
- **Préférences** : lecture-modification-écriture sous verrou, écriture atomique, fichier illisible mis de côté. Une valeur isolée invalide (raccourci vocal, modèle de sens inconnu, dossier des modèles, partie des réglages d'un reporting) vaut sa valeur par défaut à la lecture ; le journal technique le dit depuis le 09/12, sans la valeur (voir « à décider »).
- **Index** : un fichier d'index n'est refait à vide que sur dommage prouvé ou autre format ; toute autre cause d'échec à l'ouverture laisse le fichier intact et l'espace fermé, avec l'erreur dite (fiche 0170, décidé et fait le 04/12).
- **Agenda 12 et CRM (fiches)** : un fichier de fiche illisible est rangé dans la liste des fiches illisibles de l'écran, jamais ignoré ; les valeurs d'en-tête illisibles sont gardées dans le texte.

## Propagation

- Les erreurs métier gardent leur sens de bout en bout : variantes typées, une clé de `erreurs.ftl` traduite à un seul endroit (`ApiError`), l'interface qui n'affiche que ce texte. Les erreurs de stockage portent leur cause système dans `StoreError::Unavailable` ; le journal n'en garde que la phrase technique (`technical_cause`, chemins masqués).
- Le journal technique reçoit les échecs d'écriture de préférences, les index qui ne suivent pas, les versions non gardées, les fils non démarrés, les clés de branchement non retirées, les refus d'outils, avec le numéro de corrélation.
- Aucune erreur système brute n'a été trouvée allant vers l'interface ; côté outils des IA, les refus sont des phrases en anglais écrites pour l'IA. Limite : trois endroits de l'api rendent une phrase fixe qui masque la cause (`"dossier invalide"`, `"the interface did not answer: try again"`, une pièce jointe ou une image vide) ; ils disent bien quoi corriger.
- Ce qui change avec ce travail : trois nouvelles lignes du journal technique (`move-note`, `restore-from-trash`, `rename-content`), décrites dans `doc/specs/journal-technique.md` ; elles respectent la liste fermée des champs (le contrôle `controle-journal-technique.sh` les accepte).

## Effets système non observables (sans injection)

- Déjà corrigé : l'ouverture du Finder (`FinderOpening`).
- Corrigé le 09/12 : la copie dans le presse-papiers du canvas (`navigator.clipboard.writeText` dans `canvas-host.ts`) était lancée par `void` sans capture d'échec. L'hôte du canvas rend maintenant la promesse de la copie ; un refus du presse-papiers est dit à l'écran (« L'adresse n'a pas pu être copiée dans le presse-papiers. », clé `canvas-copie-impossible`, six langues). Tests : `canvas-menus.browser.test.ts`, `canvas-host.browser.test.ts`. L'ouverture d'une adresse web et la copie de texte par le pont Tauri sont, elles, testées avec un faux du pont.
- Les programmes extérieurs (assistant d'écriture, saisie vocale, Claude Code) sont déjà remplacés par de faux exécutables dans les tests de l'infrastructure.

## Décisions prises après l'audit (04/12/2026)

Trois points « à décider » ont été tranchés par l'utilisateur (option recommandée pour chacun) et codés, chacun avec le test qui échoue avant et passe après.

- **Enregistrement dont le renommage échoue après l'écriture** : un succès qui garde l'ancien chemin et le dit. `SaveNote` rend `renaming_failed` (le nom de fichier demandé par le titre) ; si l'échec laisse des liens de pièces jointes écrits sur le nouveau nom, ils sont remis sur l'ancien (la note et ses pièces jointes n'ont pas bougé) ; une note disparue entre l'écriture et le renommage reste une erreur. L'écran dit le fait une fois par note et par nom (`notifications-renommage-manque`, six langues) ; `replace_in_note` le dit à l'IA (`warning`, en anglais) ; le menu « Renommer… » reste un échec (`SaveNote::execute_renaming`) puisque le renommage est son seul but. L'index et l'historique suivent le chemin gardé : ils n'ont jamais bougé. Mot : « Renommage manqué » (`doc/ontology.md`).
- **Outil `move_note` sans `folder`** : refusé (« `folder` is missing: give the destination folder, or an empty text for the root »), la racine est le texte vide. Même famille, traitée une fois pour tous les outils (`typed_arguments.rs`, avant que l'outil ne joue, d'après le schéma publié) : un argument présent du mauvais type est refusé (« `folder` must be a text », « `replace_all` is true or false », « `tags` is a list of texts »), jamais remplacé par sa valeur par défaut ; absent ou `null`, un argument facultatif garde son défaut. Étaient concernés, entre autres : `folder` et `text` de `create_note`, `replace_all`, `title` et `detail` de `edit_mind_map_node` (ignorés en silence), les éléments d'une liste d'étiquettes (lus comme vides). Le programme d'attaque essaie un mauvais type sur chaque champ de chaque outil (`crates/app/tests/attaque_mcp/types.rs`) ; `doc/mcp/` est à jour.
- **Ouverture d'un index qui échoue pour une autre cause qu'une base abîmée** : fiche 0170. Le fichier n'est effacé que sur dommage prouvé (le moteur dit « corrompu » ou « pas une base ») ou autre format ; sinon l'espace n'est pas ouvert, rien n'est effacé, l'erreur est dite (`erreurs-index-non-ouvert`) et l'ouvrir de nouveau réessaie. Le journal distingue `damaged`, `another format` et `failed` (il disait « abîmé ou d'un autre format » pour tout).

## À décider (avec recommandation)

- **Un historique qui ne suit pas un déplacement ou une corbeille** (`VersionedStore`) : le fichier est déjà déplacé, l'erreur est rendue quand même, l'index n'est pas mis à jour et les versions restent à l'ancien chemin. Recommandation : traiter l'historique comme l'index (fichier = vérité) : réussite, ligne du journal, avertissement discret, et refaire le rattachement au prochain déplacement de la même note. À décider : la réussite dégradée (message ou non). **Traité le 09/12** (recommandation appliquée, décision de l'utilisateur) : le déplacement, la mise à la corbeille et la restauration réussissent, l'index suit ; le journal technique dit `follow-history`, `versions-left-behind` une fois par geste ; les versions restées derrière une note sont rattachées de nouveau à son prochain déplacement (même si son dossier a bougé entre-temps). Aucun message à l'écran : l'historique, comme l'index, n'est pas une chose que l'utilisateur répare. Limite : le rattachement en attente vit le temps de la session ; après une fermeture, les versions restées derrière ne sont plus rattachées (elles restent sur le disque, à l'ancien chemin). Tests : `versioned_store.rs` (quatre).
- **Fichier de préférences : une valeur isolée invalide** devient la valeur par défaut sans avertissement et peut être réécrite au prochain enregistrement du même objet (un dossier de modèles ou de favoris invalide disparaît). Recommandation : journaliser la valeur écartée (sans la citer) ; ne rien montrer à l'écran. **Traité le 09/12** (recommandation appliquée) : chaque préférence isolée écartée (modèle de sens, raccourci vocal, espace de travail actif ou décrit, dossier des modèles, note des favoris, trois parties des réglages d'un reporting) est dite une fois par lancement au journal technique (`read-preferences`, `value-discarded`, le nom du réglage en cause, jamais sa valeur) ; rien à l'écran. Tests : `json_preferences_discarded.rs` (deux).
- **Lecture d'une note ouverte qui échoue au changement du disque** (`followDisk`, interface) : toute erreur de lecture est traitée comme une suppression et affiche « supprimée ». Recommandation : ne traiter comme suppression que « introuvable » ; sinon montrer l'erreur de lecture. **Traité le 09/12** (recommandation appliquée) : seule l'erreur « introuvable » de Rust fait dire « supprimée » ; toute autre lecture ratée montre son erreur, le texte reste à l'écran et la note n'est pas oubliée. Tests : `note-pane.browser.test.ts`, `external-change.test.ts`.
- **Retour d'annulation d'une carte mentale** (`replace`) : si le fichier ne se relit pas, l'interface suppose qu'il n'a pas changé. Recommandation : montrer l'erreur de lecture et ne pas enregistrer. **Traité le 09/12** (recommandation appliquée) : la lecture ratée est montrée, rien n'est enregistré. Test : `mind-map-editor.test.ts`.
- **Gestes en attente illisibles** : retirés (décision de la fiche 0058). Recommandation : les mettre de côté (`.illisible`) comme les préférences, car ils contiennent le texte des notes à réécrire ; ils ne bloqueraient pas davantage. **Traité le 09/12** (recommandation appliquée) : un geste illisible devient `<numéro>.json.illisible` (`-2`, `-3`… si le nom est pris), journalisé (`read-pending-gesture`, `set-aside`) ; il n'est plus lu et ne bloque rien. Fiche 0058 mise à jour. Tests : `fs_gestures.rs` (deux).
- **Versions en attente perdues** : à la fermeture, la liste des notes à versionner est vidée avant la garde ; une garde qui échoue n'est pas retentée. Recommandation : la remettre en attente. **Traité le 09/12** (recommandation appliquée) : une note dont la version n'a pas pu être gardée reste en attente (la garde suivante, au changement d'espace ou en quittant, la retente) ; une note qui n'existe plus n'est pas retentée. Le faux stockage des tests fait maintenant échouer aussi la lecture complète d'une note déclarée illisible (il ne le faisait que pour la lecture de l'index). Tests : `session/history.rs` (deux). Limite : une garde ratée en quittant l'application reste perdue, la liste vivant en mémoire.
- **Écritures de l'export** (`write_markdown`, `write_image`) : `fs::write` direct, non atomique, alors que `write_text` l'est (l'utilisateur confirme le remplacement dans la fenêtre du Mac). Constat hors du sujet des erreurs ignorées ; recommandation : même chemin atomique. **Traité le 09/12** (recommandation appliquée) : l'export Markdown, ses pièces jointes et l'export en image passent par le même chemin que l'export texte (fichier temporaire à nom unique à côté, puis renommage ; un renommage refusé ne laisse pas de fichier temporaire). Tests : `fs_exports.rs` (quatre).
- **Piste de garde automatique** (non faite : une seule occurrence fautive sur 21 `….ok();`, les 20 autres sont commentées) : un lint ou un contrôle qui refuse un `….ok();` en instruction sans commentaire sur les trois lignes précédentes, ou l'activation de `clippy::unused_result_ok` avec un `#[expect(…, reason)]` par site. À reprendre si la famille revient. **Traité le 09/12** (seconde option de la recommandation) : `clippy::unused_result_ok` est en erreur dans tout l'espace de travail (`Cargo.toml`) ; chacun des 22 `….ok();` en instruction porte son `#[expect(…, reason = "…")]` (15 dans le code livré et le script de construction, 6 dans les tests et leurs faux, un `#![expect]` pour le serveur HTTP des tests du téléchargement). Deux sites n'avaient pas de commentaire (`apple_voice.rs` : l'arrêt de l'assistant sans ses tuyaux et l'attente de sa fin) ; ils ont maintenant leur motif. Le choix du lint plutôt que d'un script : le compilateur le vérifie, et `scripts/controle-exceptions.mjs` en compte le motif.

## Faux positifs écartés

- `fs::canonicalize(a).ok() == fs::canonicalize(b).ok()` du déplacement de dossier : égalité d'absences possible en théorie, impossible en pratique (la source existe, sa résolution réussit).
- `check_inside` qui rend « ok » quand le dossier ne se résout pas : documenté, l'opération échoue d'elle-même sur un dossier absent, et un lien qui sort de l'espace de travail se résout.
- Les `unwrap_or_default` sur une date avant 1970 ou une conversion d'entier (`u32::try_from`) : bornes sans effet sur des données.
- Les `.ok()` des analyses du domaine (`parse().ok()`) : lecture tolérante, le texte du fichier n'est pas réécrit ; pas d'écriture de ces valeurs examinée.
- Le fichier temporaire de la clé de branchement (nom fixe, droits `0600`, pas de nettoyage en cas d'échec) : hors du sujet.

## Limites et zones non examinées

- Le domaine (17 701 lignes de production) n'a été passé qu'en recherche et en échantillon ; les analyses tolérantes n'ont pas été suivies jusqu'à chaque écriture pour prouver qu'aucune ne réécrit une valeur illisible.
- Non lus : l'assistant Swift (`crates/infrastructure/swift/`), le moteur de sens (modèle, téléchargement : un fichier incomplet n'a pas été essayé), la prise locale et le relais des outils au-delà des appels listés, `ui/e2e`, les scripts.
- Les 248 valeurs par défaut de l'interface (`?? …`) et la plupart des `void` ne sont pas lus un à un : seuls les appels qui touchent une lecture ou une écriture du pont l'ont été.
- Les pannes ont été essayées sur disque avec des droits retirés (macOS, utilisateur sans privilège) et avec des faux ; une panne disque pleine réelle n'a pas été jouée.
- Aucun parcours de l'application réelle (`essai-application.sh`) n'a été joué pour ce travail : aucune interface visible n'a changé.
