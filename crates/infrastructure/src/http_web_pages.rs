//! La lecture d'une page web par HTTP(S), une seule fois, à l'ajout d'une adresse web dans
//! l'Inbox (fiche 0186) : délai court, taille bornée, redirections bornées, aucun cookie gardé ni
//! envoyé, jamais vers le Mac lui-même ni le réseau local (même après une redirection). Un échec
//! n'est jamais une erreur : rien n'est rendu, et la cause va au journal technique.

use std::io::Read;
use std::time::Duration;

use application::{WebImage, WebPages};
use domain::WebAddress;
use domain::inbox::may_be_read;
use reqwest::blocking::{Client, Response};
use reqwest::header::CONTENT_TYPE;
use reqwest::redirect::Policy;

/// Les bornes d'une lecture.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WebBounds {
    /// Le temps laissé à une lecture entière (connexion, redirections, réception).
    pub duration: Duration,
    /// La taille d'une page, en octets au plus.
    pub page_bytes: u64,
    /// La taille d'une image, en octets au plus.
    pub image_bytes: u64,
    /// Le nombre de redirections suivies au plus.
    pub redirects: usize,
}

/// Les bornes de l'application : 5 secondes, une page de 2 Mo, une image de 5 Mo, 5 redirections.
pub const WEB_BOUNDS: WebBounds = WebBounds {
    duration: Duration::from_secs(5),
    page_bytes: 2 * 1024 * 1024,
    image_bytes: 5 * 1024 * 1024,
    redirects: 5,
};

/// Le nom que l'application donne au site, sans rien qui la désigne davantage.
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh) MALOREAN-Notes";

/// Les types d'une page HTML.
const PAGE_TYPES: [&str; 2] = ["text/html", "application/xhtml+xml"];

/// La lecture d'Internet de l'application.
#[derive(Debug, Clone)]
pub struct HttpWebPages {
    bounds: WebBounds,
    /// Les adresses du Mac et du réseau local sont-elles permises ? Jamais dans l'application ;
    /// seulement pour les tests, dont le faux serveur est sur le Mac.
    local: bool,
}

impl Default for HttpWebPages {
    fn default() -> Self {
        Self {
            bounds: WEB_BOUNDS,
            local: false,
        }
    }
}

impl HttpWebPages {
    /// Une lecture pour les tests : ces bornes, et le faux serveur local permis.
    #[cfg(feature = "testing")]
    #[must_use]
    pub fn for_tests(bounds: WebBounds) -> Self {
        Self {
            bounds,
            local: true,
        }
    }

    fn permitted(&self, address: &str) -> bool {
        self.local || may_be_read(address)
    }

    /// La réponse à `address`, réussie, de l'un des types `accepted` (`image/` : toute image) ;
    /// rien sinon.
    fn fetch(&self, address: &WebAddress, accepted: &[&str]) -> Option<(String, Response)> {
        if !self.permitted(address.as_str()) {
            return None;
        }
        let local = self.local;
        let redirects = self.bounds.redirects;
        let policy = Policy::custom(move |attempt| {
            if attempt.previous().len() > redirects {
                attempt.error("trop de redirections")
            } else if !local && !may_be_read(attempt.url().as_str()) {
                attempt.stop()
            } else {
                attempt.follow()
            }
        });
        let client = Client::builder()
            .timeout(self.bounds.duration)
            .connect_timeout(self.bounds.duration)
            .redirect(policy)
            .user_agent(USER_AGENT)
            .build()
            .inspect_err(|error| failed(cause_of(error)))
            .ok()?;
        let response = client
            .get(address.as_str())
            .send()
            .and_then(Response::error_for_status)
            .inspect_err(|error| failed(cause_of(error)))
            .ok()?;
        let media_type = response
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|value| value.to_str().ok())
            .unwrap_or("")
            .to_ascii_lowercase();
        let main = media_type.split(';').next().unwrap_or("").trim().to_owned();
        let known = accepted
            .iter()
            .any(|kind| main == *kind || (kind.ends_with('/') && main.starts_with(kind)));
        if !known {
            failed("type refusé");
            return None;
        }
        Some((media_type, response))
    }
}

/// Les octets de `response`, s'ils tiennent dans `limit`.
fn bounded(response: Response, limit: u64) -> Option<Vec<u8>> {
    if response
        .content_length()
        .is_some_and(|length| length > limit)
    {
        failed("trop gros");
        return None;
    }
    let mut bytes = Vec::new();
    response
        .take(limit + 1)
        .read_to_end(&mut bytes)
        .inspect_err(|_| failed("lecture impossible"))
        .ok()?;
    if u64::try_from(bytes.len()).unwrap_or(u64::MAX) > limit {
        failed("trop gros");
        return None;
    }
    Some(bytes)
}

/// La sorte d'échec d'une lecture, sans l'adresse que `reqwest` écrirait dans son message.
fn cause_of(error: &reqwest::Error) -> &'static str {
    if error.is_timeout() {
        "délai dépassé"
    } else if error.is_connect() {
        "connexion impossible"
    } else if error.is_status() {
        "réponse en erreur"
    } else if error.is_redirect() {
        "trop de redirections"
    } else {
        "lecture impossible"
    }
}

/// La cause d'une lecture manquée, au journal technique ; ni l'adresse ni la page n'y sont écrites
/// (fiche 0186 : rien de ce que l'utilisateur lit ne va au journal).
fn failed(cause: &'static str) {
    tracing::info!(
        operation = "read_web_page",
        result = "failed",
        cause,
        "page web non lue"
    );
}

impl WebPages for HttpWebPages {
    fn page(&self, address: &WebAddress) -> Option<String> {
        let (_, response) = self.fetch(address, &PAGE_TYPES)?;
        let bytes = bounded(response, self.bounds.page_bytes)?;
        Some(String::from_utf8_lossy(&bytes).into_owned())
    }

    fn image(&self, address: &WebAddress) -> Option<WebImage> {
        let (media_type, response) = self.fetch(address, &["image/"])?;
        let bytes = bounded(response, self.bounds.image_bytes)?;
        Some(WebImage { media_type, bytes })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_bounds_of_the_application_are_short() {
        assert_eq!(WEB_BOUNDS.duration, Duration::from_secs(5));
        assert_eq!(WEB_BOUNDS.page_bytes, 2_097_152);
        assert_eq!(WEB_BOUNDS.image_bytes, 5_242_880);
        assert_eq!(WEB_BOUNDS.redirects, 5);
        assert_eq!(HttpWebPages::default().bounds, WEB_BOUNDS);
    }

    #[test]
    fn the_application_never_reads_a_local_address() {
        let pages = HttpWebPages::default();
        let local = WebAddress::in_link("http://127.0.0.1:9/").unwrap();
        assert_eq!(pages.page(&local), None);
        assert_eq!(pages.image(&local), None);
        assert!(!pages.permitted("http://localhost/"));
        assert!(pages.permitted("https://exemple.org/"));
    }
}
