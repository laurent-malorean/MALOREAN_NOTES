//! Le découpage d'une note en blocs d'un passage, et ses zones non lues : ce dont la lecture des
//! passages a besoin pour savoir où un passage peut commencer et finir.
//!
//! Les marques de bloc et de ligne (clôture de code, filet, titre, puce, numéro, commentaire,
//! lien, adresse web, en-tête, titre de la note) sont reconnues par les règles qui servent déjà le
//! texte propre, les liens et le titre : elles ne sont pas réécrites ici.
//!
//! Choix provisoires du 08/12/2026, à confirmer par l'utilisateur (`doc/specs/annotations.md`,
//! § 2.11) : une ligne non indentée après une puce, une ligne sans `>` après une citation et une
//! ligne indentée de 4 espaces ou plus sous une puce commencent chacune un autre bloc.

use std::ops::Range;

use crate::front_matter::split_exact;
use crate::links::link_spans;
use crate::plain_text::{BULLETS, comment_spans, heading_text, is_code_fence, is_rule, numbered};
use crate::title::title_span;
use crate::web_address::web_address_spans;

/// L'indentation, en espaces, à partir de laquelle une ligne est indentée comme un bloc de code ;
/// une tabulation la donne à elle seule.
const CODE_INDENT: usize = 4;
/// La marque d'une ligne de citation.
const QUOTE: char = '>';
/// La marque d'une ligne de tableau.
const TABLE: char = '|';
/// La marque du code en ligne.
const BACKTICK: char = '`';

/// Les blocs d'un passage d'une note et ses zones non lues, en octets UTF-8.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PassageBlocks {
    /// Les blocs, dans l'ordre du texte, chacun sans la fin de sa dernière ligne.
    blocks: Vec<Range<usize>>,
    /// Les zones non lues (elles peuvent se recouvrir).
    unread: Vec<UnreadZone>,
}

/// Ce qui fait d'une partie de la note une zone non lue.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnreadKind {
    /// L'en-tête.
    Header,
    /// La ligne du titre `#` de la note.
    Title,
    /// Un bloc de code, délimité ou indenté.
    CodeBlock,
    /// Du code en ligne, avec ses accents graves.
    InlineCode,
    /// Une ligne de tableau.
    Table,
    /// Un commentaire HTML, avec ses marques.
    Comment,
    /// Un lien entre notes `[[…]]`, avec ses crochets.
    NoteLink,
    /// Une adresse web.
    WebAddress,
    /// Une définition d'annotation lue, avec ses lignes de suite.
    Definition,
}

/// Une zone non lue, en octets UTF-8.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UnreadZone {
    /// Son étendue.
    pub span: Range<usize>,
    /// Ce qu'elle est.
    pub kind: UnreadKind,
}

impl UnreadZone {
    fn new(span: Range<usize>, kind: UnreadKind) -> Self {
        Self { span, kind }
    }
}

impl PassageBlocks {
    /// Le découpage de `content`, lu une seule fois.
    #[must_use]
    pub fn of(content: &str) -> Self {
        let (header, body) = split_exact(content);
        let head = header.len();
        let mut reader = Reader::new(content);
        if head > 0 {
            reader
                .unread
                .push(UnreadZone::new(0..head, UnreadKind::Header));
        }
        let mut start = head;
        for piece in body.split_inclusive('\n') {
            let line = piece.trim_end_matches(['\n', '\r']);
            reader.line(start..start + line.len());
            start += piece.len();
        }
        reader.finish();
        let Reader {
            blocks,
            mut unread,
            inline,
            ..
        } = reader;
        let mut add = |spans: Vec<Range<usize>>, kind: UnreadKind| {
            unread.extend(spans.into_iter().map(|span| UnreadZone::new(span, kind)));
        };
        let in_body = |spans: Vec<Range<usize>>| -> Vec<Range<usize>> {
            spans
                .into_iter()
                .map(|span| head + span.start..head + span.end)
                .collect()
        };
        add(title_span(content).into_iter().collect(), UnreadKind::Title);
        for block in inline {
            add(inline_code(content, block), UnreadKind::InlineCode);
        }
        add(in_body(comment_spans(body)), UnreadKind::Comment);
        let links = link_spans(body).into_iter().map(|(link, _)| link).collect();
        add(in_body(links), UnreadKind::NoteLink);
        add(in_body(web_address_spans(body)), UnreadKind::WebAddress);
        Self { blocks, unread }
    }

