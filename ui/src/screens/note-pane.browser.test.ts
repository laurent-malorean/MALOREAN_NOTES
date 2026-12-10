import { EditorView } from "@codemirror/view";
import { describe, expect, it, vi } from "vitest";
import { fakeBackend, mountColumns as mount } from "../../test-support/pane-fixture";
import { NOTE_UNREADABLE } from "../state/external-change";
import { createSharedNotes } from "./shared-notes";
import { createPane } from "./note-pane";

const text = (m: ReturnType<typeof mount>) => m.view()?.state.doc.toString();
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("colonne : la note qu'elle montre", () => {
  it("lit la note demandée et la montre, avec ses liens entrants", async () => {
    const m = mount();
    m.backlinks["a.md"] = [{ path: "b.md", title: "B", folder: "" }];
    await m.pane.load("a.md");
    expect(m.pane.note()).toBe("a.md");
    expect(text(m)).toBe("# A");
    expect(m.titles).toEqual(["a.md : titre de # A"]);
    await expect.poll(() => m.parts.backlinks.textContent).toContain("B");
    m.parts.backlinks.querySelector("button")?.click();
    expect(m.events).toEqual(["ouvrir b.md"]);
  });

  it("montre les notes proches de la note quand la liste est demandée, et un clic en ouvre une", async () => {
    const m = mount();
    m.relatedShown.on = true;
    m.related["a.md"] = [
      {
        path: "b.md",
        title: "B",
        modified: 0,
        pinned: false,
        contentType: "note" as const,
        tags: [],
      },
    ];
    await m.pane.load("a.md");
    await expect.poll(() => m.parts.related.textContent).toContain("B");
    expect(m.parts.related.hidden).toBe(false);
    m.parts.related.querySelector("button")?.click();
    expect(m.events).toEqual(["ouvrir b.md"]);
  });

  it("ne demande rien et ne montre rien quand la liste des notes proches n'est pas demandée", async () => {
    const m = mount();
    await m.pane.load("a.md");
    await settle();
    expect(m.calls).not.toContain("proches a.md");
    expect(m.parts.related.hidden).toBe(true);
    expect(m.parts.related.childElementCount).toBe(0);
  });

  it("dit qu'aucune note n'est proche, et cache la liste sans note", async () => {
    const m = mount();
    m.relatedShown.on = true;
    await m.pane.load("a.md");
    await expect.poll(() => m.parts.related.textContent).toContain("Aucune note proche");
    await m.pane.load(null);
    await settle();
    expect(m.parts.related.hidden).toBe(true);
    expect(m.calls).not.toContain("proches null");
  });

  it("ignore les notes proches arrivées pour une note qu'elle ne montre plus, ou quand la liste est masquée", async () => {
    const m = mount();
    m.relatedShown.on = true;
    m.related["a.md"] = [
      {
        path: "x.md",
        title: "X",
        modified: 0,
        pinned: false,
        contentType: "note" as const,
        tags: [],
      },
    ];
    const open = m.hold("proches a.md");
    await m.pane.load("a.md");
    await m.pane.load("b.md");
    open();
    await settle();
    expect(m.parts.related.textContent).not.toContain("X");
    const second = m.hold("proches a.md");
    const loading = m.pane.load("a.md");
    m.relatedShown.on = false;
    second();
    await loading;
    await settle();
    expect(m.parts.related.textContent).not.toContain("X");
  });

  it("remontre ou cache les notes proches à la demande", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.relatedShown.on = true;
    await m.pane.showRelated();
    expect(m.parts.related.hidden).toBe(false);
    m.relatedShown.on = false;
    await m.pane.showRelated();
    expect(m.parts.related.hidden).toBe(true);
  });

  it("ne relit pas la note qu'elle montre déjà", async () => {
    const m = mount();
    await m.pane.load("a.md");
    await m.pane.load("a.md");
    expect(m.calls.filter((call) => call === "lire a.md")).toHaveLength(1);
  });

  it("sans note, l'éditeur est vide et les liens entrants cachés", async () => {
    const m = mount();
    await m.pane.load("a.md");
    await m.pane.load(null);
    expect(m.pane.note()).toBeNull();
    expect(text(m)).toBe("");
    await settle();
    expect(m.parts.backlinks.hidden).toBe(true);
    expect(m.calls).not.toContain("liens null");
  });

  it("enregistre ce qui est tapé avant de montrer une autre note", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.type("!");
    await m.pane.load("b.md");
    expect(m.calls).toContain("enregistrer a.md # A");
    expect(m.notes["a.md"]).toBe("# A!");
    expect(text(m)).toBe("# B");
  });

  it("ignore une lecture arrivée après qu'une autre note a été demandée", async () => {
    const m = mount();
    const release = m.hold("lire a.md");
    const first = m.pane.load("a.md");
    await m.pane.load("b.md");
    release();
    await first;
    expect(m.pane.note()).toBe("b.md");
    expect(text(m)).toBe("# B");
    expect(m.titles).toEqual(["b.md : titre de # B"]);
    m.type("?");
    await m.pane.flush();
    expect(m.notes["b.md"]).toBe("# B?");
    expect(m.notes["a.md"]).toBe("# A");
  });

  it("une note demandée pendant l'enregistrement de la précédente gagne sur celle demandée avant (réponse tardive)", async () => {
    const m = mount({ "a.md": "# A", "b.md": "# B", "c.md": "# C" });
    await m.pane.load("a.md");
    m.type("!");
    const release = m.hold("enregistrer a.md");
    const first = m.pane.load("b.md");
    await settle();
    await m.pane.load("c.md");
    release();
    await first;
    await settle();
    expect(m.pane.note()).toBe("c.md");
    expect(text(m)).toBe("# C");
    m.type("?");
    await m.pane.flush();
    expect(m.notes["c.md"]).toBe("# C?");
    expect(m.notes["b.md"]).toBe("# B");
  });

  it("ignore des liens entrants arrivés pour une note qu'elle ne montre plus", async () => {
    const m = mount();
    m.backlinks["a.md"] = [{ path: "x.md", title: "X", folder: "" }];
    const release = m.hold("liens a.md");
    await m.pane.load("a.md");
    await m.pane.load(null);
    release();
    await settle();
    expect(m.parts.backlinks.textContent).toBe("");
  });
});

