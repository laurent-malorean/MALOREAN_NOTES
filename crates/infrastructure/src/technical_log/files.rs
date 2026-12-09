//! Les fichiers du journal technique : un par jour (UTC), coupé quand il grossit, borné en jours et
//! en taille totale. Rien ici ne journalise : le verrou de l'écriture est tenu pendant le
//! nettoyage, et un événement émis ici reviendrait à ce même verrou.

use std::fs::{self, DirBuilder, File, OpenOptions};
use std::io::{self, Write};
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use jiff::Timestamp;
use jiff::civil::Date;
use jiff::tz::TimeZone;

/// Le nombre de jours gardés : le jour même et les 13 précédents.
pub const KEPT_DAYS: u32 = 14;
/// La taille d'un fichier au-delà de laquelle l'écriture passe au suivant : 2 Mio.
pub const FILE_BYTES: u64 = 2 * 1024 * 1024;
/// La taille de tout le dossier au-delà de laquelle les plus anciens fichiers sont supprimés : 20 Mio.
pub const FOLDER_BYTES: u64 = 20 * 1024 * 1024;

const PREFIX: &str = "malorean-";
const SUFFIX: &str = ".jsonl";

/// Les bornes du journal : jours gardés, taille d'un fichier, taille du dossier.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct LogLimits {
    /// Jours gardés, le jour même compris (au moins un).
    pub days: u32,
    /// Taille d'un fichier avant d'en ouvrir un nouveau.
    pub file_bytes: u64,
    /// Taille de tout le dossier ; le fichier en cours reste toujours.
    pub folder_bytes: u64,
}

impl Default for LogLimits {
    fn default() -> Self {
        Self {
            days: KEPT_DAYS,
            file_bytes: FILE_BYTES,
            folder_bytes: FOLDER_BYTES,
        }
    }
}

/// Le nom du fichier du `day`, avec son `number` (1 pour le premier du jour).
fn file_name(day: Date, number: u32) -> String {
    if number <= 1 {
        format!("{PREFIX}{day}{SUFFIX}")
    } else {
        format!("{PREFIX}{day}.{number}{SUFFIX}")
    }
}

/// Le jour et le numéro d'un nom de fichier du journal ; rien pour tout autre fichier, que le
/// nettoyage ne touche jamais.
fn parse_name(name: &str) -> Option<(Date, u32)> {
    let rest = name.strip_prefix(PREFIX)?.strip_suffix(SUFFIX)?;
    let (day, number) = match rest.split_once('.') {
        Some((day, number)) => (day, number.parse::<u32>().ok().filter(|n| *n >= 2)?),
        None => (rest, 1),
    };
    Some((day.parse().ok()?, number))
}

/// Un fichier du journal, vu par le nettoyage.
#[derive(Debug)]
struct Entry {
    path: PathBuf,
    day: Date,
    number: u32,
    size: u64,
}

/// Le fichier ouvert en écriture.
#[derive(Debug)]
struct Open {
    day: Date,
    number: u32,
    file: File,
    written: u64,
}

/// Le dossier du journal et son fichier en cours.
#[derive(Debug)]
pub(super) struct LogFiles {
    folder: PathBuf,
    limits: LogLimits,
    open: Mutex<Option<Open>>,
}

impl LogFiles {
    /// Prépare le dossier (réservé au compte de l'utilisateur) et retire déjà ce qui dépasse les
    /// bornes.
    pub(super) fn open(folder: PathBuf, limits: LogLimits, now: Timestamp) -> io::Result<Self> {
        DirBuilder::new()
            .recursive(true)
            .mode(0o700)
            .create(&folder)?;
        let files = Self {
            folder,
            limits,
            open: Mutex::new(None),
        };
        files.prune(day_of(now));
        Ok(files)
    }

    pub(super) fn folder(&self) -> &Path {
        &self.folder
    }

    /// Ajoute `line` (sans fin de ligne) au fichier du jour de `now`, en en ouvrant un nouveau si
    /// le jour change ou si le fichier dépasserait sa taille.
    pub(super) fn append(&self, line: &str, now: Timestamp) -> io::Result<()> {
        let day = day_of(now);
        let size = u64::try_from(line.len())
            .unwrap_or(u64::MAX)
            .saturating_add(1);
        let mut guard = self.open.lock().unwrap_or_else(PoisonError::into_inner);
        let fits = guard.as_ref().is_some_and(|open| {
            open.day == day && (open.written == 0 || open.written + size <= self.limits.file_bytes)
        });
        if !fits {
            *guard = Some(self.next_file(day, guard.as_ref(), size)?);
            self.prune(day);
        }
        let Some(open) = guard.as_mut() else {
            return Ok(());
        };
        open.file.write_all(format!("{line}\n").as_bytes())?;
        open.written += size;
        Ok(())
    }

