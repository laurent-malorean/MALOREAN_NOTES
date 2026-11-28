// Les entrées d'un cahier telles que Rust les rend à l'écran (`entries_in_text`), pour les tests
// d'écran : le faux des parcours (`ui/e2e/fake-notebook.ts`), sans le jour ni l'ancre. Les vraies
// règles de reconnaissance sont jouées côté Rust ; l'accord de l'écran et de Rust sur un cahier
// qui a une puce ordinaire, une entrée mal formée et une entrée sous un jour incomplet l'est par
// `ui/src/editor/research-notebook-numbering.browser.test.ts`.
import type { EntriesOf } from "../src/editor/research-notebook";
import { fakeEntries } from "../e2e/fake-notebook";

/** Rend, comme Rust, les entrées du texte d'un cahier. */
export const entriesOf: EntriesOf = async (text) => fakeEntries(text);

/** Laisse l'éditeur recevoir la réponse de `entriesOf` et la montrer. */
export const entriesShown = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
