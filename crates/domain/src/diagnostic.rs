//! Le diagnostic local (fiche 0169) : un texte que l'utilisateur lit, puis enregistre où il veut
//! avant de le transmettre à qui l'aide. Il ne contient que : la version et le commit, l'état des
//! composants (identifiants fixes), quelques réglages non sensibles, et des extraits du journal
//! technique **reconstruits** champ par champ. Jamais un titre, un contenu, un nom de fichier ou de
//! dossier, un chemin, un jeton : chaque valeur qui vient de l'extérieur est validée par sa forme ou
//! masquée, même celle du journal, déjà expurgé à l'écriture (défense en profondeur).
//!
//! Le texte est écrit en identifiants fixes et en anglais, dans toutes les langues de l'interface :
//! celui qui aide le lit sans traduction. Rien ici ne lit le disque.

use crate::health::ComponentHealth;
use crate::json::Json;
use crate::{MeaningModel, Moment};

/// Combien de lignes du journal le diagnostic reprend, les plus récentes.
pub const LOG_EXCERPT_LINES: usize = 100;

/// Où macOS range les rapports de plantage de l'application : indiqué seulement, jamais lu.
pub const CRASH_REPORTS_FOLDER: &str = "~/Library/Logs/DiagnosticReports";

/// La longueur au-delà de laquelle une valeur du journal est coupée, en caractères.
const VALUE_LIMIT: usize = 300;

/// Ce qui remplace un mot qui ressemble à un chemin.
const PATH_MARK: &str = "<path>";
/// Ce qui remplace un mot qui ressemble à une adresse électronique.
const ADDRESS_MARK: &str = "<address>";
/// Ce qui remplace un nom de fichier.
const FILE_MARK: &str = "<file>";
/// Ce qui remplace un mot qui ressemble à un jeton ou à un secret.
const SECRET_MARK: &str = "<secret>";
/// Ce qui remplace un texte entre guillemets : un titre, un nom.
const QUOTED_MARK: &str = "<text>";

/// Au-delà de cette longueur, un mot fait seulement de caractères de jeton est un secret.
const SECRET_LENGTH: usize = 32;
/// Au-delà de cette longueur, un mot de caractères de jeton qui mêle lettres et chiffres est un secret.
const SECRET_MIXED_LENGTH: usize = 20;

/// Les débuts connus de jetons : un mot qui commence ainsi (majuscules ignorées) est un secret.
const SECRET_PREFIXES: [&str; 8] = [
    "sk-",
    "ghp_",
    "gho_",
    "github_pat_",
    "xox",
    "eyj",
    "akia",
    "bearer",
];

/// Les réglages non sensibles que le diagnostic reprend : jamais un nom d'espace de travail ni un chemin.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DiagnosticSettings {
    /// La langue de l'interface choisie (code de langue) ; rien : la langue du Mac.
    pub interface_language: Option<String>,
    /// La langue de la saisie vocale choisie ; rien : la langue du Mac.
    pub voice_language: Option<String>,
    /// Le modèle de sens choisi.
    pub meaning_model: MeaningModel,
    /// Le nombre d'espaces de travail connus (leur nombre seulement).
    pub workspaces: usize,
}

/// Ce que le diagnostic dit.
#[derive(Debug, Clone, Copy)]
pub struct DiagnosticInput<'a> {
    /// Le numéro de version de l'application.
    pub version: &'a str,
    /// Le commit dont elle est construite, s'il est su.
    pub commit: Option<&'a str>,
    /// Le commit avait des modifications non commitées à la compilation.
    pub modified: bool,
    /// L'état de chaque composant.
    pub components: &'a [ComponentHealth],
    /// Les réglages non sensibles ; rien s'ils n'ont pas pu être lus.
    pub settings: Option<&'a DiagnosticSettings>,
    /// Les lignes du journal technique, des plus anciennes aux plus récentes, telles que lues.
    pub log_lines: &'a [String],
}

/// Le nom proposé pour enregistrer le diagnostic : `malorean-diagnostic-AAAA-MM-JJ.txt`.
#[must_use]
pub fn diagnostic_file_name(day: &Moment) -> String {
    let (year, month, day, _, _) = day.parts();
    format!("malorean-diagnostic-{year:04}-{month:02}-{day:02}.txt")
}

/// Vrai si `text` est fait de lettres et chiffres ASCII, de `.`, `+` et `-`, et tient en `limit`.
fn plain_token(text: &str, limit: usize) -> bool {
    !text.is_empty()
        && text.len() <= limit
        && text
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '+' | '-'))
}

/// La version, telle quelle si elle a la forme d'un numéro de version ; sinon « unknown ».
fn version_text(version: &str) -> &str {
    if plain_token(version, 40) {
        version
    } else {
        "unknown"
    }
}

/// Le commit, tel quel s'il est hexadécimal minuscule de 7 à 40 caractères ; sinon « unknown ».
fn commit_text(commit: Option<&str>) -> &str {
    commit
        .filter(|c| {
            (7..=40).contains(&c.len())
                && c.chars()
                    .all(|ch| ch.is_ascii_digit() || ('a'..='f').contains(&ch))
        })
        .unwrap_or("unknown")
}

