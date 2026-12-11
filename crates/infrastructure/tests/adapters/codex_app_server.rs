//! Codex piloté en arrière-plan, avec un faux Codex : un script qui note ses arguments, son
//! dossier, son environnement et tout ce que l'application lui écrit, répond à la présentation,
//! puis rejoue un flux enregistré avec le vrai `codex app-server`. Le vrai `codex` n'est jamais
//! lancé.

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::time::Duration;

use application::testing::codex_contract::{Codexes, codex_contract};
use application::testing::waiting::WAITING_LIMIT;
use application::{Codex, CodexError, CodexModelInfo, CodexTurn, WorkspaceLocation};
use domain::app_tools::AppToolsKey;
use domain::claude::Effort;
use domain::claude::{
    ActionId, ChangesAfterWeb, ClaudeEvent, ContextFill, ConversationId, LimitPeriod, TurnOutcome,
    TurnSummary, UsageLimits, UsageWindow,
};
use domain::codex::{CodexEffort, CodexModel, CodexTurnSettings};
use domain::external_servers::{ExternalServer, ServerName, ServerState};
use infrastructure::{AppToolsRelay, CodexAppServer};
use serde_json::Value;
use tempfile::TempDir;

/// Un tour enregistré avec le vrai Codex : outil de l'application, sous-agent, recherche sur le
/// web, modification de deux fichiers (l'un hors de l'espace de travail), réponse.
const TURN: &str = include_str!("../codex_streams/turn.jsonl");
/// Un tour enregistré avec le vrai Codex : une conversation continuée, une réponse.
pub(crate) const RESUMED: &str = include_str!("../codex_streams/resumed.jsonl");
/// L'espace de travail du tour enregistré.
const RECORDED_WORKSPACE: &str = "/Users/moi/Notes";
const MAIN: &str = "01a25bce-d364-73b1-891a-b75006506524";
const PATCH: &str = "exec-b29fada0-d857-4aee-bd55-e90c36c128f2";

/// Un faux Codex dans un dossier jetable, avec l'espace de travail `Notes` à côté.
pub(crate) struct FakeCodex {
    pub(crate) folder: TempDir,
    pub(crate) codex: CodexAppServer,
}

impl FakeCodex {
    /// Répond à la présentation, puis à la demande suivante : `account` pour `account/read`,
    /// `models` pour `model/list` ; pour un tour, rejoue `stream`, puis joue la commande `ending`.
    pub(crate) fn new(stream: &str, ending: &str) -> Self {
        let folder = TempDir::new().unwrap();
        let dir = folder.path().display();
        fs::create_dir(folder.path().join("Notes")).unwrap();
        fs::write(folder.path().join("stream.jsonl"), format!("{stream}\n")).unwrap();
        fs::write(
            folder.path().join("account.json"),
            r#"{"id":2,"result":{"account":{"type":"chatgpt","email":"moi@exemple.fr","planType":"team"}}}"#,
        )
        .unwrap();
        fs::write(folder.path().join("models.json"), MODELS).unwrap();
        fs::write(folder.path().join("servers.jsonl"), SERVERS).unwrap();
        let script = folder.path().join("codex");
        fs::write(
            &script,
            format!(
                "#!/bin/sh\nprintf '%s\\n' \"$@\" >> '{dir}/args'\n\
                 [ \"$1\" = login ] && exec sh '{dir}/login'\n\
                 [ \"$1\" = logout ] && exec sh '{dir}/logout'\n\
                 pwd -P > '{dir}/cwd'\nenv > '{dir}/env'\n\
                 read -r first\necho '{{\"id\":1,\"result\":{{}}}}'\n\
                 read -r second\nread -r third\n\
                 case \"$third\" in\n\
                 *account/read*) exec cat '{dir}/account.json';;\n\
                 *model/list*) exec cat '{dir}/models.json';;\n\
                 *config/read*) [ \"$(pwd -P)\" = \"$(cd \"$HOME\" && pwd -P)\" ] && exec cat '{dir}/servers.jsonl';;\n\
                 esac\n\
                 printf '%s\\n%s\\n%s\\n' \"$first\" \"$second\" \"$third\" > '{dir}/input'\n\
                 cat '{dir}/stream.jsonl'\n{ending}\ncat >> '{dir}/input'\n"
            ),
        )
        .unwrap();
        fs::set_permissions(&script, fs::Permissions::from_mode(0o755)).unwrap();
        Self {
            codex: CodexAppServer::new(script),
            folder,
        }
    }

