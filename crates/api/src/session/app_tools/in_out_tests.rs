//! Les outils de l'IN/OUT, joués par leur protocole sur des faux : les mêmes règles que l'écran (IN/OUT non activé
//! refusé, mois futur ou d'avant 1900 refusé), la période, les clés écrites comme celles des autres outils.

use application::NoteStore;
use domain::NotePath;
use serde_json::{Value, json};

use super::workspaces_tests::{World, world};
use crate::{InOutSettingsItem, InOutWeightsItem};

/// Une IA branchée sur « Travail », l'espace ouvert chez l'utilisateur, dont l'IN/OUT est activé.
fn activated() -> World {
    let world = world();
    world.allow(&["Travail"]);
    world
        .session
        .set_in_out_settings(InOutSettingsItem {
            active: true,
            weights: InOutWeightsItem {
                small: 1,
                medium: 3,
                large: 10,
            },
        })
        .unwrap();
    world
}

fn draft(title: &str, kind: &str, size: &str, month: u32) -> Value {
    json!({ "title": title, "kind": kind, "size": size, "month": month, "year": 2026 })
}

#[test]
fn an_in_or_out_is_added_then_read_with_snake_case_keys() {
    // L'horloge de test est au 16 novembre 2026.
    let world = activated();
    let added = world.found("add_in_or_out", draft("Lire un article", "in", "small", 10));
    assert_eq!(added, json!({ "path": "in-out/lire-un-article.md" }));
    world.found("add_in_or_out", draft("Écrire", "out", "medium", 10));
    let read = world.found("read_in_out", json!({ "months": 3 }));
    assert_eq!(
        (read["current_year"].clone(), read["current_month"].clone()),
        (json!(2026), json!(11))
    );
    assert_eq!(
        read["total"],
        json!({
            "points_in": 1, "points_out": 3, "count_in": [1, 0, 0], "count_out": [0, 1, 0],
            "percent_in": 25, "percent_out": 75,
        })
    );
    assert_eq!(read["months"].as_array().unwrap().len(), 3);
    assert_eq!(
        read["weights"],
        json!({ "small": 1, "medium": 3, "large": 10 })
    );
}

#[test]
fn an_in_or_out_is_changed_then_deleted() {
    let world = activated();
    world.found("add_in_or_out", draft("Lire un article", "in", "small", 10));
    world.found("add_in_or_out", draft("Écrire", "out", "medium", 10));
    let changed = world.found(
        "change_in_or_out",
        json!({
            "path": "in-out/lire-un-article.md", "title": "Lire un livre", "kind": "in",
            "size": "large", "month": 9, "year": 2026, "link": "Clean Architecture", "text": "Fini.",
        }),
    );
    assert_eq!(changed, json!({ "path": "in-out/lire-un-article.md" }));
    let content = world
        .travail
        .read(&NotePath::parse("in-out/lire-un-article.md").unwrap())
        .unwrap()
        .content;
    assert!(
        content.contains("taille: large") && content.contains("# Lire un livre"),
        "{content}"
    );
    let year = world.found("read_in_out", json!({}));
    assert_eq!(year["months"].as_array().unwrap().len(), 12);
    assert_eq!(year["entries"][1]["link"], "Clean Architecture");
    assert_eq!(year["entries"][1]["points"], 10);
    let deleted = world.found("delete_in_or_out", json!({ "path": "in-out/ecrire.md" }));
    assert!(
        deleted["trash_path"].as_str().unwrap().contains("ecrire"),
        "{deleted}"
    );
    let after = world.found("read_in_out", json!({ "year": 2026 }));
    assert_eq!(after["entries"].as_array().unwrap().len(), 1);
}

#[test]
fn the_rules_of_the_screen_apply() {
    let world = world();
    world.allow(&["Travail"]);
    assert_eq!(
        world.refused("read_in_out", json!({})),
        "L'IN/OUT n'est pas activé dans cet espace de travail."
    );
    let world = activated();
    assert_eq!(
        world.refused("add_in_or_out", draft("Plus tard", "in", "small", 12)),
        "Un mois futur est refusé."
    );
    assert_eq!(
        world.refused(
            "add_in_or_out",
            json!({ "title": "Trop ancien", "kind": "in", "size": "small", "month": 12, "year": 1899 })
        ),
        "Un mois d'avant 1900 est refusé."
    );
    world.found(
        "add_in_or_out",
        json!({ "title": "Le plus ancien", "kind": "in", "size": "small", "month": 1, "year": 1900 }),
    );
    assert_eq!(
        world.refused("add_in_or_out", draft("Mois", "in", "small", 13)),
        "Le mois va de 1 à 12 et l'année s'écrit sur quatre chiffres."
    );
    assert_eq!(
        world.refused("add_in_or_out", draft("Taille", "in", "huge", 1)),
        "`size` is `small`, `medium` or `large`, not `huge`"
    );
    assert_eq!(
        world.refused("add_in_or_out", draft("Sorte", "both", "small", 1)),
        "`kind` is `in` or `out`, not `both`"
    );
}

#[test]
fn the_arguments_of_the_tools_are_checked() {
    let world = activated();
    assert_eq!(
        world.refused(
            "add_in_or_out",
            json!({ "title": "T", "kind": "in", "size": "small", "year": 2026 })
        ),
        "`month` is missing"
    );
    assert_eq!(
        world.refused(
            "add_in_or_out",
            json!({ "title": "T", "kind": "in", "size": "small", "month": 1, "year": 1e10 })
        ),
        "`year` must be an integer"
    );
    assert_eq!(
        world.refused(
            "add_in_or_out",
            json!({ "title": "T", "kind": "in", "size": "small", "month": -1, "year": 2026 })
        ),
        "`month` is out of limits"
    );
    assert_eq!(
        world.refused("read_in_out", json!({ "year": 2026, "months": 3 })),
        "give `year` or `months`, not both"
    );
    assert_eq!(
        world.refused("read_in_out", json!({ "months": -3 })),
        "`months` is out of limits"
    );
    assert_eq!(
        world.refused("read_in_out", json!({ "year": 3_000_000_000_i64 })),
        "`year` is out of limits"
    );
    assert!(
        world
            .refused("read_in_out", json!({ "months": 4 }))
            .contains('4')
    );
    assert_eq!(
        world.refused("delete_in_or_out", json!({ "path": "in-out/absent.md" })),
        "Cet IN ou cet OUT n'existe plus."
    );
}

#[test]
fn snake_keys_rewrite_every_capital_letter_and_keep_the_values() {
    assert_eq!(
        super::in_out::snake_keys_for_tests(json!({ "pointsIn": [{ "countOut": "aB" }], "x": 1 })),
        json!({ "points_in": [{ "count_out": "aB" }], "x": 1 })
    );
}
