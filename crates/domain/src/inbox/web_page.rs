//! Lire la page d'une adresse web jetée dans l'Inbox (spécification `doc/specs/inbox.md` § 7,
//! fiche 0186) : son titre, son résumé (à défaut le début de l'article), le nom du site et
//! l'adresse de son image, tirés du HTML reçu ; le nom de la copie locale de l'image ; et les
//! adresses que l'application ne lit jamais (le Mac lui-même, le réseau local). Règles pures : la
//! page est donnée, jamais cherchée ici.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};

use super::item::WebPage;
use crate::{AttachmentKind, AttachmentName, WebAddress};

/// Le titre gardé, en caractères au plus.
pub const TITLE_CHARACTERS: usize = 200;
/// Le résumé gardé, en caractères au plus : environ trois lignes de la carte.
pub const SUMMARY_CHARACTERS: usize = 300;
/// Le nom du site gardé, en caractères au plus.
pub const SITE_CHARACTERS: usize = 80;
/// Le nom de la copie locale de l'image d'une page, sans son extension.
pub const PREVIEW_IMAGE_STEM: &str = "apercu";
/// Les types d'image dont une copie est gardée : ceux que toute fenêtre montre, sans script
/// (pas de SVG).
pub const PREVIEW_IMAGE_TYPES: [(&str, &str); 4] = [
    ("image/png", "png"),
    ("image/jpeg", "jpg"),
    ("image/gif", "gif"),
    ("image/webp", "webp"),
];

/// Les balises `<meta>` du titre, dans l'ordre de préférence.
const TITLE_KEYS: [&str; 2] = ["og:title", "twitter:title"];
/// Les balises `<meta>` du résumé, dans l'ordre de préférence.
const SUMMARY_KEYS: [&str; 3] = ["og:description", "twitter:description", "description"];
/// Les balises `<meta>` du nom du site.
const SITE_KEYS: [&str; 2] = ["og:site_name", "application-name"];
/// Les balises `<meta>` de l'image, dans l'ordre de préférence.
const IMAGE_KEYS: [&str; 5] = [
    "og:image:secure_url",
    "og:image:url",
    "og:image",
    "twitter:image",
    "twitter:image:src",
];
/// Les zones où le début de l'article est cherché, dans l'ordre ; à défaut, toute la page.
const ARTICLE_TAGS: [&str; 2] = ["article", "main"];
/// Les entités HTML nommées que l'on remplace ; les autres restent écrites.
const ENTITIES: [(&str, &str); 7] = [
    ("amp", "&"),
    ("lt", "<"),
    ("gt", ">"),
    ("quot", "\""),
    ("apos", "'"),
    ("nbsp", " "),
    ("hellip", "…"),
];
/// La longueur la plus grande d'une entité lue, sans `&` ni `;`, en octets.
const ENTITY_LENGTH: usize = 10;
/// La marque d'un texte coupé.
const ELLIPSIS: char = '…';
/// Les suffixes des noms du réseau local.
const LOCAL_SUFFIXES: [&str; 3] = [".localhost", ".local", ".internal"];

/// Ce que l'on tire d'une page : son titre, son résumé, son site (l'image n'est pas encore
/// copiée), et l'adresse de son image.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct PageReading {
    /// Le titre, le résumé et le nom du site ; jamais d'image ici.
    pub page: WebPage,
    /// L'adresse absolue de l'image de la page, à copier.
    pub image: Option<WebAddress>,
}