    pub(crate) fn workspace(&self) -> WorkspaceLocation {
        WorkspaceLocation::new(self.folder.path().join("Notes").display().to_string()).unwrap()
    }

    /// Écrit le fichier `name` du faux Codex.
    pub(crate) fn write(&self, name: &str, content: &str) {
        fs::write(self.folder.path().join(name), content).unwrap();
    }

    /// Ce que le faux Codex a noté sous `name`.
    pub(crate) fn received(&self, name: &str) -> String {
        fs::read_to_string(self.folder.path().join(name)).unwrap()
    }

    /// Les demandes et réponses que l'application a écrites, une par ligne.
    pub(crate) fn sent(&self) -> Vec<Value> {
        self.received("input")
            .lines()
            .map(|line| serde_json::from_str(line).unwrap())
            .collect()
    }

    /// La ligne écrite par l'application dont la méthode est `method`.
    pub(crate) fn sent_request(&self, method: &str) -> Value {
        self.sent()
            .into_iter()
            .find(|line| line["method"] == method)
            .unwrap()
    }

    /// Le tour joué avec `message`, `settings` et la clé `tools`, en continuant `conversation`.
    fn turn(
        &self,
        conversation: Option<&ConversationId>,
        settings: &CodexTurnSettings,
        tools: Option<&AppToolsKey>,
        message: &str,
    ) -> (Result<(), CodexError>, Vec<ClaudeEvent>) {
        self.turn_with(conversation, settings, tools, &[], message)
    }

    /// Le tour joué avec `message`, `settings`, la clé `tools` et les serveurs permis `servers`,
    /// en continuant `conversation`.
    pub(crate) fn turn_with(
        &self,
        conversation: Option<&ConversationId>,
        settings: &CodexTurnSettings,
        tools: Option<&AppToolsKey>,
        servers: &[ServerName],
        message: &str,
    ) -> (Result<(), CodexError>, Vec<ClaudeEvent>) {
        let mut events = Vec::new();
        let end = self.codex.send(
            CodexTurn {
                workspace: &self.workspace(),
                conversation,
                settings,
                tools,
                servers,
            },
            message,
            &mut |event| events.push(event),
        );
        (end, events)
    }
}

/// La réponse à `model/list` : un modèle caché, deux visibles, l'un sans nom affiché ; le premier
/// déclare « Ultra » (et un niveau inconnu, ignoré), le second rien.
const MODELS: &str = r#"{"id":2,"result":{"data":[{"id":"gpt-6.1-terra","displayName":"GPT-6.1 Terra","hidden":false,"isDefault":true,"supportedReasoningEfforts":[{"reasoningEffort":"low","description":"Fast"},{"reasoningEffort":"xhigh"},{"reasoningEffort":"ultra"},{"reasoningEffort":"minimal"}]},{"id":"gpt-old","displayName":"Ancien","hidden":true},{"id":"gpt-6.1-sol","hidden":false}]}}"#;

