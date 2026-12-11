// Réglages de l'Inbox (spécification `doc/specs/inbox.md` § 4) : la case « Activer l'Inbox », son explication, et le
// dossier `inbox/` montré mais pas modifiable ; Rust décide de ce qu'il garde, l'écran revient en arrière sur un refus.
import { describe, expect, it } from "vitest";
import { settle } from "../../test-support/app-fixture";
import type { InboxSettingsItem } from "../bridge";
import { INBOX_FOLDER, loadingInboxGroup } from "./inbox-setting";
import "../theme.css";
import "../style.css";

async function mount(
  accept: (next: InboxSettingsItem) => boolean = () => true,
  current: Promise<InboxSettingsItem> = Promise.resolve({ active: false }),
) {
  const asked: InboxSettingsItem[] = [];
  const group = loadingInboxGroup(current, async (next) => {
    asked.push(next);
    return accept(next);
  });
  document.body.replaceChildren(group);
  await settle();
  const box = group.querySelector<HTMLInputElement>("#setting-inboxActive") as HTMLInputElement;
  return { group, asked, box };
}

describe("réglages : la catégorie « Inbox »", () => {
  it("s'intitule Inbox : la case désactivée, son explication, le dossier non modifiable", async () => {
    const m = await mount();
    expect(m.group.querySelector("legend")?.textContent).toBe("Inbox");
    expect(m.box.checked).toBe(false);
    expect(m.box.tabIndex).toBe(0);
    expect(m.group.querySelector('label[for="setting-inboxActive"]')?.textContent).toBe(
      "Activer l'Inbox",
    );
    expect(document.getElementById("setting-inboxActive-help")?.textContent).toContain(
      "Désactiver l'Inbox ne supprime aucun élément.",
    );
    expect(m.box.getAttribute("aria-describedby")).toBe("setting-inboxActive-help");
    const folder = m.group.querySelector("output") as HTMLOutputElement;
    expect(folder.textContent).toBe("inbox/");
    expect(INBOX_FOLDER).toBe("inbox/");
    expect(m.group.querySelector("input:not([type=checkbox])")).toBeNull();
    expect(folder.getAttribute("aria-labelledby")).toBe("setting-inboxFolder-name");
    expect(folder.getAttribute("aria-describedby")).toBe("setting-inboxFolder-help");
    expect(document.getElementById("setting-inboxFolder-help")?.textContent).toBe(
      "à la racine de l'espace de travail, non modifiable",
    );
  });

  it("une Inbox activée montre la case cochée", async () => {
    const m = await mount(undefined, Promise.resolve({ active: true }));
    expect(m.box.checked).toBe(true);
  });

  it("cocher la case active l'Inbox, la décocher la désactive ; un refus la remet", async () => {
    const m = await mount();
    m.box.click();
    await settle();
    m.box.click();
    await settle();
    expect(m.asked).toEqual([{ active: true }, { active: false }]);
    expect(m.box.checked).toBe(false);
    const refused = await mount(() => false);
    refused.box.click();
    await settle();
    expect(refused.box.checked).toBe(false);
  });

  it("des réglages illisibles : la partie reste vide", async () => {
    const m = await mount(undefined, Promise.reject(new Error("illisible")));
    expect(m.group.querySelectorAll(".setting")).toHaveLength(0);
  });
});
