// La section du panneau des annotations du catalogue vivant (`catalog.ts`, fiche 0164) : le composant dans ses états,
// à côté du texte (largeurs minimale et maximale du thème) et en bande sous le texte. Code de développement : textes en
// français, jamais montrés à l'utilisateur de l'application.
import {
  type AnnotationsPanel,
  createAnnotationsPanel,
} from "../components/assembled/annotations-panel";
import type { PanelAnnotation } from "../state/annotations";
import type { Row, Section, State } from "./catalog-sections";

const nothing = () => undefined;
const first = (example: HTMLElement) =>
  example.querySelector<HTMLElement>(".annotation-card") as HTMLElement;

const SHORT: PanelAnnotation = {
  id: "a-1111",
  passage: "le devis de mars",
  text: "Vérifier si c'est le prix ou le délai.",
  from: 20,
};
const SECOND: PanelAnnotation = {
  id: "a-2222",
  passage: "Premier point",
  text: "À détailler.",
  from: 80,
};
const EMPTY_TEXT: PanelAnnotation = { id: "a-3333", passage: "le budget", text: "", from: 150 };
const SAMPLE = [SHORT, SECOND, EMPTY_TEXT];

/** Un panneau monté dans sa zone (côte à côte ou en bande), rempli par `fill`. */
function panel(
  zone: "side" | "wide" | "band",
  fill: (panel: AnnotationsPanel) => void,
): HTMLElement {
  const created = createAnnotationsPanel({
    reveal: nothing,
    change: () => Promise.resolve(null),
    remove: nothing,
    validate: () => Promise.resolve(null),
    abandon: nothing,
    focusText: nothing,
    hide: nothing,
    confirmDiscard: () => Promise.resolve(false),
  });
  fill(created);
  const box = document.createElement("div");
  box.className = `catalog-annotations catalog-annotations-${zone}`;
  box.append(created.element);
  return box;
}

const word = (text: string, times: number) => `${text} `.repeat(times).trim();

function row(name: string, make: () => HTMLElement, states: readonly State[]): Row {
  return { name, make, states, target: first };
}

const CURRENT: State = {
  name: "mise en évidence",
  apply: (card) => card.classList.add("annotation-card-current"),
};
const REFUSED: State = {
  name: "erreur",
  apply: (card) => {
    card.classList.add("annotation-card-refused");
    card.querySelector(".annotation-input")?.setAttribute("aria-invalid", "true");
  },
};

export function annotationsSection(): Section {
  const sample = (zone: "side" | "wide" | "band") => () => panel(zone, (p) => p.show(SAMPLE));
  return {
    title: "Composants assemblés : panneau des annotations",
    rows: [
      row("Panneau des annotations, à côté du texte (220 px)", sample("side"), [
        { name: "repos" },
        { name: "survol", apply: (card) => card.classList.add("catalog-hover") },
        { name: "focus clavier", apply: (card) => card.classList.add("catalog-focus") },
        CURRENT,
      ]),
      row("Panneau des annotations, à côté du texte (340 px)", sample("wide"), [{ name: "repos" }]),
      row("Panneau des annotations, en bande sous le texte", sample("band"), [{ name: "repos" }]),
      row(
        "Carte en modification",
        () =>
          panel("side", (p) => {
            p.show(SAMPLE);
            p.edit(SHORT.id);
          }),
        [{ name: "en modification" }, REFUSED],
      ),
      row(
        "Annotation en attente (carte neuve)",
        () =>
          panel("side", (p) => {
            p.show([SHORT]);
            p.pend({ passage: "un passage neuf", from: 100 });
          }),
        [{ name: "vide" }],
      ),
      row("Panneau sans annotation", () => panel("side", (p) => p.show([])), [{ name: "vide" }]),
      row("Panneau pas encore lu", () => panel("side", (p) => p.show(null)), [
        { name: "pas encore lu" },
      ]),
      row(
        "Citation longue",
        () =>
          panel("side", (p) =>
            p.show([{ ...SHORT, passage: word("une citation très longue", 40) }]),
          ),
        [{ name: "citation longue" }],
      ),
      row(
        "Texte de 500 caractères",
        () =>
          panel("side", (p) => p.show([{ ...SHORT, text: word("Vérifier le prix annoncé", 21) }])),
        [{ name: "texte long" }],
      ),
    ],
  };
}
