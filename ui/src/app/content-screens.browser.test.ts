// Les écrans de la zone de contenu : l'IN/OUT et l'Inbox reçoivent la même fenêtre, chacun avec son entrée.
import { describe, expect, it } from "vitest";
import { recordedScreen, workspaceScreen } from "../../test-support/app-fixture";
import { createLayout } from "../screens/layout";
import { columnsStarted } from "../state/columns";
import { createContentScreens } from "./content-screens";

describe("les écrans de la zone de contenu", () => {
  it("l'IN/OUT et l'Inbox sont posés sur les entrées de la fenêtre", async () => {
    const root = document.createElement("div");
    document.body.replaceChildren(root);
    const layout = createLayout(root);
    const { screen } = recordedScreen(workspaceScreen());
    const log: string[] = [];
    const screens = createContentScreens({
      backend: {
        inboxSettings: async () => (log.push("Inbox"), { active: false }),
        inOutSettings: async () => (log.push("IN/OUT"), { active: false }),
      } as never,
      screen,
      settings: { openCategory: (name) => log.push(`réglages ${name}`) },
      columns: { current: () => columnsStarted },
      layout,
      storage: localStorage,
      workspacePath: () => "/lib",
      ...{ open: () => undefined, show: () => undefined, error: () => undefined },
      run: (action) => void action,
    });
    await screens.inbox.open();
    await screens.inOut.open();
    expect(log).toEqual(["Inbox", "réglages Inbox", "IN/OUT", "réglages IN/OUT"]);
  });
});
