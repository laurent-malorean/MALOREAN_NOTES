//! Prépare l'application Tauri à la compilation (configuration, permissions, icônes), et
//! construit les assistants Swift qu'elle emporte comme programmes annexes (`bundle.externalBin`) :
//! `malorean-writing` pour l'aide à l'écriture (fiche 0031) et `malorean-voice` pour la saisie
//! vocale (fiche 0103). Tauri les pose à côté du programme de l'application, en développement
//! comme dans l'application livrée. Il fixe aussi le commit Git dont l'application est construite
//! (`MALOREAN_COMMIT`, fiche 0165), que l'application montre dans les Réglages.

use std::env;
use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::Command;

#[path = "build_commit.rs"]
mod build_commit;

/// La plus ancienne version de macOS où les assistants se lancent (ils disent alors « macOS trop
/// ancien »).
const OLDEST_MACOS: &str = "12.0";
/// Sans Swift, l'assistant livré ne fait que s'arrêter : l'application le dit introuvable.
const STAND_IN: &str = "#!/bin/sh\nexit 1\n";

/// Un assistant Swift : sa source, son nom de programme annexe, et le fichier d'informations lié
/// au programme (les textes des demandes d'accès), s'il en a un.
struct Helper {
    source: &'static str,
    name: &'static str,
    plist: Option<&'static str>,
}

const HELPERS: [Helper; 2] = [
    Helper {
        source: "../infrastructure/swift/writing.swift",
        name: "malorean-writing",
        plist: None,
    },
    Helper {
        source: "../infrastructure/swift/voice.swift",
        name: "malorean-voice",
        plist: Some("../infrastructure/swift/voice-Info.plist"),
    },
];

fn main() {
    let target = env::var("TARGET").unwrap_or_default();
    for helper in &HELPERS {
        println!("cargo:rerun-if-changed={}", helper.source);
        if let Some(plist) = helper.plist {
            println!("cargo:rerun-if-changed={plist}");
        }
        let path = format!("binaries/{}-{target}", helper.name);
        if !compile(helper, Path::new(&path)) {
            stand_in(Path::new(&path));
        }
    }
    fix_commit();
    println!("cargo:rerun-if-changed=Info.plist");
    println!("cargo:rerun-if-changed=Entitlements.plist");
    tauri_build::build();
}

/// Compile `helper` à `path` ; faux, avec un avertissement, si ce n'est pas possible.
fn compile(helper: &Helper, path: &Path) -> bool {
    let arch = match env::var("CARGO_CFG_TARGET_ARCH").as_deref() {
        Ok("aarch64") => "arm64",
        _ => "x86_64",
    };
    if let Some(folder) = path.parent() {
        #[expect(
            clippy::unused_result_ok,
            reason = "un dossier qui ne se crée pas fait échouer la compilation qui suit, qui le dit"
        )]
        fs::create_dir_all(folder).ok();
    }
    let mut command = Command::new("swiftc");
    command
        .args(["-O", "-parse-as-library", "-target"])
        .arg(format!("{arch}-apple-macos{OLDEST_MACOS}"))
        .arg(helper.source)
        .arg("-o")
        .arg(path);
    if let Some(plist) = helper.plist {
        command.args(["-Xlinker", "-sectcreate", "-Xlinker", "__TEXT"]);
        command.args(["-Xlinker", "__info_plist", "-Xlinker", plist]);
    }
    let built = command.status().is_ok_and(|status| status.success());
    if !built {
        println!(
            "cargo:warning={} non construit : swiftc a échoué ou manque",
            helper.name
        );
    }
    built
}

fn stand_in(helper: &Path) {
    if fs::write(helper, STAND_IN).is_ok() {
        #[expect(
            clippy::unused_result_ok,
            reason = "le remplaçant ne sert qu'à faire compiler le paquet ; non exécutable, l'assistant manque comme sans remplaçant"
        )]
        fs::set_permissions(helper, fs::Permissions::from_mode(0o755)).ok();
    }
}

/// Fixe le commit de la version pour la compilation : `MALOREAN_COMMIT` (ses 12 premiers caractères) et, si
/// l'arbre de travail avait des changements suivis non commités, `MALOREAN_COMMIT_MODIFIED`. Sans commit connu
/// (ni Git ni `GITHUB_SHA`), aucune des deux : l'application dit « inconnu ».
fn fix_commit() {
    println!("cargo:rerun-if-env-changed=GITHUB_SHA");
    println!("cargo:rerun-if-changed=src");
    for path in watched_git_files() {
        println!("cargo:rerun-if-changed={path}");
    }
    let modified = git(&["status", "--porcelain", "--untracked-files=no"])
        .is_some_and(|changes| !changes.trim().is_empty());
    let github_sha = env::var("GITHUB_SHA").ok();
    let commit = build_commit::resolve(
        git(&["rev-parse", "--short=12", "HEAD"]).as_deref(),
        modified,
        github_sha.as_deref(),
    );
    if let Some(commit) = commit {
        println!("cargo:rustc-env=MALOREAN_COMMIT={}", commit.hash);
        if commit.modified {
            println!("cargo:rustc-env=MALOREAN_COMMIT_MODIFIED=1");
        }
    }
}

/// Les fichiers de Git dont le changement change le commit : `HEAD`, la branche qu'il suit, les références
/// rangées en bloc et l'index (un dossier de travail `git worktree` a les siens). Seulement ceux qui existent.
fn watched_git_files() -> Vec<String> {
    let branch = git(&["symbolic-ref", "-q", "HEAD"]);
    let mut names = vec!["HEAD", "packed-refs", "index"];
    if let Some(branch) = branch.as_deref() {
        names.push(branch.trim());
    }
    names
        .into_iter()
        .filter_map(|name| git(&["rev-parse", "--git-path", name]))
        .map(|path| path.trim().to_owned())
        .filter(|path| Path::new(path).exists())
        .collect()
}

/// La sortie standard de `git <args>`, si Git est là, qu'on est dans un dépôt et que la commande réussit.
fn git(args: &[&str]) -> Option<String> {
    let output = Command::new("git").args(args).output().ok()?;
    output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).into_owned())
}
