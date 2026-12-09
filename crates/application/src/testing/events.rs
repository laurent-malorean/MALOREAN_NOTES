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

use std::collections::BTreeMap;
use std::fmt::Debug;
use std::sync::{Arc, Mutex, Once, PoisonError};

use tracing::field::{Field, Visit};
use tracing::span::Attributes;
use tracing::{Id, Level, Subscriber};
use tracing_subscriber::layer::{Context, SubscriberExt};
use tracing_subscriber::registry::LookupSpan;

static GLOBAL_SUBSCRIBER: Once = Once::new();

/// Joue `work` : les événements `tracing` émis par ce fil pendant `work` vont à `subscriber`, et
/// à lui seul ; ceux des autres fils vont à l'abonné global du programme de test, qui les ignore.
pub fn with_subscriber<R>(
    subscriber: impl Subscriber + Send + Sync + 'static,
    work: impl FnOnce() -> R,
) -> R {
    GLOBAL_SUBSCRIBER.call_once(|| {
        // Un abonné global déjà installé par le programme de test fait le même office.
        #[expect(
            clippy::unused_result_ok,
            reason = "un abonné global déjà installé par le programme de test fait le même office"
        )]
        tracing::subscriber::set_global_default(tracing_subscriber::registry()).ok();
    });
    tracing::subscriber::with_default(subscriber, work)
}

/// Un événement `tracing` reçu par [`recorded_events`] : son niveau et ses champs (le message est
/// le champ `message`), chaque valeur écrite comme le journal technique l'écrirait.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecordedEvent {
    /// Le niveau de l'événement.
    pub level: Level,
    /// Ses champs, par nom.
    pub fields: BTreeMap<String, String>,
    /// Le numéro de corrélation (`correlation`) dont il fait partie, s'il a été émis dans un span de corrélation
    /// (voir [`crate::with_correlation`]).
    pub correlation: Option<u64>,
}

/// Les champs d'un événement, lus un à un.
#[derive(Default)]
struct Fields(BTreeMap<String, String>);

impl Visit for Fields {
    fn record_str(&mut self, field: &Field, value: &str) {
        self.0.insert(field.name().to_owned(), value.to_owned());
    }

    fn record_debug(&mut self, field: &Field, value: &dyn Debug) {
        self.0.insert(field.name().to_owned(), format!("{value:?}"));
    }
}

/// Le numéro de corrélation d'un span, lu à sa création.
#[derive(Default)]
struct CorrelationNumber(Option<u64>);

impl Visit for CorrelationNumber {
    fn record_u64(&mut self, field: &Field, value: u64) {
        if field.name() == "correlation" {
            self.0 = Some(value);
        }
    }

    fn record_debug(&mut self, _: &Field, _: &dyn Debug) {}
}

/// Le numéro de corrélation gardé dans un span.
struct Correlation(u64);

/// Garde chaque événement reçu.
struct Recording(Arc<Mutex<Vec<RecordedEvent>>>);

impl<S> tracing_subscriber::Layer<S> for Recording
where
    S: Subscriber + for<'span> LookupSpan<'span>,
{
    fn on_new_span(&self, attributes: &Attributes<'_>, id: &Id, context: Context<'_, S>) {
        let mut number = CorrelationNumber::default();
        attributes.record(&mut number);
        if let (Some(number), Some(span)) = (number.0, context.span(id)) {
            span.extensions_mut().insert(Correlation(number));
        }
    }

    fn on_event(&self, event: &tracing::Event<'_>, context: Context<'_, S>) {
        let mut fields = Fields::default();
        event.record(&mut fields);
        let correlation = context.event_scope(event).and_then(|scope| {
            scope.into_iter().find_map(|span| {
                span.extensions()
                    .get::<Correlation>()
                    .map(|correlation| correlation.0)
            })
        });
        self.0
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push(RecordedEvent {
                level: *event.metadata().level(),
                fields: fields.0,
                correlation,
            });
    }
}

/// Joue `work` et rend, dans l'ordre, les événements `tracing` que ce fil a émis pendant `work`
/// (par [`with_subscriber`] : jamais `tracing::subscriber::with_default` à la main).
pub fn recorded_events(work: impl FnOnce()) -> Vec<RecordedEvent> {
    let events = Arc::new(Mutex::new(Vec::new()));
    let subscriber = tracing_subscriber::registry().with(Recording(Arc::clone(&events)));
    with_subscriber(subscriber, work);
    std::mem::take(&mut *events.lock().unwrap_or_else(PoisonError::into_inner))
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
