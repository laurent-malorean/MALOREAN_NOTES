// Un résultat de la liste de la fenêtre de recherche (fiche 0132) : icône de type, titre, mention « aussi proche par
// le sens », dossier et date relative, type pour ce qui n'est pas une note, « Dans une annotation » pour ce qu'une annotation
// a fait trouver, deux lignes d'extrait propre.
import type { SearchResultItem } from "../bridge";
import { t } from "../i18n";
import { relativeDateText } from "../i18n/dates";
import type { Placement } from "../state/columns";
import { fileTypeOf, placeLabel, typeIcon } from "../state/content-type";
import { type CardToReveal, cardToReveal } from "../state/crm-reveal";
import { markedParts } from "../state/search-match";
import type { Row } from "../state/search-rows";
import { typeColorVariable } from "../state/type-colors";
import { appIcon } from "../components/base/icon";
import { showContextMenu } from "../components/assembled/context-menu";
import {
  type NoteOpening,
  type NoteRenaming,
  noteMenu,
  openOnClick,
  withRename,
} from "./note-menu";
import { textButton } from "../components/base/button";

/** Ce qu'une note trouvée peut demander : l'ouvrir, ici ou ailleurs, ou fermer son onglet. */
export interface SearchResultActions extends NoteOpening {
  readonly closeNote: (path: string) => void;
  /** Ouvre le CRM d'une action ou d'un projet trouvé (à `placement` s'il est donné) et le lui fait montrer. */
  readonly openCard: (card: CardToReveal, placement?: Placement) => void;
  /** Renommer la note par son menu ; sans lui, le menu n'a pas « Renommer… ». */
  readonly renaming?: NoteRenaming;
}

/** Ce que l'affichage d'un résultat sait de la recherche. */
export interface ResultContext {
  readonly workspaceName: string;
  /** Les mots tapés, dont le titre et l'extrait des résultats des mots montrent les passages. */
  readonly query: string;
}

const FOLDER_SEPARATOR = " / ";

export function message(text: string): HTMLElement {
  const element = document.createElement("p");
  element.className = "search-message";
  element.textContent = text;
  return element;
}

function line(tag: string, className: string, text: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function mark(part: { text: string; matched: boolean }): Node {
  if (!part.matched) return document.createTextNode(part.text);
  const element = document.createElement("mark");
  element.textContent = part.text;
  return element;
}

/** Le titre, les mots cherchés surlignés (section des mots seulement : le sens n'a pas de mot commun). */
function titleElement(result: SearchResultItem, words: string): HTMLElement {
  const title = document.createElement("span");
  title.className = "note-title";
  title.append(...markedParts(result.title, words).map(mark));
  return title;
}

/** L'extrait : les mots trouvés surlignés ; la phrase qui explique le lien, entre guillemets, pour le sens. Un extrait
 * vide ne montre rien : jamais de guillemets vides. */
function excerptElement(result: SearchResultItem, meaning: boolean): HTMLElement | null {
  const texte = result.excerpt.map((part) => part.text).join("");
  if (texte.trim() === "") return null;
  const element = document.createElement("span");
  element.className = "search-excerpt";
  if (meaning) {
    element.classList.add("search-quote");
    element.textContent = t("recherche-citation", { texte });
    return element;
  }
  element.append(...result.excerpt.map(mark));
  return element;
}

/** Le dossier de l'élément trouvé, puis, discrète, sa date de modification relative. */
function place(result: SearchResultItem, workspaceName: string): HTMLElement {
  const folder =
    result.folder === "" ? workspaceName : result.folder.replaceAll("/", FOLDER_SEPARATOR);
  const element = document.createElement("span");
  element.className = "search-place";
  element.append(
    line("span", "search-folder", folder),
    line("span", "search-date", relativeDateText(result.modified)),
  );
  return element;
}

/** L'icône du type de contenu, dans la couleur de son type. */
function iconElement(result: SearchResultItem): HTMLElement {
  const element = document.createElement("span");
  element.className = "search-icon";
  element.style.setProperty("--type-mark-color", typeColorVariable(fileTypeOf(result.contentType)));
  element.append(appIcon(typeIcon(result.contentType)));
  return element;
}

/** La ligne discrète qui dit qu'un résultat est trouvé par une annotation : au-dessus de l'extrait, et en tête de l'aperçu. */
export function inAnnotationLine(): HTMLElement {
  return line("span", "search-in-annotation", t("annotations-dans-une-annotation"));
}

/** Le haut d'un résultat : titre, mention « aussi proche par le sens », dossier et date. */
function head(row: Row, context: ResultContext, meaning: boolean): HTMLElement {
  const element = document.createElement("span");
  element.className = "search-head";
  element.append(titleElement(row.result, meaning ? "" : context.query));
  if (row.alsoMeaning) element.append(line("span", "search-also", t("recherche-aussi-sens")));
  element.append(place(row.result, context.workspaceName));
  return element;
}

/** Un résultat : un bouton qui ouvre le contenu (Cmd+clic : nouvel onglet) ou propose son menu (clic droit). */
export function resultElement(
  row: Row,
  context: ResultContext,
  meaning: boolean,
  chosen: boolean,
  actions: SearchResultActions,
): HTMLElement {
  const { result } = row;
  const item = textButton([], { className: "search-result" });
  item.classList.toggle("selected", chosen);
  if (chosen) item.setAttribute("aria-current", "true");
  const body = document.createElement("span");
  body.className = "search-text";
  body.append(head(row, context, meaning));
  if (result.contentType !== "note")
    body.append(line("span", "search-type", placeLabel(result.contentType, result.containerTitle)));
  if (result.inAnnotation !== null) body.append(inAnnotationLine());
  const excerpt = excerptElement(result, meaning);
  if (excerpt !== null) body.append(excerpt);
  item.append(iconElement(result), body);
  const card = cardToReveal(result.contentType, result.path);
  if (card === null) openOnClick(item, result.path, actions, result.node);
  else
    item.addEventListener("click", (event) =>
      actions.openCard(card, event.metaKey ? "newTab" : undefined),
    );
  item.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    const { clientX, clientY } = event;
    withRename(result.path, actions.renaming, (rename) => {
      const entries = noteMenu({
        place: (placement) =>
          card === null ? actions.place(result.path, placement) : actions.openCard(card, placement),
        close: () => actions.closeNote(card?.crm ?? result.path),
        rename,
      });
      showContextMenu(clientX, clientY, entries, undefined, { subject: result.title });
    });
  });
  return item;
}