    /// Le bloc qui contient le caractère placé à `at` ; rien entre deux blocs.
    #[must_use]
    pub fn block_of(&self, at: usize) -> Option<Range<usize>> {
        self.blocks
            .iter()
            .find(|block| block.start <= at && at < block.end)
            .cloned()
    }

    /// Les mêmes blocs avec les définitions d'annotation lues (leurs lignes) comme zones non lues :
    /// le texte d'une définition n'est pas du texte à annoter.
    #[must_use]
    pub(super) fn with_definitions(
        mut self,
        lines: impl IntoIterator<Item = Range<usize>>,
    ) -> Self {
        self.unread.extend(
            lines
                .into_iter()
                .map(|span| UnreadZone::new(span, UnreadKind::Definition)),
        );
        self
    }

    /// Les zones non lues que touche `range`.
    pub fn zones_meeting(&self, range: Range<usize>) -> impl Iterator<Item = &UnreadZone> {
        self.unread
            .iter()
            .filter(move |zone| zone.span.start < range.end && range.start < zone.span.end)
    }

    /// Vrai si `range` touche une zone non lue.
    #[must_use]
    pub fn is_unread(&self, range: Range<usize>) -> bool {
        self.zones_meeting(range).next().is_some()
    }

    /// Vrai si le caractère placé à `at` est dans une zone non lue.
    #[must_use]
    pub fn is_unread_at(&self, at: usize) -> bool {
        self.unread
            .iter()
            .any(|zone| zone.span.start <= at && at < zone.span.end)
    }
}

/// Le bloc en cours de lecture, selon ce qui l'a ouvert.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Open {
    Paragraph,
    Item,
    Quote,
    /// Des lignes indentées de 4 espaces ou plus sous un élément de liste : pas du code.
    IndentedInList,
    IndentedCode,
}

/// La lecture ligne à ligne du contenu.
struct Reader<'a> {
    content: &'a str,
    blocks: Vec<Range<usize>>,
    unread: Vec<UnreadZone>,
    /// Les blocs où chercher du code en ligne.
    inline: Vec<Range<usize>>,
    current: Option<(Open, Range<usize>)>,
    /// Le début du bloc de code délimité ouvert.
    fence: Option<usize>,
    /// Vrai depuis un élément de liste, jusqu'à une ligne qui sort de la liste.
    in_list: bool,
}

impl<'a> Reader<'a> {
    fn new(content: &'a str) -> Self {
        Self {
            content,
            blocks: Vec::new(),
            unread: Vec::new(),
            inline: Vec::new(),
            current: None,
            fence: None,
            in_list: false,
        }
    }

    fn line(&mut self, span: Range<usize>) {
        let text = &self.content[span.clone()];
        if let Some(start) = self.fence {
            if is_code_fence(text) {
                self.fence = None;
                self.code(start..span.end);
            }
            return;
        }
        if is_code_fence(text) {
            self.close();
            self.in_list = false;
            self.fence = Some(span.start);
            return;
        }
        if text.trim().is_empty() {
            self.close();
            return;
        }
        let (indent, rest) = indentation(text);
        if indent >= CODE_INDENT {
            self.indented(span);
        } else {
            self.unindented(indent, rest, span);
        }
    }

