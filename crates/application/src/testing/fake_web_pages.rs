//! Faux Internet, en mémoire : des pages et des images par adresse, et les adresses demandées.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};

use domain::WebAddress;

use crate::{WebImage, WebPages};

/// Internet en mémoire : une adresse inconnue ne se lit pas.
#[derive(Debug, Default)]
pub struct FakeWebPages {
    pages: HashMap<String, String>,
    images: HashMap<String, WebImage>,
    asked: Mutex<Vec<String>>,
}

impl FakeWebPages {
    /// La page `address` a ce HTML.
    #[must_use]
    pub fn with_page(mut self, address: &str, html: &str) -> Self {
        self.pages.insert(address.to_owned(), html.to_owned());
        self
    }

    /// L'image `address` a ce type et ces octets.
    #[must_use]
    pub fn with_image(mut self, address: &str, media_type: &str, bytes: &[u8]) -> Self {
        let image = WebImage {
            media_type: media_type.to_owned(),
            bytes: bytes.to_vec(),
        };
        self.images.insert(address.to_owned(), image);
        self
    }

    /// Les adresses demandées, pages et images, dans l'ordre.
    pub fn asked(&self) -> Vec<String> {
        self.asked
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    fn ask(&self, address: &WebAddress) {
        self.asked
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push(address.as_str().to_owned());
    }
}

impl WebPages for FakeWebPages {
    fn page(&self, address: &WebAddress) -> Option<String> {
        self.ask(address);
        self.pages.get(address.as_str()).cloned()
    }

    fn image(&self, address: &WebAddress) -> Option<WebImage> {
        self.ask(address);
        self.images.get(address.as_str()).cloned()
    }
}
