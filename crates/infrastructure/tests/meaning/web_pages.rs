//! La lecture d'une page web (fiche 0186), jouée sur un faux serveur local : jamais le vrai
//! réseau. Bornes de délai, de taille et de redirections, types refusés, échecs silencieux.

use std::io::{BufRead, BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::thread;
use std::time::Duration;

use application::WebPages;
use application::testing::recorded_events;
use domain::WebAddress;
use infrastructure::{HttpWebPages, WEB_BOUNDS, WebBounds};

/// Une réponse : son code, ses en-têtes en plus, son contenu, et l'attente avant de répondre.
#[derive(Clone)]
struct Reply {
    status: u16,
    headers: Vec<String>,
    body: Vec<u8>,
    wait: Duration,
}

fn ok(media: &str, body: &[u8]) -> Reply {
    Reply {
        status: 200,
        headers: vec![format!("Content-Type: {media}")],
        body: body.to_vec(),
        wait: Duration::ZERO,
    }
}

fn redirect(to: &str) -> Reply {
    Reply {
        status: 302,
        headers: vec![format!("Location: {to}")],
        body: vec![],
        wait: Duration::ZERO,
    }
}

/// Un serveur qui répond selon le chemin demandé (404 sinon) ; il vit le temps du test.
fn serve(routes: Vec<(&'static str, Reply)>) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let base = format!("http://{}", listener.local_addr().unwrap());
    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let routes = routes.clone();
            thread::spawn(move || answer(stream, &routes));
        }
    });
    base
}

#[expect(
    clippy::unused_result_ok,
    reason = "serveur de test : un client qui raccroche (délai dépassé) n'est pas une erreur"
)]
fn answer(mut stream: TcpStream, routes: &[(&str, Reply)]) {
    let mut reader = BufReader::new(stream.try_clone().unwrap());
    let mut request = String::new();
    reader.read_line(&mut request).ok();
    let path = request.split_whitespace().nth(1).unwrap_or("").to_owned();
    let mut cookie = false;
    loop {
        let mut line = String::new();
        if reader.read_line(&mut line).unwrap_or(0) == 0 || line == "\r\n" {
            break;
        }
        cookie |= line.to_ascii_lowercase().starts_with("cookie:");
    }
    let reply = routes
        .iter()
        .find(|(route, _)| *route == path)
        .map(|(_, reply)| reply.clone())
        .unwrap_or_else(|| Reply {
            status: 404,
            ..ok("text/plain", b"")
        });
    // Un cookie reçu se voit dans la réponse : la page dit alors « cookie ».
    let body = if cookie {
        b"cookie".to_vec()
    } else {
        reply.body
    };
    thread::sleep(reply.wait);
    let mut head = format!(
        "HTTP/1.1 {} X\r\nContent-Length: {}\r\n",
        reply.status,
        body.len()
    );
    for header in &reply.headers {
        head.push_str(header);
        head.push_str("\r\n");
    }
    head.push_str("Connection: close\r\n\r\n");
    stream.write_all(head.as_bytes()).ok();
    stream.write_all(&body).ok();
}

fn at(base: &str, path: &str) -> WebAddress {
    WebAddress::in_link(&format!("{base}{path}")).unwrap()
}

fn pages() -> HttpWebPages {
    HttpWebPages::for_tests(WebBounds {
        duration: Duration::from_millis(800),
        page_bytes: 100,
        image_bytes: 50,
        redirects: 2,
    })
}

#[test]
fn a_page_and_an_image_are_read() {
    let base = serve(vec![
        (
            "/page",
            ok("text/html; charset=utf-8", "<title>Été</title>".as_bytes()),
        ),
        ("/xhtml", ok("application/xhtml+xml", b"<p>x</p>")),
        ("/image", ok("image/png", b"png")),
    ]);
    assert_eq!(
        pages().page(&at(&base, "/page")).as_deref(),
        Some("<title>Été</title>")
    );
    assert_eq!(
        pages().page(&at(&base, "/xhtml")).as_deref(),
        Some("<p>x</p>")
    );
    let image = pages().image(&at(&base, "/image")).unwrap();
    assert_eq!(image.media_type, "image/png");
    assert_eq!(image.bytes, b"png");
}

#[test]
fn a_wrong_type_or_an_error_status_reads_nothing() {
    let base = serve(vec![
        ("/pdf", ok("application/pdf", b"%PDF")),
        ("/image", ok("image/png", b"png")),
        (
            "/none",
            Reply {
                headers: vec![],
                ..ok("", b"x")
            },
        ),
        (
            "/error",
            Reply {
                status: 500,
                ..ok("text/html", b"<p>x</p>")
            },
        ),
    ]);
    assert_eq!(pages().page(&at(&base, "/pdf")), None);
    assert_eq!(pages().page(&at(&base, "/image")), None);
    assert_eq!(pages().image(&at(&base, "/pdf")), None);
    assert_eq!(pages().page(&at(&base, "/none")), None);
    assert_eq!(pages().page(&at(&base, "/error")), None);
    assert_eq!(pages().page(&at(&base, "/absent")), None);
}