    /// Le fichier où écrire `size` octets le `day` : le suivant du jour s'il y en a un d'ouvert,
    /// sinon le dernier du jour s'il a la place, sinon un nouveau.
    fn next_file(&self, day: Date, previous: Option<&Open>, size: u64) -> io::Result<Open> {
        let today = self.entries().into_iter().filter(|e| e.day == day);
        let (number, written) = match previous.filter(|open| open.day == day) {
            Some(open) => (open.number + 1, 0),
            None => match today.max_by_key(|entry| entry.number) {
                Some(last) if last.size + size <= self.limits.file_bytes => {
                    (last.number, last.size)
                }
                Some(last) => (last.number + 1, 0),
                None => (1, 0),
            },
        };
        let file = OpenOptions::new()
            .create(true)
            .append(true)
            .mode(0o600)
            .open(self.folder.join(file_name(day, number)))?;
        Ok(Open {
            day,
            number,
            file,
            written,
        })
    }

    /// Les fichiers du journal, du plus ancien au plus récent.
    fn entries(&self) -> Vec<Entry> {
        let Ok(listing) = fs::read_dir(&self.folder) else {
            return Vec::new();
        };
        let mut entries: Vec<Entry> = listing
            .filter_map(Result::ok)
            .filter_map(|item| {
                let (day, number) = parse_name(item.file_name().to_str()?)?;
                let size = item.metadata().ok()?.len();
                Some(Entry {
                    path: item.path(),
                    day,
                    number,
                    size,
                })
            })
            .collect();
        entries.sort_by_key(|entry| (entry.day, entry.number));
        entries
    }

    /// Les `count` dernières lignes des fichiers du journal, des plus anciennes aux plus récentes :
    /// les fichiers sont lus du plus récent au plus ancien, jusqu'à en avoir assez. Un fichier
    /// illisible est passé.
    pub(super) fn recent_lines(&self, count: usize) -> Vec<String> {
        let mut newest_first: Vec<String> = Vec::new();
        for entry in self.entries().into_iter().rev() {
            if newest_first.len() >= count {
                break;
            }
            let Ok(bytes) = fs::read(&entry.path) else {
                continue;
            };
            let text = String::from_utf8_lossy(&bytes);
            newest_first.extend(
                text.lines()
                    .rev()
                    .filter(|line| !line.is_empty())
                    .take(count - newest_first.len())
                    .map(str::to_owned),
            );
        }
        newest_first.reverse();
        newest_first
    }

    /// Supprime les fichiers de plus de `days` jours, puis les plus anciens tant que le dossier
    /// dépasse sa taille ; le plus récent reste toujours.
    fn prune(&self, today: Date) {
        let kept = i64::from(self.limits.days.max(1)) - 1;
        let oldest = today
            .checked_sub(jiff::Span::new().days(kept))
            .unwrap_or(today);
        let (expired, mut entries): (Vec<Entry>, Vec<Entry>) = self
            .entries()
            .into_iter()
            .partition(|entry| entry.day < oldest);
        for entry in expired {
            // Un fichier déjà parti (autre processus) n'est pas une erreur : le but est atteint.
            #[expect(
                clippy::unused_result_ok,
                reason = "un fichier déjà parti (autre processus) n'est pas une erreur : le but est atteint"
            )]
            fs::remove_file(&entry.path).ok();
        }
        let mut total: u64 = entries.iter().map(|entry| entry.size).sum();
        while total > self.limits.folder_bytes && entries.len() > 1 {
            let oldest = entries.remove(0);
            // Un fichier qui ne peut pas partir reste compté en moins : on n'insiste pas.
            #[expect(
                clippy::unused_result_ok,
                reason = "un fichier qui ne peut pas partir reste compté en moins : le ménage n'insiste pas"
            )]
            fs::remove_file(&oldest.path).ok();
            total -= oldest.size;
        }
    }
}

/// Le jour (UTC) d'un instant.
fn day_of(now: Timestamp) -> Date {
    now.to_zoned_datetime(TimeZone::UTC).date()
}
