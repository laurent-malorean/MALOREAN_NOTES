# Installer l'application sur un autre Mac

## Le problème

Sur un autre Mac, l'application refuse de s'ouvrir : « MALOREAN Notes est endommagé et ne peut pas être ouvert. Vous devriez placer cet élément dans la corbeille. »

L'application n'est ni signée avec un compte développeur Apple ni notarisée. Dès qu'elle arrive par iCloud, un téléchargement ou un mail, macOS la met en quarantaine et Gatekeeper la refuse. L'architecture du Mac n'est pas en cause, à condition de prendre le bon fichier : `MALOREAN-Notes-<numéro>-aarch64.dmg` pour un Mac Apple Silicon (M1 et suivantes), `MALOREAN-Notes-<numéro>-x86_64.dmg` pour un Mac Intel (macOS 13 minimum pour les deux). Le dmg contient un `LISEZ-MOI.txt` qui reprend la méthode ci-dessous.

## La méthode

Toutes les commandes se lancent dans Terminal, sur le Mac qui reçoit l'application. Astuce : taper le début de la commande puis glisser l'application ou le dmg dans la fenêtre de Terminal insère le chemin.

### Avec un dmg (cas conseillé)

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
