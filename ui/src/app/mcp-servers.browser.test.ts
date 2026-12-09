import { beforeEach, describe, expect, it } from "vitest";
import { detailText } from "../bridge/error-message";
import { settle } from "../../test-support/app-fixture";
import type { McpServerItem, McpServersItem } from "../bridge";
import { CATEGORY_SHOWN } from "../state/settings-categories";
import { createMcpServers, type McpServersDeps } from "./mcp-servers";
import "../theme.css";
import "../style.css";

const server = (name: string, changes: Partial<McpServerItem> = {}): McpServerItem => ({
  name: `claude.ai ${name}`,
  displayName: name,
  connector: true,
  state: "connected",
  allowed: false,
  ...changes,
});

/** Une lecture qui échoue avec `reason`. */
const failure = (reason: unknown) => ({ reason });

function setup(
  listings: (McpServersItem | ReturnType<typeof failure>)[],
  failing: Record<string, unknown> = {},
  codexListings: McpServersItem[] = [],
) {
  const calls: string[] = [];
  const errors: unknown[] = [];
  const pending: (() => void)[] = [];
  const deps: McpServersDeps = {
    backend: {
      listMcpServers: () => {
        calls.push("liste");
        const next = listings.shift() as McpServersItem | ReturnType<typeof failure>;
        return new Promise((resolve, reject) => {
          const settleIt = () => ("reason" in next ? reject(next.reason) : resolve(next));
          if (hold.on) pending.push(settleIt);
          else settleIt();
        });
      },
      allowMcpServer: async (name) => {
        calls.push(`cocher ${name}`);
        if (failing.allow) throw failing.allow;
        return null;
      },
      disallowMcpServer: async (name) => {
        calls.push(`décocher ${name}`);
        if (failing.disallow) throw failing.disallow;
        return null;
      },
      listCodexMcpServers: async () => {
        calls.push("liste de Codex");
        return codexListings.shift() as McpServersItem;
      },
      allowCodexMcpServer: async (name) => (calls.push(`cocher pour Codex ${name}`), null),
      disallowCodexMcpServer: async (name) => (calls.push(`décocher pour Codex ${name}`), null),
    },
    error: (error) => errors.push(error),
  };
  const hold = { on: false };
  const [element, codex] = createMcpServers(deps).settingsGroups() as [HTMLElement, HTMLElement];
  document.body.replaceChildren(element);
  const show = () => element.dispatchEvent(new Event(CATEGORY_SHOWN));
  const boxes = () => [...element.querySelectorAll<HTMLInputElement>("input")];
  const status = () => element.querySelector<HTMLElement>(".mcp-status") as HTMLElement;
  const refresh = () =>
    [...element.querySelectorAll("button")].find(
      (button) => button.textContent === "Actualiser",
    ) as HTMLButtonElement;
  return { calls, errors, pending, hold, element, codex, show, boxes, status, refresh };
}

let listed: McpServersItem;
beforeEach(() => {
  listed = {
    kind: "listed",
    servers: [server("Figma", { state: "toConnect" }), server("Noota"), server("Slack")],
  };
});

describe("serveurs MCP : la rubrique des réglages", () => {
  it("ne lit rien avant que l'onglet soit montré, puis lit la liste une seule fois", async () => {
    const t = setup([listed]);
    await settle();
    expect(t.calls).toEqual([]);
    expect(t.status().textContent).toBe("Lecture des serveurs de Claude Code…");
    t.show();
    t.show();
    await settle();
    expect(t.calls).toEqual(["liste"]);
    expect(t.boxes()).toHaveLength(3);
  });

  it("dit « Lecture des serveurs de Claude Code… » pendant la lecture, puis montre la liste", async () => {
    const t = setup([listed]);
    t.hold.on = true;
    t.show();
    await settle();
    expect(t.status().textContent).toBe("Lecture des serveurs de Claude Code…");
    expect(t.refresh().disabled).toBe(true);
    t.pending.shift()?.();
    await settle();
    expect(t.boxes().map((box) => box.checked)).toEqual([false, false, false]);
    expect(t.refresh().disabled).toBe(false);
  });

  it("montre la phrase du moteur quand Claude Code est absent ou pas connecté", async () => {
    const t = setup([{ kind: "unavailable", text: detailText("Claude Code n'est pas connecté.") }]);
    t.show();
    await settle();
    expect(t.status().textContent).toBe("Claude Code n'est pas connecté.");
    expect(t.boxes()).toEqual([]);
  });

  it("dit l'erreur du moteur quand la lecture échoue, et « Actualiser » relit", async () => {
    const t = setup([failure(new Error("lecture impossible")), listed]);
    t.show();
    await settle();
    expect(t.status().textContent).toBe("lecture impossible");
    t.refresh().click();
    await settle();
    expect(t.boxes()).toHaveLength(3);
    expect(t.calls).toEqual(["liste", "liste"]);
  });

  it("dit une erreur qui n'est qu'un texte telle quelle", async () => {
    const t = setup([failure("lecture refusée")]);
    t.show();
    await settle();
    expect(t.status().textContent).toBe("lecture refusée");
  });

  it("dit le message d'une erreur du moteur telle qu'il la donne", async () => {
    const t = setup([failure({ message: "préférences illisibles" })]);
    t.show();
    await settle();
    expect(t.status().textContent).toBe("préférences illisibles");
  });

  it("coche un serveur aussitôt, sans relire la liste", async () => {
    const t = setup([listed]);
    t.show();
    await settle();
    // Les serveurs connectés viennent d'abord : Noota, Slack, puis Figma « À connecter ».
    (t.boxes()[0] as HTMLInputElement).click();
    await settle();
    expect(t.calls).toEqual(["liste", "cocher claude.ai Noota"]);
    expect(t.boxes().map((box) => box.checked)).toEqual([true, false, false]);
    expect(t.errors).toEqual([]);
  });

  it("décoche un serveur coché", async () => {
    listed = { kind: "listed", servers: [server("Noota", { allowed: true })] };
    const t = setup([listed]);
    t.show();
    await settle();
    (t.boxes()[0] as HTMLInputElement).click();
    await settle();
    expect(t.calls).toEqual(["liste", "décocher claude.ai Noota"]);
    expect(t.boxes()[0]?.checked).toBe(false);
  });

  it("fait disparaître un serveur introuvable décoché", async () => {
    listed = {
      kind: "listed",
      servers: [server("Notion", { state: "notFound", allowed: true }), server("Noota")],
    };
    const t = setup([listed]);
    t.show();
    await settle();
    // Noota (connecté) vient avant Notion (introuvable).
    (t.boxes()[1] as HTMLInputElement).click();
    await settle();
    expect(t.element.querySelectorAll("li")).toHaveLength(1);
    expect(t.element.querySelector("label")?.textContent).toBe("Noota");
  });

  it("remet la case comme elle était et montre l'erreur quand le moteur refuse", async () => {
    const error = { message: "préférences impossibles à écrire" };
    const t = setup([listed], { allow: error });
    t.show();
    await settle();
    (t.boxes()[0] as HTMLInputElement).click();
    await settle();
    expect(t.boxes().map((box) => box.checked)).toEqual([false, false, false]);
    expect(t.errors).toEqual([error]);
  });

  it("ne coche rien tant que la liste n'est pas lue", async () => {
    const t = setup([listed]);
    await settle();
    expect(t.boxes()).toEqual([]);
    expect(t.calls).toEqual([]);
  });
});

