use super::*;
use crate::Moment;

fn item(content: InboxContent) -> InboxItem {
    InboxItem::new(Moment::new(2026, 12, 10, 18, 30).unwrap(), content).unwrap()
}

fn name() -> FileName {
    FileName::parse("2026-12-10-1830.md").unwrap()
}

fn address(text: &str) -> WebAddress {
    WebAddress::in_link(text).unwrap()
}

#[test]
fn a_new_text_has_its_header_then_its_clean_text() {
    let written = new_content(
        &item(InboxContent::Text("\n\nUn **texte**\n\n".to_owned())),
        &name(),
    );
    assert_eq!(
        written,
        "---\ntype: inbox\nsorte: texte\najout: 2026-12-10 18h30\n---\nUn **texte**\n"
    );
    assert_eq!(
        InboxItem::read(&written).unwrap().unwrap().content,
        InboxContent::Text("Un **texte**".to_owned())
    );
    let empty = new_content(&item(InboxContent::Text(String::new())), &name());
    assert_eq!(
        empty,
        "---\ntype: inbox\nsorte: texte\najout: 2026-12-10 18h30\n---\n"
    );
}

#[test]
fn a_new_web_address_writes_what_was_read_of_its_page_and_repeats_the_address() {
    let page = WebPage {
        title: Some("Titre: deux".to_owned()),
        summary: Some("  ".to_owned()),
        site: Some("A".to_owned()),
        image: AttachmentName::existing("apercu.png"),
    };
    let full = item(InboxContent::WebAddress {
        address: address("https://a.org/x"),
        page,
    });
    let written = new_content(&full, &name());
    assert_eq!(
        written,
        "---\ntype: inbox\nsorte: adresse-web\najout: 2026-12-10 18h30\nadresse: https://a.org/x\n\
         titre: 'Titre: deux'\nsite: A\nimage: apercu.png\n---\n<https://a.org/x>\n"
    );
    let read = InboxItem::read(&written).unwrap().unwrap();
    let InboxContent::WebAddress { page, .. } = read.content else {
        panic!("une adresse web");
    };
    assert_eq!(page.title.as_deref(), Some("Titre: deux"));
    assert_eq!(page.summary, None);
    let bare = item(InboxContent::WebAddress {
        address: address("https://a.org"),
        page: WebPage::default(),
    });
    assert_eq!(
        new_content(&bare, &name()),
        "---\ntype: inbox\nsorte: adresse-web\najout: 2026-12-10 18h30\nadresse: https://a.org\n---\n<https://a.org>\n"
    );
}

#[test]
fn a_new_image_or_pdf_names_its_file_and_links_to_it() {
    let image = item(InboxContent::File(
        AttachmentName::existing("capture.png").unwrap(),
    ));
    assert_eq!(
        new_content(&image, &name()),
        "---\ntype: inbox\nsorte: image\najout: 2026-12-10 18h30\nfichier: capture.png\n---\n\
         ![](2026-12-10-1830.assets/capture.png)\n"
    );
    let pdf = item(InboxContent::File(
        AttachmentName::existing("facture.pdf").unwrap(),
    ));
    let written = new_content(&pdf, &name());
    assert_eq!(
        written,
        "---\ntype: inbox\nsorte: pdf\najout: 2026-12-10 18h30\nfichier: facture.pdf\n---\n\
         [facture.pdf](2026-12-10-1830.assets/facture.pdf)\n"
    );
    assert_eq!(InboxItem::read(&written).unwrap().unwrap(), pdf);
}

#[test]
fn changing_the_text_keeps_the_header_as_it_is() {
    let content = "---\ntype: inbox\nsorte: texte\nautre: x\najout: 2026-12-10 18h30\n---\nAvant\n";
    assert_eq!(
        with_text(content, "\nAprès  \n"),
        "---\ntype: inbox\nsorte: texte\nautre: x\najout: 2026-12-10 18h30\n---\nAprès\n"
    );
    assert_eq!(
        with_text(content, ""),
        "---\ntype: inbox\nsorte: texte\nautre: x\najout: 2026-12-10 18h30\n---\n"
    );
}

#[test]
fn a_pasted_text_is_itself_and_a_pasted_address_a_titled_link() {
    assert_eq!(
        pasted(&InboxContent::Text("a\nb".to_owned())),
        Pasted::Markdown("a\nb".to_owned())
    );
    let titled = InboxContent::WebAddress {
        address: address("https://fr.wikipedia.org/wiki/A_(lettre)"),
        page: WebPage {
            title: Some(" Le [A] \\ ".to_owned()),
            ..WebPage::default()
        },
    };
    assert_eq!(
        pasted(&titled),
        Pasted::Markdown(
            "[Le \\[A\\] \\\\](https://fr.wikipedia.org/wiki/A_%28lettre%29)".to_owned()
        )
    );
    let untitled = InboxContent::WebAddress {
        address: address("https://a.org"),
        page: WebPage {
            title: Some("  ".to_owned()),
            ..WebPage::default()
        },
    };
    assert_eq!(
        pasted(&untitled),
        Pasted::Markdown("<https://a.org>".to_owned())
    );
    let name = AttachmentName::existing("a.png").unwrap();
    assert_eq!(
        pasted(&InboxContent::File(name.clone())),
        Pasted::File(&name)
    );
}
