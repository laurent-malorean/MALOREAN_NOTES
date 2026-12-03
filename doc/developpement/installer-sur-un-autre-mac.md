# Installer l'application sur un autre Mac

## Le problème

Sur un autre Mac, l'application refuse de s'ouvrir : « MALOREAN Notes est endommagé et ne peut pas être ouvert. Vous devriez placer cet élément dans la corbeille. »

L'application n'est ni signée avec un compte développeur Apple ni notarisée. Dès qu'elle arrive par iCloud, un téléchargement ou un mail, macOS la met en quarantaine et Gatekeeper la refuse. L'architecture du Mac n'est pas en cause, à condition de prendre le bon fichier : `MALOREAN-Notes-<numéro>-aarch64.dmg` pour un Mac Apple Silicon (M1 et suivantes), `MALOREAN-Notes-<numéro>-x86_64.dmg` pour un Mac Intel (macOS 13 minimum pour les deux). Le dmg contient un `LISEZ-MOI.txt` qui reprend la méthode ci-dessous.

## Vérifier le téléchargement

Chaque Release porte, avec les deux `.dmg`, un fichier `MALOREAN-Notes-<numéro>-SHA256.txt` (une ligne `somme  nom` par `.dmg`) ; les mêmes sommes et le commit complet sont aussi écrits dans le texte de la Release (fiche 0165).

1. Télécharger le `.dmg` et le fichier de sommes dans le même dossier.
2. Dans Terminal, depuis ce dossier : `shasum -a 256 -c MALOREAN-Notes-<numéro>-SHA256.txt`. La ligne du `.dmg` téléchargé doit finir par `: OK`. Une ligne « FAILED » dit que le fichier n'est pas celui de la Release : ne pas l'installer, le retélécharger. Une ligne « No such file » pour l'autre `.dmg` (celui qu'on n'a pas téléchargé) est normale ; `--ignore-missing` la fait taire.
3. À faire avant de retirer la quarantaine : la somme se calcule sur le fichier tel qu'il a été téléchargé.

## Retrouver le commit d'une application installée

Ouvrir l'application, Réglages, catégorie « Journal technique » : « Version de l'application » donne le numéro, « Commit de la version » les 12 premiers caractères du commit Git dont elle est construite (sélectionnables, pour les copier). Dans le dépôt : `git show <commit>`. Une application construite à partir d'une archive des sources sans commit connu affiche « inconnu » ; « (modifications non commitées) » signale une application compilée sur un dossier de travail modifié (jamais le cas d'une Release).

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
