import { afterEach, describe, expect, it } from "vitest";
import type { ReportingSettingsItem } from "../bridge";
import { DEFAULT_SETTINGS } from "../state/settings";
import { loadingReportingGroup, reportingGroup } from "./reporting-setting";
import { openSettings } from "./settings-view";
import { outOfTabOrder } from "../../test-support/contract";

const FOLDERS = ["Notes", "Notes/Perso", "agenda52"];
const DEFAULTS: ReportingSettingsItem = {
  folder: "agenda52",
  weekStart: "monday",
  activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
};

function show(group: HTMLElement) {
  const dialog = document.createElement("dialog");
  document.body.replaceChildren(dialog);
  openSettings(dialog, DEFAULT_SETTINGS, () => undefined, [group], {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  });
  return dialog;
}

function open(current: ReportingSettingsItem = DEFAULTS, folders: readonly string[] = FOLDERS) {
  const changes: ReportingSettingsItem[] = [];
  const dialog = show(reportingGroup(folders, current, (next) => changes.push(next)));
  const folder = dialog.querySelector<HTMLSelectElement>("select[name=reportingFolder]");
  const week = dialog.querySelector<HTMLSelectElement>("select[name=reportingWeekStart]");
  if (!folder || !week) throw new Error("champ introuvable");
  return { dialog, folder, week, changes };
}

const boxes = (dialog: HTMLElement) => [
  ...dialog.querySelectorAll<HTMLInputElement>(".reporting-days input[type=checkbox]"),
];
const labelOf = (box: HTMLInputElement) => box.labels?.[0]?.textContent;
const days = (dialog: HTMLElement) => boxes(dialog).map((box) => [labelOf(box), box.checked]);
const toggle = (box: HTMLInputElement) => {
  box.checked = !box.checked;
  box.dispatchEvent(new Event("change"));
};
const lockedText = (dialog: HTMLElement) => {
  const found = dialog.querySelector<HTMLElement>("#setting-reportingDays-locked");
  if (!found) throw new Error("raison introuvable");
  return found;
};
const boxNamed = (dialog: HTMLElement, name: string) => {
  const found = boxes(dialog).find((box) => labelOf(box) === name);
  if (!found) throw new Error(`case introuvable : ${name}`);
  return found;
};
const titleOf = (box: HTMLInputElement) => box.labels?.[0]?.title;

afterEach(() => document.body.replaceChildren());

