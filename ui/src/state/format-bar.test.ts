import { describe, expect, it } from "vitest";
import { DISPLAY_TOOLS, FORMAT_BAR, commandShortcut, formatButtonName } from "./format-bar";

describe("barre de mise en forme", () => {
  it("range ses boutons en deux groupes, dans l'ordre validé", () => {
    expect(FORMAT_BAR.map((group) => group.map((button) => button.command))).toEqual([
      [
        "bold",
        "italic",
        "insert-link",
        "heading-1",
        "heading-2",
        "heading-3",
        "bullet-list",
        "numbered-list",
        "voice-input",
        "insert-date",
      ],
      ["copy-markdown", "copy-note"],
    ]);
  });

  it("donne une icône à chaque bouton, jamais la même deux fois", () => {
    const icons = FORMAT_BAR.flat().map((button) => button.icon);
    expect(icons).toEqual([
      "bold",
      "italic",
      "link",
      "heading-1",
      "heading-2",
      "heading-3",
      "bullet-list",
      "numbered-list",
      "microphone",
      "date",
      "markdown",
      "copy",
    ]);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it("nomme chaque bouton comme sa commande", () => {
    expect(formatButtonName("bold")).toBe("Gras");
    expect(formatButtonName("copy-note")).toBe("Copier en texte mis en forme");
  });

  it("donne pour la bulle d'aide le raccourci de la commande, en symboles du Mac", () => {
    expect(commandShortcut("bold")).toBe("⌘B");
    expect(commandShortcut("insert-date")).toBe("⇧⌘D");
  });

  it("sans raccourci, la bulle d'aide n'a rien à dire de plus que le nom", () => {
    expect(commandShortcut("open-link")).toBeNull();
  });
});

describe("bloc d'outils d'affichage", () => {
  it("range les quatre boutons de la bande du haut, sans les panneaux latéraux ni le plan et la machine à écrire (raccourci, palette et menu seulement) : Focus, plein écran, Claude, Codex", () => {
    expect(DISPLAY_TOOLS.map((tool) => [tool.key, tool.label])).toEqual([
      ["focus", "Focus"],
      ["full-screen", "Plein écran"],
      ["claude", "Claude"],
      ["codex", "Codex"],
    ]);
  });

  it("lance les mêmes commandes qu'avant, avec leurs raccourcis", () => {
    expect(DISPLAY_TOOLS.map((tool) => tool.command)).toEqual([
      "toggle-focus",
      "toggle-full-screen",
      "toggle-claude-column",
      "toggle-codex-column",
    ]);
  });

  it("donne à chaque bouton sa propre icône, absente des autres boutons de la barre", () => {
    const icons = DISPLAY_TOOLS.map((tool) => tool.icon);
    expect(icons).toEqual(["focus", "full-screen", "claude", "codex"]);
    const used = [...FORMAT_BAR.flat().map((button) => button.icon), ...icons];
    expect(new Set(used).size).toBe(used.length);
  });

  it("la bulle d'aide d'un bouton d'affichage a le raccourci de sa commande", () => {
    expect(commandShortcut("toggle-focus")).toBe("⇧⌘F");
    expect(commandShortcut("toggle-full-screen")).toBe("⌃⌘F");
    expect(commandShortcut("toggle-claude-column")).toBe("⌃⌘L");
    expect(commandShortcut("toggle-codex-column")).toBe("⌃⌘X");
  });
});
