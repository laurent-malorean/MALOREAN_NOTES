//! Les exceptions motivées au refus d'un chemin piégé, lues de `exceptions.txt` (embarqué : un test
//! ne lit pas le disque de l'espace de travail).

/// Le fichier des exceptions.
const TEXT: &str = include_str!("exceptions.txt");

/// Une exception : l'outil, son champ, et pourquoi elle est permise.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Exception {
    pub(crate) tool: String,
    pub(crate) field: String,
    pub(crate) reason: String,
}

/// Les exceptions écrites, dans l'ordre du fichier ; les lignes vides et `#` sont des commentaires.
pub(crate) fn all() -> Vec<Exception> {
    parse(TEXT)
}

fn parse(text: &str) -> Vec<Exception> {
    text.lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.starts_with('#'))
        .map(|line| {
            let mut parts = line.splitn(3, '|').map(str::trim);
            Exception {
                tool: parts.next().unwrap_or_default().to_owned(),
                field: parts.next().unwrap_or_default().to_owned(),
                reason: parts.next().unwrap_or_default().to_owned(),
            }
        })
        .collect()
}

/// Vrai si `tool`, pour son champ `field`, peut répondre par un résultat vide à un chemin refusé.
pub(crate) fn allows(tool: &str, field: &str) -> bool {
    all()
        .iter()
        .any(|exception| exception.tool == tool && exception.field == field)
}

#[test]
fn a_line_is_read_as_a_tool_a_field_and_a_reason() {
    let read = parse("# commentaire\n\nlist_tags | path | parce que | encore\n");
    assert_eq!(read.len(), 1);
    assert_eq!(read[0].tool, "list_tags");
    assert_eq!(read[0].field, "path");
    assert_eq!(read[0].reason, "parce que | encore");
}