/// Ce que dit la page `html` de l'adresse `address` : titre (Open Graph, Twitter, puis
/// `<title>`), résumé (Open Graph, Twitter, `description`, puis le début du texte de l'article),
/// nom du site (Open Graph, `application-name`, puis le nom de la machine sans `www.`), et adresse
/// absolue de son image. Chaque texte est sur une ligne, sans entités, coupé à sa longueur.
#[must_use]
pub fn read_page(html: &str, address: &WebAddress) -> PageReading {
    let metas = metas(html);
    let meta = |keys: &[&str]| {
        keys.iter().find_map(|key| {
            metas
                .iter()
                .find(|(name, value)| name.eq_ignore_ascii_case(key) && !value.trim().is_empty())
                .map(|(_, value)| value.clone())
        })
    };
    let title = meta(&TITLE_KEYS).or_else(|| element_text(html, "title"));
    let summary = meta(&SUMMARY_KEYS).or_else(|| article_start(html));
    let site = meta(&SITE_KEYS).or_else(|| host(address.as_str()).map(without_www));
    let image = meta(&IMAGE_KEYS).and_then(|target| absolute(address, &target));
    PageReading {
        page: WebPage {
            title: kept(title, TITLE_CHARACTERS),
            summary: kept(summary, SUMMARY_CHARACTERS),
            site: kept(site, SITE_CHARACTERS),
            image: None,
        },
        image,
    }
}

/// Le texte sur une ligne, sans entités, coupé à `limit` caractères ; rien s'il est vide.
fn kept(text: Option<String>, limit: usize) -> Option<String> {
    let line = one_line(&decoded(&text?));
    (!line.is_empty()).then(|| cut(&line, limit))
}

/// Le nom de la copie locale de l'image d'une page dont le type est `media_type`
/// (`apercu.png`) ; rien pour un type qu'on ne garde pas.
#[must_use]
pub fn preview_image_name(media_type: &str) -> Option<AttachmentName> {
    let media = media_type.split(';').next().unwrap_or("").trim();
    let (_, extension) = PREVIEW_IMAGE_TYPES
        .iter()
        .find(|(kind, _)| kind.eq_ignore_ascii_case(media))?;
    AttachmentName::existing(&format!("{PREVIEW_IMAGE_STEM}.{extension}"))
        .filter(|name| name.kind() == AttachmentKind::Image)
}

/// L'application peut-elle lire cette adresse ? Jamais le Mac lui-même ni le réseau local
/// (`localhost`, `.local`, un nom sans point, une adresse IP privée, de boucle ou de lien local) :
/// une IA qui ajoute une adresse ne fait pas lire à l'application ce qui n'est pas public.
#[must_use]
pub fn may_be_read(address: &str) -> bool {
    let Some(host) = host(address) else {
        return false;
    };
    let bare = host.trim_start_matches('[').trim_end_matches(']');
    if let Ok(ip) = bare.parse::<IpAddr>() {
        return is_public(ip);
    }
    host.contains('.')
        && host != "localhost"
        && !LOCAL_SUFFIXES.iter().any(|suffix| host.ends_with(suffix))
}

fn is_public(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => is_public_v4(ip),
        IpAddr::V6(ip) => match ip.to_ipv4_mapped() {
            Some(mapped) => is_public_v4(mapped),
            None => is_public_v6(ip),
        },
    }
}

fn is_public_v4(ip: Ipv4Addr) -> bool {
    !(ip.is_loopback()
        || ip.is_private()
        || ip.is_link_local()
        || ip.is_unspecified()
        || ip.is_broadcast()
        || ip.octets()[0] == 0)
}

/// Une adresse IPv6 publique : ni de boucle, ni non précisée, ni locale unique (`fc00::/7`), ni
/// de lien local (`fe80::/10`).
fn is_public_v6(ip: Ipv6Addr) -> bool {
    let first = ip.segments()[0];
    !(ip.is_loopback()
        || ip.is_unspecified()
        || first & 0xfe00 == 0xfc00
        || first & 0xffc0 == 0xfe80)
}

/// Le nom de la machine d'une adresse `http(s)://`, en minuscules, sans utilisateur ni port.
fn host(address: &str) -> Option<String> {
    let (_, rest) = address.split_once("://")?;
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    let machine = authority.rsplit('@').next().unwrap_or(authority);
    let name = if machine.starts_with('[') {
        machine.split_inclusive(']').next().unwrap_or(machine)
    } else {
        machine.split(':').next().unwrap_or(machine)
    };
    (!name.is_empty()).then(|| name.to_ascii_lowercase())
}

