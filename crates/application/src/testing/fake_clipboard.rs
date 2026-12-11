//! Faux presse-papiers, en mémoire (voir `clipboard_contract`).

use std::sync::{Mutex, PoisonError};

use crate::{Clipboard, StoreError};

/// Presse-papiers en mémoire : garde la dernière copie, ses formats.
#[derive(Debug, Default)]
pub struct InMemoryClipboard {
    copied: Mutex<Option<(Option<String>, String)>>,
}

impl InMemoryClipboard {
    /// La dernière copie : le texte mis en forme (aucun pour une copie en texte brut seul), puis
    /// le texte brut ; rien avant la première.
    pub fn copied(&self) -> Option<(Option<String>, String)> {
        self.copied
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }
}

impl Clipboard for InMemoryClipboard {
    fn copy_rich_text(&self, html: &str, text: &str) -> Result<(), StoreError> {
        *self.copied.lock().unwrap_or_else(PoisonError::into_inner) =
            Some((Some(html.to_owned()), text.to_owned()));
        Ok(())
    }

    fn copy_plain_text(&self, text: &str) -> Result<(), StoreError> {
        *self.copied.lock().unwrap_or_else(PoisonError::into_inner) = Some((None, text.to_owned()));
        Ok(())
    }

    fn plain_text(&self) -> Option<String> {
        self.copied().map(|(_, text)| text)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::clipboard_contract::{ReadableClipboard, clipboard_contract};

    impl ReadableClipboard for InMemoryClipboard {
        fn read(&self) -> Option<(Option<String>, String)> {
            self.copied()
        }

        fn change_elsewhere(&self, text: &str) {
            *self.copied.lock().unwrap_or_else(PoisonError::into_inner) =
                Some((None, text.to_owned()));
        }
    }

    #[test]
    fn honours_the_clipboard_contract() {
        let clipboard = InMemoryClipboard::default();
        assert_eq!(clipboard.copied(), None);
        assert_eq!(clipboard.plain_text(), None);
        clipboard_contract(&clipboard);
    }
}
