//! L'IN/OUT (spécification `doc/specs/in-out.md`, format `doc/format/in-out.md`) : équilibrer ce
//! qu'on apprend (un IN) et ce qu'on produit (un OUT). Les règles pures : lire et écrire le fichier
//! d'un IN ou d'un OUT, les poids des tailles, les périodes et les chiffres, toujours calculés à la
//! lecture. Aucun accès au disque ni à l'horloge : le mois courant est toujours donné.

mod entry;
mod entry_write;
mod error;
mod figures;
mod folder;
mod month;
mod weights;

pub use entry::{IN_TYPE, InOrOut, InOrOutKind, InOrOutUnreadable, OUT_TYPE, Size};
pub use entry_write::{changed_content, new_content};
pub use error::InOutError;
pub use figures::{InOutFigures, InOutPeriod, MonthFigures, Rolling, Shares, Tally, years};
pub use folder::{FOLDER, in_out_folder, is_in_or_out_place, without_in_out_folder};
pub use month::YearMonth;
pub use weights::{InOutSettings, Weight, Weights};
