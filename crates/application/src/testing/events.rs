//! Les événements `tracing` d'un test : un test qui lit ce qu'un abonné a reçu (le journal
//! technique, fiche 0153) l'installe par [`with_subscriber`], jamais par `tracing::subscriber::
//! with_default` (le contrôle `scripts/controle-journal-technique.sh` le refuse).
//!
//! La raison, mesurée : `tracing-core` garde pour chaque point d'émission un « intérêt » (« oui »,
//! « non », « peut-être »), calculé quand le point est vu pour la première fois. Tant qu'un seul
//! abonné existe, il le calcule avec l'abonné du fil qui émet. Un test qui installe un abonné sur
//! son fil (`with_default`) est alors le seul abonné du processus : si un autre test, sans abonné,
//! émet le même événement le premier, l'intérêt du point est « non » pour tous les fils, et
//! l'événement du test qui lit son journal est ignoré, sans erreur. Un abonné global installé une
//! fois pour le programme de test (jamais seul) rend l'intérêt « oui » ou « peut-être » : chaque
//! événement atteint l'abonné de son fil.

use std::sync::Once;

use tracing::Subscriber;

static GLOBAL_SUBSCRIBER: Once = Once::new();

/// Joue `work` : les événements `tracing` émis par ce fil pendant `work` vont à `subscriber`, et
/// à lui seul ; ceux des autres fils vont à l'abonné global du programme de test, qui les ignore.
pub fn with_subscriber<R>(
    subscriber: impl Subscriber + Send + Sync + 'static,
    work: impl FnOnce() -> R,
) -> R {
    GLOBAL_SUBSCRIBER.call_once(|| {
        // Un abonné global déjà installé par le programme de test fait le même office.
        tracing::subscriber::set_global_default(tracing_subscriber::registry()).ok();
    });
    tracing::subscriber::with_default(subscriber, work)
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::{Arc, Barrier};

    use tracing_subscriber::layer::SubscriberExt;

    use super::with_subscriber;

    /// Compte les événements que son abonné reçoit.
    struct Counting(Arc<AtomicUsize>);

    impl<S: tracing::Subscriber> tracing_subscriber::Layer<S> for Counting {
        fn on_event(&self, _: &tracing::Event<'_>, _: tracing_subscriber::layer::Context<'_, S>) {
            self.0.fetch_add(1, Ordering::SeqCst);
        }
    }

    /// Le point d'émission de l'essai : un seul, vu pour la première fois par le fil sans abonné.
    fn emit() {
        tracing::warn!(operation = "essai", "un événement");
    }

    /// Un autre fil, sans abonné, émet le premier le même événement pendant que l'abonné du test
    /// est installé : l'abonné le reçoit tout de même. Ce programme de test ne contient aucun
    /// autre abonné : sans l'abonné global, l'abonné du test est seul et l'événement est perdu.
    #[test]
    fn an_event_first_emitted_by_another_thread_still_reaches_the_installed_subscriber() {
        let received = Arc::new(AtomicUsize::new(0));
        let installed = Arc::new(Barrier::new(2));
        let emitted = Arc::new(Barrier::new(2));
        let reader = {
            let (received, installed, emitted) = (
                Arc::clone(&received),
                Arc::clone(&installed),
                Arc::clone(&emitted),
            );
            std::thread::spawn(move || {
                let subscriber = tracing_subscriber::registry().with(Counting(received));
                with_subscriber(subscriber, || {
                    installed.wait();
                    emitted.wait();
                    emit();
                });
            })
        };
        installed.wait();
        emit();
        emitted.wait();
        reader.join().unwrap();
        assert_eq!(received.load(Ordering::SeqCst), 1);
    }
}
