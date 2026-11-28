# 0114 — Saisie vocale : le micro s'ouvre par une file audio, et « listening » (donc le bip de début) part à l'ouverture du micro

Date : 28/11/2026. Fiches voisines : 0108 (le démarrage), 0109 (les bips). Spécification : `doc/specs/saisie-vocale.md`.

## Contexte

Retour de l'utilisateur : « quand je tape la touche de raccourci, le bip arrive au bout de 1 à 2 secondes alors que je peux déjà dicter ». Le bip de début veut dire « le micro est ouvert, vous pouvez parler » ; il est joué à l'événement `listening`, que l'assistant Swift envoyait au **premier tampon audio**, une bonne centaine de millisecondes après le démarrage du moteur audio, lui-même démarré tard.

## Mesures (ce Mac, macOS 26.6, assistant compilé comme `crates/app/build.rs`, `essais/saisie-vocale/mesure.py`, charge moyenne de 20 à 100 selon les séries : les valeurs sont des médianes ; avant et après en alternance)

Le trajet entre la touche et le bip, étape après étape :

- **Rust** : `listen()` rend la main en 0 à 2 ms ; l'événement « listening » arrive à Rust au même instant que l'assistant l'écrit (mesure d'un test chronométré avec le vrai assistant : 523 à 731 ms après l'appel, soit la durée de l'assistant à 10 ms près). Rust n'ajoute rien.
- **Web Audio dans le vrai WKWebView** (petit programme Swift qui ouvre un `WKWebView`, le moteur de la fenêtre de l'application) : création du contexte audio 1 ms, `resume()` d'un contexte suspendu 39 ms à froid (0 ensuite), l'horloge audio démarre 5 à 11 ms après `start()`, latence de sortie 16 ms. Un contexte déjà « résumé » joue en 6 ms, même après 3 s d'inactivité. Le contexte est préparé à la touche (`unlock`), donc prêt quand l'événement arrive. Web Audio ne pèse pas : au plus 40 à 60 ms.
- **Assistant Swift** (c'est là que partent les secondes) : avant, le moteur audio d'`AVAudioEngine` coûtait `inputNode` 398 à 449 ms (initialisation à froid du système audio de macOS), puis préparation et démarrage : « moteur audio démarré » à 545 à 620 ms ; premier tampon 100 ms plus tard ; « listening » à **659 et 742 ms** (au calme), jusqu'à 1,0 s et plus sous charge. S'y ajoutent, pour un binaire neuf, une première exécution plus lente (un premier lancement d'un assistant fraîchement compilé n'a rien dit pendant 4 s ; les suivants, normaux), probablement le contrôle de macOS sur un programme jamais lancé.
- Cumulé avec la lecture de l'état et la charge de la machine, les 1 à 2 s ressenties sont donc le temps d'ouverture du micro lui-même, non celui du bip.

## Décision

- **Le bip ne peut pas partir avant l'ouverture du micro** (le début de phrase serait perdu) : il reste lié à `listening`. Il faut donc ouvrir le micro plus vite, et annoncer l'ouverture sans attendre.
- **File audio (AudioQueue) à la place d'`AVAudioEngine`** : un petit programme d'essai mesure, à froid, la file d'entrée créée en 140 ms et démarrée en 250 ms (premier tampon à 310 ms), contre 600 à 700 ms pour le moteur audio. L'assistant demande au système du son en flottants à 16 kHz, mono, par tampons de 40 ms (640 trames : 160 donne un premier tampon plus tardif, 1600 plus tardif encore) ; la conversion vers le format de l'analyseur reste celle d'`AVAudioConverter`. L'accès au micro se vérifie pendant que la file se crée. Le micro par défaut qui change ou disparaît pendant l'écoute fait toujours échouer l'écoute (`noMicrophone`), par un écouteur de CoreAudio sur le micro par défaut (la notification d'`AVAudioEngine` n'existe plus).
- **« listening » part dès que la file audio a démarré**, sans attendre le premier tampon (`Feed.microphoneStarted`) : ce que le micro capte à partir de là est gardé dans la mémoire tampon. Il part toujours après que le modèle est prêt à servir (ou télécharge, « preparing » avant), et jamais si le micro ne s'ouvre pas (accès refusé, aucun micro).
- Signal immédiat inchangé : l'icône du micro tourne (« préparation ») dès la touche, avant le bip.
- Gardé tel quel : pas de programme gardé lancé en permanence (décision de la fiche 0108) ; préchauffer le système audio avant la touche demanderait un programme déjà lancé.

## Mesures après

- « file audio créée » 232 à 294 ms, « file audio démarrée » (= « listening » annoncé) **376 à 443 ms**, événement reçu 394 à 473 ms depuis le lancement ; avant, 659 et 742 ms mesurés dans les mêmes séries. Gain : 270 à 350 ms. Sous forte charge, 0,5 à 0,9 s (avant : 0,75 à 1,2 s).
- Les 200 à 300 ms demandés ne sont pas atteignables : la création de la file audio (HAL, 140 à 230 ms) et son démarrage (110 à 145 ms) sont le plancher du système audio de macOS pour un programme lancé à froid ; retarder la préparation du modèle n'a rien gagné (mesuré).
- **Le bip n'est pas transcrit** : avec le vrai micro, le bip de début (deux notes de 80 ms, volume 0,12, joué par un vrai WKWebView) à la sortie du système réglée à 100 %, 5 essais : aucun texte à l'instant du bip ; les textes parasites qui apparaissent (« Oui », « you », une phrase d'un voisin) arrivent à 2,9 s ou plus, avec ou sans bip.

## Ce qui se vérifie comment

- Testé : le tampon (`Feed`, `swift/tests/feed/main.swift`, joué par `tests/swift_feed.rs`) : « listening » dès l'ouverture du micro sans aucun tampon, jamais avant l'ouverture du micro ni avant que le modèle soit prêt, une seule fois, jamais si le micro ne s'ouvre pas. L'interface (tests existants) : un seul bip de début par écoute, aucun bip si l'écoute échoue avant `listening`.
- À la main : taper le raccourci et compter le délai ressenti avant le bip ; parler dès le bip et vérifier qu'aucun début de phrase n'est perdu ; débrancher ou changer le micro pendant l'écoute (l'écoute doit s'arrêter avec « Aucun micro disponible. »).
