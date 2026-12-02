//! Le texte propre d'un contenu : celui qu'on lit, sans en-tête YAML ni syntaxe Markdown. Une seule
//! règle sert l'extrait et l'aperçu d'un résultat de recherche (fiche 0132).

use crate::front_matter::split;

/// Longueur de l'aperçu d'un résultat, en caractères, sans le « … » qui le coupe.
pub const PLAIN_PREVIEW_LENGTH: usize = 400;
const ELLIPSIS: &str = "…";
const COMMENT_OPEN: &str = "<!--";
const COMMENT_CLOSE: &str = "-->";
const FENCES: [&str; 2] = ["```", "~~~"];
const BULLETS: [&str; 3] = ["- ", "* ", "+ "];
const TASKS: [&str; 3] = ["[ ] ", "[x] ", "[X] "];
const RULE_MARKS: [char; 3] = ['-', '*', '_'];
const DOUBLE_MARKS: [&str; 3] = ["**", "__", "~~"];

/// Le texte propre de `content` : sans en-tête YAML, sans commentaire `<!-- -->`, sans marque
/// Markdown (titres, citations, puces, cases à cocher, gras, italique, code, filets), un lien
/// réduit à son texte, un tableau réduit à ses cellules. Une ligne par ligne non vide.
#[must_use]
pub fn plain_text(content: &str) -> String {
    let (_, body) = split(content);
    let mut in_code = false;
    let mut lines: Vec<String> = Vec::new();
    for line in without_comments(body).lines() {
        let trimmed = line.trim();
        if FENCES.iter().any(|fence| trimmed.starts_with(fence)) {
            in_code = !in_code;
        } else if in_code {
            lines.push(trimmed.to_owned());
        } else if let Some(text) = plain_line(trimmed) {
            lines.push(text);
        }
    }
    lines.retain(|line| !line.is_empty());
    lines.join("\n")
}

/// L'aperçu d'un contenu de titre `title` : son texte propre sans la première ligne si elle redit
/// le titre, coupé par « … » au bout de [`PLAIN_PREVIEW_LENGTH`] caractères.
#[must_use]
pub fn preview(title: &str, content: &str) -> String {
    let text = plain_text(content);
    let body = match text.split_once('\n') {
        Some((first, rest)) if first == title => rest,
        None if text == title => "",
        _ => &text,
    };
    let mut start: String = body.chars().take(PLAIN_PREVIEW_LENGTH).collect();
    if body.chars().count() > PLAIN_PREVIEW_LENGTH {
        start.push_str(ELLIPSIS);
    }
    start
}

/// Le texte sans ses commentaires HTML ; un commentaire jamais fermé court jusqu'à la fin.
fn without_comments(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(open) = rest.find(COMMENT_OPEN) {
        out.push_str(&rest[..open]);
        let after = &rest[open + COMMENT_OPEN.len()..];
        match after.find(COMMENT_CLOSE) {
            Some(close) => rest = &after[close + COMMENT_CLOSE.len()..],
            None => return out,
        }
    }
    out.push_str(rest);
    out
}

/// Une ligne (déjà rognée) en texte propre ; rien pour un filet ou le trait d'un tableau.
fn plain_line(line: &str) -> Option<String> {
    if is_rule(line) || is_table_rule(line) {
        return None;
    }
    if line.starts_with('|') {
        let cells: Vec<String> = line
            .split('|')
            .map(|cell| inline(cell.trim()))
            .filter(|cell| !cell.is_empty())
            .collect();
        return Some(cells.join(" "));
    }
    Some(inline(block_content(line)))
}

/// Un filet : au moins trois `-`, `*` ou `_` identiques, et rien d'autre que des espaces.
fn is_rule(line: &str) -> bool {
    let marks: Vec<char> = line.chars().filter(|c| !c.is_whitespace()).collect();
    marks.len() >= 3 && RULE_MARKS.contains(&marks[0]) && marks.iter().all(|c| *c == marks[0])
}

/// Le trait sous l'en-tête d'un tableau : `|---|:--:|`.
fn is_table_rule(line: &str) -> bool {
    line.starts_with('|')
        && line.contains('-')
        && line.chars().all(|c| matches!(c, '|' | '-' | ':' | ' '))
}

