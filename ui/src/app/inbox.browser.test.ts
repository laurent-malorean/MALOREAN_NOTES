// L'Inbox de l'application (spécification `doc/specs/inbox.md`) : l'entrée ouvre l'écran ou les réglages, le compteur suit
// chaque ajout, suppression et restauration, l'écran se ferme quand une note s'ouvre ; écrire, coller et glisser passent
// par Rust, puis l'écran relit ; une réponse arrivée après un autre choix, une fermeture ou un changement d'espace de
// travail est ignorée.
import { describe, expect, it } from "vitest";
import { settle } from "../../test-support/app-fixture";
import { inboxApp as setup, pasteEvent } from "../../test-support/inbox-app-fixture";
import { inboxOf } from "../../test-support/inbox-fixture";
import { noteOpened } from "../state/columns";
import { welcome, workspaceOpened } from "../state/screen";
import "../theme.css";
import "../style.css";

describe("l'Inbox : l'entrée et le compteur", () => {
  it("activée : l'écran se pose sur la zone de contenu, l'entrée est marquée, le curseur dans le champ", async () => {
    const t = setup();
    await t.inbox.open();
    expect(t.log).toEqual(["lire"]);
    expect(t.shown()?.hidden).toBe(false);
    expect(t.shown()?.getAttribute("aria-label")).toBe("Inbox");
    expect(t.entry.getAttribute("aria-current")).toBe("page");
    expect(t.entry.classList.contains("selected")).toBe(true);
    expect(t.area.classList.contains("content-screen-shown")).toBe(true);
    expect(document.activeElement).toBe(t.field());
    expect(t.count.textContent).toBe("5");
    expect(t.count.hidden).toBe(false);
    expect(t.entry.getAttribute("aria-label")).toBe("Inbox, 5 éléments");
  });

  it("pas activée : les réglages s'ouvrent sur la catégorie « Inbox », sans écran", async () => {
    const t = setup({ active: false });
    await t.inbox.open();
    expect(t.log).toEqual(["réglages Inbox"]);
    expect(t.shown()).toBeNull();
  });

  it("sans espace de travail, rien ne s'ouvre et le compteur est caché", async () => {
    const t = setup();
    t.screen.show(welcome);
    await t.inbox.open();
    await t.inbox.refreshCount();
    expect(t.log).toEqual([]);
    expect(t.count.hidden).toBe(true);
    expect(t.entry.getAttribute("aria-label")).toBe("Inbox");
    expect(t.inbox.settingsGroups()).toEqual([]);
  });

  it("le compteur se relit quand l'espace de travail change, pas à chaque note ; caché si pas activée", async () => {
    const t = setup();
    t.inbox.follow(t.columns.now);
    await settle();
    t.inbox.follow(noteOpened(t.columns.now, "Autre.md"));
    await settle();
    expect(t.log).toEqual(["compter"]);
    expect(t.count.textContent).toBe("5");
    const off = setup({ active: false });
    await off.inbox.refreshCount();
    expect(off.count.hidden).toBe(true);
  });

  it("une réponse du compteur dépassée ou d'un autre espace de travail est ignorée", async () => {
    const t = setup({ heldCount: true });
    const first = t.inbox.refreshCount();
    const second = t.inbox.refreshCount();
    t.counts[1]?.(2);
    t.counts[0]?.(9);
    await Promise.all([first, second]);
    expect(t.count.textContent).toBe("2");
    const third = t.inbox.refreshCount();
    t.screen.show(workspaceOpened({ name: "Autre", path: "/autre" }, [], []));
    t.counts[2]?.(7);
    await third;
    expect(t.count.textContent).toBe("2");
  });

  it("une réponse de l'ouverture arrivée après une note ouverte ou un autre espace est ignorée", async () => {
    const t = setup({ held: true });
    const opening = t.inbox.open();
    await settle();
    t.inbox.noteOpened();
    t.pending[0]?.(inboxOf());
    await opening;
    expect(t.shown()).toBeNull();
    const u = setup({ held: true });
    const again = u.inbox.open();
    await settle();
    u.screen.show(workspaceOpened({ name: "Autre", path: "/autre" }, [], []));
    u.pending[0]?.(inboxOf());
    await again;
    expect(u.shown()).toBeNull();
    expect(u.entry.getAttribute("aria-current")).toBeNull();
  });

  it("des réglages lus après un autre espace de travail sont ignorés", async () => {
    const t = setup();
    const opening = t.inbox.open();
    t.screen.show(workspaceOpened({ name: "Autre", path: "/autre" }, [], []));
    await opening;
    expect(t.log).toEqual([]);
  });
});

