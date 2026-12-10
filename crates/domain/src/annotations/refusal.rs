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
    /// La sélection contient des marques de passage (`==`) ou finit par `\`.
    Marks,
    /// La sélection coupe un gras, du code en ligne, un lien ou une image : elle en franchit une
    /// marque sans la contenir en entière ni tenir dans son texte.
    CutMarkup,
    /// La sélection touche l'en-tête.
    Header,
    /// La sélection touche la ligne du titre `#` de la note.
    NoteTitle,
    /// La sélection touche une ligne de tableau.
    Table,
    /// La sélection est dans un lien entre notes `[[…]]`.
    NoteLink,
    /// La sélection touche une adresse web sans la contenir en entière.
    WebAddress,
    /// La sélection touche un commentaire HTML sans le contenir en entier.
    Comment,
    /// La note finit dans une zone non lue (bloc de code ou commentaire non fermé) : la définition
    /// écrite en fin de note n'y serait pas lue.
    UnreadEnd,
    /// Le texte de l'annotation est vide (ou fait seulement d'espaces).
    EmptyText,
    /// Le texte de l'annotation contient `<!--` : écrit dans une définition, il ouvrirait un
    /// commentaire HTML jusqu'à la fin de la note, et les annotations suivantes ne seraient plus
    /// lues.
    CommentOpening,
    /// Une ligne du texte de l'annotation, après la première, commence par une clôture de code
    /// (`` ``` `` ou `~~~`) : écrite dans une définition, elle ouvrirait un bloc de code jusqu'à la
    /// fin de la note, et les annotations suivantes ne seraient plus lues.
    CodeFence,
    /// Aucune annotation de la note n'a cet identifiant (modifier, supprimer, retirer une
    /// orpheline).
    UnknownAnnotation,
}
