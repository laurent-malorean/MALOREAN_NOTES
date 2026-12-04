# Installer l'application sur un autre Mac

## Le problème

Sur un autre Mac, l'application refuse de s'ouvrir : « MALOREAN Notes est endommagé et ne peut pas être ouvert. Vous devriez placer cet élément dans la corbeille. »

L'application n'est ni signée avec un compte développeur Apple ni notarisée. Dès qu'elle arrive par iCloud, un téléchargement ou un mail, macOS la met en quarantaine et Gatekeeper la refuse. L'architecture du Mac n'est pas en cause, à condition que l'application soit construite pour elle : `aarch64` pour un Mac Apple Silicon (M1 et suivantes), `x86_64` pour un Mac Intel (macOS 13 minimum pour les deux). Le dépôt ne fabrique plus de `.dmg` ni de Release (supprimés le 04/12/2026) : l'application se construit sur le Mac (`doc/developpement/architecture.md`, « Construire l'application ») et se partage en `.zip` ou en dmg composé à la main.

## Retrouver le commit d'une application installée

Ouvrir l'application, Réglages, catégorie « Journal technique » : « Version de l'application » donne le numéro, « Commit de la version » les 12 premiers caractères du commit Git dont elle est construite (sélectionnables, pour les copier). Dans le dépôt : `git show <commit>`. Une application construite à partir d'une archive des sources sans commit connu affiche « inconnu » ; « (modifications non commitées) » signale une application compilée sur un dossier de travail modifié.

## La méthode

Toutes les commandes se lancent dans Terminal, sur le Mac qui reçoit l'application. Astuce : taper le début de la commande puis glisser l'application ou le dmg dans la fenêtre de Terminal insère le chemin.

### Avec un dmg composé à la main (cas conseillé)

1. Retirer la quarantaine du dmg, avant de l'ouvrir : `xattr -c "/chemin/vers/le.dmg"`.
2. Ouvrir le dmg et glisser l'application dans Applications.
3. Retirer la quarantaine de l'application : `xattr -cr "/Applications/MALOREAN Notes.app"`.
4. Clic droit sur l'application, puis « Ouvrir ».

### Avec un `.app` partagé par un dossier iCloud

1. Retirer la quarantaine : `xattr -cr "/chemin/vers/MALOREAN Notes.app"`.
2. Si le message revient, iCloud a abîmé l'intérieur de l'application (liens symboliques, signature). La signer en local : `codesign --force --deep --sign - "/chemin/vers/MALOREAN Notes.app"`.
3. Clic droit sur l'application, puis « Ouvrir ».

Le tiret seul après `--sign` est l'identité « ad hoc » (aucun compte développeur). Le taper à la main : copié-collé, il est parfois remplacé par un autre caractère, et `codesign` répond alors « no identity found ».

### Si macOS bloque encore

Réglages Système, Confidentialité et sécurité, puis « Ouvrir quand même » en bas de la liste.

## Pour ne plus avoir ce problème

- Partager un dmg ou un `.zip` de l'application, jamais le `.app` brut dans un dossier iCloud : le dmg et le zip gardent le contenu de l'application intact.
- Seul un compte développeur Apple payant (99 $ par an), avec signature et notarisation, supprime ce blocage pour de bon.