/// La ligne sans sa marque de bloc : `#`, `>`, puce, numéro, case à cocher.
fn block_content(line: &str) -> &str {
    let mut rest = line;
    loop {
        let next = strip_block_mark(rest);
        if next == rest {
            return rest;
        }
        rest = next;
    }
}

fn strip_block_mark(line: &str) -> &str {
    let line = line.trim_start();
    let hashes = line.chars().take_while(|c| *c == '#').count();
    if (1..=6).contains(&hashes) {
        if let Some(rest) = line[hashes..].strip_prefix(' ') {
            return rest;
        }
        if line.len() == hashes {
            return "";
        }
    }
    if let Some(rest) = line.strip_prefix('>') {
        return rest;
    }
    if let Some(rest) = BULLETS.iter().find_map(|bullet| line.strip_prefix(bullet)) {
        return rest;
    }
    if let Some(rest) = TASKS.iter().find_map(|task| line.strip_prefix(task)) {
        return rest;
    }
    numbered(line).unwrap_or(line)
}

/// La suite d'une ligne de liste numérotée (`3. `, `3) `).
fn numbered(line: &str) -> Option<&str> {
    let digits = line.chars().take_while(char::is_ascii_digit).count();
    if digits == 0 {
        return None;
    }
    let rest = &line[digits..];
    rest.strip_prefix(". ").or_else(|| rest.strip_prefix(") "))
}

/// Le texte d'une ligne sans liens ni marques de mise en forme.
fn inline(text: &str) -> String {
    emphasis(&links(text)).trim().to_owned()
}

/// Les liens réduits à leur texte : `[[titre|texte]]`, `[[titre]]`, `[texte](adresse)`,
/// `![texte](adresse)`.
fn links(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let mut out = String::new();
    let mut i = 0;
    while i < chars.len() {
        match link_at(&chars, i) {
            Some((shown, next)) => {
                out.push_str(&shown);
                i = next;
            }
            None => {
                out.push(chars[i]);
                i += 1;
            }
        }
    }
    out
}

/// Le texte montré par le lien qui commence en `at`, et la place qui suit ce lien.
fn link_at(chars: &[char], at: usize) -> Option<(String, usize)> {
    let starts = |from: usize, pattern: &str| {
        pattern
            .chars()
            .enumerate()
            .all(|(k, c)| chars.get(from + k) == Some(&c))
    };
    let find = |from: usize, pattern: &str| (from..chars.len()).find(|j| starts(*j, pattern));
    if starts(at, "[[") {
        let close = find(at + 2, "]]")?;
        let inner: String = chars[at + 2..close].iter().collect();
        let shown = inner.rsplit('|').next().unwrap_or_default().to_owned();
        return Some((shown, close + 2));
    }
    let open = if starts(at, "![") { at + 1 } else { at };
    if !starts(open, "[") {
        return None;
    }
    // `open` est un `[` : chercher le `]` à partir de lui revient à le chercher à partir du caractère suivant.
    let close = find(open, "]")?;
    if !starts(close + 1, "(") {
        return None;
    }
    let end = find(close + 2, ")")?;
    Some((chars[open + 1..close].iter().collect(), end + 1))
}

