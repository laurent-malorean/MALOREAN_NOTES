import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../state/settings";
import { openSettings } from "./settings-view";
import { loadingTemplatesFolderGroup } from "./templates-setting";

async function open(current: string | null) {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  const chosen: (string | null)[] = [];
  const group = loadingTemplatesFolderGroup(
    ["Modèles", "Travail/Gabarits"],
    Promise.resolve(current),
    (folder) => chosen.push(folder),
  );
  await Promise.resolve();
  openSettings(dialog, DEFAULT_SETTINGS, () => undefined, [group], {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  });
  const select = dialog.querySelector<HTMLSelectElement>("select[name=templatesFolder]");
  if (!select) throw new Error("champ introuvable");
  return { dialog, select, chosen };
}

afterEach(() => document.body.replaceChildren());

describe("réglage du dossier des modèles", () => {
  it("a sa partie, après les autres réglages, avant la croix pour fermer", async () => {
    const { dialog, select } = await open(null);
    const legends = [...dialog.querySelectorAll("legend")].map((l) => l.textContent);
    expect(legends).toEqual(["Affichage", "Écriture", "Modèles", "Claude", "Codex"]);
    expect(dialog.querySelector("form")?.lastElementChild?.className).toBe("settings-close");
    const label = [...dialog.querySelectorAll("label")].find(
      (l) => l.textContent === "Dossier des modèles",
    );
    expect(label?.control).toBe(select);
    expect(select.closest(".setting")).not.toBeNull();
    const help = document.getElementById(select.getAttribute("aria-describedby") ?? "");
    expect([help?.className, help?.textContent]).toEqual([
      "setting-help",
      "Chaque note de ce dossier est un modèle, pour « Nouvelle note depuis un modèle ».",
    ]);
  });

  it("propose aucun dossier, puis chaque dossier de l'espace de travail, et montre le choix en cours", async () => {
    const { select } = await open("Travail/Gabarits");
    expect([...select.options].map((o) => [o.value, o.text])).toEqual([
      ["", "Aucun"],
      ["Modèles", "Modèles"],
      ["Travail/Gabarits", "⎿ Gabarits"],
    ]);
    expect(select.value).toBe("Travail/Gabarits");
    expect((await open(null)).select.selectedOptions[0]?.text).toBe("Aucun");
  });

  it("ne propose pas « Nouveau dossier… » : un modèle se range dans un dossier qui existe", async () => {
    expect([...(await open(null)).select.options].map((o) => o.text)).not.toContain(
      "Nouveau dossier…",
    );
  });

  it("garde dans la liste le dossier choisi qui n'existe plus", async () => {
    const { select } = await open("Disparu/Gabarits");
    expect([...select.options].map((o) => o.value)).toEqual([
      "",
      "Modèles",
      "Travail/Gabarits",
      "Disparu/Gabarits",
    ]);
    expect(select.value).toBe("Disparu/Gabarits");
  });

  it("applique le dossier choisi, ou aucun", async () => {
    const { select, chosen } = await open(null);
    select.value = "Modèles";
    select.dispatchEvent(new Event("change"));
    select.value = "";
    select.dispatchEvent(new Event("change"));
    expect(chosen).toEqual(["Modèles", null]);
  });

  it("dessinée avant de connaître le choix, la partie se remplit ensuite avec le choix en cours", async () => {
    const chosen: (string | null)[] = [];
    const group = loadingTemplatesFolderGroup(
      ["Modèles", "Travail/Gabarits"],
      Promise.resolve("Modèles"),
      (folder) => chosen.push(folder),
    );
    expect(group.querySelector("legend")?.textContent).toBe("Modèles");
    expect(group.querySelector("select")).toBeNull();
    await Promise.resolve();
    const select = group.querySelector("select") as HTMLSelectElement;
    expect(select.value).toBe("Modèles");
    select.value = "Travail/Gabarits";
    select.dispatchEvent(new Event("change"));
    expect(chosen).toEqual(["Travail/Gabarits"]);
  });

  it("sans réponse, la partie reste sans ligne", async () => {
    const group = loadingTemplatesFolderGroup([], Promise.reject(new Error("non")), () => {});
    await Promise.resolve();
    await Promise.resolve();
    expect(group.querySelector("select")).toBeNull();
  });
});