describe("colonne : enregistrement de ce qu'on tape", () => {
  it("enregistre après une pause, et suit le nouveau nom quand le titre change", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.view()?.dispatch({ changes: { from: 0, to: 3, insert: "# Nouveau" } });
    await settle();
    expect(m.calls.some((call) => call.startsWith("enregistrer"))).toBe(false);
    m.fire();
    await settle();
    expect(m.pane.note()).toBe("nouveau.md");
    expect(m.events).toEqual(["enregistrée a.md → nouveau.md"]);
    await expect.poll(() => m.calls).toContain("liens nouveau.md");
    m.type(" titre");
    await m.pane.flush();
    expect(m.notes["nouveau.md"]).toBe("# Nouveau titre");
  });

  it("sans minuteur fourni, enregistre après la pause habituelle", async () => {
    const element = document.createElement("section");
    const backlinks = document.createElement("nav");
    const related = document.createElement("nav");
    document.body.replaceChildren(element);
    const fake = fakeBackend({ "a.md": "# A" });
    const ignore = () => {};
    const shared = createSharedNotes({
      backend: fake.backend,
      events: { saved: ignore, titled: ignore, deleted: ignore, error: ignore },
    });
    const pane = createPane(
      { element, backlinks, related },
      {
        backend: fake.backend,
        shared,
        events: { openNote: ignore, openLink: ignore, error: ignore },
        resolveImage: (src) => src,
      },
    );
    await pane.load("a.md");
    const view = EditorView.findFromDOM(element.querySelector(".cm-editor") as HTMLElement);
    view?.dispatch({ changes: { from: 3, insert: "!" } });
    await expect.poll(() => fake.notes["a.md"]).toBe("# A!");
  });

  it("garde son nom quand une autre note a été demandée pendant l'enregistrement", async () => {
    const m = mount({ "a.md": "# A", "b.md": "# B" });
    await m.pane.load("a.md");
    m.view()?.dispatch({ changes: { from: 0, to: 3, insert: "# Nouveau" } });
    await m.pane.load("b.md");
    expect(m.events).toEqual(["enregistrée a.md → nouveau.md"]);
    expect(m.pane.note()).toBe("b.md");
  });

  it("enregistre tout de suite à la demande, et dit les échecs", async () => {
    const m = mount();
    await m.pane.flush();
    await m.pane.load("a.md");
    m.backend.fail = true;
    m.type("!");
    await m.pane.flush();
    expect(m.errors).toEqual(["disque plein"]);
  });

  it("n'enregistre plus rien d'une note partie à la corbeille", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.pane.forget();
    m.type("!");
    m.fire();
    await m.pane.flush();
    expect(m.calls.some((call) => call.startsWith("enregistrer"))).toBe(false);
  });

  it("enregistre ce qui est tapé quand la colonne disparaît, et retire son éditeur", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.type("!");
    m.pane.destroy();
    expect(m.parts.element.querySelector(".cm-editor")).toBeNull();
    await expect.poll(() => m.notes["a.md"]).toBe("# A!");
  });

  it("un échec à la disparition est dit, et sans note rien n'est enregistré", async () => {
    const m = mount();
    m.pane.destroy();
    const other = mount();
    await other.pane.load("a.md");
    other.backend.fail = true;
    other.type("!");
    other.pane.destroy();
    await expect.poll(() => other.errors).toEqual(["disque plein"]);
  });
});