fn without_www(host: String) -> String {
    host.strip_prefix("www.")
        .map_or(host.clone(), str::to_owned)
}

/// L'adresse absolue que vise `target`, écrite dans la page `page` : absolue, sans protocole
/// (`//…`), depuis la racine (`/…`) ou relative à la page.
fn absolute(page: &WebAddress, target: &str) -> Option<WebAddress> {
    let target = decoded(target.trim());
    let base = page.as_str();
    let (scheme, rest) = base.split_once("://")?;
    let origin_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let origin = &base[..scheme.len() + 3 + origin_end];
    let scheme_like = target
        .find(':')
        .is_some_and(|colon| !target[..colon].contains('/'));
    let resolved = if scheme_like {
        target
    } else if let Some(path) = target.strip_prefix("//") {
        format!("{scheme}://{path}")
    } else if target.starts_with('/') {
        format!("{origin}{target}")
    } else {
        let path = rest[origin_end..].split(['?', '#']).next().unwrap_or("");
        let folder = path.rfind('/').map_or("/", |at| &path[..=at]);
        format!("{origin}{folder}{target}")
    };
    let lower = resolved.to_ascii_lowercase();
    let web = lower.starts_with("http://") || lower.starts_with("https://");
    web.then(|| WebAddress::in_link(&resolved)).flatten()
}

/// Les balises `<meta>` de la page : leur nom (`property`, `name` ou `itemprop`) et leur
/// `content`.
fn metas(html: &str) -> Vec<(String, String)> {
    tags(html, "meta")
        .into_iter()
        .filter_map(|(start, end)| {
            let attributes = attributes(&html[start + "<meta".len()..end]);
            let value = |key: &str| {
                attributes
                    .iter()
                    .find(|(name, _)| name.eq_ignore_ascii_case(key))
                    .map(|(_, value)| value.clone())
            };
            let name = value("property")
                .or_else(|| value("name"))
                .or_else(|| value("itemprop"))?;
            Some((name, value("content")?))
        })
        .collect()
}

/// Chaque balise ouvrante `<name …>` de la page : où elle commence (`<`) et où elle finit (`>`).
fn tags(html: &str, name: &str) -> Vec<(usize, usize)> {
    let lower = html.to_ascii_lowercase();
    let pattern = format!("<{name}");
    lower
        .match_indices(&pattern)
        .filter_map(|(start, _)| {
            let after = lower[start + pattern.len()..].chars().next()?;
            if !(after.is_whitespace() || after == '>' || after == '/') {
                return None;
            }
            Some((start, lower[start..].find('>')? + start))
        })
        .collect()
}

/// Les attributs d'une balise : leur nom et leur valeur (entre guillemets droits, simples ou
/// sans guillemets).
fn attributes(tag: &str) -> Vec<(String, String)> {
    let mut found = Vec::new();
    let mut rest = tag;
    while let Some(equal) = rest.find('=') {
        let name = rest[..equal]
            .trim_end()
            .rsplit(|c: char| c.is_whitespace())
            .next()
            .unwrap_or("")
            .to_owned();
        let after = rest[equal + 1..].trim_start();
        let (value, next) = match after.chars().next() {
            Some(quote @ ('"' | '\'')) => {
                let inner = &after[1..];
                let end = inner.find(quote).unwrap_or(inner.len());
                (&inner[..end], inner.get(end + 1..).unwrap_or(""))
            }
            _ => {
                let end = after.find(char::is_whitespace).unwrap_or(after.len());
                (after[..end].trim_end_matches('/'), &after[end..])
            }
        };
        found.push((name, value.to_owned()));
        rest = next;
    }
    found
}

