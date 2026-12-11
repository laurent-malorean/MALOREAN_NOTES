// Les éléments de l'Inbox dans l'application (spécification `doc/specs/inbox.md` § 8) : un texte s'ouvre dans la fenêtre
// d'action et s'enregistre au fil de la frappe, une image ou un PDF en grand, une adresse web dans le navigateur ; une
// réponse arrivée après la fermeture de l'écran est ignorée.
import { describe, expect, it } from "vitest";
import { settle } from "../../test-support/app-fixture";
import { inboxApp as setup } from "../../test-support/inbox-app-fixture";
import {
  imageItem,
  inboxOf,
  pdfItem,
  textItem,
  webItem,
  week,
} from "../../test-support/inbox-fixture";
import "../theme.css";
import "../style.css";

describe("l'Inbox : ouvrir un élément", () => {
  const openCard = async (t: ReturnType<typeof setup>, path: string) => {
    t.card(path).querySelector<HTMLButtonElement>(".inbox-item-open")?.click();
    await settle();
  };

  it("un texte : relu, ouvert dans la fenêtre d'action, enregistré au fil de la frappe ; fermé, l'écran relit", async () => {
    const t = setup({ heldSave: true });
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-10-0815.md");
    const panel = document.querySelector<HTMLElement>(".action-window-panel") as HTMLElement;
    expect(panel.querySelector(".action-window-title")?.textContent).toBe("Texte");
    expect(panel.querySelector(".action-window-detail")?.textContent).toBe("aujourd'hui, 08:15");
    const { EditorView } = await import("@codemirror/view");
    const view = EditorView.findFromDOM(panel.querySelector(".cm-editor") as HTMLElement);
    view?.dispatch({ changes: { from: view.state.doc.length, insert: " un" } });
    view?.dispatch({ changes: { from: view.state.doc.length, insert: " deux" } });
    view?.dispatch({ changes: { from: view.state.doc.length, insert: " trois" } });
    panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    t.saves[0]?.();
    await settle();
    t.saves[1]?.();
    await settle();
    await settle();
    expect(t.log).toEqual([
      "lire",
      "lire inbox/2026-12-10-0815.md",
      "changer inbox/2026-12-10-0815.md # Relu un",
      "changer inbox/2026-12-10-0815.md # Relu un deux trois",
      "lire",
    ]);
  });

  it("un enregistrement refusé est dit tant que la fenêtre est ouverte, pas après", async () => {
    const t = setup({ failing: "changer" });
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-10-0815.md");
    const panel = document.querySelector<HTMLElement>(".action-window-panel") as HTMLElement;
    const { EditorView } = await import("@codemirror/view");
    const view = EditorView.findFromDOM(panel.querySelector(".cm-editor") as HTMLElement);
    view?.dispatch({ changes: { from: 0, insert: "a" } });
    await settle();
    expect(t.errors).toEqual(["changer refusé"]);
  });

  it("« Supprimer » dans la fenêtre d'un texte : enregistre, met à la corbeille, « Annuler » le remet", async () => {
    const t = setup();
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-10-0815.md");
    const panel = document.querySelector<HTMLElement>(".action-window-panel") as HTMLElement;
    [...panel.querySelectorAll("button")].find((b) => b.textContent === "Supprimer")?.click();
    await settle();
    await settle();
    expect(t.log).toContain("supprimer inbox/2026-12-10-0815.md");
    expect(t.messages[0]?.text).toBe("« Idée : trier par couleur » mis à la corbeille");
    await t.messages[0]?.run?.();
    expect(t.log.slice(-2)).toEqual(["restaurer .trash/inbox/2026-12-10-0815.md", "lire"]);
  });

  it("un texte lu après la fermeture de l'écran ou une autre ouverture ne s'ouvre pas", async () => {
    const t = setup({ heldItem: true });
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-10-0815.md");
    t.inbox.noteOpened();
    t.items[0]?.(textItem());
    await settle();
    expect(document.querySelector(".action-window")).toBeNull();
  });

  it("une adresse web s'ouvre dans le navigateur", async () => {
    const t = setup();
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-10-0942.md");
    expect(t.log.at(-1)).toBe("navigateur https://www.inkandswitch.com/local-first/");
    const u = setup({ view: inboxOf({ weeks: [week(2026, 50, [webItem({ address: null })])] }) });
    await u.inbox.open();
    await openCard(u, "inbox/2026-12-10-0942.md");
    expect(u.log.at(-1)).toBe("navigateur ");
  });

  it("une image : en grand, nommée, avec « Supprimer » ; fermée par Échap ; un clic sur un autre élément la ferme", async () => {
    const t = setup();
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-08-1830.md");
    const view = document.querySelector<HTMLElement>(".inbox-full-view") as HTMLElement;
    expect(view.getAttribute("aria-label")).toBe("capture.png, en grand");
    expect(view.querySelector("img")?.getAttribute("src")).toBe(
      "asset:///lib/inbox/2026-12-08-1830.assets/capture.png",
    );
    expect(view.querySelector(".inbox-full-view-added")?.textContent?.replace(/\s/g, " ")).toBe(
      "mardi 8 déc., 18:30",
    );
    t.inbox.noteOpened();
    expect(view.isConnected).toBe(false);
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-08-1830.md");
    const again = document.querySelector<HTMLElement>(".inbox-full-view") as HTMLElement;
    again.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(again.isConnected).toBe(false);
    await openCard(t, "inbox/2026-12-08-1830.md");
    [...document.querySelectorAll<HTMLButtonElement>(".inbox-full-view button")]
      .find((b) => b.textContent === "Supprimer")
      ?.click();
    await settle();
    expect(t.log).toContain("supprimer inbox/2026-12-08-1830.md");
  });

  it("un PDF : en grand dans le lecteur de PDF, qui peut l'ouvrir dans l'application du Mac", async () => {
    const t = setup();
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-04-1210.md");
    const view = document.querySelector<HTMLElement>(".inbox-full-view") as HTMLElement;
    expect(view.querySelector(".pdf-reader")).not.toBeNull();
    await settle();
    expect(t.loads).toContain("asset:///lib/inbox/2026-12-04-1210.assets/facture.pdf");
    for (const button of view.querySelectorAll<HTMLButtonElement>(".pdf-reader button"))
      if (button.getAttribute("aria-label")?.includes("application")) button.click();
    expect(t.log).toContain("ouvrir inbox/2026-12-04-1210.md 2026-12-04-1210.assets/facture.pdf");
    view.querySelector<HTMLButtonElement>(".inbox-full-view-close")?.click();
    expect(view.isConnected).toBe(false);
  });

  it("un PDF dont le fichier est hors du dossier de sa note, une image sans fichier", async () => {
    const t = setup({
      view: inboxOf({
        weeks: [
          week(2026, 50, [
            pdfItem({ file: "ailleurs/plan.pdf", fileName: null }),
            imageItem({ file: null }),
          ]),
        ],
      }),
    });
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-04-1210.md");
    const view = document.querySelector<HTMLElement>(".inbox-full-view") as HTMLElement;
    expect(view.getAttribute("aria-label")).toBe("ailleurs/plan.pdf, en grand");
    for (const button of view.querySelectorAll<HTMLButtonElement>(".pdf-reader button"))
      if (button.getAttribute("aria-label")?.includes("application")) button.click();
    expect(t.log).toContain("ouvrir inbox/2026-12-04-1210.md ailleurs/plan.pdf");
    view.querySelector<HTMLButtonElement>(".inbox-full-view-close")?.click();
    await openCard(t, "inbox/2026-12-08-1830.md");
    expect(document.querySelector(".inbox-full-view")).toBeNull();
  });

  it("une image d'un texte se charge depuis le dossier de l'élément", async () => {
    const t = setup({ text: "Vue\n\n![vue](2026-12-10-0815.assets/vue.png)\n" });
    await t.inbox.open();
    await openCard(t, "inbox/2026-12-10-0815.md");
    await settle();
    const image = document.querySelector<HTMLImageElement>(".action-window-panel .cm-lp-image");
    expect(image?.getAttribute("src")).toBe("asset:///lib/inbox/2026-12-10-0815.assets/vue.png");
  });

  it("sans chargeur donné, la fenêtre charge le fichier ; un fichier introuvable est dit par le lecteur", async () => {
    for (const address of ["/package.json", "/introuvable.pdf"]) {
      const t = setup({ fetched: () => address });
      await t.inbox.open();
      await openCard(t, "inbox/2026-12-04-1210.md");
      await new Promise((resolve) => setTimeout(resolve, 300));
      const view = document.querySelector<HTMLElement>(".inbox-full-view") as HTMLElement;
      expect(view.querySelector(".pdf-reader"), address).not.toBeNull();
      expect(t.errors, address).toEqual([]);
      view.querySelector<HTMLButtonElement>(".inbox-full-view-close")?.click();
    }
  });
});
