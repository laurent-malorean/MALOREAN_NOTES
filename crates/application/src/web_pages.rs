//! Lire une page web, une seule fois, à l'ajout d'une adresse web dans l'Inbox (spécification
//! `doc/specs/inbox.md` § 7, fiche 0186) : le port, et la session qui n'en lit aucune.

use std::fmt::Debug;

use domain::WebAddress;

/// Une image reçue d'Internet : son type (`image/png`) et ses octets.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WebImage {
    /// Le type annoncé par le site.
    pub media_type: String,
    /// Les octets reçus.
    pub bytes: Vec<u8>,
}

/// Ce qui lit une page ou une image sur Internet, dans des bornes courtes (délai, taille,
/// redirections) et sans cookies. Un échec n'est jamais une erreur : rien n'est rendu, et l'élément
/// garde l'adresse seule.
pub trait WebPages: Send + Sync + Debug {
    /// Le HTML de la page `address`, ou rien (site qui bloque, réseau absent, délai, page trop
    /// grosse, pas du HTML).
    fn page(&self, address: &WebAddress) -> Option<String>;

    /// L'image `address`, ou rien (échec, délai, image trop grosse, pas une image).
    fn image(&self, address: &WebAddress) -> Option<WebImage>;
}

/// Aucune lecture : une session sans accès à Internet (tests, essai de l'application) garde
/// l'adresse seule.
#[derive(Debug, Default)]
pub struct NoWebPages;

impl WebPages for NoWebPages {
    fn page(&self, _address: &WebAddress) -> Option<String> {
        None
    }

    fn image(&self, _address: &WebAddress) -> Option<WebImage> {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn no_web_pages_reads_nothing() {
        let address = WebAddress::in_link("https://exemple.org").unwrap();
        assert_eq!(NoWebPages.page(&address), None);
        assert_eq!(NoWebPages.image(&address), None);
    }
}
