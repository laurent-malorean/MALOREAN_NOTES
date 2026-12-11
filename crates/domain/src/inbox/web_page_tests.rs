use super::*;

fn address(text: &str) -> WebAddress {
    WebAddress::in_link(text).unwrap()
}

fn page() -> WebAddress {
    address("https://www.exemple.org/blog/article.html?x=1#haut")
}

#[test]
fn open_graph_gives_the_title_the_summary_the_site_and_the_image() {
    let html = r#"<html><head>
        <title>Titre du document</title>
        <meta property="og:title" content="Le &amp; titre">
        <meta property="og:description" content='Un  résumé
            sur deux lignes &#39;cité&#x27;'>
        <meta property="og:site_name" content="Exemple">
        <meta property="og:image" content="https://cdn.exemple.org/a.png" />
        </head></html>"#;
    let read = read_page(html, &page());
    assert_eq!(read.page.title.as_deref(), Some("Le & titre"));
    assert_eq!(
        read.page.summary.as_deref(),
        Some("Un résumé sur deux lignes 'cité'")
    );
    assert_eq!(read.page.site.as_deref(), Some("Exemple"));
    assert_eq!(read.page.image, None);
    assert_eq!(read.image, Some(address("https://cdn.exemple.org/a.png")));
}

#[test]
fn twitter_then_description_then_title_tag_stand_in() {
    let html = r#"<head><TITLE>Le titre &lt;html&gt;</TITLE>
        <meta name="description" content="La description">
        <meta name="twitter:image" content="/images/b.jpg"></head>"#;
    let read = read_page(html, &page());
    assert_eq!(read.page.title.as_deref(), Some("Le titre <html>"));
    assert_eq!(read.page.summary.as_deref(), Some("La description"));
    assert_eq!(read.page.site.as_deref(), Some("exemple.org"));
    assert_eq!(
        read.image,
        Some(address("https://www.exemple.org/images/b.jpg"))
    );
    let twitter = r#"<meta name="twitter:title" content="T"><meta name="twitter:description" content="D">
        <meta name="description" content="X"><title>Y</title>"#;
    let read = read_page(twitter, &page());
    assert_eq!(read.page.title.as_deref(), Some("T"));
    assert_eq!(read.page.summary.as_deref(), Some("D"));
}

#[test]
fn an_empty_meta_is_skipped_for_the_next_one() {
    let html =
        r#"<meta property="og:title" content="  "><meta name="twitter:title" content="Deux">"#;
    assert_eq!(read_page(html, &page()).page.title.as_deref(), Some("Deux"));
}

#[test]
fn without_a_summary_the_start_of_the_article_stands_in() {
    let html = "<body><p>Menu</p><article><h1>T</h1><p>Premier <b>paragraphe</b>.</p>\
        <script>x()</script><p></p><P class=\"x\">Second.</P></article></body>";
    let read = read_page(html, &page());
    assert_eq!(
        read.page.summary.as_deref(),
        Some("Premier paragraphe . Second.")
    );
    let main = "<p>Menu</p><main><p>Dans main</p></main>";
    assert_eq!(
        read_page(main, &page()).page.summary.as_deref(),
        Some("Dans main")
    );
    let whole = "<div><p>Seul</p></div>";
    assert_eq!(
        read_page(whole, &page()).page.summary.as_deref(),
        Some("Seul")
    );
    assert_eq!(read_page("<div>rien</div>", &page()).page.summary, None);
}

#[test]
fn the_article_start_stops_at_the_summary_length() {
    let paragraph = format!("<p>{}</p>", "mot ".repeat(50));
    let html = format!("<article>{}</article>", paragraph.repeat(5));
    let summary = read_page(&html, &page()).page.summary.unwrap();
    let length = summary.chars().count();
    assert!(
        (SUMMARY_CHARACTERS - 5..=SUMMARY_CHARACTERS).contains(&length),
        "{length}"
    );
    assert!(summary.ends_with("mot…"));
}