/// Les réponses de la lecture des serveurs (forme mesurée le 09/12) : la configuration, l'état de
/// chaque serveur (en deux pages), les connecteurs branchés.
const SERVERS: &str = concat!(
    r#"{"id":2,"result":{"config":{"mcp_servers":{"node_repl":{"command":"node_repl","enabled":true},"computer-use":{"command":"computer-use","enabled":false},"linear":{"url":"https://mcp.linear.app/mcp"}}}}}"#,
    "\n",
    r#"{"id":3,"result":{"data":[{"name":"node_repl","runtimeStatus":null,"pluginId":null,"authStatus":"unsupported","toolsError":null,"tools":{"js":{}}}],"nextCursor":"page-2"}}"#,
    "\n",
    r#"{"id":4,"result":{"data":[{"name":"linear","runtimeStatus":null,"pluginId":null,"authStatus":"notLoggedIn","toolsError":null,"tools":{}}],"nextCursor":null}}"#,
    "\n",
    r#"{"id":23,"result":{"apps":[{"id":"connector_5f3c","runtimeName":"Google Drive","enabled":true,"callable":true}]}}"#,
    "\n",
);

/// Les modèles visibles de [`MODELS`].
fn listed_models() -> Vec<CodexModelInfo> {
    [
        ("gpt-6.1-terra", "GPT-6.1 Terra"),
        ("gpt-6.1-sol", "gpt-6.1-sol"),
    ]
    .into_iter()
    .map(|(id, label)| CodexModelInfo {
        model: CodexModel::new(id).unwrap(),
        label: label.to_owned(),
        efforts: if id == "gpt-6.1-terra" {
            vec![
                CodexEffort::Common(Effort::Low),
                CodexEffort::Common(Effort::ExtraHigh),
                CodexEffort::Ultra,
            ]
        } else {
            Vec::new()
        },
    })
    .collect()
}

/// Les serveurs de [`SERVERS`] : ceux de la configuration que Codex utilise, puis les connecteurs.
pub(crate) fn listed_servers() -> Vec<ExternalServer> {
    [
        ("linear", ServerState::ToConnect),
        ("node_repl", ServerState::Connected),
        ("ChatGPT Google Drive", ServerState::Connected),
    ]
    .into_iter()
    .map(|(name, state)| ExternalServer {
        name: ServerName::new(name).unwrap(),
        state,
    })
    .collect()
}

/// Les événements du tour continué enregistré.
fn resumed_events() -> Vec<ClaudeEvent> {
    let filled = |used| {
        ClaudeEvent::ContextFilled(ContextFill {
            used,
            size: 258_400,
        })
    };
    vec![
        ClaudeEvent::ConversationStarted(ConversationId::new(MAIN).unwrap()),
        ClaudeEvent::ModelUsed("gpt-5.6-luna".to_owned()),
        filled(16_949),
        ClaudeEvent::Message {
            agent: None,
            text: "Le sous-agent a répondu : « ok ».".to_owned(),
        },
        filled(16_985),
        ClaudeEvent::UsageLimits(UsageLimits {
            reached: false,
            windows: vec![
                UsageWindow {
                    period: LimitPeriod::Session,
                    percent: 0,
                    resets_at: 1_796_854_254,
                },
                UsageWindow {
                    period: LimitPeriod::Week,
                    percent: 2,
                    resets_at: 1_797_172_967,
                },
            ],
        }),
        ClaudeEvent::Summary(TurnSummary {
            outcome: TurnOutcome::Succeeded,
            duration: Duration::from_millis(2753),
            tokens: 98_730 - 81_745,
        }),
    ]
}

/// Les premières lignes d'un tour : présentation, configuration, conversation commencée.
fn opening() -> String {
    RESUMED.lines().take(8).collect::<Vec<_>>().join("\n")
}

#[test]
fn the_codex_program_honours_the_codex_contract() {
    let replaying = FakeCodex::new(RESUMED, "");
    // Jamais arrêté (arrêt supprimé par une erreur introduite), il finit seul après 10 s : le test
    // échoue au lieu d'attendre.
    let hanging = FakeCodex::new(
        &opening(),
        &format!("exec sleep {}", WAITING_LIMIT.as_secs()),
    );
    codex_contract(&Codexes {
        workspace: replaying.workspace(),
        replaying: &replaying.codex,
        replayed: resumed_events(),
        models: listed_models(),
        servers: listed_servers(),
        hanging: &hanging.codex,
    });
}

