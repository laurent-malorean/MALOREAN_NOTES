import { afterEach, describe, expect, it } from "vitest";
import "../../theme.css";
import "../../style.css";
import { setLanguage, useCatalog } from "../../i18n";
import { A, area, cards, deleteOf, harness } from "../../../test-support/annotations-panel";

afterEach(() => {
  useCatalog();
  setLanguage("fr");
  document.body.replaceChildren();
});

/** Les textes que le panneau lit dans le catalogue, dans chaque langue de l'interface (plan d'interface, § 5). */
const TEXTS = {
  fr: {
    title: "Annotations",
    empty: "Aucune annotation. Sélectionnez un passage, puis Annoter.",
    remove: "Supprimer l'annotation",
    card: "Annotation sur « le devis de mars »",
    quote: "« le devis de mars »",
    hint: "Entrée pour modifier",
    field: "Texte de l'annotation sur « le devis de mars »",
    placeholder: "Écrire l'annotation…",
    help: "Entrée enregistre, Échap annule",
    added: "Annotation ajoutée",
  },
  en: {
    title: "Annotations",
    empty: "No annotations. Select a passage, then choose Annotate.",
    remove: "Delete annotation",
    card: "Annotation on “le devis de mars”",
    quote: "“le devis de mars”",
    hint: "Press Return to edit",
    field: "Text of the annotation on “le devis de mars”",
    placeholder: "Write the annotation…",
    help: "Return saves, Esc cancels",
    added: "Annotation added",
  },
  de: {
    title: "Anmerkungen",
    empty: "Keine Anmerkungen. Wähle eine Textstelle aus und wähle dann Anmerken.",
    remove: "Anmerkung löschen",
    card: "Anmerkung zu „le devis de mars“",
    quote: "„le devis de mars“",
    hint: "Zum Bearbeiten Return drücken",
    field: "Text der Anmerkung zu „le devis de mars“",
    placeholder: "Anmerkung schreiben…",
    help: "Return speichert, Esc bricht ab",
    added: "Anmerkung hinzugefügt",
  },
  es: {
    title: "Anotaciones",
    empty: "Sin anotaciones. Selecciona un pasaje y elige Anotar.",
    remove: "Eliminar anotación",
    card: "Anotación sobre «le devis de mars»",
    quote: "«le devis de mars»",
    hint: "Pulsa Intro para editar",
    field: "Texto de la anotación sobre «le devis de mars»",
    placeholder: "Escribe la anotación…",
    help: "Intro guarda, Esc cancela",
    added: "Anotación añadida",
  },
  it: {
    title: "Annotazioni",
    empty: "Nessuna annotazione. Seleziona un passaggio, poi scegli Annota.",
    remove: "Elimina annotazione",
    card: "Annotazione su «le devis de mars»",
    quote: "«le devis de mars»",
    hint: "Premi Invio per modificare",
    field: "Testo dell'annotazione su «le devis de mars»",
    placeholder: "Scrivi l'annotazione…",
    help: "Invio salva, Esc annulla",
    added: "Annotazione aggiunta",
  },
  "pt-BR": {
    title: "Anotações",
    empty: "Nenhuma anotação. Selecione um trecho e escolha Anotar.",
    remove: "Excluir anotação",
    card: "Anotação sobre “le devis de mars”",
    quote: "“le devis de mars”",
    hint: "Pressione Return para editar",
    field: "Texto da anotação sobre “le devis de mars”",
    placeholder: "Escreva a anotação…",
    help: "Return salva, Esc cancela",
    added: "Anotação adicionada",
  },
} as const;

const said = (element: Element | null | undefined) => element?.textContent ?? "";
const named = (element: Element | null, attribute: string) =>
  element?.getAttribute(attribute) ?? "";

function read(): Record<keyof (typeof TEXTS)["fr"], string> {
  const { panel } = harness();
  panel.show([], []);
  const empty = said(panel.element.querySelector(".annotations-empty"));
  panel.show([A], [{ id: A.id, kind: "added" }]);
  const card = cards()[0] as HTMLElement;
  const hint = document.getElementById(named(card, "aria-describedby").split(" ")[1] ?? "");
  panel.edit(A.id);
  const field = area() as HTMLTextAreaElement;
  return {
    title: said(panel.element.querySelector(".annotations-title")),
    empty,
    remove: named(deleteOf(card), "aria-label"),
    card: named(card, "aria-label"),
    quote: said(card.querySelector(".annotation-quote")),
    hint: said(hint),
    field: named(field, "aria-label"),
    placeholder: field.placeholder,
    help: said(document.getElementById(named(field, "aria-describedby"))),
    added: said(panel.element.querySelector("[role=status]")),
  };
}

describe("le panneau des annotations lit ses textes dans le catalogue", () => {
  it.each(Object.entries(TEXTS))("dit tout en %s, mot pour mot", (language, expected) => {
    setLanguage(language);
    expect(read()).toEqual(expected);
  });
});