    /// Une ligne non vide indentée de moins de 4 espaces, `rest` sans son indentation.
    fn unindented(&mut self, indent: usize, rest: &str, span: Range<usize>) {
        if is_rule(rest) {
            self.close();
            self.in_list = false;
        } else if rest.starts_with(TABLE) {
            self.close();
            self.in_list = false;
            self.blocks.push(span.clone());
            self.unread.push(UnreadZone::new(span, UnreadKind::Table));
        } else if heading_text(rest).is_some() {
            self.close();
            self.in_list = false;
            self.blocks.push(span.clone());
            self.inline.push(span);
        } else if let Some(after) = rest.strip_prefix(QUOTE) {
            self.in_list = false;
            if after.trim().is_empty() {
                self.close();
            } else {
                self.extend_or_open(Open::Quote, span);
            }
        } else if is_item(rest) {
            self.close();
            self.in_list = true;
            self.current = Some((Open::Item, span));
        } else {
            self.in_list = self.in_list && indent > 0;
            match self.kind() {
                Some(Open::Item) if indent > 0 => self.extend(span),
                _ => self.extend_or_open(Open::Paragraph, span),
            }
        }
    }

    /// Une ligne indentée de 4 espaces ou plus : suite d'un paragraphe hors liste, bloc à part
    /// dans une liste, bloc de code ailleurs.
    fn indented(&mut self, span: Range<usize>) {
        match self.kind() {
            Some(Open::IndentedCode | Open::IndentedInList) => self.extend(span),
            Some(Open::Paragraph) if !self.in_list => self.extend(span),
            _ if self.in_list => self.reopen(Open::IndentedInList, span),
            _ => self.reopen(Open::IndentedCode, span),
        }
    }

    fn kind(&self) -> Option<Open> {
        self.current.as_ref().map(|(kind, _)| *kind)
    }

    fn extend_or_open(&mut self, kind: Open, span: Range<usize>) {
        if self.kind() == Some(kind) {
            self.extend(span);
        } else {
            self.reopen(kind, span);
        }
    }

    fn extend(&mut self, span: Range<usize>) {
        if let Some((_, block)) = &mut self.current {
            block.end = span.end;
        }
    }

    fn reopen(&mut self, kind: Open, span: Range<usize>) {
        self.close();
        self.current = Some((kind, span));
    }

    fn close(&mut self) {
        if let Some((kind, block)) = self.current.take() {
            self.blocks.push(block.clone());
            if kind == Open::IndentedCode {
                self.unread
                    .push(UnreadZone::new(block, UnreadKind::CodeBlock));
            } else {
                self.inline.push(block);
            }
        }
    }

    fn code(&mut self, block: Range<usize>) {
        self.blocks.push(block.clone());
        self.unread
            .push(UnreadZone::new(block, UnreadKind::CodeBlock));
    }

    fn finish(&mut self) {
        self.close();
        if let Some(start) = self.fence.take() {
            self.code(start..self.content.len());
        }
    }
}

/// La largeur de l'indentation d'une ligne (une tabulation vaut [`CODE_INDENT`]) et la ligne sans
/// elle.
fn indentation(line: &str) -> (usize, &str) {
    let rest = line.trim_start_matches([' ', '\t']);
    let width = line[..line.len() - rest.len()]
        .chars()
        .map(|c| if c == '\t' { CODE_INDENT } else { 1 })
        .sum();
    (width, rest)
}

/// Vrai pour une ligne (sans indentation) qui ouvre un élément de liste.
fn is_item(line: &str) -> bool {
    BULLETS.iter().any(|bullet| line.starts_with(bullet)) || numbered(line).is_some()
}

/// Le code en ligne du bloc `block` : d'une suite de N accents graves à la suivante de même
/// longueur ; une suite sans pareille n'ouvre rien.
fn inline_code(content: &str, block: Range<usize>) -> Vec<Range<usize>> {
    let text = &content[block.clone()];
    let mut spans = Vec::new();
    let mut at = 0;
    while let Some(open) = next_run(text, at) {
        let run = run_length(text, open);
        let mut from = open + run;
        at = from;
        while let Some(close) = next_run(text, from) {
            let length = run_length(text, close);
            if length == run {
                spans.push(block.start + open..block.start + close + run);
                at = close + run;
                break;
            }
            from = close + length;
        }
    }
    spans
}

fn next_run(text: &str, from: usize) -> Option<usize> {
    text[from..].find(BACKTICK).map(|at| from + at)
}

fn run_length(text: &str, at: usize) -> usize {
    text[at..].chars().take_while(|c| *c == BACKTICK).count()
}

#[cfg(test)]
#[path = "blocks_tests.rs"]
mod tests;