/// Le texte du premier élément `<name>…</name>`, ses balises retirées.
fn element_text(html: &str, name: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let (_, open_end) = *tags(html, name).first()?;
    let start = open_end + 1;
    let end = lower[start..].find(&format!("</{name}"))? + start;
    let text = without_tags(&html[start..end]);
    (!text.trim().is_empty()).then_some(text)
}

/// Le début du texte de l'article : les paragraphes de `<article>`, sinon de `<main>`, sinon de
/// toute la page, jusqu'à la longueur du résumé.
fn article_start(html: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let zone = ARTICLE_TAGS
        .iter()
        .find_map(|tag| lower.find(&format!("<{tag}")).map(|at| &html[at..]))
        .unwrap_or(html);
    let lower = zone.to_ascii_lowercase();
    let mut text = String::new();
    for (_, open_end) in tags(zone, "p") {
        if text.chars().count() >= SUMMARY_CHARACTERS {
            break;
        }
        let start = open_end + 1;
        let end = lower[start..]
            .find("</p")
            .map_or(zone.len(), |at| at + start);
        let line = one_line(&decoded(&without_tags(&zone[start..end])));
        if !line.is_empty() {
            if !text.is_empty() {
                text.push(' ');
            }
            text.push_str(&line);
        }
    }
    (!text.is_empty()).then_some(text)
}

/// Le texte sans ses balises, ni le contenu de ses scripts et styles.
fn without_tags(html: &str) -> String {
    let mut text = String::new();
    let mut inside = false;
    for c in html.chars() {
        match c {
            '<' => inside = true,
            '>' if inside => {
                inside = false;
                text.push(' ');
            }
            _ if !inside => text.push(c),
            _ => {}
        }
    }
    text
}

/// Le texte où les entités HTML connues sont remplacées par leur caractère.
fn decoded(text: &str) -> String {
    let mut out = String::new();
    let mut rest = text;
    // Découpe sans calcul d'indice : le reste raccourcit à chaque tour, même sous mutation.
    while let Some((before, after)) = rest.split_once('&') {
        out.push_str(before);
        let entity = after
            .split_once(';')
            .filter(|(name, _)| name.len() <= ENTITY_LENGTH)
            .and_then(|(name, next)| Some((entity_char(name)?, next)));
        match entity {
            Some((replaced, next)) => {
                out.push_str(&replaced);
                rest = next;
            }
            None => {
                out.push('&');
                rest = after;
            }
        }
    }
    out.push_str(rest);
    out
}

/// Le caractère d'une entité (`amp`, `#39`, `#x27`), sans `&` ni `;`.
fn entity_char(entity: &str) -> Option<String> {
    if let Some(number) = entity.strip_prefix('#') {
        let code = match number.strip_prefix(['x', 'X']) {
            Some(hex) => u32::from_str_radix(hex, 16).ok()?,
            None => number.parse().ok()?,
        };
        return char::from_u32(code).map(String::from);
    }
    ENTITIES
        .iter()
        .find(|(name, _)| *name == entity)
        .map(|(_, replaced)| (*replaced).to_owned())
}

/// Le texte sur une seule ligne : blancs et caractères de contrôle réduits à une espace.
fn one_line(text: &str) -> String {
    text.split(|c: char| c.is_whitespace() || c.is_control())
        .filter(|word| !word.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
}

/// Le texte coupé à `limit` caractères, sur une fin de mot si possible, marqué `…`.
fn cut(text: &str, limit: usize) -> String {
    if text.chars().count() <= limit {
        return text.to_owned();
    }
    let kept: String = text.chars().take(limit - 1).collect();
    let on_word = kept
        .rfind(' ')
        .filter(|at| *at > kept.len() / 2)
        .map_or(kept.as_str(), |at| &kept[..at]);
    format!("{}{ELLIPSIS}", on_word.trim_end())
}

#[cfg(test)]
#[path = "web_page_tests.rs"]
mod tests;
