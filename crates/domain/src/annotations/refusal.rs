//! Pourquoi « Annoter » est refusé (`doc/specs/annotations.md`, §§ 2.7 « Sélection refusée » et
//! 2.8 « Ce qui se refuse »).
//!
//! Le domaine ne rédige aucune phrase : l'écran tire le texte de chaque raison du catalogue
//! `locales/`.

use super::units::RefusedPosition;

/// La raison d'un refus d'annoter.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RefusedAnnotation {
    /// Le contenu ne s'annote pas : seule une note ordinaire s'annote.
    NotAnnotable,
    /// Un bord de la sélection n'est pas une position du texte.
    Position(RefusedPosition),
    /// Aucune sélection : un curseur seul, une plage renversée ou une sélection faite seulement
    /// d'espaces et de fins de ligne.
    NoSelection,
    /// La sélection ne tient pas dans un seul bloc d'un passage.
    NotInOneBlock,
    /// La sélection touche un bloc de code ou est dans du code en ligne.
    Code,
    /// La sélection chevauche une annotation : une partie de son passage, son passage entier sans
    /// en être exactement le texte, ou sa définition.
    Overlap,
    /// Le texte de l'annotation est vide (ou fait seulement d'espaces).
    EmptyText,
}
