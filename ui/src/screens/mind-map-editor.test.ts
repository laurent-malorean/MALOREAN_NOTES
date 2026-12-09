import { describe, expect, it, vi } from "vitest";
import type { MindMapEditItem, MindMapGestureItem, MindMapItem } from "../bridge";
import { type EditorDeps, type EditorHost, MapEditor, REFUSED_GESTURE } from "./mind-map-editor";

const map = (title: string): MindMapItem => ({
  roots: [{ title, color: null, detail: [], children: [] }],
  places: [{ x: 0, y: 0 }],
});
const refused = { key: REFUSED_GESTURE, params: { detail: "nœud disparu" } };
const gesture: MindMapGestureItem = { kind: "delete", node: "0" };
const instead: MindMapGestureItem = { kind: "addRoot", title: "X", detail: "" };

function setup(overrides: Partial<EditorDeps> = {}) {
  const reloaded: MindMapItem[] = [];
  const refreshed: MindMapItem[] = [];
  const errors: unknown[] = [];
  const saved: MindMapItem[] = [];
  const deps: EditorDeps = {
    edit: async () => ({ map: map("après"), node: "0" }),
    save: async (m) => void saved.push(m),
    read: async () => map("fichier"),
    error: (e) => void errors.push(e),
    ...overrides,
  };
  const host: EditorHost = {
    reloaded: (m) => void reloaded.push(m),
    refreshed: (m) => void refreshed.push(m),
  };
  return { editor: new MapEditor(deps, host), reloaded, refreshed, errors, saved };
}

describe("l'éditeur de la carte mentale", () => {
  it("rend ce que Rust répond au geste", async () => {
    const { editor, errors, reloaded } = setup();
    expect(await editor.play(gesture)).toEqual({ map: map("après"), node: "0" });
    expect([errors, reloaded]).toEqual([[], []]);
  });

  it("un geste refusé est remplacé par l'autre geste s'il y en a un", async () => {
    const played: MindMapGestureItem[] = [];
    const { editor, reloaded } = setup({
      edit: async (g): Promise<MindMapEditItem> => {
        played.push(g);
        if (g === gesture) throw refused;
        return { map: map("racine"), node: "1" };
      },
    });
    expect(await editor.play(gesture, instead)).toEqual({ map: map("racine"), node: "1" });
    expect(played).toEqual([gesture, instead]);
    expect(reloaded).toEqual([]);
  });

  it("un geste refusé, sans autre geste, fait recharger la carte du fichier", async () => {
    const { editor, reloaded, errors } = setup({
      edit: async () => {
        throw refused;
      },
    });
    expect(await editor.play(gesture)).toBeNull();
    expect(reloaded).toEqual([map("fichier")]);
    expect(errors).toEqual([]);
  });

  it("l'autre geste refusé à son tour fait recharger la carte, sans en chercher un troisième", async () => {
    const { editor, reloaded } = setup({
      edit: async () => {
        throw refused;
      },
    });
    expect(await editor.play(gesture, instead)).toBeNull();
    expect(reloaded).toHaveLength(1);
  });

  it("une autre erreur est montrée, sans recharger", async () => {
    const failure = new Error("disque plein");
    const { editor, reloaded, errors } = setup({
      edit: async () => {
        throw failure;
      },
    });
    expect(await editor.play(gesture)).toBeNull();
    expect([errors, reloaded]).toEqual([[failure], []]);
  });

  it("une carte du fichier qu'on ne peut pas relire après un refus est une erreur montrée", async () => {
    const failure = new Error("illisible");
    const { editor, reloaded, errors } = setup({
      edit: async () => {
        throw refused;
      },
      read: async () => {
        throw failure;
      },
    });
    expect(await editor.play(gesture)).toBeNull();
    expect([errors, reloaded]).toEqual([[failure], []]);
  });

  it("annuler remplace le fichier tel qu'il était à la dernière lecture ou au dernier geste", async () => {
    const { editor, saved, reloaded } = setup({ read: async () => map("après") });
    await editor.play(gesture);
    await editor.replace(map("avant"));
    expect([saved, reloaded]).toEqual([[map("avant")], []]);
    await editor.replace(map("encore avant"));
    expect(reloaded).toHaveLength(1);
    expect(saved).toHaveLength(1);
  });

  it("annuler après un changement venu d'ailleurs recharge le fichier sans l'écraser", async () => {
    const { editor, saved, reloaded } = setup();
    editor.reset(map("lu"));
    await editor.replace(map("avant"));
    expect(saved).toEqual([]);
    expect(reloaded).toEqual([map("fichier")]);
  });

  it("annuler sans pouvoir relire le fichier montre l'erreur de lecture et n'enregistre rien", async () => {
    const unreadable = new Error("illisible");
    const { editor, saved, errors, reloaded } = setup({
      read: async () => {
        throw unreadable;
      },
    });
    await editor.replace(map("avant"));
    expect(saved).toEqual([]);
    expect(errors).toEqual([unreadable]);
    expect(reloaded).toEqual([]);
  });

  it("une erreur d'enregistrement en annulant est montrée", async () => {
    const failure = new Error("disque plein");
    const { editor, errors } = setup({
      save: async () => {
        throw failure;
      },
    });
    editor.reset(map("fichier"));
    await editor.replace(map("avant"));
    expect(errors).toEqual([failure]);
  });

  it("joue les tâches l'une après l'autre, puis relit le fichier", async () => {
    const { editor, refreshed } = setup();
    const order: string[] = [];
    editor.run(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      order.push("première");
    });
    editor.run(async () => void order.push("seconde"));
    expect(editor.busy()).toBe(true);
    await vi.waitFor(() => expect(refreshed).toEqual([map("fichier")]));
    expect(order).toEqual(["première", "seconde"]);
    expect(editor.busy()).toBe(false);
  });

  it("une tâche qui échoue est montrée et ne bloque pas les suivantes", async () => {
    const failure = new Error("boum");
    const { editor, errors, refreshed } = setup();
    const order: string[] = [];
    editor.run(async () => {
      throw failure;
    });
    editor.run(async () => void order.push("suivante"));
    await vi.waitFor(() => expect(refreshed).toHaveLength(1));
    expect([errors, order]).toEqual([[failure], ["suivante"]]);
  });

  it("un fichier qu'on ne peut pas relire à la fin est une erreur montrée", async () => {
    const failure = new Error("illisible");
    const { editor, errors } = setup({
      read: async () => {
        throw failure;
      },
    });
    editor.run(async () => {});
    await vi.waitFor(() => expect(errors).toEqual([failure]));
  });
});
