import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../i18n";
import { shortcutText } from "./shortcut-text";

afterEach(() => setLanguage("fr"));

describe("le raccourci lu à l'écran", () => {
  it("garde Maj en français", () => {
    expect(shortcutText("Cmd+Maj+N")).toBe("Cmd+Maj+N");
  });

  it("dit Shift en anglais, sans toucher aux autres touches", () => {
    setLanguage("en");
    expect(shortcutText("Cmd+Maj+N")).toBe("Cmd+Shift+N");
    expect(shortcutText("Ctrl+Alt+Cmd+Maj+E")).toBe("Ctrl+Alt+Cmd+Shift+E");
    expect(shortcutText("Cmd+,")).toBe("Cmd+,");
    expect(shortcutText("F5")).toBe("F5");
  });

  it("ne change pas une touche qui contient Maj sans l'être", () => {
    setLanguage("en");
    expect(shortcutText("Cmd+Majuscule")).toBe("Cmd+Majuscule");
  });
});
