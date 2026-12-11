use crate::canvas::Canvas;

const TEXT: &str = r#"{"id":"a","type":"text","text":"Un","x":0,"y":0,"width":10,"height":10}"#;
const OTHER: &str = r#"{"id":"b","type":"text","text":"Deux","x":50,"y":0,"width":10,"height":10}"#;
const WIDGET: &str = r#"{"id":"w","type":"widget","x":5,"y":6,"width":7,"height":8,"state":{"on":true,"n":[1,2.50,null]}}"#;

fn file(nodes: &[&str], edges: &[&str]) -> String {
    format!(
        "{{\n\t\"nodes\":[\n\t\t{}\n\t],\n\t\"edges\":{}\n}}",
        nodes.join(",\n\t\t"),
        if edges.is_empty() {
            "[]".to_owned()
        } else {
            format!("[\n\t\t{}\n\t]", edges.join(",\n\t\t"))
        }
    )
}

fn error(text: &str) -> String {
    Canvas::parse(text).unwrap_err().to_string()
}

#[test]
fn a_card_of_an_unknown_kind_does_not_make_the_file_invalid_and_is_not_shown() {
    let text = file(&[TEXT, WIDGET, OTHER], &[]);
    let canvas = Canvas::parse(&text).unwrap();
    let ids: Vec<&str> = canvas.cards.iter().map(|c| c.id.as_str()).collect();
    assert_eq!(ids, ["a", "b"]);
    assert!(canvas.card("w").is_none());
}

#[test]
fn an_unknown_card_is_written_back_in_its_place_with_all_its_fields() {
    let text = file(&[TEXT, WIDGET, OTHER], &[]);
    assert_eq!(Canvas::parse(&text).unwrap().to_text(), text);
    let first = file(&[WIDGET, TEXT, OTHER], &[]);
    assert_eq!(Canvas::parse(&first).unwrap().to_text(), first);
    let last = file(&[TEXT, OTHER, WIDGET], &[]);
    assert_eq!(Canvas::parse(&last).unwrap().to_text(), last);
    let only = file(&[WIDGET], &[]);
    assert_eq!(Canvas::parse(&only).unwrap().to_text(), only);
}

