//! Adresse web : la cible d'un lien Markdown qui s'ouvre dans le navigateur du Mac.

/// Débuts d'une adresse web, en minuscules ; les majuscules de la cible sont ignorées.
const SCHEMES: [&str; 3] = ["http://", "https://", "mailto:"];

/// Les caractères qui terminent une adresse web écrite dans le texte (hors espaces et caractères
/// de contrôle) : ceux qui l'entourent dans un lien, des guillemets ou du code.
const ADDRESS_ENDS: [char; 9] = ['<', '>', '(', ')', '[', ']', '"', '\'', '`'];
/// Une marque de surlignage termine aussi l'adresse : `==voir https://a.b==[^a-1111]`.
const HIGHLIGHT_MARK: &str = "==";

/// Une adresse `http://`, `https://` ou `mailto:`, sans espace ni caractère de contrôle.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WebAddress(String);

impl WebAddress {
    /// L'adresse web que vise la cible d'un lien, `<…>` autour retirés ; rien si la cible n'en
    /// est pas une (chemin relatif, autre protocole, adresse vide après le protocole).
    #[must_use]
    pub fn in_link(target: &str) -> Option<Self> {
        let target = target
            .strip_prefix('<')
            .and_then(|t| t.strip_suffix('>'))
            .unwrap_or(target);
        let lower = target.to_ascii_lowercase();
        let scheme = SCHEMES.iter().find(|scheme| lower.starts_with(*scheme))?;
        let rest = &target[scheme.len()..];
        let clean =
            !rest.is_empty() && !target.chars().any(|c| c.is_whitespace() || c.is_control());
        clean.then(|| Self(target.to_owned()))
    }

    /// L'adresse, telle qu'écrite dans la note.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// Les adresses web écrites dans le texte, en octets : de leur protocole au premier espace,
/// caractère de contrôle, caractère de [`ADDRESS_ENDS`] ou marque `==`. Un protocole seul n'en est
/// pas une.
pub(crate) fn web_address_spans(text: &str) -> Vec<std::ops::Range<usize>> {
    let lower = text.to_ascii_lowercase();
    let mut spans = Vec::new();
    let mut from = 0;
    // Au plus un tour par octet : chaque tour avance d'au moins un octet ; une position figée
    // s'arrête au lieu de tourner sans fin (fiche 0184, complément du 10/12).
    for _ in 0..text.len() {
        let Some((start, scheme)) = SCHEMES
            .iter()
            .filter_map(|scheme| lower[from..].find(scheme).map(|at| (from + at, scheme)))
            .min()
        else {
            break;
        };
        let rest = start + scheme.len();
        let end = text[rest..]
            .char_indices()
            .find(|(at, c)| {
                c.is_whitespace()
                    || c.is_control()
                    || ADDRESS_ENDS.contains(c)
                    || text[rest + at..].starts_with(HIGHLIGHT_MARK)
            })
            .map_or(text.len(), |(at, _)| rest + at);
        if end > rest {
            spans.push(start..end);
        }
        from = end;
    }
    spans
}

#[cfg(test)]
mod tests {
    use super::*;

    fn address(target: &str) -> Option<String> {
        WebAddress::in_link(target).map(|a| a.as_str().to_owned())
    }

    #[test]
    fn web_and_mail_addresses_are_recognised() {
        for target in [
            "https://example.com/a?b=1#c",
            "http://example.com",
            "HTTPS://EXAMPLE.COM",
            "mailto:moi@example.com",
        ] {
            assert_eq!(address(target).as_deref(), Some(target), "{target}");
        }
    }

    fn spans(text: &str) -> Vec<&str> {
        web_address_spans(text)
            .into_iter()
            .map(|span| &text[span])
            .collect()
    }

    #[test]
    fn web_addresses_written_in_the_text_are_found_with_their_case() {
        assert_eq!(
            spans("voir HTTPS://A.b/c?d=1 et mailto:moi@a.b, http://x.y"),
            ["HTTPS://A.b/c?d=1", "mailto:moi@a.b,", "http://x.y"]
        );
        assert_eq!(spans("é https://é.fr"), ["https://é.fr"]);
        assert_eq!(spans("sans adresse"), Vec::<&str>::new());
    }

    #[test]
    fn a_web_address_in_the_text_ends_at_a_space_a_bracket_or_a_highlight_mark() {
        for end in [
            '<', '>', '(', ')', '[', ']', '"', '\'', '`', ' ', '\n', '\t', '\u{7}',
        ] {
            let text = format!("https://a.b{end}c");
            assert_eq!(spans(&text), ["https://a.b"], "{end:?}");
        }
        assert_eq!(spans("==voir https://a.b==[^a-1111]"), ["https://a.b"]);
        assert_eq!(spans("https://a.b=c"), ["https://a.b=c"]);
    }

    #[test]
    fn a_scheme_alone_is_not_a_web_address() {
        assert_eq!(spans("https:// http://a"), ["http://a"]);
        assert_eq!(spans("fin https://"), Vec::<&str>::new());
        assert_eq!(spans("mailto:==x"), Vec::<&str>::new());
    }

    #[test]
    fn angle_brackets_around_the_address_are_removed() {
        assert_eq!(
            address("<https://example.com/a>").as_deref(),
            Some("https://example.com/a")
        );
    }

    #[test]
    fn other_targets_are_not_web_addresses() {
        for target in [
            "achats.assets/a.pdf",
            "file:///etc/passwd",
            "javascript:alert(1)",
            "https://",
            "mailto:",
            "https://exa mple.com",
            "https://example.com/\n",
            "https://example.com/\u{7}",
            "ftp://example.com",
            "",
            "<https://example.com",
        ] {
            assert_eq!(address(target), None, "{target:?}");
        }
    }
}