describe("réglages du reporting", () => {
  it("chaque jour se coche au clavier : sa case est atteinte par Tab (fiche 0166)", () => {
    expect(outOfTabOrder(open().dialog)).toEqual([]);
  });

  it("ont leur partie « Reporting » dans l'onglet Écriture, avec le dossier, le premier jour et les jours actifs", () => {
    const { dialog, folder, week } = open();
    const legends = [...dialog.querySelectorAll("legend")].map((l) => l.textContent);
    expect(legends).toEqual(["Affichage", "Écriture", "Reporting", "Claude", "Codex"]);
    const label = (text: string) =>
      [...dialog.querySelectorAll("label")].find((l) => l.textContent === text);
    expect(label("Dossier des reportings")?.control).toBe(folder);
    expect(label("Premier jour de la semaine")?.control).toBe(week);
    expect(dialog.querySelector(".reporting-days")?.getAttribute("role")).toBe("group");
    expect(dialog.querySelector("#setting-reportingDays-title")?.textContent).toBe("Jours actifs");
    const help = document.getElementById(folder.getAttribute("aria-describedby") ?? "");
    expect(help?.textContent).toBe(
      "Créé au besoin, avec un sous-dossier par année. Le changer ne déplace aucun reporting existant.",
    );
  });

  it("proposent les dossiers en arborescence puis « Nouveau dossier… », sans « Aucun », et gardent agenda52 même absent", () => {
    const { folder } = open(DEFAULTS, ["Notes"]);
    expect([...folder.options].map((o) => [o.value, o.text])).toEqual([
      ["Notes", "Notes"],
      ["agenda52", "agenda52"],
      ["\0nouveau", "Nouveau dossier…"],
    ]);
    expect(folder.value).toBe("agenda52");
  });

  it("proposent les sept jours pour le premier jour de la semaine, le lundi par défaut", () => {
    const { week } = open();
    expect([...week.options].map((o) => [o.value, o.text])).toEqual([
      ["monday", "Lundi"],
      ["tuesday", "Mardi"],
      ["wednesday", "Mercredi"],
      ["thursday", "Jeudi"],
      ["friday", "Vendredi"],
      ["saturday", "Samedi"],
      ["sunday", "Dimanche"],
    ]);
    expect(week.value).toBe("monday");
  });

  it("montrent sept cases à partir du premier jour : lundi à vendredi cochés par défaut", () => {
    const { dialog } = open();
    expect(days(dialog)).toEqual([
      ["Lundi", true],
      ["Mardi", true],
      ["Mercredi", true],
      ["Jeudi", true],
      ["Vendredi", true],
      ["Samedi", false],
      ["Dimanche", false],
    ]);
    expect(boxes(dialog).every((box) => !box.disabled)).toBe(true);
    expect(lockedText(dialog).hidden).toBe(true);
  });

  it("changent le dossier choisi sans toucher au reste", () => {
    const { folder, changes } = open();
    folder.value = "Notes/Perso";
    folder.dispatchEvent(new Event("change"));
    expect(changes).toEqual([{ ...DEFAULTS, folder: "Notes/Perso" }]);
  });

  it("créent un nouveau dossier par « Nouveau dossier… » et le gardent", () => {
    const { dialog, folder, changes } = open();
    folder.value = "\0nouveau";
    folder.dispatchEvent(new Event("change"));
    const input = dialog.querySelector<HTMLInputElement>(".folder-new-input");
    if (!input) throw new Error("champ introuvable");
    input.value = " Perso/Suivi ";
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
    );
    expect(changes).toEqual([{ ...DEFAULTS, folder: "Perso/Suivi" }]);
    expect(folder.value).toBe("Perso/Suivi");
  });

  it("présentent les cases à partir du nouveau premier jour, en gardant les jours actifs", () => {
    const { dialog, week, changes } = open();
    week.value = "wednesday";
    week.dispatchEvent(new Event("change"));
    expect(changes).toEqual([{ ...DEFAULTS, weekStart: "wednesday" }]);
    expect(days(dialog)).toEqual([
      ["Mercredi", true],
      ["Jeudi", true],
      ["Vendredi", true],
      ["Samedi", false],
      ["Dimanche", false],
      ["Lundi", true],
      ["Mardi", true],
    ]);
  });

  it("changent un jour actif, les jours restant du lundi au dimanche dans le réglage", () => {
    const { dialog, changes } = open();
    toggle(boxes(dialog)[5] as HTMLInputElement);
    toggle(boxes(dialog)[1] as HTMLInputElement);
    expect(changes).toEqual([
      { ...DEFAULTS, activeDays: [...DEFAULTS.activeDays, "saturday"] },
      {
        ...DEFAULTS,
        activeDays: ["monday", "wednesday", "thursday", "friday", "saturday"],
      },
    ]);
    expect(days(dialog).filter(([, on]) => on)).toHaveLength(5);
  });

  it("grisent la dernière case cochée, avec sa raison, et la libèrent dès qu'une autre est cochée", () => {
    const { dialog, changes } = open({ ...DEFAULTS, activeDays: ["sunday"] });
    const sunday = boxNamed(dialog, "Dimanche");
    const monday = boxNamed(dialog, "Lundi");
    expect([sunday.checked, sunday.disabled, monday.disabled]).toEqual([true, true, false]);
    const reason = lockedText(dialog);
    expect(reason.hidden).toBe(false);
    expect(reason.textContent).toBe(
      "Au moins un jour reste actif : cette case ne peut pas être décochée.",
    );
    expect(sunday.getAttribute("aria-describedby")).toBe("setting-reportingDays-locked");
    expect(titleOf(sunday)).toBe(reason.textContent);
    toggle(monday);
    expect(changes).toEqual([{ ...DEFAULTS, activeDays: ["monday", "sunday"] }]);
    expect(boxes(dialog).every((box) => !box.disabled)).toBe(true);
    expect(lockedText(dialog).hidden).toBe(true);
    expect(titleOf(boxNamed(dialog, "Dimanche"))).toBe("");
  });

  it("grisent le dernier jour actif même quand un autre premier jour change la place des cases", () => {
    const { dialog, week } = open({ ...DEFAULTS, activeDays: ["monday"] });
    week.value = "sunday";
    week.dispatchEvent(new Event("change"));
    const monday = boxes(dialog).find((box) => labelOf(box) === "Lundi");
    expect(monday?.disabled).toBe(true);
    expect(labelOf(boxes(dialog)[0] as HTMLInputElement)).toBe("Dimanche");
  });
});

describe("réglages du reporting chargés à l'ouverture", () => {
  it("dessinent la partie aussitôt et la remplissent quand Rust a répondu", async () => {
    const changes: ReportingSettingsItem[] = [];
    let answer: (settings: ReportingSettingsItem) => void = () => undefined;
    const dialog = show(
      loadingReportingGroup(FOLDERS, new Promise((resolve) => (answer = resolve)), (next) =>
        changes.push(next),
      ),
    );
    expect([...dialog.querySelectorAll("legend")].map((l) => l.textContent)).toContain("Reporting");
    expect(dialog.querySelector("select[name=reportingFolder]")).toBeNull();
    answer({ ...DEFAULTS, weekStart: "sunday", activeDays: ["saturday", "sunday"] });
    await new Promise((resolve) => setTimeout(resolve));
    expect(dialog.querySelector<HTMLSelectElement>("select[name=reportingWeekStart]")?.value).toBe(
      "sunday",
    );
    expect(days(dialog).map(([name, on]) => `${String(name)}:${String(on)}`)).toEqual([
      "Dimanche:true",
      "Lundi:false",
      "Mardi:false",
      "Mercredi:false",
      "Jeudi:false",
      "Vendredi:false",
      "Samedi:true",
    ]);
    expect(dialog.querySelectorAll("fieldset > legend")).toHaveLength(
      dialog.querySelectorAll("legend").length,
    );
  });

  it("ne montre aucune ligne si Rust ne répond pas", async () => {
    const dialog = show(loadingReportingGroup(FOLDERS, Promise.reject(new Error("non")), () => {}));
    await new Promise((resolve) => setTimeout(resolve));
    expect(dialog.querySelector("select[name=reportingFolder]")).toBeNull();
    expect(dialog.querySelector(".reporting-days")).toBeNull();
  });
});
