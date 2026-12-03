//! Le commit de la version (fiche 0165) : la règle qui décide, à la compilation, quel commit l'application
//! dit être. Fichier partagé : `build.rs` l'inclut (il lui donne les réponses de Git), et
//! `tests/build_commit.rs` le joue sans Git.

/// Le nombre de caractères du commit que l'application garde (`git rev-parse --short=12`).
const LENGTH: usize = 12;
/// Le plus court et le plus long numéro de commit que Git écrit (SHA-1, forme abrégée ou entière).
const SHORTEST: usize = 7;
const LONGEST: usize = 40;

/// Le commit dont l'application est construite.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Commit {
    /// Ses 12 premiers caractères hexadécimaux (moins si Git en a donné moins).
    pub(crate) hash: String,
    /// L'arbre de travail avait des changements suivis non commités à la compilation.
    pub(crate) modified: bool,
}

/// Le commit de la version : celui de Git (`git`, sa réponse à `rev-parse`, et si des changements suivis ne sont
/// pas commités), sinon celui de `GITHUB_SHA` (archive des sources, sans Git) ; rien si aucun n'est un numéro de
/// commit (l'application dit « inconnu »). Une réponse qui n'est pas un numéro (chemin, nom de machine, message
/// d'erreur) n'est jamais gardée.
pub(crate) fn resolve(
    git: Option<&str>,
    modified: bool,
    github_sha: Option<&str>,
) -> Option<Commit> {
    if let Some(hash) = git.and_then(hash_of) {
        return Some(Commit { hash, modified });
    }
    github_sha.and_then(hash_of).map(|hash| Commit {
        hash,
        modified: false,
    })
}

/// Les 12 premiers caractères de `text` s'il est un numéro de commit : 7 à 40 caractères hexadécimaux minuscules.
fn hash_of(text: &str) -> Option<String> {
    let text = text.trim();
    let valid = (SHORTEST..=LONGEST).contains(&text.len())
        && text
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte));
    valid.then(|| text.chars().take(LENGTH).collect())
}