/// Le texte sans les marques de gras, d'italique, de barré et de code.
fn emphasis(text: &str) -> String {
    let mut text = text.replace('`', "");
    for mark in DOUBLE_MARKS {
        text = text.replace(mark, "");
    }
    let chars: Vec<char> = text.chars().collect();
    let in_word = |c: Option<&char>| c.is_some_and(|c| c.is_alphanumeric());
    chars
        .iter()
        .enumerate()
        .filter(|(i, c)| {
            let mark = matches!(c, '*' | '_');
            let before = in_word(i.checked_sub(1).and_then(|p| chars.get(p)));
            let after = in_word(chars.get(i + 1));
            !(mark && before != after)
        })
        .map(|(_, c)| *c)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_yaml_header_is_dropped() {
        assert_eq!(
            plain_text("---\ntype: carte-mentale\ntags: [a]\n---\n# Lancement du produit\n"),
            "Lancement du produit"
        );
    }

    #[test]
    fn comments_are_dropped_inline_over_lines_and_unclosed() {
        assert_eq!(
            plain_text("Clients <!-- couleur: bleu --> bons"),
            "Clients  bons"
        );
        assert_eq!(plain_text("a <!-- x\ny --> b"), "a  b");
        assert_eq!(plain_text("a\n<!-- jamais fermé\nb"), "a");
        assert_eq!(plain_text("<!-- a --> <!-- b -->c"), " c".trim());
    }

    #[test]
    fn heading_marks_go_but_a_hash_without_space_stays() {
        assert_eq!(plain_text("# Un\n## Deux\n###### Six"), "Un\nDeux\nSix");
        assert_eq!(plain_text("#tag"), "#tag");
        assert_eq!(plain_text("####### sept"), "####### sept");
        assert_eq!(plain_text("#\ntexte"), "texte");
    }

    #[test]
    fn list_marks_task_boxes_and_quotes_go() {
        assert_eq!(plain_text("- a\n* b\n+ c"), "a\nb\nc");
        assert_eq!(plain_text("1. un\n12) deux"), "un\ndeux");
        assert_eq!(
            plain_text("- [ ] faire\n- [x] fait\n- [X] fait"),
            "faire\nfait\nfait"
        );
        assert_eq!(plain_text("> cité\n> > deux fois"), "cité\ndeux fois");
        assert_eq!(plain_text("  - imbriqué"), "imbriqué");
    }

    #[test]
    fn a_number_without_a_list_mark_stays() {
        assert_eq!(plain_text("2026 est là"), "2026 est là");
        assert_eq!(plain_text("3.5 litres"), "3.5 litres");
    }

    #[test]
    fn links_are_reduced_to_their_text() {
        assert_eq!(
            plain_text("Voir [[Budget]] et [[Réunion|la réunion]]."),
            "Voir Budget et la réunion."
        );
        assert_eq!(plain_text("[le site](https://a.b/c) ok"), "le site ok");
        assert_eq!(plain_text("![une image](a.png) fin"), "une image fin");
        assert_eq!(plain_text("[[ouvert"), "[[ouvert");
        assert_eq!(
            plain_text("[crochets] seuls et [a](b"),
            "[crochets] seuls et [a](b"
        );
    }

    #[test]
    fn a_closing_parenthesis_inside_the_link_text_does_not_end_the_link() {
        assert_eq!(plain_text("[a)b](u) fin"), "a)b fin");
        assert_eq!(plain_text("[](u) fin"), "fin");
    }

    #[test]
    fn emphasis_marks_go() {
        assert_eq!(
            plain_text("la **bêta fermée** et *l'équipe* et _ça_"),
            "la bêta fermée et l'équipe et ça"
        );
        assert_eq!(plain_text("__gras__ ~~barré~~ `code`"), "gras barré code");
    }

    #[test]
    fn stars_and_underscores_inside_text_stay() {
        assert_eq!(
            plain_text("2*3 et snake_case et a * b"),
            "2*3 et snake_case et a * b"
        );
    }

    #[test]
    fn rules_are_dropped() {
        assert_eq!(plain_text("a\n---\nb\n***\n___\n- - -"), "a\nb");
        assert_eq!(plain_text("--\n**a**"), "--\na");
    }

    #[test]
    fn code_fences_go_and_their_lines_stay() {
        assert_eq!(
            plain_text("```rust\nlet a = 1;\n```\nfin"),
            "let a = 1;\nfin"
        );
        assert_eq!(plain_text("~~~\n# pas un titre\n~~~"), "# pas un titre");
    }

    #[test]
    fn tables_are_reduced_to_their_cells() {
        assert_eq!(
            plain_text("| A | **B** |\n|---|:--:|\n| 1 | 2 |"),
            "A B\n1 2"
        );
        assert_eq!(plain_text("|-|"), "");
    }

    #[test]
    fn blank_lines_are_dropped_and_lines_kept() {
        assert_eq!(plain_text("a\n\n\n  \nb\r\nc"), "a\nb\nc");
        assert_eq!(plain_text(""), "");
    }

    #[test]
    fn the_preview_drops_the_title_line_and_is_cut() {
        assert_eq!(
            preview("Plan", "# Plan\n\nObjectif : **sortir**"),
            "Objectif : sortir"
        );
        assert_eq!(preview("Plan", "# Plan"), "");
        assert_eq!(preview("Plan", "Autre\nPlan"), "Autre\nPlan");
        let exact = "a".repeat(PLAIN_PREVIEW_LENGTH);
        assert_eq!(preview("T", &exact), exact);
        assert_eq!(preview("T", &format!("{exact}b")), format!("{exact}…"));
    }
}
