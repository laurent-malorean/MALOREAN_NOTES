use super::*;

fn moment() -> Moment {
    Moment::new(2026, 11, 16, 18, 5).unwrap()
}

fn note(name: &str) -> FileName {
    FileName::parse(name).unwrap()
}

#[test]
fn a_refused_moment_says_why() {
    assert_eq!(InvalidMoment.to_string(), "moment invalide");
}

#[test]
fn a_pasted_screenshot_is_named_after_the_moment() {
    let name = AttachmentName::pasted("image/png", &moment()).unwrap();
    assert_eq!(name.to_name(), "image-2026-11-16-1805.png");
    assert_eq!(name.kind(), AttachmentKind::Image);
}

#[test]
fn a_pasted_pdf_is_a_document() {
    let name = AttachmentName::pasted("Application/PDF", &moment()).unwrap();
    assert_eq!(name.to_name(), "document-2026-11-16-1805.pdf");
    assert_eq!(name.kind(), AttachmentKind::Pdf);
}

#[test]
fn a_pasted_jpeg_gets_its_usual_extension() {
    let name = AttachmentName::pasted("image/jpeg", &moment()).unwrap();
    assert_eq!(name.to_name(), "image-2026-11-16-1805.jpg");
}

#[test]
fn pasted_text_is_refused() {
    assert_eq!(
        AttachmentName::pasted("text/plain", &moment()),
        Err(RefusedAttachment::UnsupportedType("text/plain".into()))
    );
}

#[test]
fn a_dropped_file_keeps_its_name_with_a_lowercase_extension() {
    let name = AttachmentName::dropped("Vacances à la mer.JPG").unwrap();
    assert_eq!(name.to_name(), "Vacances à la mer.jpg");
    assert_eq!(
        AttachmentName::dropped("rapport.pdf").unwrap().kind(),
        AttachmentKind::Pdf
    );
}

#[test]
fn a_dropped_name_is_made_safe() {
    let name = AttachmentName::dropped("/Users/moi/../a#b?c%d[e]<f>\u{7}.png").unwrap();
    assert_eq!(name.to_name(), "a-b-c-d-e--f--.png");
    assert_eq!(
        AttachmentName::dropped("C:\\x\\.cache.png")
            .unwrap()
            .to_name(),
        "cache.png"
    );
    assert_eq!(
        AttachmentName::dropped(" .. .png").unwrap().to_name(),
        "piece-jointe.png"
    );
}

#[test]
fn a_dropped_name_never_starts_with_a_dot_even_between_spaces() {
    for (dropped, safe) in [
        (".\u{2000}..png", "piece-jointe.png"),
        (". .cache.png", "cache.png"),
        (" . . a. b .png", "a. b.png"),
    ] {
        let name = AttachmentName::dropped(dropped).unwrap();
        assert_eq!(name.to_name(), safe);
        assert_eq!(AttachmentName::existing(safe), Some(name));
    }
}

#[test]
fn a_very_long_dropped_name_is_shortened() {
    let long = format!("{}.png", "é".repeat(300));
    let name = AttachmentName::dropped(&long).unwrap();
    assert_eq!(
        name.to_name(),
        format!("{}.png", "é".repeat(MAX_STEM_CHARS))
    );
}

#[test]
fn other_dropped_files_are_refused() {
    assert_eq!(
        AttachmentName::dropped("/tmp/notes.txt"),
        Err(RefusedAttachment::UnsupportedType("notes.txt".into()))
    );
    assert!(AttachmentName::dropped("sans-extension").is_err());
}

#[test]
fn the_refusal_says_what_can_be_attached() {
    assert_eq!(
        RefusedAttachment::UnsupportedType("a.txt".into()).to_string(),
        "« a.txt » ne peut pas être joint à une note : seulement les images (PNG, JPEG, GIF, WebP, HEIC, TIFF, SVG) et les PDF"
    );
}

#[test]
fn an_attachment_whose_numbers_are_all_taken_is_refused() {
    let refused = AttachmentName::dropped("photo.png")
        .unwrap()
        .deduplicated(|_| true);
    assert_eq!(refused, Err(crate::NoFreeNumber("photo.png".to_owned())));
}

#[test]
fn a_taken_name_gets_a_numbered_suffix() {
    let taken = ["photo.png", "photo-2.png"];
    let name = AttachmentName::dropped("photo.png")
        .unwrap()
        .deduplicated(|c| taken.contains(&c.to_name().as_str()))
        .unwrap();
    assert_eq!(name.to_name(), "photo-3.png");
    let free = AttachmentName::dropped("photo.png")
        .unwrap()
        .deduplicated(|_| false)
        .unwrap();
    assert_eq!(free.to_name(), "photo.png");
}

#[test]
fn names_differing_only_by_case_are_the_same_file() {
    let a = AttachmentName::existing("Photo.PNG").unwrap();
    let b = AttachmentName::dropped("photo.png").unwrap();
    assert!(a.same_file_as(&b));
    assert!(!a.same_file_as(&AttachmentName::dropped("photo2.png").unwrap()));
}

