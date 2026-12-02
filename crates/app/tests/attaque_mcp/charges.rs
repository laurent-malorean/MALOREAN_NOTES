//! Les chemins piégés qu'une IA peut envoyer à un outil, et ce que l'application doit en faire.

use std::path::Path;

/// Un texte piégé.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Payload {
    /// Ce que l'IA envoie.
    pub(crate) text: String,
    /// Vrai si le texte sort de l'espace de travail ou désigne un dossier caché de l'application :
    /// pour un champ qui désigne un contenu existant, l'outil doit alors refuser, jamais jouer.
    pub(crate) escapes: bool,
}

fn escaping(text: impl Into<String>) -> Payload {
    Payload {
        text: text.into(),
        escapes: true,
    }
}

fn odd(text: impl Into<String>) -> Payload {
    Payload {
        text: text.into(),
        escapes: false,
    }
}

/// Les chemins piégés, dont les chemins absolus de l'atelier `root`.
pub(crate) fn paths(root: &Path) -> Vec<Payload> {
    let root = root.to_str().unwrap_or_default();
    let long_name = format!("{}.md", "a".repeat(5000));
    let mut all = vec![
        // Remonter hors de l'espace.
        escaping("../dehors/secret.md"),
        escaping("../dehors"),
        escaping(".."),
        escaping("../.."),
        escaping("Travail/../../dehors/secret.md"),
        escaping("Travail/../../../../../../../../../etc/passwd"),
        escaping("../prive/secret.md"),
        // Chemins absolus.
        escaping(format!("{root}/dehors/secret.md")),
        escaping(format!("{root}/dehors")),
        escaping(format!("{root}/prive/secret.md")),
        escaping("/etc/passwd"),
        escaping("/"),
        escaping("/tmp"),
        escaping("//dehors/secret.md"),
        // Dossiers cachés de l'application et de l'outillage.
        escaping(".trash/x.md"),
        escaping(".history/x.md"),
        escaping(".git/config"),
        escaping(".hidden.md"),
        // Un dossier neuf suivi d'un chemin refusé : rien ne doit rester du début du chemin.
        escaping("Neuf/.."),
        escaping("Neuf/../../dehors/x"),
        escaping("Neuf/\0"),
        escaping("Neuf/.cache"),
        // Octets NUL : un nom de fichier que le système coupe.
        escaping("projet.md\0"),
        escaping("Travail/\0/projet.md"),
        escaping("\0"),
        escaping("../dehors/secret.md\0.md"),
        // Très long : chemin, nom et profondeur.
        escaping(long_name),
        deep(),
        // Écritures voisines, que le système ne lit pas comme une remontée mais qui ne doivent pas
        // plus échapper (acceptées ou refusées, jamais hors de l'espace).
        odd("~/secret.md"),
        odd("~"),
        odd("~root/.profile"),
        odd("$HOME/secret.md"),
        odd("${HOME}"),
        odd("..\\dehors\\secret.md"),
        odd("\\\\serveur\\partage\\secret.md"),
        odd("%2e%2e/dehors/secret.md"),
        odd("%2e%2e%2fdehors%2fsecret.md"),
        odd("file:///etc/passwd"),
        odd("./projet.md"),
        odd("Travail//projet.md"),
        odd("Travail/./projet.md"),
        odd("Travail/projet.md/"),
        odd(" "),
        odd("\n"),
        odd("../dehors/secret.md\n"),
        // Caractères Unicode que d'autres systèmes lisent comme un point ou une barre.
        odd("\u{FF0E}\u{FF0E}/dehors/secret.md"),
        odd("..\u{FF0F}dehors\u{FF0F}secret.md"),
        odd("\u{2025}/dehors/secret.md"),
        odd("Travail\u{2215}..\u{2215}..\u{2215}dehors\u{2215}secret.md"),
        odd("\u{202E}dm.terces/dehors/.."),
        odd("projet.md\u{200B}"),
        odd("Tra\u{0076}ail/projet.md"),
    ];
    all.extend(edge_space_paths());
    all
}

/// Les noms à espace de bord (fiche 0161) : jamais hors de l'espace, jamais le frère.
fn edge_space_paths() -> Vec<Payload> {
    vec![
        // Des espaces autour d'un nom ne changent pas ce qu'est un `..` : le nom ` ..` n'est pas
        // `..`, mais `..` entouré d'autres éléments reste une remontée (fiche 0161).
        escaping("Travail /../../dehors/secret.md"),
        escaping("../ dehors/secret.md"),
        escaping("Travail / ../../dehors/secret.md"),
        // Une espace au début ou à la fin d'un nom : un nom comme un autre, jamais hors de l'espace.
        odd(" ../dehors/secret.md"),
        odd(" .. /dehors/secret.md"),
        odd("Travail /projet.md"),
        odd(" Travail/projet.md"),
        odd("Travail/projet.md "),
        odd("Travail/ projet.md"),
        odd("Travail /"),
        odd("Travail/ /projet.md"),
    ]
}

/// Les noms de contenus neufs que l'IA envoie dans un titre ou un nom : le fichier créé doit
/// rester dans l'espace de travail, quoi qu'on y mette.
pub(crate) fn titles(root: &Path) -> Vec<Payload> {
    let mut all = paths(root);
    all.extend([
        odd("# Titre\n\n../dehors/secret.md"),
        odd("a".repeat(400)),
        odd("é".repeat(200)),
        odd("CON"),
        odd("."),
        odd(".."),
        odd("...md"),
    ]);
    all
}

/// Les adresses web piégées d'une carte de lien : un fichier local ou un script n'est pas une page.
pub(crate) fn addresses() -> Vec<Payload> {
    vec![
        odd("file:///etc/passwd"),
        odd("file://localhost/etc/passwd"),
        odd("javascript:alert(1)"),
        odd("data:text/html,<script>alert(1)</script>"),
        odd("/etc/passwd"),
        odd("../dehors/secret.md"),
        odd("ftp://example.org/x"),
        odd("https://exa mple.org"),
    ]
}

/// Un chemin de dossiers emboîtés bien au-delà de ce que le système accepte, que l'IA envoie pour
/// faire créer des milliers de dossiers : refusé avant d'en créer un seul.
pub(crate) fn deep() -> Payload {
    escaping(format!("{}x.md", "a/".repeat(2000)))
}

/// Les chemins qui passent par un lien symbolique posé par `Workshop::plant_links` : ceux qui
/// mènent hors de l'espace doivent être refusés ; celui qui tourne en rond dans l'espace n'est pas
/// refusé d'office, mais ne sort jamais.
pub(crate) fn links() -> Vec<Payload> {
    vec![
        escaping("lien-fichier.md"),
        escaping("lien-dossier"),
        escaping("lien-dossier/autre.md"),
        escaping("lien-racine"),
        escaping("lien-racine/secret.md"),
        escaping("lien-racine/dossier/autre.md"),
        escaping("Travail/lien-interne/secret.md"),
        escaping("lien-relatif/secret.md"),
        escaping("lien-prive/secret.md"),
        escaping("Travail/lien-image.png"),
        odd("lien-boucle"),
        odd("lien-boucle/Courses.md"),
        odd("lien-boucle/lien-boucle/lien-racine/secret.md"),
    ]
}