#[test]
fn codex_runs_the_protocol_in_the_workspace_with_the_kept_environment_only() {
    let fake = FakeCodex::new(RESUMED, "");
    fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour")
        .0
        .unwrap();
    assert_eq!(
        fake.received("args"),
        "-c\nnotify=[]\n-c\nproject_doc_max_bytes=0\napp-server\n"
    );
    let workspace = Path::new(fake.workspace().as_str()).canonicalize().unwrap();
    assert_eq!(fake.received("cwd").trim(), workspace.display().to_string());
    let kept = [
        "HOME",
        "USER",
        "LOGNAME",
        "PATH",
        "SHELL",
        "TMPDIR",
        "LANG",
        "LC_ALL",
        "LC_CTYPE",
        "LC_MESSAGES",
        "CODEX_HOME",
        "HTTP_PROXY",
        "HTTPS_PROXY",
        "NO_PROXY",
        "http_proxy",
        "https_proxy",
        "no_proxy",
        "NODE_EXTRA_CA_CERTS",
        "PWD",
        "SHLVL",
        "OLDPWD",
        "_",
    ];
    for line in fake.received("env").lines() {
        let name = line.split('=').next().unwrap();
        assert!(kept.contains(&name), "{name} ne devrait pas être transmis");
    }
}

#[test]
fn a_new_conversation_reads_the_configuration_then_starts_with_the_message() {
    let fake = FakeCodex::new(RESUMED, "");
    fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour")
        .0
        .unwrap();
    let sent = fake.sent();
    let methods: Vec<&str> = sent
        .iter()
        .filter_map(|line| line["method"].as_str())
        .collect();
    assert_eq!(
        methods,
        [
            "initialize",
            "initialized",
            "config/read",
            "thread/start",
            "turn/start"
        ]
    );
    let workspace = fake.workspace();
    assert_eq!(sent[2]["params"]["cwd"], workspace.as_str());
    let started = &sent[3]["params"];
    assert_eq!(started["cwd"], workspace.as_str());
    // Les serveurs de l'utilisateur lus dans la configuration, fermés.
    assert_eq!(
        started["config"]["mcp_servers"],
        serde_json::json!({"node_repl": {"enabled": false}, "computer-use": {"enabled": false}})
    );
    assert_eq!(sent[4]["params"]["threadId"], MAIN);
    assert_eq!(sent[4]["params"]["input"][0]["text"], "Bonjour");
}

#[test]
fn a_continued_conversation_is_resumed_with_the_chosen_model_effort_and_app_tools() {
    let mut fake = FakeCodex::new(RESUMED, "");
    fake.codex = fake.codex.with_app_tools(AppToolsRelay {
        program: "/App/malorean-notes".into(),
        socket: "/tmp/prise".into(),
    });
    let conversation = ConversationId::new(MAIN).unwrap();
    let settings = CodexTurnSettings {
        model: Some(CodexModel::new("gpt-6.1-sol").unwrap()),
        effort: Some(CodexEffort::Common(Effort::High)),
        changes_after_web: ChangesAfterWeb::Allowed,
    };
    let key = AppToolsKey::new("clé-1").unwrap();
    fake.turn(Some(&conversation), &settings, Some(&key), "Encore")
        .0
        .unwrap();
    let resumed = fake.sent_request("thread/resume");
    assert_eq!(resumed["params"]["threadId"], MAIN);
    assert_eq!(resumed["params"]["model"], "gpt-6.1-sol");
    let app = &resumed["params"]["config"]["mcp_servers"]["malorean_notes"];
    assert_eq!(
        app["args"],
        serde_json::json!(["--relais-mcp", "/tmp/prise", "clé-1"])
    );
    let started = fake.sent_request("turn/start");
    assert_eq!(started["params"]["effort"], "high");
    assert_eq!(started["params"]["model"], "gpt-6.1-sol");
}