/// Un code de langue (`fr`, `pt-BR`, `fr-FR`) ; sinon « unknown ». Rien : « automatic ».
fn language_text(language: Option<&str>) -> &str {
    match language {
        None => "automatic",
        Some(code)
            if plain_token(code, 12)
                && code.starts_with(|c: char| c.is_ascii_alphabetic())
                && !code.contains(['.', '+']) =>
        {
            code
        }
        Some(_) => "unknown",
    }
}

/// Retire les extrémités de ponctuation d'un mot, pour juger ce qu'il dit.
fn core(word: &str) -> &str {
    word.trim_matches(|c: char| {
        matches!(c, '.' | ',' | ';' | ':' | '!' | '?' | '(' | ')' | '[' | ']')
    })
}

/// Un mot qui porte une extension de fichier : un nom, une lettre au moins avant et après le dernier point.
fn has_file_extension(word: &str) -> bool {
    let Some((stem, extension)) = word.rsplit_once('.') else {
        return false;
    };
    stem.chars().any(char::is_alphabetic)
        && (1..=8).contains(&extension.len())
        && extension.chars().all(|c| c.is_ascii_alphanumeric())
        && extension.chars().any(|c| c.is_ascii_alphabetic())
}

/// Un mot qui ressemble à un jeton : un début connu, un long mot de caractères de jeton, ou un mot
/// plus court qui mêle lettres et chiffres.
fn looks_secret(word: &str) -> bool {
    let lower = word.to_ascii_lowercase();
    if SECRET_PREFIXES
        .iter()
        .any(|prefix| lower.starts_with(prefix))
    {
        return true;
    }
    let token = word
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '+' | '=' | '.'));
    if !token {
        return false;
    }
    let letters = word.chars().any(|c| c.is_ascii_alphabetic());
    let digits = word.chars().any(|c| c.is_ascii_digit());
    word.len() >= SECRET_LENGTH || (word.len() >= SECRET_MIXED_LENGTH && letters && digits)
}

/// Ce que devient un mot : lui-même, ou la marque de ce qu'il ressemble.
fn scrub_word(word: &str) -> &str {
    if word.contains(['/', '\\', '~']) {
        return PATH_MARK;
    }
    if word.contains('@') {
        return ADDRESS_MARK;
    }
    let core = core(word);
    if looks_secret(core) {
        SECRET_MARK
    } else if has_file_extension(core) {
        FILE_MARK
    } else {
        word
    }
}

/// Remplace chaque texte entre guillemets (`« … »`, `“ … ”`, `" … "`) par une marque : un titre ou un
/// nom y est le plus souvent cité. Un guillemet jamais refermé masque la fin du texte.
fn without_quoted(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut closing: Option<char> = None;
    for c in text.chars() {
        match closing {
            Some(end) if c == end => {
                closing = None;
                out.push_str(QUOTED_MARK);
            }
            Some(_) => {}
            None => match c {
                '«' => closing = Some('»'),
                '“' => closing = Some('”'),
                '"' => closing = Some('"'),
                _ => out.push(c),
            },
        }
    }
    if closing.is_some() {
        out.push_str(QUOTED_MARK);
    }
    out
}

/// Le texte sur une seule ligne, chaque mot jugé (adresse, jeton, nom de fichier, texte entre
/// guillemets : masqués), coupé à [`VALUE_LIMIT`] caractères. Un chemin peut contenir des espaces
/// (un nom de dossier de l'utilisateur) : au premier mot qui en a l'allure, tout le reste du texte
/// est remplacé par la marque du chemin. C'est la seule règle d'expurgation du projet : le journal
/// technique l'applique à chaque valeur qu'il écrit, le diagnostic à chaque valeur qu'il relit.
#[must_use]
pub fn scrub_text(text: &str) -> String {
    let cleaned = without_quoted(text);
    let mut words: Vec<&str> = Vec::new();
    for word in cleaned.split_whitespace() {
        let masked = scrub_word(word);
        words.push(masked);
        if masked == PATH_MARK {
            break;
        }
    }
    let joined = words.join(" ");
    if joined.chars().count() <= VALUE_LIMIT {
        return joined;
    }
    let cut: String = joined.chars().take(VALUE_LIMIT).collect();
    format!("{cut}…")
}

/// Ce qui remplace un identifiant (opération, résultat, code) qui n'a pas la forme d'un identifiant.
const VALUE_MARK: &str = "<value>";

/// Un identifiant du journal (opération, résultat, code, module) : tel quel s'il a la forme d'un
/// identifiant fixe (minuscules, chiffres, `_`, `-`, `.`, `:`), sinon masqué. La forme ne dit pas tout :
/// un titre écrit en minuscules sans espace passerait ; le journal, lui, ne peut pas en porter (ses
/// champs sont des mots fixes, gardés par `scripts/controle-journal-technique.sh`).
fn identifier(text: &str) -> &str {
    let shape = !text.is_empty()
        && text.chars().all(|c| {
            c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '_' | '-' | '.' | ':')
        });
    if shape && !looks_secret(text) {
        text
    } else {
        VALUE_MARK
    }
}

