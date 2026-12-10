//! Hors macOS : ni export PDF ni impression. L'application est Mac uniquement et cette version
//! n'est jamais livrée : elle ne sert qu'à construire et tester le reste de l'api sous Linux, où
//! se joue sa mutation de nuit (fiche 0184, complément du 10/12). Sur le Mac, `pdf.rs` la remplace.

use std::ffi::c_void;

use tauri::{Runtime, Webview};

use crate::ApiError;

/// La raison donnée hors macOS.
const MAC_ONLY: &str = "l'impression n'existe que sur macOS";

/// Refuse l'export PDF : rien n'est écrit.
pub(crate) fn print_to_pdf(
    _webview: *mut c_void,
    _window: *mut c_void,
    _location: &str,
) -> Result<(), String> {
    Err(MAC_ONLY.to_owned())
}

/// Refuse l'impression : aucune fenêtre ne s'ouvre.
pub(crate) fn print_with_panel(_webview: *mut c_void, _window: *mut c_void) -> Result<(), String> {
    Err(MAC_ONLY.to_owned())
}

/// Fait `print` sans page ni fenêtre (aucune hors macOS) : la version de `pdf.rs` refuse.
pub(crate) async fn on_page<R: Runtime>(
    _webview: Webview<R>,
    print: impl FnOnce(*mut c_void, *mut c_void) -> Result<(), String> + Send + 'static,
) -> Result<Result<(), String>, ApiError> {
    Ok(print(std::ptr::null_mut(), std::ptr::null_mut()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn printing_and_the_pdf_export_are_refused_outside_macos() {
        let none = std::ptr::null_mut();
        let refused = Err(MAC_ONLY.to_owned());
        assert_eq!(print_with_panel(none, none), refused);
        assert_eq!(print_to_pdf(none, none, "/home/moi/Alpha.pdf"), refused);
    }
}
