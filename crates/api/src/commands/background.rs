//! Le point d'entrée commun des commandes de l'interface : chacune passe son travail à un fil
//! d'arrière-plan, pour ne jamais figer l'interface, et ce travail est une action au sens du
//! journal technique (fiche 0167).

use application::with_correlation;

use crate::ApiError;

/// Joue `job` sur un fil d'arrière-plan, comme une nouvelle action : tous les événements que le
/// travail émet, dans toutes les couches, portent le même numéro de corrélation dans le journal
/// technique. Le numéro est posé ici, une seule fois, et non dans les commandes ni les cas d'usage.
pub(super) async fn in_background<T: Send + 'static>(
    job: impl FnOnce() -> Result<T, ApiError> + Send + 'static,
) -> Result<T, ApiError> {
    tauri::async_runtime::spawn_blocking(move || with_correlation(job))
        .await
        .map_err(|e| ApiError::internal(&e))?
}

#[cfg(test)]
mod tests {
    use tracing::Span;

    use super::in_background;

    /// Le nom du span dans lequel tourne un travail de commande.
    fn span_name_of_a_job() -> Option<&'static str> {
        // Un registre global donne un span à chaque fil ; sans lui, le travail (sur un autre fil que
        // celui du test) n'a aucun abonné, donc aucun span à lire.
        application::testing::with_subscriber(tracing_subscriber::registry(), || ());
        tauri::async_runtime::block_on(in_background(|| {
            Ok(Span::current().metadata().map(|metadata| metadata.name()))
        }))
        .unwrap()
    }

    #[test]
    fn a_command_job_runs_inside_a_correlation_span() {
        assert_eq!(span_name_of_a_job(), Some("correlation"));
    }

    #[test]
    fn the_result_and_the_error_of_a_job_are_given_back() {
        let kept = tauri::async_runtime::block_on(in_background(|| Ok(3)));
        assert_eq!(kept.unwrap(), 3);
        let refused = tauri::async_runtime::block_on(in_background(|| {
            Err::<(), _>(crate::ApiError::internal(&"échec"))
        }));
        assert!(refused.is_err());
    }
}