#[test]
fn texts_are_cut_at_their_length_on_a_word() {
    assert_eq!(TITLE_CHARACTERS, 200);
    assert_eq!(SUMMARY_CHARACTERS, 300);
    assert_eq!(SITE_CHARACTERS, 80);
    assert_eq!(cut("court", 10), "court");
    assert_eq!(cut("un deux trois quatre", 10), "un deux…");
    assert_eq!(cut("abcdefghijkl", 5), "abcd…");
    assert_eq!(cut("a bcdefghijkl", 6), "a bcd…");
    let long = format!(
        r#"<meta property="og:title" content="{}">"#,
        "é".repeat(300)
    );
    let title = read_page(&long, &page()).page.title.unwrap();
    assert_eq!(title.chars().count(), TITLE_CHARACTERS);
}

#[test]
fn a_page_without_anything_gives_the_host_only() {
    let read = read_page("", &address("http://exemple.org:8080/x"));
    assert_eq!(read.page.title, None);
    assert_eq!(read.page.summary, None);
    assert_eq!(read.page.site.as_deref(), Some("exemple.org"));
    assert_eq!(read.image, None);
    let named = read_page(r#"<meta name="application-name" content="Appli">"#, &page());
    assert_eq!(named.page.site.as_deref(), Some("Appli"));
}

#[test]
fn image_addresses_are_made_absolute() {
    let image = |target: &str| {
        let html = format!(r#"<meta property="og:image" content="{target}">"#);
        read_page(&html, &page())
            .image
            .map(|a| a.as_str().to_owned())
    };
    assert_eq!(
        image("//cdn.org/c.png").as_deref(),
        Some("https://cdn.org/c.png")
    );
    assert_eq!(
        image("d.png").as_deref(),
        Some("https://www.exemple.org/blog/d.png")
    );
    assert_eq!(
        image("/e.png?a=1&amp;b=2").as_deref(),
        Some("https://www.exemple.org/e.png?a=1&b=2")
    );
    assert_eq!(image("data:image/png;base64,AAAA"), None);
    assert_eq!(image("ftp://x.org/a.png"), None);
    let root = read_page(
        r#"<meta property="og:image" content="f.png">"#,
        &address("https://a.org"),
    );
    assert_eq!(root.image, Some(address("https://a.org/f.png")));
}

#[test]
fn the_secure_image_comes_first() {
    let html = r#"<meta property="og:image" content="http://a.org/1.png">
        <meta property="og:image:secure_url" content="https://a.org/2.png">"#;
    assert_eq!(
        read_page(html, &page()).image,
        Some(address("https://a.org/2.png"))
    );
}

#[test]
fn attributes_are_read_with_or_without_quotes() {
    assert_eq!(
        attributes(r#" name=description content=Bonjour/"#),
        [
            ("name".to_owned(), "description".to_owned()),
            ("content".to_owned(), "Bonjour".to_owned())
        ]
    );
    assert_eq!(
        attributes(" itemprop = 'name' content=\"a 'b'\""),
        [
            ("itemprop".to_owned(), "name".to_owned()),
            ("content".to_owned(), "a 'b'".to_owned())
        ]
    );
    let html = r#"<meta itemprop="name" content="Par itemprop"><metadata>"#;
    assert_eq!(
        read_page(html, &page()).page.title,
        None,
        "itemprop ne donne pas le titre"
    );
    assert_eq!(
        metas(html),
        [("name".to_owned(), "Par itemprop".to_owned())]
    );
}

#[test]
fn entities_are_decoded_and_unknown_ones_kept() {
    assert_eq!(
        decoded("a &amp; b &lt;&gt; &quot;&apos; &nbsp;&hellip; &#233;&#xE9; &copy; & x &#zz;"),
        "a & b <> \"' \u{a0}… éé &copy; & x &#zz;".replace('\u{a0}', " ")
    );
    assert_eq!(decoded("&verylongentityname;"), "&verylongentityname;");
    assert_eq!(ENTITY_LENGTH, 10);
    assert_eq!(decoded("&#000000233;"), "é", "dix caractères : lue");
    assert_eq!(decoded("&#0000000233;"), "&#0000000233;", "onze : gardée");
    assert_eq!(decoded("&;&amp"), "&;&amp");
}

#[test]
fn preview_images_are_named_after_their_type() {
    let name = |media: &str| preview_image_name(media).map(|n| n.to_name());
    assert_eq!(name("image/png").as_deref(), Some("apercu.png"));
    assert_eq!(name("IMAGE/JPEG; charset=x").as_deref(), Some("apercu.jpg"));
    assert_eq!(name("image/gif").as_deref(), Some("apercu.gif"));
    assert_eq!(name("image/webp").as_deref(), Some("apercu.webp"));
    assert_eq!(name("image/svg+xml"), None);
    assert_eq!(name("text/html"), None);
    assert_eq!(name(""), None);
}

#[test]
fn local_addresses_are_never_read() {
    for local in [
        "http://localhost/x",
        "http://LOCALHOST:8080",
        "http://app.localhost/",
        "http://imprimante.local/",
        "http://serveur.internal",
        "http://intranet/",
        "http://127.0.0.1:3000/",
        "http://10.0.0.2",
        "http://172.16.4.1",
        "http://192.168.1.1/",
        "http://169.254.169.254/latest",
        "http://0.0.0.0",
        "http://0.1.2.3",
        "http://255.255.255.255",
        "http://[::1]:80/",
        "http://[::]/",
        "http://[fd00::1]/",
        "http://[fe80::1]/",
        "http://[::ffff:127.0.0.1]/",
        "http://user@127.0.0.1/",
        "http:///chemin",
        "pas une adresse",
    ] {
        assert!(!may_be_read(local), "{local}");
    }
    for public in [
        "https://exemple.org/a",
        "http://user:pw@exemple.org:8080/a?b#c",
        "http://93.184.216.34/",
        "http://[2001:db8::1]/",
        "http://[::ffff:93.184.216.34]/",
        "https://exemple.org?q=localhost",
    ] {
        assert!(may_be_read(public), "{public}");
    }
}

#[test]
fn the_host_is_lowercased_without_user_nor_port() {
    assert_eq!(
        host("https://U@WWW.Exemple.org:443/a").as_deref(),
        Some("www.exemple.org")
    );
    assert_eq!(host("http://[::1]:8080/").as_deref(), Some("[::1]"));
    assert_eq!(host("sans protocole"), None);
    assert_eq!(without_www("www.a.org".to_owned()), "a.org");
    assert_eq!(without_www("a.www.org".to_owned()), "a.www.org");
}

#[test]
fn a_tag_is_found_with_or_without_attributes_but_not_inside_a_longer_name() {
    let html = "<p>Un</p><pre>x</pre><p class=\"a\">Deux</p><p/>";
    assert_eq!(tags(html, "p"), [(0, 2), (21, 33), (42, 45)]);
}

#[test]
fn attributes_glued_after_a_quote_keep_their_name() {
    assert_eq!(
        attributes(r#" property="og:title"content="Collé""#),
        [
            ("property".to_owned(), "og:title".to_owned()),
            ("content".to_owned(), "Collé".to_owned())
        ]
    );
}

#[test]
fn a_greater_than_sign_outside_a_tag_is_text() {
    assert_eq!(without_tags("3 > 2 <b>et</b> 1"), "3 > 2  et  1");
}

#[test]
fn a_space_in_the_first_half_does_not_end_the_cut_text() {
    assert_eq!(
        cut("a bcdefghij", 7),
        "a bcde…",
        "espace avant la moitié : coupe au caractère"
    );
    assert_eq!(
        cut("ab cdefgh", 6),
        "ab cd…",
        "espace à la moitié exacte : coupe au caractère"
    );
}
