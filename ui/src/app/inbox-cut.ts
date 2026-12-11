// Couper puis coller un élément de l'Inbox (spécification `doc/specs/inbox.md` § 8.2, fiche 0187) : un seul élément
// coupé à la fois, marqué « coupé » dans la liste, qui reste dans l'Inbox. Couper pose un témoin dans le presse-papiers
// du Mac (le texte, l'adresse ou le nom du fichier) ; l'élément reste coupé tant que le texte du presse-papiers est ce
// témoin : vérifié au ⌘V, au retour dans l'application et à toute copie faite dans l'application. Coller passe par
// Rust, qui décide où l'élément se colle et ce qu'il y devient ; un refus est dit dans une notification orange et
// l'élément reste. Une réponse arrivée après un autre couper ou un autre espace de travail ne change pas la marque.
import type * as Bridge from "../bridge";
import type { InboxItemItem } from "../bridge";
import type { InboxPasteTarget } from "../editor/inbox-paste";
import { t } from "../i18n";
import type { MessageKind } from "./messages";

/** Ce que le collage demande à l'application. */
export interface InboxCutDeps {
  readonly backend: Pick<
    typeof Bridge,
    "copyPlainText" | "clipboardPlainText" | "pasteInboxItem" | "countInbox" | "errorMessage"
  >;
  /** L'espace de travail ouvert, `null` sans espace. */
  workspace(): string | null;
  show(message: string, kind?: MessageKind): void;
  error(error: unknown): void;
  /** L'élément coupé a changé (`null` : aucun) : la liste montre sa marque. */
  marked(path: string | null): void;
  /** Un élément a quitté l'Inbox : le compteur et l'écran se relisent. */
  changed(): Promise<void>;
}

/** Le témoin posé dans le presse-papiers : le texte, l'adresse ou le nom du fichier de l'élément. */
export function cutMarker(item: InboxItemItem): string {
  switch (item.kind) {
    case "text":
      return item.text ?? item.preview.join("\n");
    case "webAddress":
      return item.address ?? "";
    case "image":
    case "pdf":
      return item.fileName ?? item.path;
  }
}

interface Cut {
  readonly path: string;
  readonly marker: string;
  readonly workspace: string;
}

export class InboxCut implements InboxPasteTarget {
  private cut: Cut | null = null;

  constructor(private readonly deps: InboxCutDeps) {}

  /** Le chemin de l'élément coupé dans l'espace de travail ouvert, `null` si aucun. */
  path(): string | null {
    return this.current()?.path ?? null;
  }

  private current(): Cut | null {
    const cut = this.cut;
    return cut !== null && cut.workspace === this.deps.workspace() ? cut : null;
  }

  /** Coupe `item` : son témoin part dans le presse-papiers, puis il est marqué ; un autre élément coupé perd sa marque. */
  async take(item: InboxItemItem): Promise<void> {
    const workspace = this.deps.workspace();
    if (workspace === null) return;
    const marker = cutMarker(item);
    try {
      await this.deps.backend.copyPlainText(marker);
    } catch (error) {
      this.deps.error(error);
      return;
    }
    if (this.deps.workspace() !== workspace) return;
    this.cut = { path: item.path, marker, workspace };
    this.deps.marked(item.path);
  }

  /** Retire la marque, s'il y en a une. */
  clear(): void {
    if (this.cut === null) return;
    this.cut = null;
    this.deps.marked(null);
  }

  /** L'élément `path` a quitté l'Inbox (supprimé) : sa marque tombe. */
  gone(path: string): void {
    if (this.cut?.path === path) this.clear();
  }

  claims(text: string): boolean {
    const cut = this.current();
    if (cut === null) return false;
    if (text === cut.marker) return true;
    this.clear();
    return false;
  }

  /** De retour dans l'application : si le presse-papiers ne porte plus le témoin, la marque tombe. */
  async check(): Promise<void> {
    const cut = this.current();
    if (cut === null) return;
    const text = await this.deps.backend.clipboardPlainText().catch(() => cut.marker);
    if (this.cut === cut && text !== cut.marker) this.clear();
  }

  async paste(into: string): Promise<string | null> {
    const cut = this.current();
    if (cut === null) return null;
    let markdown: string;
    try {
      markdown = await this.deps.backend.pasteInboxItem(cut.path, into);
    } catch (error) {
      this.deps.show(this.deps.backend.errorMessage(error), "warning");
      return null;
    }
    if (this.cut === cut) this.clear();
    const left = await this.deps.backend.countInbox().catch(() => null);
    this.deps.show(
      left === null ? t("inbox-colle") : t("inbox-colle-reste", { nombre: left }),
      "success",
    );
    void this.deps.changed().catch(() => undefined);
    return markdown;
  }
}