describe("l'Inbox : une entrée sans compteur", () => {
  it("le nom de l'entrée dit tout de même le nombre d'éléments", async () => {
    const t = setup({ uncounted: true });
    await t.inbox.open();
    expect(t.entry.getAttribute("aria-label")).toBe("Inbox, 5 éléments");
  });
});

describe("l'Inbox : ce qui ferme l'écran", () => {
  it("une autre note montrée ferme l'écran ; les mêmes colonnes le laissent", async () => {
    const t = setup();
    await t.inbox.open();
    t.inbox.follow(t.columns.now);
    expect(t.shown()?.hidden).toBe(false);
    t.inbox.follow(noteOpened(t.columns.now, "Autre.md"));
    expect(t.shown()?.hidden).toBe(true);
    expect(t.area.classList.contains("content-screen-shown")).toBe(false);
  });

  it("un clic sur l'IN/OUT, Favoris ou un dossier ferme l'écran ; sur l'Inbox, non", async () => {
    for (const selector of ["[data-in-out]", "[data-favorites]", ".folders-list"]) {
      const t = setup();
      await t.inbox.open();
      t.entry.click();
      expect(t.shown()?.hidden).toBe(false);
      t.folders.querySelector<HTMLElement>(selector)?.click();
      expect(t.shown()?.hidden, selector).toBe(true);
    }
  });

  it("la note demandée ferme l'écran", async () => {
    const t = setup();
    await t.inbox.open();
    t.inbox.noteOpened();
    expect(t.shown()?.hidden).toBe(true);
    expect(t.entry.classList.contains("selected")).toBe(false);
  });

  it("l'espace de travail changé pendant une relecture ferme l'écran", async () => {
    const t = setup({ held: true });
    const opening = t.inbox.open();
    await settle();
    t.pending[0]?.(inboxOf());
    await opening;
    const field = t.field();
    field.value = "Rappeler Paul";
    field.dispatchEvent(new Event("input"));
    (t.shown()?.querySelector(".inbox-write-add") as HTMLButtonElement).click();
    await settle();
    t.screen.show(workspaceOpened({ name: "Autre", path: "/autre" }, [], []));
    t.pending[1]?.(inboxOf());
    await settle();
    expect(t.shown()?.hidden).toBe(true);
  });
});

describe("l'Inbox : les réglages", () => {
  it("activer relit le compteur ; désactiver ferme l'écran et cache le compteur ; un refus revient", async () => {
    const t = setup({ active: false });
    const [group] = t.inbox.settingsGroups();
    document.body.append(group as HTMLElement);
    await settle();
    const box = group?.querySelector<HTMLInputElement>("#setting-inboxActive") as HTMLInputElement;
    box.click();
    await settle();
    await settle();
    expect(t.log).toEqual(["régler true", "compter"]);
    expect(t.count.textContent).toBe("5");
    await t.inbox.open();
    box.click();
    await settle();
    await settle();
    expect(t.shown()?.hidden).toBe(true);
    expect(t.count.hidden).toBe(true);
    const refused = setup({ failing: "régler" });
    const [other] = refused.inbox.settingsGroups();
    document.body.append(other as HTMLElement);
    await settle();
    const refusedBox = other?.querySelector<HTMLInputElement>("#setting-inboxActive");
    refusedBox?.click();
    await settle();
    expect(refusedBox?.checked).toBe(true);
  });
});