describe("colonne : la note a changé sur le disque", () => {
  it("montre la nouvelle version quand rien n'attend d'être enregistré", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.notes["a.md"] = "# A changée";
    await m.pane.followDisk();
    expect(text(m)).toBe("# A changée");
    expect(m.titles).toEqual(["a.md : titre de # A", "a.md : titre de # A changée"]);
    m.type("!");
    await m.pane.flush();
    expect(m.calls).toContain("enregistrer a.md # A changée");
  });

  it("ne fait rien si le disque a la version connue, ou si elle ne montre rien", async () => {
    const m = mount();
    await m.pane.followDisk();
    expect(m.calls).toEqual([]);
    await m.pane.load("a.md");
    await m.pane.followDisk();
    expect(text(m)).toBe("# A");
    expect(m.events).toEqual([]);
    expect(m.calls.some((call) => call.startsWith("enregistrer"))).toBe(false);
  });

  it("changée des deux côtés : enregistre ce qui est tapé", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.notes["a.md"] = "# A ailleurs";
    m.type("!");
    await m.pane.followDisk();
    expect(m.calls).toContain("enregistrer a.md # A");
    expect(m.notes["a.md"]).toBe("# A!");
  });

  it("supprimée ailleurs : le dit, le texte reste", async () => {
    const m = mount();
    await m.pane.load("a.md");
    Reflect.deleteProperty(m.notes, "a.md");
    await m.pane.followDisk();
    expect(m.events).toEqual(["supprimée"]);
    expect(text(m)).toBe("# A");
  });

  it("supprimée ailleurs : ses liens entrants, introuvables avec elle, se vident sans erreur", async () => {
    const m = mount();
    m.backlinks["a.md"] = [{ path: "b.md", title: "B", folder: "" }];
    await m.pane.load("a.md");
    await expect.poll(() => m.parts.backlinks.textContent).toContain("B");
    Reflect.deleteProperty(m.notes, "a.md");
    await m.pane.showBacklinks();
    expect(m.parts.backlinks.textContent).not.toContain("B");
  });

  it("des liens entrants qui ne se lisent pas pour une autre raison : l'erreur remonte", async () => {
    const m = mount();
    await m.pane.load("a.md");
    vi.spyOn(m.backend, "listBacklinks").mockRejectedValue(new Error("index illisible"));
    await expect(m.pane.showBacklinks()).rejects.toThrow("index illisible");
  });

  it("illisible sans avoir disparu : montre l'erreur de lecture, ne la dit pas supprimée", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.backend.failRead = true;
    await m.pane.followDisk();
    expect(m.events).toEqual([]);
    expect(m.errors).toEqual(["disque illisible"]);
    expect(text(m)).toBe("# A");
  });

  it("supprimée ailleurs, annoncée deux fois par le suivi des fichiers : ne le dit qu'une fois", async () => {
    const m = mount();
    await m.pane.load("a.md");
    Reflect.deleteProperty(m.notes, "a.md");
    await m.pane.followDisk();
    await m.pane.followDisk();
    expect(m.events).toEqual(["supprimée"]);
  });

  it("recréée par une frappe puis supprimée de nouveau : le redit", async () => {
    const m = mount();
    await m.pane.load("a.md");
    Reflect.deleteProperty(m.notes, "a.md");
    await m.pane.followDisk();
    m.type("!");
    m.fire();
    await m.pane.flush();
    expect(m.notes["a.md"]).toBe("# A!");
    Reflect.deleteProperty(m.notes, "a.md");
    await m.pane.followDisk();
    expect(m.events.filter((event) => event === "supprimée")).toHaveLength(2);
  });

  it("revenue sur le disque puis supprimée de nouveau : le redit", async () => {
    const m = mount();
    await m.pane.load("a.md");
    Reflect.deleteProperty(m.notes, "a.md");
    await m.pane.followDisk();
    m.notes["a.md"] = "# A";
    await m.pane.followDisk();
    Reflect.deleteProperty(m.notes, "a.md");
    await m.pane.followDisk();
    expect(m.events).toEqual(["supprimée", "supprimée"]);
  });

  it("devenue illisible, annoncée deux fois : l'erreur n'est dite qu'une fois, puis redite si elle revient", async () => {
    const m = mount();
    await m.pane.load("a.md");
    const unreadable = Object.assign(new Error("a.md illisible"), { key: NOTE_UNREADABLE });
    const read = vi.spyOn(m.backend, "readNote").mockRejectedValue(unreadable);
    await m.pane.followDisk();
    await m.pane.followDisk();
    expect(m.errors).toEqual(["a.md illisible"]);
    read.mockRestore();
    await m.pane.followDisk();
    vi.spyOn(m.backend, "readNote").mockRejectedValue(unreadable);
    await m.pane.followDisk();
    expect(m.errors).toEqual(["a.md illisible", "a.md illisible"]);
  });

  it("un disque qui ne se lit pas pour une autre cause : chaque échec est dit", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.backend.failRead = true;
    await m.pane.followDisk();
    await m.pane.followDisk();
    expect(m.errors).toEqual(["disque illisible", "disque illisible"]);
  });
});