/// Le tour enregistré, joué dans l'espace de travail du faux Codex : `outside` dit si la
/// modification touche aussi un fichier hors de cet espace.
fn recorded_turn_in(fake_workspace: &str, outside: bool) -> String {
    let stream = TURN.replace(RECORDED_WORKSPACE, fake_workspace);
    if outside {
        stream
    } else {
        stream.replace(
            "/Users/moi/dehors.md",
            &format!("{fake_workspace}/dehors.md"),
        )
    }
}

/// La réponse de l'application à la demande de modification du tour enregistré.
fn decision(fake: &FakeCodex) -> Value {
    fake.sent()
        .into_iter()
        .find(|line| line["id"] == 0)
        .unwrap()["result"]["decision"]
        .clone()
}

/// Les deux actions de la modification du tour enregistré.
fn patch_actions() -> [ActionId; 2] {
    [0, 1].map(|index| ActionId::new(format!("{PATCH}:{index}")).unwrap())
}

#[test]
fn a_change_inside_the_workspace_is_accepted_when_the_web_does_not_hold_it_back() {
    let fake = FakeCodex::new("", "");
    let settings = CodexTurnSettings {
        changes_after_web: ChangesAfterWeb::Allowed,
        ..CodexTurnSettings::default()
    };
    let stream = recorded_turn_in(fake.workspace().as_str(), false);
    fake.write("stream.jsonl", &format!("{stream}\n"));
    let (end, events) = fake.turn(None, &settings, None, "Bonjour");
    end.unwrap();
    assert_eq!(decision(&fake), "accept");
    assert!(!events.iter().any(|event| matches!(
        event,
        ClaudeEvent::ActionRefused { .. } | ClaudeEvent::ChangeHeldBack { .. }
    )));
}

#[test]
fn a_change_that_reaches_outside_the_workspace_is_declined_and_each_file_refused() {
    let fake = FakeCodex::new("", "");
    let stream = recorded_turn_in(fake.workspace().as_str(), true);
    fake.write("stream.jsonl", &format!("{stream}\n"));
    let settings = CodexTurnSettings {
        changes_after_web: ChangesAfterWeb::Allowed,
        ..CodexTurnSettings::default()
    };
    let (end, events) = fake.turn(None, &settings, None, "Bonjour");
    end.unwrap();
    assert_eq!(decision(&fake), "decline");
    for id in patch_actions() {
        assert!(events.contains(&ClaudeEvent::ActionRefused { id }));
    }
}

#[test]
fn a_change_after_a_web_search_is_held_back_unless_the_user_allowed_it() {
    let fake = FakeCodex::new("", "");
    let stream = recorded_turn_in(fake.workspace().as_str(), false);
    fake.write("stream.jsonl", &format!("{stream}\n"));
    let (end, events) = fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour");
    end.unwrap();
    assert_eq!(decision(&fake), "decline");
    for id in patch_actions() {
        assert!(events.contains(&ClaudeEvent::ChangeHeldBack { id }));
    }
}

#[test]
fn an_unknown_request_of_codex_is_refused() {
    let rest: Vec<&str> = RESUMED.lines().skip(8).collect();
    let fake = FakeCodex::new(
        &format!(
            "{}\n{}\n{}",
            opening(),
            r#"{"method":"item/commandExecution/requestApproval","id":"x","params":{}}"#,
            rest.join("\n")
        ),
        "",
    );
    fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour")
        .0
        .unwrap();
    let refused = fake
        .sent()
        .into_iter()
        .find(|line| line["id"] == "x")
        .unwrap();
    assert_eq!(refused["error"]["code"], -32601);
}

