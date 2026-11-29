import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, describe, expect, it } from "vitest";
import * as bridge from "./index";

afterEach(() => clearMocks());

describe("pont vers Rust : les gestes de la carte mentale (fiche 0124)", () => {
  it("joue un geste avec les noms d'arguments de Rust et rend la carte et le nœud touché", async () => {
    const calls: { command: string; args: unknown }[] = [];
    const answer = { map: { roots: [], places: [] }, node: "0" };
    mockIPC((command, args) => {
      calls.push({ command, args });
      return answer;
    });
    const gesture = { kind: "delete", node: "0" } as const;
    expect(await bridge.editMindMap("carte.md", gesture)).toEqual(answer);
    expect(calls).toEqual([{ command: "edit_mind_map", args: { path: "carte.md", gesture } }]);
  });
});