/** Un collage d'image dans l'éditeur. */
function paste(view: EditorView, name: string) {
  const transfer = new DataTransfer();
  transfer.items.add(new File(["x"], name, { type: "image/png" }));
  const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: transfer });
  view.contentDOM.dispatchEvent(event);
}

/** Un Cmd+clic à la position `pos` du texte. */
function metaClick(view: EditorView, pos: number) {
  const coords = view.coordsAtPos(pos);
  if (!coords) throw new Error("position hors de l'écran");
  const at = { clientX: coords.left + 1, clientY: (coords.top + coords.bottom) / 2 };
  view.contentDOM.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true, metaKey: true, ...at }),
  );
}

describe("colonne : pièces jointes, images et liens de sa note", () => {
  it("joint à sa note ce qu'on colle, ce qui est tapé enregistré d'abord", async () => {
    const m = mount();
    await m.pane.load("a.md");
    m.type("!");
    paste(m.view() as EditorView, "vue.png");
    await expect.poll(() => text(m)).toContain("![](vue.png)");
    const effects = m.calls.filter((call) => !call.startsWith("liens"));
    expect(effects.slice(-2)).toEqual(["enregistrer a.md # A", "joindre a.md vue.png pasted"]);
  });

  it("ne joint rien sans note, et dit un échec", async () => {
    const m = mount();
    paste(m.view() as EditorView, "vue.png");
    await settle();
    expect(m.calls).toEqual([]);
    await m.pane.load("a.md");
    m.backend.fail = true;
    paste(m.view() as EditorView, "vue.png");
    await expect.poll(() => m.errors).toEqual(["refusé"]);
    expect(text(m)).toBe("# A");
  });

  it("Cmd+clic ouvre une pièce jointe de sa note, et dit un échec", async () => {
    // Dans une phrase : seul sur sa ligne, le lien est remplacé par le lecteur de PDF (son bouton « Ouvrir »).
    const m = mount({ "a.md": "Voir [Billet](a.assets/billet.pdf)" });
    await m.pane.load("a.md");
    metaClick(m.view() as EditorView, 7);
    expect(m.calls).toContain("ouvrir a.md a.assets/billet.pdf");
    m.backend.fail = true;
    metaClick(m.view() as EditorView, 7);
    await expect.poll(() => m.errors).toEqual(["introuvable"]);
  });

  it("sans note, ce qu'on tape n'est enregistré nulle part, et Cmd+clic n'ouvre rien", async () => {
    const m = mount();
    const errors = vi.spyOn(console, "error");
    m.view()?.dispatch({ changes: { from: 0, insert: "[Billet](billet.pdf)" } });
    metaClick(m.view() as EditorView, 2);
    await settle();
    expect(m.calls).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("cherche les images à côté de sa note, et Cmd+clic suit un lien entre notes", async () => {
    const m = mount({ "a.md": "![vue](vue.png)\n\nVoir [[Courses]]" });
    await m.pane.load("a.md");
    expect(m.images).toContain("a.md vue.png");
    const view = m.view() as EditorView;
    metaClick(view, view.state.doc.toString().indexOf("Courses") + 2);
    expect(m.events).toEqual(["lien Courses"]);
  });
});

describe("colonne : la barre de mise en forme", () => {
  it("n'est montrée que pour une note qu'on écrit, et cachée sans note", async () => {
    const m = mount();
    const format = m.parts.format as HTMLElement;
    expect(format.hidden).toBe(true);
    expect(m.pane.editsNote()).toBe(false);
    await m.pane.load("a.md");
    expect(format.hidden).toBe(false);
    expect(m.pane.editsNote()).toBe(true);
    await m.pane.load("b.md");
    expect(format.hidden).toBe(false);
    await m.pane.load(null);
    expect(format.hidden).toBe(true);
    expect(m.pane.editsNote()).toBe(false);
  });
});
