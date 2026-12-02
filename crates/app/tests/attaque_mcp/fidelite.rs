//! L'attaque n'a de sens que si l'outil lit le champ attaqué : un appel honnête, avec les mêmes
//! arguments sauf le champ piégé, doit réussir.

use crate::arguments::honest;
use crate::atelier::Workshop;
use crate::champs::fields_of;

#[test]
fn an_honest_call_succeeds_for_every_tool_the_attacks_aim_at() {
    let mut failures = Vec::new();
    for tool in Workshop::new().tools() {
        let name = tool["name"].as_str().unwrap_or_default().to_owned();
        let workshop = Workshop::new();
        let fields = fields_of(&tool);
        if fields
            .iter()
            .all(|f| f.kind.is_none_or(|k| k == crate::champs::Kind::Free))
        {
            continue;
        }
        let arguments = serde_json::Value::Object(honest(&name, &fields, &workshop.seeds));
        let reply = workshop.call(&name, &arguments);
        if reply.failed {
            failures.push(format!(
                "{name} {arguments} => {}",
                crate::verdict::short(&reply.text)
            ));
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}
