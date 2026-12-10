//! Essai de l'application réelle (fiche 0054) : le scénario en cours, suivi par Rust. Compilé seulement avec
//! la fonctionnalité `essai`.
//!
//! L'interface dit à Rust quel scénario commence (avec le rapport partiel à écrire s'il ne finit jamais) et
//! quand il finit ; chaque étape s'écrit dans le journal de l'essai (`journal-essai.txt`) avec l'état de la page. Un fil de
//! Rust surveille la durée du scénario en cours : au-delà de [`SCENARIO_LIMIT`], il écrit le rapport partiel
//! (les scénarios joués, et le scénario bloqué nommé) et quitte. Le délai des scénarios de l'interface ne
//! suffit pas : ses minuteries sont celles de la page, que WebKit peut retenir ; ce fil-ci ne dépend pas d'elle.

use std::path::Path;
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager as _, Runtime, State};

use crate::essai::{Essai, write_report};

/// Au-delà, le scénario en cours est tenu pour bloqué : plus long que le délai que l'interface donne à un
/// scénario (90 s), et assez court pour que le rapport partiel arrive avant le délai du script (300 s).
pub(crate) const SCENARIO_LIMIT: Duration = Duration::from_secs(120);
/// Le pas de la surveillance.
const WATCH_STEP: Duration = Duration::from_secs(1);

/// L'instant présent, pour la seule surveillance de l'essai : une durée mesurée par le Mac, hors de toute règle
/// métier (le port `Clock` donne l'heure du domaine).
#[expect(
    clippy::disallowed_methods,
    reason = "surveillance de l'essai (fiche 0054) : durée du scénario en cours, sans règle métier"
)]
pub(crate) fn now() -> Instant {
    Instant::now()
}

/// Le scénario en cours.
#[derive(Debug)]
struct Running {
    name: String,
    since: Instant,
    /// Le rapport partiel à écrire s'il ne finit jamais.
    partial: String,
}

/// Le scénario en cours, s'il y en a un.
#[derive(Debug, Default)]
pub(crate) struct Progress(Mutex<Option<Running>>);

/// Un scénario bloqué : son nom et le rapport partiel qui le nomme.
#[derive(Debug, PartialEq, Eq)]
pub(crate) struct Blocked {
    pub(crate) name: String,
    pub(crate) partial: String,
}

impl Progress {
    /// Retient que `name` commence à `now`, avec son rapport partiel.
    pub(crate) fn start(&self, name: String, partial: String, now: Instant) {
        if let Ok(mut running) = self.0.lock() {
            *running = Some(Running {
                name,
                since: now,
                partial,
            });
        }
    }

    /// Oublie le scénario en cours : il a fini.
    pub(crate) fn finish(&self) {
        if let Ok(mut running) = self.0.lock() {
            *running = None;
        }
    }

    /// Le scénario en cours depuis plus de `limit` à `now`, une seule fois : il est alors oublié.
    pub(crate) fn overdue(&self, now: Instant, limit: Duration) -> Option<Blocked> {
        let mut running = self.0.lock().ok()?;
        let late = running
            .as_ref()
            .is_some_and(|r| now.saturating_duration_since(r.since) > limit);
        if !late {
            return None;
        }
        running.take().map(|r| Blocked {
            name: r.name,
            partial: r.partial,
        })
    }
}

/// « oui » ou « non », pour le journal de l'essai.
const fn yes_no(value: bool) -> &'static str {
    if value { "oui" } else { "non" }
}

/// La ligne du journal de l'essai qui dit qu'un scénario commence, avec l'état de la page.
pub(crate) fn started_line(name: &str, visibility: &str, focused: bool) -> String {
    format!(
        "début  {name}  (page {visibility}, focus {})",
        yes_no(focused)
    )
}

/// La ligne du journal de l'essai qui dit qu'un scénario a fini, avec son statut, sa durée et l'état de la page.
pub(crate) fn finished_line(
    name: &str,
    status: &str,
    duration_ms: u64,
    visibility: &str,
    focused: bool,
) -> String {
    format!(
        "fin    {name} : {status} en {duration_ms} ms  (page {visibility}, focus {})",
        yes_no(focused)
    )
}

/// Un scénario commence : le journal de l'essai le dit, avec l'état de la page ; Rust garde son rapport partiel.
#[tauri::command]
pub(crate) fn essai_scenario_started(
    essai: State<'_, Essai>,
    name: String,
    visibility: String,
    focused: bool,
    partial: String,
) {
    essai.journal(&started_line(&name, &visibility, focused));
    essai.progress.start(name, partial, now());
}

/// Un scénario a fini : le journal de l'essai le dit.
#[tauri::command]
pub(crate) fn essai_scenario_finished(
    essai: State<'_, Essai>,
    name: String,
    status: String,
    duration_ms: u64,
    visibility: String,
    focused: bool,
) {
    essai.journal(&finished_line(
        &name,
        &status,
        duration_ms,
        &visibility,
        focused,
    ));
    essai.progress.finish();
}