#[test]
fn a_page_or_an_image_over_its_size_reads_nothing() {
    let base = serve(vec![
        ("/page-100", ok("text/html", &[b'a'; 100])),
        ("/page-101", ok("text/html", &[b'a'; 101])),
        ("/image-50", ok("image/gif", &[1; 50])),
        ("/image-51", ok("image/gif", &[1; 51])),
    ]);
    assert_eq!(
        pages().page(&at(&base, "/page-100")).map(|p| p.len()),
        Some(100)
    );
    assert_eq!(pages().page(&at(&base, "/page-101")), None);
    assert_eq!(
        pages()
            .image(&at(&base, "/image-50"))
            .map(|i| i.bytes.len()),
        Some(50)
    );
    assert_eq!(pages().image(&at(&base, "/image-51")), None);
}

#[test]
fn redirects_are_followed_up_to_their_bound() {
    let base = serve(vec![
        ("/one", redirect("/two")),
        ("/two", redirect("/end")),
        ("/end", ok("text/html", b"fin")),
        ("/three", redirect("/one")),
        ("/loop", redirect("/loop")),
    ]);
    assert_eq!(pages().page(&at(&base, "/two")).as_deref(), Some("fin"));
    assert_eq!(pages().page(&at(&base, "/one")).as_deref(), Some("fin"));
    assert_eq!(pages().page(&at(&base, "/three")), None);
    assert_eq!(pages().page(&at(&base, "/loop")), None);
}

#[test]
fn a_slow_site_reads_nothing_within_the_delay() {
    let base = serve(vec![(
        "/slow",
        Reply {
            wait: Duration::from_millis(2_000),
            ..ok("text/html", b"lent")
        },
    )]);
    assert_eq!(pages().page(&at(&base, "/slow")), None);
}

#[test]
fn no_cookie_is_kept_nor_sent() {
    let base = serve(vec![
        (
            "/set",
            Reply {
                headers: vec![
                    "Content-Type: text/html".to_owned(),
                    "Set-Cookie: id=1; Path=/".to_owned(),
                ],
                ..ok("", b"pose")
            },
        ),
        ("/after", ok("text/html", b"sans")),
        ("/hop", redirect("/after")),
    ]);
    let pages = pages();
    assert_eq!(pages.page(&at(&base, "/set")).as_deref(), Some("pose"));
    assert_eq!(pages.page(&at(&base, "/after")).as_deref(), Some("sans"));
    assert_eq!(pages.page(&at(&base, "/hop")).as_deref(), Some("sans"));
}

#[test]
fn the_application_refuses_a_redirect_to_a_local_address() {
    // Le faux serveur est local : l'application ne le lit même pas.
    let base = serve(vec![("/page", ok("text/html", b"x"))]);
    assert_eq!(HttpWebPages::default().page(&at(&base, "/page")), None);
    assert_eq!(WEB_BOUNDS.redirects, 5);
}

/// Les causes écrites au journal technique pendant la lecture de la page `address`, qui ne rend rien.
fn causes_logged(address: &WebAddress) -> Vec<String> {
    recorded_events(|| assert_eq!(pages().page(address), None))
        .into_iter()
        .filter(|event| {
            event
                .fields
                .get("operation")
                .is_some_and(|o| o == "read_web_page")
        })
        .map(|event| {
            assert_eq!(event.fields["result"], "failed");
            event.fields["cause"].clone()
        })
        .collect()
}

#[test]
fn each_failed_reading_leaves_its_cause_in_the_technical_log() {
    let base = serve(vec![
        ("/pdf", ok("application/pdf", b"%PDF")),
        ("/big", ok("text/html", &[b'a'; 101])),
        ("/loop", redirect("/loop")),
        (
            "/slow",
            Reply {
                wait: Duration::from_millis(2_000),
                ..ok("text/html", b"lent")
            },
        ),
    ]);
    for (path, cause) in [
        ("/pdf", "type refusé"),
        ("/big", "trop gros"),
        ("/absent", "réponse en erreur"),
        ("/loop", "trop de redirections"),
        ("/slow", "délai dépassé"),
    ] {
        assert_eq!(causes_logged(&at(&base, path)), [cause], "{path}");
    }
    // Un port que plus personne n'écoute : la connexion est refusée.
    let closed = TcpListener::bind("127.0.0.1:0").unwrap();
    let nobody = format!("http://{}", closed.local_addr().unwrap());
    drop(closed);
    assert_eq!(causes_logged(&at(&nobody, "/")), ["connexion impossible"]);
}