describe("serveurs MCP : la rubrique de Codex", () => {
  const drive: McpServerItem = {
    name: "ChatGPT Google Drive",
    displayName: "Google Drive",
    connector: true,
    state: "connected",
    allowed: false,
  };
  const linear: McpServerItem = {
    name: "linear",
    displayName: "linear",
    connector: false,
    state: "toConnect",
    allowed: false,
  };

  it("va dans la catégorie « Codex », lit la liste de Codex à son ouverture et coche pour Codex seulement", async () => {
    const t = setup([], {}, [{ kind: "listed", servers: [drive, linear] }]);
    document.body.replaceChildren(t.codex);
    expect(t.codex.dataset["settingsCategory"]).toBe("Codex");
    expect(t.element.dataset["settingsCategory"]).toBe("Claude");
    expect(t.codex.querySelector(".mcp-status")?.textContent).toBe(
      "Lecture des serveurs de Codex…",
    );
    expect(t.codex.querySelector(".mcp-intro")?.textContent).toBe(
      "Les services que Codex peut utiliser dans la colonne Codex, en plus des outils de l'application. Seuls les serveurs cochés lui sont ouverts.",
    );
    t.codex.dispatchEvent(new Event(CATEGORY_SHOWN));
    await settle();
    expect(t.calls).toEqual(["liste de Codex"]);
    const boxes = [...t.codex.querySelectorAll<HTMLInputElement>("input")];
    expect(boxes.map((box) => box.id.replace(/\d+$/, ""))).toEqual([
      "codex-mcp-server-",
      "codex-mcp-server-",
    ]);
    expect(t.element.querySelector("[id^='codex-']")).toBeNull();
    expect(boxes[0]?.title).toContain("Codex pourra se servir");
    const hints = [...t.codex.querySelectorAll(".mcp-hint")].map((hint) => hint.textContent);
    expect(hints).toEqual([
      "Connectez-les dans le Terminal : tapez codex mcp login suivi du nom du serveur, puis cliquez sur « Actualiser ».",
    ]);
    expect(t.codex.querySelector(".mcp-hint code")?.textContent).toBe("codex mcp login");
    const first = () => t.codex.querySelector<HTMLInputElement>("input") as HTMLInputElement;
    first().click();
    await settle();
    expect(first().checked).toBe(true);
    first().click();
    await settle();
    expect(t.calls).toEqual([
      "liste de Codex",
      "cocher pour Codex ChatGPT Google Drive",
      "décocher pour Codex ChatGPT Google Drive",
    ]);
  });

  it("dit en une phrase quoi faire pour les connecteurs du compte ChatGPT « À connecter », et quand Codex n'a aucun serveur", async () => {
    const t = setup([], {}, [
      { kind: "listed", servers: [{ ...drive, state: "toConnect" }] },
      { kind: "listed", servers: [] },
    ]);
    t.codex.dispatchEvent(new Event(CATEGORY_SHOWN));
    await settle();
    expect(t.codex.querySelector(".mcp-hint")?.textContent).toBe(
      "Connectez-les dans les réglages des applications de ChatGPT, puis cliquez sur « Actualiser ».",
    );
    (
      [...t.codex.querySelectorAll("button")].find(
        (button) => button.textContent === "Actualiser",
      ) as HTMLButtonElement
    ).click();
    await settle();
    expect(t.codex.querySelector(".mcp-status")?.textContent).toBe(
      "Codex ne connaît aucun serveur MCP extérieur.",
    );
  });
});
