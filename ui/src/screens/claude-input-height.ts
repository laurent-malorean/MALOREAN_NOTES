// La zone du message des colonnes Claude Code et Codex, et sa hauteur : elle grandit avec son texte jusqu'au maximum du
// thème ; la poignée de hauteur, entre la conversation et la saisie, lui donne une hauteur choisie, gardée d'un lancement
// à l'autre pour chaque colonne. La conversation garde toujours sa place, et sa fin reste visible quand la zone grandit.
import { connectHeightHandle } from "../components/assembled/height-handle";
import { type MultilineInput, multilineInput } from "../components/assembled/multiline-input";
import { t } from "../i18n";
import type { AssistantTexts } from "../state/assistant";
import type { PreferenceStorage } from "../state/focus-preference";
import { keptHeight } from "../state/kept-height";

const SIZED = "input-sized";

/** Change la mise en page sans déplacer la fin de ce que `scroller` montre. */
function keepingEnd(scroller: HTMLElement, change: () => void): void {
  const below = () => scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
  const before = below();
  change();
  scroller.scrollTop += below() - before;
}

/** Appelle `changed` quand la largeur de `element` change (colonne montrée, bord tiré). */
function watchWidth(element: HTMLElement, changed: () => void): void {
  let width = element.clientWidth;
  new ResizeObserver(() => {
    if (element.clientWidth === width) return;
    width = element.clientWidth;
    changed();
  }).observe(element);
}

/**
 * Crée la zone du message de l'assistant dans `column`, au-dessus des pastilles, et sa poignée de hauteur sous la
 * conversation.
 */
export function createClaudeInput(
  { id, texts }: { readonly id: "claude" | "codex"; readonly texts: AssistantTexts },
  column: HTMLElement,
  storage: PreferenceStorage,
): MultilineInput {
  const conversation = column.querySelector(".claude-conversation") as HTMLElement;
  let sized = false;
  const input = multilineInput({
    ...{ label: texts.inputLabel(), placeholder: texts.placeholder(), className: "claude-input" },
    fitting: (fit) => {
      if (!sized) keepingEnd(conversation, fit);
    },
  });
  const { field } = input;
  field.spellcheck = true;
  column.querySelector(".claude-composer")?.prepend(field);
  const setSized = (on: boolean) => {
    sized = on;
    field.classList.toggle(SIZED, on);
  };
  const heightOf = (element: HTMLElement) => element.getBoundingClientRect().height;
  const minOf = (element: HTMLElement) => Number.parseFloat(getComputedStyle(element).minHeight);
  connectHeightHandle({
    label: t("claude-saisie-hauteur"),
    container: column,
    place: (handle) => conversation.after(handle),
    side: "below",
    zone: {
      fix: (height) =>
        keepingEnd(conversation, () => {
          setSized(true);
          field.style.height = `${height}px`;
        }),
      release: () => {
        setSized(false);
        input.fit();
      },
      bounds: () => {
        const now = heightOf(field);
        const min = minOf(field);
        return { now, min, max: Math.max(min, now + heightOf(conversation) - minOf(conversation)) };
      },
    },
    kept: keptHeight(storage, `${id}-input-height`),
  });
  watchWidth(column, () => input.fit());
  return input;
}
