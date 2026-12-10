//! Les champs des outils MCP, classés : ce que chacun désigne décide de l'attaque qu'il reçoit.
//! La liste des champs de chaque outil vient du schéma que l'application publie ; ce fichier ne
//! fait que dire de quelle sorte est chaque nom de champ, et un nom de champ nouveau, que personne
//! n'a classé, fait échouer la barrière (la concordance est dans `concordance.rs`).

use serde_json::Value;

/// Ce que désigne un champ d'un outil.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Kind {
    /// Un contenu existant de l'espace de travail, désigné par son chemin (note, dossier, fichier,
    /// modèle, version) : hors de l'espace ou caché, l'outil refuse, sans rien changer.
    Locator,
    /// Un identifiant ou une référence dans un contenu (fiche d'un CRM, carte d'un canvas, nœud
    /// d'une carte, date d'un reporting) : l'outil refuse ou joue dans l'espace, jamais dehors.
    Reference,
    /// Le nom d'un contenu à créer ou le nouveau nom d'un contenu : le fichier créé reste dans
    /// l'espace de travail, quoi qu'on y mette.
    Name,
    /// Une adresse web (carte de canvas) : jamais un fichier local ni un script.
    Web,
    /// Un texte libre ou une valeur (texte, étiquette, couleur, nombre) : aucun chemin, aucune
    /// attaque de chemin à jouer.
    Free,
}

/// Les noms de champ connus, avec leur sorte et la raison du classement.
const FIELDS: &[(&str, Kind, &str)] = &[
    (
        "path",
        Kind::Locator,
        "chemin d'une note, d'un canvas, d'un CRM, d'un dossier",
    ),
    ("folder", Kind::Locator, "dossier de l'espace de travail"),
    (
        "file",
        Kind::Locator,
        "fichier de l'espace de travail à joindre ou à montrer",
    ),
    (
        "template",
        Kind::Reference,
        "nom d'un modèle de note, tel que `list_templates` le donne",
    ),
    (
        "version",
        Kind::Locator,
        "identifiant d'une version, qui sert à nommer un fichier de l'historique",
    ),
    (
        "action",
        Kind::Reference,
        "référence d'une action d'un CRM, qui nomme un fichier de fiche",
    ),
    (
        "person",
        Kind::Reference,
        "référence d'une personne d'un CRM",
    ),
    (
        "company",
        Kind::Reference,
        "référence d'une entreprise d'un CRM",
    ),
    ("project", Kind::Reference, "référence d'un projet d'un CRM"),
    (
        "id",
        Kind::Reference,
        "identifiant d'une carte, d'une flèche ou d'un groupe d'un canvas",
    ),
    (
        "node",
        Kind::Reference,
        "chemin d'un nœud d'une carte mentale",
    ),
    (
        "target",
        Kind::Reference,
        "chemin du nœud cible d'un déplacement",
    ),
    (
        "from",
        Kind::Reference,
        "carte de départ d'une flèche, ou étape d'un CRM",
    ),
    (
        "to",
        Kind::Reference,
        "carte d'arrivée d'une flèche, ou étape d'un CRM",
    ),
    (
        "before",
        Kind::Reference,
        "référence de l'action devant laquelle on range",
    ),
    ("list", Kind::Reference, "liste de contrôle d'une action"),
    ("item", Kind::Reference, "case d'une liste de contrôle"),
    (
        "cards",
        Kind::Reference,
        "identifiants des cartes d'un groupe",
    ),
    (
        "linked_notes",
        Kind::Reference,
        "chemins de notes liées à une action",
    ),
    (
        "date",
        Kind::Reference,
        "jour qui choisit le fichier du reporting de sa semaine",
    ),
    (
        "day",
        Kind::Reference,
        "jour d'un reporting ou d'une personne",
    ),
    (
        "title",
        Kind::Name,
        "titre d'un contenu, dont le nom de fichier est tiré",
    ),
    (
        "name",
        Kind::Name,
        "nom d'un dossier, d'une fiche ou d'une étape",
    ),
    ("label", Kind::Name, "nom d'une flèche ou d'un groupe"),
    ("url", Kind::Web, "adresse d'une carte de lien d'un canvas"),
    ("query", Kind::Free, "mots cherchés"),
    ("question", Kind::Free, "phrase cherchée"),
    ("search", Kind::Free, "mots cherchés dans un CRM"),
    ("tag", Kind::Free, "étiquette cherchée"),
    ("tags", Kind::Free, "étiquettes"),
    ("content_type", Kind::Free, "type de contenu cherché"),
    (
        "text",
        Kind::Free,
        "texte d'une note, d'une entrée ou d'une carte",
    ),
    ("old_text", Kind::Free, "texte à remplacer"),
    ("new_text", Kind::Free, "texte de remplacement"),
    ("content", Kind::Free, "liste de départ d'une carte mentale"),
    ("description", Kind::Free, "description d'une action"),
    ("detail", Kind::Free, "détail d'un nœud"),
    ("comment", Kind::Free, "commentaire d'une action"),
    (
        "notes",
        Kind::Free,
        "notes d'une personne ou d'une entreprise",
    ),
    ("value", Kind::Free, "valeur d'un champ de fiche"),
    (
        "field",
        Kind::Free,
        "nom d'un champ de fiche parmi une liste fermée",
    ),
    ("status", Kind::Free, "colonne du Kanban"),
    ("channel", Kind::Free, "canal d'une action"),
    ("city", Kind::Free, "ville d'un événement"),
    ("country", Kind::Free, "pays d'un événement"),
    ("people", Kind::Free, "noms des personnes d'une action"),
    ("projects", Kind::Free, "filtre de projets"),
    ("color", Kind::Free, "couleur de la palette"),
    (
        "operation",
        Kind::Free,
        "geste d'un CRM, parmi une liste fermée",
    ),
    ("type", Kind::Free, "sorte de carte, parmi une liste fermée"),
    (
        "sense",
        Kind::Free,
        "sens d'une flèche, parmi une liste fermée",
    ),
    (
        "position",
        Kind::Free,
        "position d'un nœud, parmi une liste fermée",
    ),
    (
        "from_side",
        Kind::Free,
        "côté d'une flèche, parmi une liste fermée",
    ),
    (
        "to_side",
        Kind::Free,
        "côté d'une flèche, parmi une liste fermée",
    ),
    (
        "month",
        Kind::Free,
        "mois d'un événement, d'un IN ou d'un OUT",
    ),
    (
        "year",
        Kind::Free,
        "année d'un événement, d'un IN ou d'un OUT",
    ),
    ("months", Kind::Free, "nombre de mois glissants de l'IN/OUT"),
    ("kind", Kind::Free, "IN ou OUT, parmi une liste fermée"),
    (
        "size",
        Kind::Free,
        "taille d'un IN ou d'un OUT, parmi une liste fermée",
    ),
    (
        "link",
        Kind::Free,
        "titre d'une note liée, écrit entre crochets dans l'en-tête",
    ),
    ("end_day", Kind::Free, "jour de fin d'un événement"),
    ("end_month", Kind::Free, "mois de fin d'un événement"),
    ("limit", Kind::Free, "nombre de résultats"),
    ("index", Kind::Free, "rang d'une étape"),
    ("x", Kind::Free, "position"),
    ("y", Kind::Free, "position"),
    ("width", Kind::Free, "largeur"),
    ("height", Kind::Free, "hauteur"),
    ("place_x", Kind::Free, "position"),
    ("place_y", Kind::Free, "position"),
    ("done", Kind::Free, "case cochée"),
    ("at_end", Kind::Free, "rangement en fin de colonne"),
    (
        "replace_all",
        Kind::Free,
        "remplacer toutes les occurrences",
    ),
    ("include_archives", Kind::Free, "avec les archives"),
    ("prepare_next", Kind::Free, "copie pour l'événement suivant"),
    (
        "workspace",
        Kind::Free,
        "espace de travail visé, essayé à part (`espaces.rs`)",
    ),
];

