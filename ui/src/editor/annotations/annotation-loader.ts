// Le chargeur des annotations : demande à Rust leur lecture au démarrage et après chaque changement du texte, et ne garde
// que la réponse faite pour le texte montré. L'éditeur ne lit jamais lui-même un `==` ni un `[^…]` : seules les zones que
// Rust rend comptent.
import type { AnnotationType, Extension } from "@codemirror/state";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import type { AnnotationsItem } from "../../bridge/annotations";
import { annotationChange, readAfterTyping } from "./annotation-change";
import { setAnnotations } from "./annotation-field";
import { isTyping } from "./annotation-filters";
import { invalidRemovals } from "./annotation-invalid";

/** Ce que Rust lit des annotations du texte donné ; les positions rendues sont en unités UTF-16, celles de l'éditeur. */
export type AnnotationsOf = (text: string) => Promise<AnnotationsItem>;

class AnnotationLoader {
  /** Faux dès que l'éditeur est détruit (colonne fermée, autre note montrée) : plus aucune réponse n'est prise. */
  private alive = true;
  /** Vrai si l'utilisateur a tapé depuis la dernière lecture appliquée. */
  typed = false;
  /** Vrai si un texte venu d'ailleurs, annuler ou rétablir a changé le texte depuis la dernière lecture appliquée. */
  private foreign = false;

  constructor(
    private readonly read: AnnotationsOf,
    private readonly fromElsewhere: AnnotationType<boolean>,
    view: EditorView,
  ) {
    this.load(view);
  }

  update(update: ViewUpdate) {
    if (!update.docChanged) return;
    for (const transaction of update.transactions) {
      if (!transaction.docChanged || transaction.annotation(annotationChange) === true) continue;
      if (isTyping(transaction, this.fromElsewhere)) this.typed = true;
      else this.foreign = true;
    }
    this.load(update.view);
  }

  destroy() {
    this.alive = false;
  }

  /**
   * La réponse d'une demande plus ancienne arrive après une plus récente : le texte a changé, elle est ignorée. Une
   * annotation que la frappe seule a rendue illisible est retirée aussitôt après (`invalidRemovals`) ; le retrait, marqué
   * comme changement d'annotation, n'en relance aucun autre.
   */
  private load(view: EditorView) {
    const { doc } = view.state;
    void this.read(doc.toString()).then((answer) => {
      if (!this.alive || view.state.doc !== doc) return;
      const typingOnly = this.typed && !this.foreign;
      this.typed = false;
      this.foreign = false;
      const { read, removal } = typingOnly
        ? invalidRemovals(view.state, answer)
        : { read: answer, removal: null };
      view.dispatch({
        effects: setAnnotations.of(read),
        annotations: readAfterTyping.of(typingOnly),
      });
      if (removal) view.dispatch(removal);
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
