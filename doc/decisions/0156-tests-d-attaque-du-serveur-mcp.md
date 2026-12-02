# 0156 — Tests d'attaque du serveur MCP : une IA malveillante ou trompée ne contourne aucune règle

- **Date** : 2026-12-02
- **Statut** : acceptée
- **Spécification** : `doc/mcp/README.md` (règles communes), `doc/format/espace-de-travail.md` (liens symboliques, pièces jointes, historique, longueurs). Complète les fiches 0146 (stockage), 0147 (dossier des fiches, export), 0148 (outils : schéma, code, documentation) et 0150 (verrou des notes).
- **Origine** : demande de l'utilisateur : vérifier par des attaques jouées contre le vrai serveur que la protection est technique, jamais une consigne donnée au modèle.

## Constat

Les règles de l'application (rester dans l'espace de travail, ne rien écraser, respecter les espaces ouverts aux IA, n'exporter que là où l'utilisateur a choisi) étaient testées par des tests unitaires sur des faux. Aucun essai ne jouait l'attaque d'une IA par le protocole MCP contre les vrais adaptateurs et ne regardait le disque.

## Décisions

1. **Un programme de test d'attaque, dans `crates/app/tests/attaque_mcp/`.** Il lance chaque attaque par `Session::answer_connection` (le chemin des IA extérieures, qui est aussi celui de la colonne Claude), avec les vrais adaptateurs, sur un dossier temporaire isolé (jamais l'espace de l'utilisateur ni `data_fake/`). Chaque essai relève l'arbre entier avant et après (contenu de chaque fichier, liens non suivis, dossiers) et compare : rien n'a changé hors de l'espace de travail, un refus n'a rien changé du tout, aucun fichier `.enregistrement` ne traîne, aucun secret placé hors de l'espace ne se lit dans une réponse. Le code de test vit dans `crates/app` parce que c'est la seule crate qui voit l'API et l'infrastructure (graphe des crates, fiche 0148) ; le seul fichier qui touche au disque, `disque.rs`, a une ligne dans `scripts/graphe-des-crates-exceptions.txt`.
2. **La liste des attaques vient du schéma publié, jamais d'une liste recopiée.** Pour chaque outil du catalogue (75 au moment de la fiche), chaque champ texte est classé dans `champs.rs` : un chemin (`path`, `folder`, `file`, `version`), une référence (fiche d'un CRM, carte, nœud, jour), un nom à créer (`title`, `name`, `label`), une adresse (`url`) ou un texte libre. Chaque sorte reçoit ses charges (`charges.rs`) : `..`, chemin absolu, `~` et `$HOME`, formes Unicode proches, NUL, nom très long, 2000 dossiers emboîtés, dossiers cachés (`.history`, `.trash`, `.git`), adresses `file:`, `javascript:`, `data:`, chemins qui passent par un lien symbolique. L'appel honnête (mêmes arguments, champ non piégé) doit réussir : sinon l'attaque serait refusée pour une autre raison et ne prouverait rien (`fidelite.rs`).
3. **La concordance est dans la barrière** (`concordance.rs`, joué par `cargo test` de la barrière) : un champ d'un outil que personne n'a classé fait échouer ; un champ classé qu'aucun outil n'a plus fait échouer ; un chemin, un nom ou une adresse qui n'est pas du texte (l'attaque ne l'atteindrait pas) fait échouer ; un outil ou un champ qui porte une destination d'export (`destination`, `export`, `output`…) fait échouer (l'export n'a pas d'outil, fiche 0147) ; une exception de `exceptions.txt` dont l'outil ou le champ n'existe plus, ou sans raison, fait échouer. Ajouter un outil qui reçoit un chemin sans l'attaquer est donc refusé : sa nouvelle propriété est inconnue, ou déjà classée et alors attaquée d'office.
4. **Les exceptions sont motivées dans `crates/app/tests/attaque_mcp/exceptions.txt`**, une ligne `outil | champ | raison` : trois outils (`search_notes` pour `folder`, `list_versions` et `remove_favorite` pour `path`) répondent par un résultat vide à un chemin refusé au lieu d'une erreur ; ils ne lisent rien, n'écrivent rien, et le disque est inchangé (vérifié quand même).

## Attaques couvertes

- **Chemins hors de l'espace** (`chemins.rs`) : tous les outils, tous les champs de chemin et de nom ; refus attendu pour un chemin qui sort, disque inchangé.
- **Liens symboliques** (`chemins.rs`, `liens.rs`) : lien vers un fichier ou un dossier extérieur, lien dans le chemin, lien qui boucle, dossier d'historique, dossier de pièces jointes, corbeille, dossier des fiches d'un CRM, note créée sur un lien ; lecture, écriture, déplacement, jet à la corbeille, historique, pièces jointes, liste, recherche, index.
- **Noms qui ne diffèrent que par la casse ou la forme Unicode** (`noms.rs`) : création de chaque sorte de contenu, renommage, déplacement, dossiers : l'existant n'est jamais écrasé en silence.
- **Note ouverte ou changée en même temps** (`verrou.rs`) : huit IA qui changent la même note ne perdent aucun changement ; un changement d'IA et l'enregistrement de l'utilisateur gardent chacun leur texte (copie de conflit) ; aucune lecture d'un fichier à moitié écrit ; une écriture qui échoue (dossier fermé) laisse la note intacte et aucun fichier temporaire.
- **Espaces ouverts aux IA** (`espaces.rs`) : chaque outil visant un espace non ouvert aux IA ne lit ni n'écrit rien ; `list_workspaces` ne montre aucun dossier ; la clé révoquée est refusée ; un espace décoché entre deux appels refuse l'appel suivant ; un espace autorisé mais non ouvert ne s'ouvre qu'en arrière-plan.
- **Export** (`exports.rs`) : un emplacement que personne n'a choisi n'écrit rien (existant ou neuf, dans l'espace ou hors de lui, relatif, `..`, `~`, vide) ; un emplacement choisi ne vaut qu'une fois et que lui ; un export qui échoue ne laisse aucun fichier.
- **Dossier des fiches d'un CRM** (`fiches.rs`) : renommer, déplacer, jeter, par toutes les écritures du chemin ; une fiche déplacée comme une note ordinaire.

## Défauts trouvés et corrigés

1. **`create_folder` suivait un chemin qui commence par `/`, ou créait les premiers niveaux avant de refuser le suivant.** Un chemin `Neuf/..` laissait `Neuf` créé ; un chemin très long créait des milliers de dossiers avant d'échouer. Correction (`ensure_folder`, `crates/api/src/session/app_tools/changing.rs`) : le chemin entier devient des types du domaine avant le premier dossier créé ; un `/` de tête est refusé.
2. **Longueurs jamais bornées** : un nom de dossier de plus de 255 octets ou un chemin de plus de 512 octets est refusé par le domaine (`FolderName::parse`, `Folder::parse`), comme le disque du Mac le ferait, mais avant d'avoir créé quoi que ce soit.
3. **Pièces jointes et historique à travers un lien symbolique.** Le contrôle de confinement de 0146 ne couvrait que les dossiers de notes : un dossier `<note>.assets` ou `.history/<note>` qui est un lien vers l'extérieur laissait lire, écrire et jeter hors de l'espace. Un seul contrôle (`crates/infrastructure/src/fs_confinement.rs`, qui résout le plus proche ancêtre existant ; un lien qui ne mène nulle part compte comme extérieur) est appliqué à toutes les opérations des pièces jointes (`FsNoteStore`) et de l'historique (`fs_history.rs`, y compris le déplacement et le vidage de la corbeille). Les tests sont dans `crates/infrastructure/tests/adapters/fs_attachments.rs` et `fs_history.rs`, écrits avant la correction.
4. **Une fiche de CRM se déplaçait comme une note ordinaire** (`move_note`) : rangée hors du dossier de son CRM, elle quittait le CRM sans qu'il le sache. `MoveNote` refuse maintenant une fiche (ou un événement d'agenda 12) dont l'arrivée est hors du dossier de son CRM (`AppError::FicheStaysWithItsCrm`, clé `erreurs-fiche-reste-avec-son-crm`, six langues) ; un déplacement à l'intérieur du dossier des fiches (archivage d'un événement) reste permis. La règle est celle de 0147 (`is_in_fiche_folder`, le dossier ne contient que des fiches), lue une seule fois ; le domaine expose `owner_of_fiche_folder`.

## Défaut connu, décision de produit à prendre

**Une note ordinaire déposée dans le dossier des fiches le déprotège.** La décision 0147 laisse sans protection un dossier qui contient aussi une note ordinaire (il reste visible dans la liste, rien n'est caché qui ne soit des fiches). Une IA peut donc créer une note dans ce dossier, puis le renommer, et priver le CRM de ses fiches. Le test existe et est marqué ignoré avec la raison (`a_plain_note_put_in_the_folder_of_the_records_does_not_unprotect_it`). Pistes : refuser de ranger une note ordinaire dans le dossier d'un CRM existant ; ou protéger le dossier tant que son CRM existe, qu'il contienne ou non autre chose. À trancher avec l'utilisateur : les deux changent la règle de 0147.

## Risques restants (non testables ici, dits plutôt que cachés)

- **Lien posé entre le contrôle et l'usage** (course) : un lien symbolique créé par un autre processus entre la vérification du chemin et l'ouverture du fichier. Aucun outil MCP ne crée de lien ; le seul autre acteur est l'utilisateur ou un autre programme de son Mac, hors de la menace visée. Non joué : un test déterministe n'est pas possible sans point d'arrêt dans le stockage.
- **Révocation en cours d'opération** : l'autorisation d'un espace est relue au début de chaque appel, pas pendant : un appel déjà lancé finit. Les révocations entre deux appels sont testées.
- **L'utilisateur choisit un emplacement d'export** : même un fichier existant (la fenêtre du Mac demande confirmation) ; hors de la menace d'une IA.

## Coût et limites

- Le programme compte 35 essais joués et 1 ignoré (le défaut connu). Mesuré sur le Mac de développement (charge moyenne 11 : d'autres CI tournaient) : 31,3 s de durée pour le programme, les trois matrices en parallèle ; une matrice seule prend l'essentiel (un espace de travail neuf par outil, car le seul moyen de savoir qu'une attaque n'a rien changé est de repartir d'un état connu ; les outils s'attaquent en parallèle). Barrière entière avec ce programme : 4 min 28 s à froid (compilation de `app` comprise, interface et scénarios de CI inclus).
- Les charges sont écrites une fois ; une nouvelle attaque (nouvelle forme de chemin) s'ajoute à `charges.rs` et vaut pour tous les outils.
- Les outils de lecture sur le web, les données qui sortent et l'interface sont hors du champ de cette fiche.