/// La page change de visibilité (cachée, montrée) : le journal de l'essai le dit.
#[tauri::command]
pub(crate) fn essai_visibility(essai: State<'_, Essai>, visibility: String, focused: bool) {
    essai.journal(&format!("page   {visibility}  (focus {})", yes_no(focused)));
}

/// Écrit le rapport partiel d'un scénario bloqué à `report` ; rend vrai s'il est écrit.
pub(crate) fn report_blocked(report: &Path, blocked: &Blocked) -> bool {
    let written = write_report(report, &blocked.partial);
    match &written {
        Ok(()) => tracing::warn!(
            operation = "essai-scenario",
            result = "blocked",
            "scénario bloqué : rapport partiel écrit"
        ),
        Err(error) => tracing::error!(
            operation = "essai-scenario",
            result = "blocked",
            cause = %error,
            "scénario bloqué : rapport partiel non écrit"
        ),
    }
    written.is_ok()
}

/// La page de l'essai reste vue par WebKit même recouverte par une autre fenêtre (fiche 0181) ; le journal dit si
/// c'est fait.
fn keep_seen<R: Runtime>(app: &AppHandle<R>) {
    let asked = app.webview_windows().into_values().map(|window| {
        let app = app.clone();
        window.with_webview(move |page| {
            let kept = crate::essai_window::keep_page_seen(page.inner());
            let result = if kept { "kept" } else { "unknown-setting" };
            tracing::info!(
                operation = "essai-keep-page-seen",
                result,
                "page d'essai gardée vue ou non"
            );
            app.state::<Essai>()
                .journal(&format!("page   gardée vue de WebKit : {}", yes_no(kept)));
        })
    });
    for result in asked {
        if let Err(error) = result {
            tracing::warn!(operation = "essai-keep-page-seen", cause = %error, "page d'essai non gardée vue");
        }
    }
}

/// Surveille le scénario en cours (seulement pour un essai) : un scénario bloqué fait écrire le rapport partiel,
/// puis l'application quitte.
pub(crate) fn watch<R: Runtime>(app: &AppHandle<R>) {
    let Some(report) = app.state::<Essai>().report_path() else {
        return;
    };
    keep_seen(app);
    let app = app.clone();
    thread::spawn(move || {
        loop {
            thread::sleep(WATCH_STEP);
            let blocked = app.state::<Essai>().progress.overdue(now(), SCENARIO_LIMIT);
            if let Some(blocked) = blocked {
                let written = report_blocked(&report, &blocked);
                app.state::<Essai>().journal(&format!(
                    "bloqué {} : plus de {} s, rapport partiel {}",
                    blocked.name,
                    SCENARIO_LIMIT.as_secs(),
                    if written { "écrit" } else { "non écrit" }
                ));
                app.exit(0);
                return;
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    const LIMIT: Duration = Duration::from_secs(120);

    #[test]
    fn a_scenario_is_blocked_only_past_the_limit_and_only_once() {
        let progress = Progress::default();
        let t0 = now();
        progress.start("Canvas".into(), "{\"partiel\":1}".into(), t0);
        assert_eq!(progress.overdue(t0 + LIMIT, LIMIT), None);
        assert_eq!(
            progress.overdue(t0 + LIMIT + Duration::from_millis(1), LIMIT),
            Some(Blocked {
                name: "Canvas".into(),
                partial: "{\"partiel\":1}".into()
            })
        );
        assert_eq!(progress.overdue(t0 + LIMIT * 2, LIMIT), None);
    }

    #[test]
    fn a_finished_scenario_is_never_blocked() {
        let progress = Progress::default();
        let t0 = now();
        progress.start("CRM".into(), "{}".into(), t0);
        progress.finish();
        assert_eq!(progress.overdue(t0 + LIMIT * 2, LIMIT), None);
    }

    #[test]
    fn without_a_scenario_nothing_is_blocked() {
        let progress = Progress::default();
        assert_eq!(progress.overdue(now() + LIMIT * 2, LIMIT), None);
    }

    #[test]
    fn the_next_scenario_starts_its_own_time() {
        let progress = Progress::default();
        let t0 = now();
        progress.start("un".into(), "{}".into(), t0);
        progress.start("deux".into(), "{\"deux\":1}".into(), t0 + LIMIT);
        assert_eq!(progress.overdue(t0 + LIMIT + LIMIT / 2, LIMIT), None);
        let blocked = progress.overdue(t0 + LIMIT * 3, LIMIT);
        assert_eq!(blocked.map(|b| b.name), Some("deux".into()));
    }

    #[test]
    fn the_journal_lines_say_the_scenario_and_the_page() {
        assert_eq!(
            started_line("Canvas", "hidden", false),
            "début  Canvas  (page hidden, focus non)"
        );
        assert_eq!(
            finished_line("PDF", "réussi", 12, "visible", true),
            "fin    PDF : réussi en 12 ms  (page visible, focus oui)"
        );
    }

    #[test]
    fn the_limit_is_above_the_scenario_delay_of_the_interface_and_below_the_script_delay() {
        assert_eq!(SCENARIO_LIMIT, Duration::from_secs(120));
    }
}