/// Vrai si `text` a la forme d'une date du journal : `2026-12-04T10:00:00.000Z`.
fn timestamp_shape(text: &str) -> bool {
    text.len() <= 30
        && text.starts_with(|c: char| c.is_ascii_digit())
        && text
            .chars()
            .all(|c| c.is_ascii_digit() || matches!(c, '-' | ':' | 'T' | '.' | 'Z'))
}

/// Un nombre du journal (corrélation, durée) : des chiffres seulement, 12 au plus.
fn number(value: &Json) -> Option<&str> {
    match value {
        Json::Number(digits)
            if !digits.is_empty()
                && digits.len() <= 12
                && digits.chars().all(|c| c.is_ascii_digit()) =>
        {
            Some(digits)
        }
        _ => None,
    }
}

/// Une ligne du journal, reconstruite des seuls champs permis ; rien si elle n'est pas une ligne du
/// journal (pas du JSON, pas un objet, sans date ni niveau lisibles).
fn log_line(raw: &str) -> Option<String> {
    let json = Json::parse(raw).ok()?;
    let ts = json
        .get("ts")
        .and_then(Json::as_str)
        .filter(|ts| timestamp_shape(ts))?;
    let level = json
        .get("level")
        .and_then(Json::as_str)
        .filter(|level| matches!(*level, "ERROR" | "WARN" | "INFO" | "DEBUG" | "TRACE"))?;
    let component = json.get("component").and_then(Json::as_str).unwrap_or("");
    let mut parts = vec![
        ts.to_owned(),
        level.to_owned(),
        identifier(component).to_owned(),
    ];
    for key in ["correlation", "duration_ms"] {
        if let Some(digits) = json.get(key).and_then(number) {
            parts.push(format!("{key}={digits}"));
        }
    }
    for key in ["operation", "result", "code"] {
        if let Some(value) = json.get(key).and_then(Json::as_str) {
            parts.push(format!("{key}={}", identifier(value)));
        }
    }
    if let Some(version) = json.get("version").and_then(Json::as_str) {
        parts.push(format!("version={}", version_text(version)));
    }
    for key in ["cause", "message"] {
        if let Some(value) = json.get(key).and_then(Json::as_str) {
            parts.push(format!("{key}=\"{}\"", scrub_text(value)));
        }
    }
    Some(parts.join(" "))
}

/// Les lignes des réglages du diagnostic.
fn settings_lines(settings: Option<&DiagnosticSettings>) -> Vec<String> {
    let Some(settings) = settings else {
        return vec!["  unreadable".to_owned()];
    };
    vec![
        format!(
            "  interface-language: {}",
            language_text(settings.interface_language.as_deref())
        ),
        format!(
            "  voice-language: {}",
            language_text(settings.voice_language.as_deref())
        ),
        format!("  meaning-model: {}", settings.meaning_model.name()),
        format!("  workspaces: {}", settings.workspaces),
    ]
}

/// La ligne du commit : « unknown » sans commit valide, « (uncommitted changes) » s'il avait des modifications.
fn commit_line(input: &DiagnosticInput<'_>) -> String {
    let suffix = if input.modified && input.commit.is_some() {
        " (uncommitted changes)"
    } else {
        ""
    };
    format!("commit: {}{suffix}", commit_text(input.commit))
}

/// Le diagnostic, prêt à lire et à enregistrer.
#[must_use]
pub fn render_diagnostic(input: &DiagnosticInput<'_>) -> String {
    let mut lines = vec![
        "MALOREAN Notes diagnostic".to_owned(),
        "Produced locally. Nothing is sent anywhere: read it, then save it where you want."
            .to_owned(),
        String::new(),
        format!("version: {}", version_text(input.version)),
        commit_line(input),
        String::new(),
        "components:".to_owned(),
    ];
    lines.extend(input.components.iter().map(|health| {
        format!(
            "  {}: {} ({})",
            health.component.id(),
            health.status().id(),
            health.reason.id()
        )
    }));
    lines.extend(["".to_owned(), "settings:".to_owned()]);
    lines.extend(settings_lines(input.settings));
    let kept: Vec<String> = input
        .log_lines
        .iter()
        .filter_map(|raw| log_line(raw))
        .collect();
    lines.extend([
        String::new(),
        format!("technical-log (most recent lines, {} kept):", kept.len()),
    ]);
    lines.extend(kept.iter().map(|line| format!("  {line}")));
    lines.extend([
        format!(
            "  lines-not-recognised: {}",
            input.log_lines.len() - kept.len()
        ),
        String::new(),
        format!("crash-reports: macOS keeps them in {CRASH_REPORTS_FOLDER} (not read)"),
        String::new(),
    ]);
    lines.join("\n")
}

#[cfg(test)]
#[path = "diagnostic_tests.rs"]
mod tests;
