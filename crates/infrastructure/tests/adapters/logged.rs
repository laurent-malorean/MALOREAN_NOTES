//! Ce que le journal technique écrit pendant un essai : l'aide commune des tests qui lisent le
//! journal (fiche 0153).

#![expect(
    clippy::unwrap_used,
    reason = "code de test : un échec doit arrêter le test"
)]

use std::fs;

use infrastructure::{LogLimits, TechnicalLog};
use tempfile::TempDir;
use tracing_subscriber::layer::SubscriberExt;

/// Joue `work` avec un journal technique qui écrit dans `dir/logs`, et rend tout ce qu'il a écrit.
pub(crate) fn logged(dir: &TempDir, work: impl FnOnce()) -> String {
    let log = TechnicalLog::default();
    log.attach(dir.path().join("logs"), LogLimits::default())
        .unwrap();
    let subscriber = tracing_subscriber::registry().with(log.layer());
    application::testing::with_subscriber(subscriber, work);
    fs::read_dir(dir.path().join("logs"))
        .unwrap()
        .map(|entry| fs::read_to_string(entry.unwrap().path()).unwrap())
        .collect()
}