#[test]
fn several_unknown_cards_keep_their_order() {
    let second = r#"{"id":"z","type":"kanban","cols":[]}"#;
    let text = file(&[WIDGET, TEXT, second, OTHER, r#"{"type":"x"}"#], &[]);
    assert_eq!(Canvas::parse(&text).unwrap().to_text(), text);
}

#[test]
fn an_unknown_card_may_lack_an_identifier_or_any_other_field() {
    let text = file(
        &[TEXT, r#"{"type":"widget"}"#, r#"{"id":3,"type":"w"}"#],
        &[],
    );
    let canvas = Canvas::parse(&text).unwrap();
    assert_eq!(canvas.cards.len(), 1);
    assert_eq!(canvas.to_text(), text);
}

#[test]
fn a_card_whose_kind_is_not_a_text_or_is_missing_is_still_refused() {
    assert!(error(&file(&[r#"{"id":"w","type":3}"#], &[])).contains("« type » n'est pas un texte"));
    assert!(error(&file(&[r#"{"id":"w"}"#], &[])).contains("n'a pas de « type »"));
    assert!(error(&file(&["3"], &[])).contains("une carte n'est pas un objet"));
}

#[test]
fn an_unknown_card_cannot_share_an_identifier() {
    let twin = r#"{"id":"a","type":"widget"}"#;
    assert!(error(&file(&[TEXT, twin], &[])).contains("l'identifiant « a » est employé deux fois"));
    let edge = r#"{"id":"w","fromNode":"a","toNode":"a"}"#;
    assert!(error(&file(&[TEXT, WIDGET], &[edge])).contains("employé deux fois"));
}

#[test]
fn an_arrow_to_an_unknown_card_is_kept_and_not_shown() {
    let to = r#"{"id":"e1","fromNode":"a","fromSide":"right","toNode":"w","toSide":"left"}"#;
    let from = r#"{"id":"e2","fromNode":"w","fromSide":"top","toNode":"b","toSide":"bottom","toEnd":"none"}"#;
    let both = r#"{"id":"e3","fromNode":"w","toNode":"w","label":"boucle"}"#;
    let kept = r#"{"id":"e4","fromNode":"a","fromSide":"right","toNode":"b","toSide":"left"}"#;
    let text = file(&[TEXT, WIDGET, OTHER], &[to, kept, from, both]);
    let canvas = Canvas::parse(&text).unwrap();
    let shown: Vec<&str> = canvas.arrows.iter().map(|a| a.id.as_str()).collect();
    assert_eq!(shown, ["e4"]);
    assert_eq!(canvas.to_text(), text);
}

#[test]
fn an_arrow_to_a_card_that_exists_nowhere_is_still_refused() {
    let edge = r#"{"id":"e","fromNode":"a","toNode":"nope"}"#;
    assert!(
        error(&file(&[TEXT, WIDGET], &[edge]))
            .contains("la flèche « e » désigne la carte « nope », qui n'existe pas")
    );
}

#[test]
fn an_arrow_to_an_unknown_card_does_not_get_its_sides_deduced() {
    let edge = r#"{"id":"e","fromNode":"a","toNode":"w"}"#;
    let text = file(&[TEXT, WIDGET], &[edge]);
    assert_eq!(
        Canvas::parse(&text).unwrap().with_deduced_sides().to_text(),
        text
    );
}

#[test]
fn an_unknown_card_is_not_searched() {
    let text = format!(r#"{{"nodes":[{TEXT},{{"id":"w","type":"widget","text":"secret"}}]}}"#);
    assert_eq!(super::super::canvas::searchable_text(&text), "Un");
}

#[test]
fn null_in_an_optional_field_is_read_as_absent_and_not_written() {
    let card = |tail: &str| {
        format!(r#"{{"id":"a",{tail},"x":0,"y":0,"width":1,"height":1,"color":null}}"#)
    };
    let cases = [
        (
            r#""type":"text","text":"t""#,
            r#"{"id":"a","type":"text","text":"t","x":0,"y":0,"width":1,"height":1}"#,
        ),
        (
            r#""type":"file","file":"n.md","subpath":null"#,
            r#"{"id":"a","type":"file","file":"n.md","x":0,"y":0,"width":1,"height":1}"#,
        ),
        (
            r#""type":"group","label":null,"background":null,"backgroundStyle":null"#,
            r#"{"id":"a","type":"group","x":0,"y":0,"width":1,"height":1}"#,
        ),
    ];
    for (tail, expected) in cases {
        let canvas = Canvas::parse(&format!(r#"{{"nodes":[{}]}}"#, card(tail))).unwrap();
        assert!(canvas.cards[0].color.is_none(), "{tail}");
        assert_eq!(canvas.to_text(), file(&[expected], &[]), "{tail}");
    }
}

#[test]
fn null_in_an_optional_field_of_an_arrow_is_read_as_absent() {
    let edge = r#"{"id":"e","fromNode":"a","fromSide":null,"fromEnd":null,"toNode":"a","toSide":null,"toEnd":null,"color":null,"label":null}"#;
    let canvas = Canvas::parse(&file(&[TEXT], &[edge])).unwrap();
    let arrow = &canvas.arrows[0];
    assert_eq!(arrow.from_side, None);
    assert_eq!(arrow.to_side, None);
    assert_eq!(arrow.from_end, crate::canvas::ArrowEnd::None);
    assert_eq!(arrow.to_end, crate::canvas::ArrowEnd::Arrow);
    assert_eq!(arrow.color, None);
    assert_eq!(arrow.label, None);
    let expected = r#"{"id":"e","fromNode":"a","fromSide":"right","toNode":"a","toSide":"left"}"#;
    assert_eq!(canvas.to_text(), file(&[TEXT], &[expected]));
}

#[test]
fn null_in_a_required_field_or_a_coordinate_is_still_refused() {
    let frame = r#""x":0,"y":0,"width":1,"height":1"#;
    let card = |fields: &str| file(&[&format!(r#"{{"id":"a",{fields}}}"#)], &[]);
    assert!(
        error(&card(&format!(r#""type":"text","text":null,{frame}"#)))
            .contains("« text » n'est pas un texte")
    );
    assert!(
        error(&card(
            r#""type":"text","text":"","x":null,"y":0,"width":1,"height":1"#
        ))
        .contains("« x » n'est pas un nombre")
    );
    assert!(
        error(&card(&format!(r#""type":null,"text":"",{frame}"#)))
            .contains("« type » n'est pas un texte")
    );
    assert!(
        error(&card(&format!(r#""type":"file","file":null,{frame}"#)))
            .contains("« file » n'est pas un texte")
    );
    let edge = r#"{"id":"e","fromNode":null,"toNode":"a"}"#;
    assert!(error(&file(&[TEXT], &[edge])).contains("« fromNode » n'est pas un texte"));
    assert!(error(r#"{"nodes":null}"#).contains("« nodes » n'est pas un tableau"));
}

#[test]
fn a_value_that_is_neither_a_text_nor_null_in_an_optional_field_is_still_refused() {
    let card = r#"{"id":"a","type":"text","text":"","x":0,"y":0,"width":1,"height":1,"color":1}"#;
    assert!(error(&file(&[card], &[])).contains("« color » n'est pas un texte"));
}

#[test]
fn a_null_in_an_unknown_property_is_kept() {
    let card =
        r#"{"id":"a","type":"text","text":"","x":0,"y":0,"width":1,"height":1,"plugin":null}"#;
    assert_eq!(
        Canvas::parse(&file(&[card], &[])).unwrap().to_text(),
        file(&[card], &[])
    );
}

#[test]
fn removing_a_card_removes_the_hidden_arrows_that_touch_it_and_keeps_the_unknown_card() {
    let to = r#"{"id":"e1","fromNode":"a","fromSide":"right","toNode":"w","toSide":"left"}"#;
    let from = r#"{"id":"e2","fromNode":"w","toNode":"b"}"#;
    let mut canvas = Canvas::parse(&file(&[TEXT, WIDGET, OTHER], &[to, from])).unwrap();
    assert_eq!(canvas.remove_card("a").unwrap(), Vec::<String>::new());
    let expected = r#"{"id":"e2","fromNode":"w","toNode":"b"}"#;
    assert_eq!(canvas.to_text(), file(&[WIDGET, OTHER], &[expected]));
    canvas.remove_card("b").unwrap();
    assert_eq!(canvas.to_text(), file(&[WIDGET], &[]));
    assert!(Canvas::parse(&canvas.to_text()).is_ok());
}

#[test]
fn a_new_identifier_is_never_the_one_of_an_unknown_card() {
    let canvas = Canvas::parse(&file(
        &[TEXT, r#"{"id":"0000000000000001","type":"widget"}"#],
        &[],
    ))
    .unwrap();
    let mut draws = [1, 2].into_iter();
    assert_eq!(
        canvas.fresh_id_with(|| draws.next().unwrap()).unwrap(),
        "0000000000000002"
    );
}

#[test]
fn a_card_added_after_an_unknown_card_goes_to_the_front_and_the_unknown_one_stays_put() {
    let mut canvas = Canvas::parse(&file(&[TEXT, WIDGET], &[])).unwrap();
    let added = canvas.add_card(crate::canvas_edit::NewCard {
        kind: crate::canvas::CardKind::Text { text: "N".into() },
        x: 0,
        y: 0,
        width: Some(1),
        height: Some(1),
        color: None,
    });
    let new = canvas.cards.last().unwrap().id.clone();
    assert!(added.is_ok());
    let written = canvas.to_text();
    let at = |needle: &str| written.find(needle).unwrap();
    assert!(at(r#""id":"a""#) < at(r#""id":"w""#));
    assert!(at(r#""id":"w""#) < at(&format!(r#""id":"{new}""#)));
}

#[test]
fn tags_do_not_disturb_the_unknown_cards() {
    let canvas = Canvas::parse(&file(&[TEXT, WIDGET], &[])).unwrap();
    let tagged = canvas.with_tags(&["x".to_owned()]).to_text();
    assert!(tagged.contains(WIDGET));
    assert!(Canvas::parse(&tagged).is_ok());
}

#[test]
fn a_merge_keeps_the_unknown_cards_of_the_three_versions() {
    let base = Canvas::parse(&file(&[TEXT, WIDGET], &[])).unwrap();
    let mine = base.clone();
    let other = r#"{"id":"z","type":"gizmo"}"#;
    let theirs = Canvas::parse(&file(&[TEXT, WIDGET, other], &[])).unwrap();
    assert_eq!(
        Canvas::merged(&base, &mine, &theirs).to_text(),
        file(&[TEXT, WIDGET, other], &[])
    );
    let removed = Canvas::parse(&file(&[TEXT], &[])).unwrap();
    assert_eq!(
        Canvas::merged(&base, &mine, &removed).to_text(),
        file(&[TEXT], &[])
    );
    let changed = r#"{"id":"w","type":"widget","state":2}"#;
    let theirs = Canvas::parse(&file(&[TEXT, changed], &[])).unwrap();
    assert_eq!(
        Canvas::merged(&base, &mine, &theirs).to_text(),
        file(&[TEXT, changed], &[])
    );
}

#[test]
fn a_merge_drops_a_hidden_arrow_whose_shown_card_disappeared() {
    let edge = r#"{"id":"e","fromNode":"a","toNode":"w"}"#;
    let base = Canvas::parse(&file(&[TEXT, WIDGET], &[edge])).unwrap();
    let theirs = Canvas::parse(&file(&[WIDGET], &[])).unwrap();
    let merged = Canvas::merged(&base, &base.clone(), &theirs);
    assert_eq!(merged.to_text(), file(&[WIDGET], &[]));
}

#[test]
fn what_is_kept_comes_from_the_text_the_screen_has_read() {
    let edge = r#"{"id":"e","fromNode":"a","fromSide":"right","toNode":"w","toSide":"left"}"#;
    let read = Canvas::parse(&file(&[TEXT, WIDGET], &[edge])).unwrap();
    let mut from_screen = Canvas::parse(&file(&[TEXT], &[])).unwrap();
    assert_eq!(from_screen.to_text(), file(&[TEXT], &[]));
    from_screen = from_screen.with_kept_of(&read);
    assert_eq!(from_screen.to_text(), file(&[TEXT, WIDGET], &[edge]));
    let mut without_a = Canvas::parse(&file(&[OTHER], &[])).unwrap();
    without_a = without_a.with_kept_of(&read);
    assert_eq!(without_a.to_text(), file(&[OTHER, WIDGET], &[]));
}

#[test]
fn a_new_group_goes_to_the_back_and_the_unknown_cards_stay_between_the_same_cards() {
    let mut canvas = Canvas::parse(&file(
        &[
            WIDGET,
            TEXT,
            WIDGET.replace("\"w\"", "\"v\"").as_str(),
            OTHER,
        ],
        &[],
    ))
    .unwrap();
    let group = canvas
        .add_group(crate::canvas_edit::NewGroup {
            place: crate::canvas_edit::GroupPlace::Around(vec!["a".into()]),
            label: Some("G".into()),
            color: None,
        })
        .unwrap();
    let written = canvas.to_text();
    let at = |id: &str| written.find(&format!(r#""id":"{id}""#)).unwrap();
    assert!(at("w") < at(&group));
    assert!(at(&group) < at("a"));
    assert!(at("a") < at("v"));
    assert!(at("v") < at("b"));
}

#[test]
fn the_card_that_conflicts_with_an_unknown_one_after_a_merge_is_the_shown_one() {
    let base = Canvas::parse(&file(&[TEXT], &[])).unwrap();
    let mut mine = base.clone();
    mine.cards[0].x = 99;
    let theirs = Canvas::parse(&file(&[r#"{"id":"a","type":"widget"}"#], &[])).unwrap();
    let merged = Canvas::merged(&base, &mine, &theirs);
    assert_eq!(merged.cards.len(), 1);
    assert_eq!(Canvas::parse(&merged.to_text()).unwrap().cards[0].x, 99);
}

#[test]
fn a_canvas_that_already_keeps_cards_keeps_what_it_changed() {
    let edge = r#"{"id":"e","fromNode":"a","fromSide":"right","toNode":"w","toSide":"left"}"#;
    let read = Canvas::parse(&file(&[TEXT, WIDGET, OTHER], &[edge])).unwrap();
    let mut edited = read.clone();
    edited.remove_card("a").unwrap();
    let saved = edited.with_kept_of(&read);
    assert_eq!(saved.to_text(), file(&[WIDGET, OTHER], &[]));
}