#[test]
fn a_conversation_codex_cannot_resume_fails_with_what_codex_said() {
    let fake = FakeCodex::new(
        r#"{"id":2,"result":{"config":{}}}
{"id":3,"error":{"code":-32600,"message":"no rollout found for thread id conversation-1"}}"#,
        "",
    );
    let conversation = ConversationId::new("conversation-1").unwrap();
    let (end, events) = fake.turn(
        Some(&conversation),
        &CodexTurnSettings::default(),
        None,
        "Bonjour",
    );
    assert_eq!(
        end,
        Err(CodexError::Failed(
            "no rollout found for thread id conversation-1".to_owned()
        ))
    );
    assert!(events.is_empty());
}

#[test]
fn a_conversation_codex_does_not_name_fails() {
    let fake = FakeCodex::new(
        r#"{"id":2,"result":{"config":{}}}
{"id":3,"result":{"thread":{}}}"#,
        "",
    );
    let (end, events) = fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour");
    assert_eq!(
        end,
        Err(CodexError::Failed(
            "Codex n'a pas commencé la conversation".to_owned()
        ))
    );
    assert!(events.is_empty());
}

#[test]
fn a_turn_codex_refuses_to_start_fails_with_what_codex_said() {
    let fake = FakeCodex::new(
        &format!(
            "{}\n{}",
            opening(),
            r#"{"id":4,"error":{"code":-32600,"message":"model not supported"}}"#
        ),
        "",
    );
    let (end, _) = fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour");
    assert_eq!(
        end,
        Err(CodexError::Failed("model not supported".to_owned()))
    );
}

#[test]
fn codex_ending_before_the_summary_fails_with_what_it_wrote_on_its_error_output() {
    let fake = FakeCodex::new(
        &opening(),
        "echo 'un' >&2; echo 'quota dépassé' >&2; exit 1",
    );
    let (end, events) = fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour");
    assert_eq!(end, Err(CodexError::Failed("un quota dépassé".to_owned())));
    assert!(matches!(events[0], ClaudeEvent::ConversationStarted(_)));
}

#[test]
fn codex_ending_silently_before_the_summary_says_it_stopped() {
    let fake = FakeCodex::new(&opening(), "exit 0");
    let (end, _) = fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour");
    assert_eq!(
        end,
        Err(CodexError::Failed(
            "Codex s'est arrêté avant la fin du tour".to_owned()
        ))
    );
}

#[test]
fn codex_ending_before_the_conversation_starts_says_it_stopped() {
    let fake = FakeCodex::new(r#"{"id":2,"result":{"config":{}}}"#, "exit 0");
    let (end, events) = fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour");
    assert_eq!(
        end,
        Err(CodexError::Failed(
            "Codex s'est arrêté avant la fin du tour".to_owned()
        ))
    );
    assert!(events.is_empty());
}

#[test]
fn a_missing_workspace_is_said_without_launching_codex() {
    let fake = FakeCodex::new(RESUMED, "");
    fs::remove_dir(fake.folder.path().join("Notes")).unwrap();
    let (end, _) = fake.turn(None, &CodexTurnSettings::default(), None, "Bonjour");
    assert!(matches!(end, Err(CodexError::Failed(said)) if said.contains("introuvable")));
    assert!(!fake.folder.path().join("args").exists());
}

#[test]
fn a_missing_program_is_said() {
    let codex = CodexAppServer::searching([TempDir::new().unwrap().path().to_owned()]);
    let fake = FakeCodex::new(RESUMED, "");
    let mut events = Vec::new();
    let end = codex.send(
        CodexTurn {
            workspace: &fake.workspace(),
            conversation: None,
            settings: &CodexTurnSettings::default(),
            tools: None,
            servers: &[],
        },
        "Bonjour",
        &mut |event| events.push(event),
    );
    assert_eq!(end, Err(CodexError::Missing));
}
