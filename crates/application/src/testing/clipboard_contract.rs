//! Contrat du presse-papiers : joué à l'identique sur le faux et sur le vrai presse-papiers du Mac.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use crate::Clipboard;

/// Un presse-papiers, et de quoi relire ce qui y a été posé.
pub trait ReadableClipboard: Clipboard {
    /// Le texte mis en forme (s'il y en a un), puis le texte brut, posés en dernier ; rien s'il
    /// n'y a pas de texte brut.
    fn read(&self) -> Option<(Option<String>, String)>;

    /// Une autre application pose le texte brut `text`.
    fn change_elsewhere(&self, text: &str);
}

/// Joue tout le contrat sur `clipboard`.
pub fn clipboard_contract(clipboard: &impl ReadableClipboard) {
    both_formats_are_put_together(clipboard);
    a_copy_replaces_the_last_one(clipboard);
    plain_text_is_put_alone(clipboard);
    the_plain_text_is_read_whoever_put_it(clipboard);
}

fn the_plain_text_is_read_whoever_put_it(clipboard: &impl ReadableClipboard) {
    clipboard.copy_plain_text("coupé").unwrap();
    assert_eq!(clipboard.plain_text().as_deref(), Some("coupé"));
    clipboard.copy_rich_text("<p>riche</p>", "riche").unwrap();
    assert_eq!(clipboard.plain_text().as_deref(), Some("riche"));
    clipboard.change_elsewhere("ailleurs");
    assert_eq!(clipboard.plain_text().as_deref(), Some("ailleurs"));
}

fn both_formats_are_put_together(clipboard: &impl ReadableClipboard) {
    clipboard
        .copy_rich_text("<p><strong>Été</strong></p>", "Été")
        .unwrap();
    assert_eq!(
        clipboard.read(),
        Some((
            Some("<p><strong>Été</strong></p>".to_owned()),
            "Été".to_owned()
        ))
    );
}

fn a_copy_replaces_the_last_one(clipboard: &impl ReadableClipboard) {
    clipboard.copy_rich_text("<p>un</p>", "un").unwrap();
    clipboard.copy_rich_text("<p>deux</p>", "deux").unwrap();
    assert_eq!(
        clipboard.read(),
        Some((Some("<p>deux</p>".to_owned()), "deux".to_owned()))
    );
}

fn plain_text_is_put_alone(clipboard: &impl ReadableClipboard) {
    clipboard.copy_rich_text("<p>avant</p>", "avant").unwrap();
    clipboard
        .copy_plain_text("---\ntags: [été]\n---\n# Été\n\n**gras**\n")
        .unwrap();
    assert_eq!(
        clipboard.read(),
        Some((
            None,
            "---\ntags: [été]\n---\n# Été\n\n**gras**\n".to_owned()
        ))
    );
}
