//! Essai de l'application réelle (fiche 0054) : la page de l'essai reste vue par WebKit même quand une autre
//! fenêtre la recouvre. Compilé seulement avec la fonctionnalité `essai`.
//!
//! WebKit tient une fenêtre recouverte par une autre (l'éditeur de l'utilisateur, au premier plan pendant
//! l'essai) pour cachée : la page passe en `hidden`, ses images (`requestAnimationFrame`) ne se dessinent plus et
//! ses minuteries ralentissent. Les scénarios, qui attendent ce que l'écran montre, n'aboutissent plus (fiche
//! 0181). L'application d'essai coupe donc cette détection pour sa seule page : la page reste vue et dessinée,
//! où qu'elle soit sur l'écran. L'application livrée n'a pas ce code.

#![expect(
    unsafe_code,
    reason = "appel de WebKit (Objective-C) : couper la détection de la fenêtre recouverte de la page d'essai, fiche 0181"
)]

use std::ffi::c_void;

use objc2::runtime::{AnyObject, Sel};
use objc2::{msg_send, sel};

/// Le réglage de WebKit qui fait d'une fenêtre recouverte une page cachée (`WKWebView`, macOS 10.14.4 et suivants).
fn occlusion_setter() -> Sel {
    sel!(_setWindowOcclusionDetectionEnabled:)
}

/// Coupe la détection de la fenêtre recouverte pour la page `webview` (un `WKWebView`) ; rend vrai si WebKit
/// connaît ce réglage et l'a pris. À appeler sur le fil principal.
pub(crate) fn keep_page_seen(webview: *mut c_void) -> bool {
    // SAFETY: Tauri passe le WKWebView de sa fenêtre, vivant pendant l'appel (`with_webview` l'exécute sur le fil
    // principal) ; un pointeur nul donne `None`.
    let Some(view) = (unsafe { webview.cast::<AnyObject>().as_ref() }) else {
        return false;
    };
    let setter = occlusion_setter();
    // SAFETY: `respondsToSelector:` est une méthode de tout NSObject.
    let known: bool = unsafe { msg_send![view, respondsToSelector: setter] };
    if known {
        // SAFETY: WebKit déclare ce réglage (`WKWebViewPrivate.h`) avec un seul argument BOOL, sans retour.
        let () = unsafe { msg_send![view, _setWindowOcclusionDetectionEnabled: false] };
        // WebKit ne relit la visibilité de la page qu'à un changement de la vue ou de la fenêtre : la page, déjà
        // tenue pour cachée si la fenêtre s'est ouverte recouverte, le resterait. Cacher puis montrer la vue la
        // lui fait relire tout de suite.
        // SAFETY: `setHidden:` est une méthode de NSView, dont WKWebView hérite ; un argument BOOL, sans retour.
        let () = unsafe { msg_send![view, setHidden: true] };
        // SAFETY: idem.
        let () = unsafe { msg_send![view, setHidden: false] };
    }
    known
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn without_a_page_nothing_is_changed() {
        assert!(!keep_page_seen(std::ptr::null_mut()));
    }

    #[test]
    fn an_object_without_the_setting_is_left_alone() {
        let object = objc2_foundation::NSObject::new();
        let pointer = objc2::rc::Retained::as_ptr(&object)
            .cast_mut()
            .cast::<c_void>();
        assert!(!keep_page_seen(pointer));
    }

    /// Les appels reçus par la fausse page : le nom du réglage et sa valeur.
    static CALLS: std::sync::Mutex<Vec<(&str, bool)>> = std::sync::Mutex::new(Vec::new());

    objc2::define_class!(
        // SAFETY: NSObject n'impose rien à ses sous-classes ; la fausse page n'a ni champ ni `Drop`.
        #[unsafe(super(objc2_foundation::NSObject))]
        #[name = "MaloreanEssaiFakePage"]
        struct FakePage;

        impl FakePage {
            // SAFETY: la signature est celle que WebKit déclare : un argument BOOL, sans retour.
            #[unsafe(method(_setWindowOcclusionDetectionEnabled:))]
            fn set_occlusion(&self, enabled: bool) {
                CALLS.lock().unwrap().push(("occlusion", enabled));
            }

            // SAFETY: la signature est celle de NSView : un argument BOOL, sans retour.
            #[unsafe(method(setHidden:))]
            fn set_hidden(&self, hidden: bool) {
                CALLS.lock().unwrap().push(("hidden", hidden));
            }
        }
    );

    #[test]
    fn a_page_that_knows_the_setting_stops_detecting_and_is_shown_again() {
        // SAFETY: `new` d'une sous-classe de NSObject rend un objet neuf, possédé.
        let page: objc2::rc::Retained<FakePage> =
            unsafe { msg_send![<FakePage as objc2::ClassType>::class(), new] };
        let pointer = objc2::rc::Retained::as_ptr(&page)
            .cast_mut()
            .cast::<c_void>();
        assert!(keep_page_seen(pointer));
        assert_eq!(
            *CALLS.lock().unwrap(),
            [("occlusion", false), ("hidden", true), ("hidden", false)]
        );
    }

    #[test]
    fn the_setting_is_the_one_of_webkit() {
        assert_eq!(
            occlusion_setter().name().to_str(),
            Ok("_setWindowOcclusionDetectionEnabled:")
        );
    }
}