describe("l'Inbox : ajouter", () => {
  it("écrire ajoute un texte, relit l'écran et vide le champ ; refusé, l'erreur est dite", async () => {
    const t = setup();
    await t.inbox.open();
    const field = t.field();
    field.value = "Rappeler Paul";
    field.dispatchEvent(new Event("input"));
    (t.shown()?.querySelector(".inbox-write-add") as HTMLButtonElement).click();
    await settle();
    await settle();
    expect(t.log).toEqual(["lire", "ajouter écrit Rappeler Paul", "lire"]);
    expect(field.value).toBe("");
    const refused = setup({ failing: "ajouter" });
    await refused.inbox.open();
    refused.field().value = "Rappeler";
    refused.field().dispatchEvent(new Event("input"));
    (refused.shown()?.querySelector(".inbox-write-add") as HTMLButtonElement).click();
    await settle();
    expect(refused.errors).toEqual(["ajouter refusé"]);
    expect(refused.field().value).toBe("Rappeler");
  });

  it("coller sans champ qui a le focus : WebKit est autorisé, le texte est ajouté comme collé", async () => {
    const t = setup();
    await t.inbox.open();
    (document.activeElement as HTMLElement).blur();
    const before = new Event("beforepaste", { cancelable: true });
    document.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(true);
    const event = pasteEvent("https://exemple.org");
    document.body.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    await settle();
    expect(t.log).toContain("ajouter collé https://exemple.org");
  });

  it("coller ailleurs (un champ hors de l'écran, l'écran fermé) ne prend rien", async () => {
    const t = setup();
    const outside = document.createElement("input");
    document.body.append(outside);
    outside.focus();
    const before = new Event("beforepaste", { cancelable: true });
    document.dispatchEvent(before);
    expect(before.defaultPrevented).toBe(false);
    document.body.dispatchEvent(pasteEvent("mot"));
    await t.inbox.open();
    outside.focus();
    const event = pasteEvent("mot");
    outside.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    t.field().focus();
    const inField = pasteEvent("mot");
    t.field().dispatchEvent(inField);
    expect(inField.defaultPrevented).toBe(false);
    expect(t.log.filter((line) => line.startsWith("ajouter"))).toEqual([]);
  });

  it("des fichiers : chacun ajouté ; un refusé nommé dans une notification orange, les autres comptés", async () => {
    const t = setup();
    await t.inbox.open();
    const files = [
      new File(["a"], "image.png", { type: "image/png" }),
      new File(["b"], "presentation.key"),
      new File(["c"], "plan.pdf", { type: "application/pdf" }),
    ];
    const event = pasteEvent("", files);
    t.field().dispatchEvent(event);
    await settle();
    await settle();
    expect(t.log).toEqual([
      "lire",
      'fichier {"kind":"pasted","mediaType":"image/png"}',
      'fichier {"kind":"dropped","fileName":"plan.pdf"}',
      "lire",
    ]);
    expect(t.messages).toEqual([
      {
        text: "« presentation.key » refusé. Les 2 autres fichiers sont ajoutés.",
        kind: "warning",
        run: undefined,
      },
    ]);
  });

  it("un seul fichier refusé : la notification le nomme seul, rien n'est relu", async () => {
    const t = setup();
    await t.inbox.open();
    const data = new DataTransfer();
    data.items.add(new File(["b"], "presentation.key"));
    t.shown()?.dispatchEvent(
      new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }),
    );
    await settle();
    expect(t.log).toEqual(["lire"]);
    expect(t.messages.map((m) => m.text)).toEqual(["« presentation.key » refusé."]);
    data.items.clear();
    data.items.add(new File(["a"], "vue.png"));
    data.items.add(new File(["b"], "presentation.key"));
    t.shown()?.dispatchEvent(
      new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }),
    );
    await settle();
    await settle();
    expect(t.messages.at(-1)?.text).toBe(
      "« presentation.key » refusé. L'autre fichier est ajouté.",
    );
  });
});

describe("l'Inbox : supprimer", () => {
  it("« Supprimer » d'une carte : corbeille sans confirmation, bandeau « Annuler » qui remet l'élément", async () => {
    const t = setup();
    await t.inbox.open();
    t.card("inbox/2026-12-04-1210.md")
      .querySelector<HTMLButtonElement>(".inbox-item-remove")
      ?.click();
    await settle();
    await settle();
    expect(t.log).toEqual(["lire", "supprimer inbox/2026-12-04-1210.md", "lire"]);
    expect(t.messages).toHaveLength(1);
    expect(t.messages[0]?.text).toBe("« facture.pdf » mis à la corbeille");
    expect(t.messages[0]?.kind).toBe("success");
    await t.messages[0]?.run?.();
    expect(t.log.slice(-2)).toEqual(["restaurer .trash/inbox/2026-12-04-1210.md", "lire"]);
  });

  it("supprimé après la fermeture de l'écran : pas de bandeau, le compteur se relit", async () => {
    const t = setup();
    await t.inbox.open();
    const button = t
      .card("inbox/2026-12-04-1210.md")
      .querySelector<HTMLButtonElement>(".inbox-item-remove");
    button?.click();
    t.inbox.noteOpened();
    await settle();
    await settle();
    expect(t.messages).toEqual([]);
    expect(t.log.at(-1)).toBe("compter");
  });

  it("un élément illisible s'ouvre comme une note", async () => {
    const t = setup({ view: inboxOf({ unreadable: [{ path: "inbox/x.md", reason: "kind" }] }) });
    await t.inbox.open();
    t.shown()?.querySelector<HTMLButtonElement>(".unreadable-files-file")?.click();
    expect(t.log.at(-1)).toBe("ouvrir inbox/x.md");
  });
});
