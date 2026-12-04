// Applique l'aperçu en direct à l'écran, pour la seule partie visible du document.
import { syntaxTree } from "@codemirror/language";
import { Facet, type Range } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { listHang } from "./list-hang";
import { type Conceal, computePreview, type LineStyle } from "./preview";
import { BulletWidget, CheckboxWidget, ImageWidget, RuleWidget } from "./widgets";

/** Donne l'adresse à charger pour l'adresse d'image écrite dans la note. */
export type ImageResolver = (src: string) => string;

/** Le traducteur d'adresses d'images ; par défaut, l'adresse écrite telle quelle. */
export const imageResolver = Facet.define<ImageResolver, ImageResolver>({
  combine: (resolvers) => resolvers[0] ?? ((src) => src),
});

const hidden = Decoration.replace({});
const bullet = Decoration.replace({ widget: new BulletWidget() });
const rule = Decoration.replace({ widget: new RuleWidget() });
const checkboxes = {
  checked: Decoration.replace({ widget: new CheckboxWidget(true) }),
  unchecked: Decoration.replace({ widget: new CheckboxWidget(false) }),
};

function decorationFor(conceal: Conceal, resolve: ImageResolver): Decoration {
  switch (conceal.kind) {
    case "hide":
      return hidden;
    case "bullet":
      return bullet;
    case "rule":
      return rule;
    case "checkbox":
      return conceal.checked ? checkboxes.checked : checkboxes.unchecked;
    case "image":
      return Decoration.replace({
        widget: new ImageWidget(resolve(conceal.src), conceal.alt, conceal.src),
      });
  }
}

/** Lignes touchées par le curseur ou la sélection ; aucune si l'éditeur n'a pas le focus. */
function activeLines(view: EditorView): Set<number> {
  const lines = new Set<number>();
  if (!view.hasFocus) return lines;
  for (const range of view.state.selection.ranges) {
    const last = view.state.doc.lineAt(range.to).number;
    for (let n = view.state.doc.lineAt(range.from).number; n <= last; n++) lines.add(n);
  }
  return lines;
}

function build(view: EditorView): DecorationSet {
  const tree = syntaxTree(view.state);
  const active = activeLines(view);
  const resolve = view.state.facet(imageResolver);
  const conceals = new Map<number, Conceal>();
  const lineStyles = new Map<string, LineStyle>();
  for (const { from, to } of view.visibleRanges) {
    const preview = computePreview({ doc: view.state.doc, tree, activeLines: active, from, to });
    for (const c of preview.conceals) conceals.set(c.from, c);
    for (const s of preview.lineStyles) lineStyles.set(`${s.from}:${s.className}`, s);
  }
  const ranges: Range<Decoration>[] = [
    ...[...lineStyles.values()].map((s) => Decoration.line({ class: s.className }).range(s.from)),
    ...[...conceals.values()].map((c) => decorationFor(c, resolve).range(c.from, c.to)),
  ];
  return Decoration.set(ranges, true);
}

// Stryker disable ConditionalExpression: optimisation — tout recalculer à chaque mise à jour donnerait le même affichage, en plus lent.
/** L'affichage ne change que si le texte, le curseur, la partie visible, le focus ou l'analyse changent. */
function needsRebuild(update: ViewUpdate): boolean {
  return (
    update.docChanged ||
    update.selectionSet ||
    update.viewportChanged ||
    update.focusChanged ||
    syntaxTree(update.startState) !== syntaxTree(update.state)
  );
}
// Stryker restore ConditionalExpression

const marks = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = build(view);
    }
    update(update: ViewUpdate) {
      // Stryker disable next-line ConditionalExpression: optimisation, même affichage si l'on recalcule toujours.
      if (needsRebuild(update)) this.decorations = build(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

/** L'aperçu en direct : la syntaxe masquée ou dessinée, et le retrait suspendu des éléments de liste. */
export const livePreview = [marks, listHang];