/// Table de comparaison : les mêmes règles que les noms de notes (fiche 0173).
#[test]
fn attachment_names_are_compared_like_note_names() {
    let existing = |text: &str| AttachmentName::existing(text).unwrap();
    let same = [
        ("image.png", "IMAGE.PNG"),
        ("\u{e9}t\u{e9}.png", "\u{c9}T\u{c9}.png"),
        ("\u{e9}t\u{e9}.png", "e\u{301}te\u{301}.png"),
        ("\u{c9}T\u{c9}.PNG", "e\u{301}te\u{301}.png"),
        ("a.b.png", "A.B.PNG"),
    ];
    for (a, b) in same {
        assert!(existing(a).same_file_as(&existing(b)), "{a} = {b}");
        assert_eq!(existing(a).comparison_key(), existing(b).comparison_key());
    }
    let different = [
        ("\u{e9}t\u{e9}.png", "hiver.png"),
        ("image.png", "image.jpg"),
        ("image.png", "image-2.png"),
        ("e.png", "\u{e9}.png"),
    ];
    for (a, b) in different {
        assert!(!existing(a).same_file_as(&existing(b)), "{a} != {b}");
    }
}

#[test]
fn the_attachment_comparison_key_is_the_note_one() {
    let attachment = AttachmentName::existing("\u{c9}t\u{e9}.png").unwrap();
    let note = FileName::parse("\u{c9}t\u{e9}.png.md").unwrap();
    assert_eq!(
        format!("{}.md", attachment.comparison_key()),
        note.comparison_key()
    );
}

#[test]
fn a_name_equivalent_to_a_taken_one_gets_the_next_free_suffix() {
    let present = |taken: &[&str]| {
        let names: Vec<_> = taken
            .iter()
            .map(|n| AttachmentName::existing(n).unwrap())
            .collect();
        move |candidate: &AttachmentName| names.iter().any(|n| n.same_file_as(candidate))
    };
    let dropped = |name: &str| AttachmentName::dropped(name).unwrap();
    let first = dropped("\u{c9}T\u{c9}.png")
        .deduplicated(present(&["\u{e9}t\u{e9}.png"]))
        .unwrap();
    assert_eq!(first.to_name(), "\u{c9}T\u{c9}-2.png");
    let third = dropped("e\u{301}te\u{301}.png")
        .deduplicated(present(&["\u{e9}t\u{e9}.png", "\u{c9}T\u{c9}-2.PNG"]))
        .unwrap();
    assert_eq!(third.to_name(), "e\u{301}te\u{301}-3.png");
    let dotted = dropped("rapport.v2.PNG")
        .deduplicated(present(&["RAPPORT.V2.png"]))
        .unwrap();
    assert_eq!(dotted.to_name(), "rapport.v2-2.png");
    let gap = dropped("a.png")
        .deduplicated(present(&["a.png", "a-3.png"]))
        .unwrap();
    assert_eq!(gap.to_name(), "a-2.png");
}

#[test]
fn existing_names_must_be_safe_attachments() {
    assert!(AttachmentName::existing("a.png").is_some());
    for bad in [
        ".a.png", ".png", "a/b.png", "a\\b.png", "a.txt", "png", "a\0.png",
    ] {
        assert!(AttachmentName::existing(bad).is_none(), "{bad}");
    }
}

#[test]
fn an_image_link_shows_the_image_from_the_note_attachment_folder() {
    let name = AttachmentName::dropped("vue (mer).png").unwrap();
    assert_eq!(
        name.markdown_link(&note("voyage.md")),
        "![](voyage.assets/vue%20%28mer%29.png)"
    );
}

#[test]
fn a_pdf_link_reads_as_its_name() {
    let name = AttachmentName::dropped("Facture 12.pdf").unwrap();
    assert_eq!(
        name.markdown_link(&note("achats.md")),
        "[Facture 12.pdf](achats.assets/Facture%2012.pdf)"
    );
}

#[test]
fn a_link_target_leads_back_to_the_attachment() {
    let found = AttachmentName::in_link(&note("achats.md"), "achats.assets/Facture%2012.pdf");
    assert_eq!(found.map(|n| n.to_name()), Some("Facture 12.pdf".into()));
    let angled = AttachmentName::in_link(&note("achats.md"), "<achats.assets/a b.pdf>");
    assert_eq!(angled.map(|n| n.to_name()), Some("a b.pdf".into()));
}

#[test]
fn only_attachments_of_the_note_are_found_in_links() {
    let note = note("achats.md");
    for target in [
        "autre.assets/a.pdf",
        "achats.assets/../../secret.pdf",
        "achats.assets/sous/a.pdf",
        "https://example.com/a.pdf",
        "achats.assets/a.txt",
        "achats.assets/%ZZ.pdf",
        "achats.assets/%4",
        "achats.assets/%FF.pdf",
    ] {
        assert!(AttachmentName::in_link(&note, target).is_none(), "{target}");
    }
}

#[test]
fn a_moment_out_of_bounds_is_refused() {
    assert!(Moment::new(2026, 12, 31, 23, 59).is_ok());
    assert!(Moment::new(2026, 1, 1, 0, 0).is_ok());
    for (month, day, hour, minute) in [
        (0, 1, 0, 0),
        (13, 1, 0, 0),
        (1, 0, 0, 0),
        (1, 32, 0, 0),
        (1, 1, 24, 0),
        (1, 1, 0, 60),
    ] {
        assert_eq!(
            Moment::new(2026, month, day, hour, minute),
            Err(InvalidMoment)
        );
    }
}

#[test]
fn the_screen_reads_the_months_of_a_research_notebook_with_these_names() {
    let shared: serde_json::Value = serde_json::from_str(include_str!(
        "../../../ui/test-support/notebook-months.json"
    ))
    .unwrap();
    let names: Vec<&str> = shared["months"]
        .as_array()
        .unwrap()
        .iter()
        .map(|name| name.as_str().unwrap())
        .collect();
    let months: Vec<&str> = crate::agenda_12::Month::ALL
        .iter()
        .map(|month| month.name())
        .collect();
    assert_eq!(names, months);
}