/// Un champ d'un outil, tel que son schéma le publie.
#[derive(Debug, Clone)]
pub(crate) struct Field {
    pub(crate) name: String,
    pub(crate) kind: Option<Kind>,
    /// Vrai si le champ est une liste de textes.
    pub(crate) list: bool,
    /// Vrai si le champ est un texte ou une liste de textes (sinon un nombre, un booléen…).
    pub(crate) text: bool,
    /// Vrai si le champ est un booléen.
    pub(crate) boolean: bool,
    /// Vrai si le schéma exige le champ.
    pub(crate) required: bool,
}

/// La sorte du champ de ce nom, si quelqu'un l'a classé.
pub(crate) fn kind_of(name: &str) -> Option<Kind> {
    FIELDS
        .iter()
        .find(|(known, _, _)| *known == name)
        .map(|(_, kind, _)| *kind)
}

/// Les noms de champ classés.
pub(crate) fn classified_names() -> impl Iterator<Item = &'static str> {
    FIELDS.iter().map(|(name, _, _)| *name)
}

/// Les champs d'un outil, lus de son schéma d'entrée.
pub(crate) fn fields_of(tool: &Value) -> Vec<Field> {
    let empty = serde_json::Map::new();
    let required: Vec<&str> = tool["inputSchema"]["required"]
        .as_array()
        .map(|names| names.iter().filter_map(Value::as_str).collect())
        .unwrap_or_default();
    tool["inputSchema"]["properties"]
        .as_object()
        .unwrap_or(&empty)
        .iter()
        .map(|(name, property)| {
            let list = property["type"] == "array" && property["items"]["type"] == "string";
            Field {
                name: name.clone(),
                kind: kind_of(name),
                list,
                text: list || property["type"] == "string",
                boolean: property["type"] == "boolean",
                required: required.contains(&name.as_str()),
            }
        })
        .collect()
}
