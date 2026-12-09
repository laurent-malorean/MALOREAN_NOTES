// Le chargeur des annotations : demande à Rust leur lecture au démarrage et après chaque changement du texte, et ne garde
// que la réponse faite pour le texte montré. L'éditeur ne lit jamais lui-même un `==` ni un `[^…]` : seules les zones que
// Rust rend comptent.
import type { AnnotationType, Extension } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { AnnotationsItem } from "../../bridge/annotations";
import { setAnnotations } from "./annotation-field";

/** Ce que Rust lit des annotations du texte donné ; les positions rendues sont en unités UTF-16, celles de l'éditeur. */
export type AnnotationsOf = (text: string) => Promise<AnnotationsItem>;

/** Une frappe de l'utilisateur : ni texte venu d'ailleurs (autre colonne, disque), ni annuler, ni rétablir. */
function isTyping(update: ViewUpdate, fromElsewhere: AnnotationType<boolean>): boolean {
  return update.transactions.some(
    (transaction) =>
      transaction.docChanged &&
      transaction.annotation(fromElsewhere) !== true &&
      !transaction.isUserEvent("undo") &&
      !transaction.isUserEvent("redo"),
  );
}

class AnnotationLoader {
  /** Faux dès que l'éditeur est détruit (colonne fermée, autre note montrée) : plus aucune réponse n'est prise. */
  private alive = true;
  /** Vrai si l'utilisateur a tapé depuis la dernière lecture appliquée. */
  typed = false;

  constructor(
    private readonly read: AnnotationsOf,
    private readonly fromElsewhere: AnnotationType<boolean>,
    view: EditorView,
  ) {
    this.load(view);
  }

  update(update: ViewUpdate) {
    if (!update.docChanged) return;
    this.typed ||= isTyping(update, this.fromElsewhere);
    this.load(update.view);
  }

  destroy() {
    this.alive = false;
  }

  /** La réponse d'une demande plus ancienne arrive après une plus récente : le texte a changé, elle est ignorée. */
  private load(view: EditorView) {
    const { doc } = view.state;
    void this.read(doc.toString()).then((read) => {
      if (!this.alive || view.state.doc !== doc) return;
      this.typed = false;
      view.dispatch({ effects: setAnnotations.of(read) });
    });
  }
}

/** Le chargeur : son greffon, et pour une vue, « l'utilisateur a-t-il tapé depuis la dernière lecture ? ». */
export interface Loader {
  readonly extension: Extension;
  typedSinceRead(view: EditorView): boolean;
}

/** Le chargeur qui demande la lecture à `read` ; `fromElsewhere` marque les transactions venues d'ailleurs. */
export function annotationLoader(
  fromElsewhere: AnnotationType<boolean>,
  read: AnnotationsOf,
): Loader {
  const plugin = ViewPlugin.define((view) => new AnnotationLoader(read, fromElsewhere, view));
  return { extension: plugin, typedSinceRead: (view) => view.plugin(plugin)?.typed ?? false };
}
