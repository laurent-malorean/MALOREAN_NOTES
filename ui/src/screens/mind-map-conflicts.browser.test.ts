import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  click,
  find,
  input,
  key,
  mount,
  node,
  sample,
  titles,
} from "../../test-support/mind-map-fixture";
import { closeContextMenu } from "../components/assembled/context-menu";

beforeEach(() => closeContextMenu());
afterEach(() => closeContextMenu());

describe("carte mentale : le fichier a changé ailleurs pendant un changement", () => {
  const changeElsewhere = (m: Awaited<ReturnType<typeof mount>>) => {
    const other = structuredClone(m.disk.map);
    other.roots.push(node("Ajouté ailleurs"));
    other.places.push({ x: 0, y: 600 });
    m.disk.map = other;
  };

  it("joue le geste sur la nouvelle version du fichier, sans rien perdre", async () => {
    const m = await mount();
    changeElsewhere(m);
    click(find("Grands comptes"));
    key(m.view.element, "Delete");
    await vi.waitFor(() => expect(m.edits).toHaveLength(1));
    await vi.waitFor(() => expect(titles()).toContain("Ajouté ailleurs"));
    expect(m.view.map().roots.map((r) => r.title)).toEqual([
      "Clients",
      "Calendrier",
      "Ajouté ailleurs",
    ]);
    expect(m.view.map().roots[0]?.children.map((c) => c.title)).toEqual(["Artisans"]);
    expect(m.notices).toEqual([]);
  });

  it("un geste dont le nœud a disparu est refusé : la carte du fichier est rechargée, et on le dit", async () => {
    const m = await mount();
    const other = structuredClone(m.disk.map);
    other.roots.pop();
    other.places.pop();
    m.disk.map = other;
    click(find("Calendrier"));
    key(m.view.element, "F2");
    await vi.waitFor(() => expect(input()).not.toBeNull());
    input().value = "Agenda";
    key(input(), "Enter");
    await vi.waitFor(() => expect(m.notices).toEqual(["La carte est rechargée."]));
    expect(m.edits).toEqual([]);
    await vi.waitFor(() => expect(titles()).not.toContain("Agenda"));
    expect(titles()).not.toContain("Calendrier");
  });

  it("un ajout dont le parent a disparu devient un nœud racine", async () => {
    const m = await mount();
    const other = structuredClone(m.disk.map);
    other.roots[0] = node("Clients");
    m.disk.map = other;
    click(find("Artisans"));
    key(m.view.element, "Tab");
    await vi.waitFor(() => expect(input()).not.toBeNull());
    input().value = "Neuf";
    key(input(), "Enter");
    await vi.waitFor(() => expect(m.edits).toHaveLength(1));
    expect(m.edits[0]).toEqual({ kind: "addRoot", title: "Neuf", detail: "" });
    await vi.waitFor(() =>
      expect(m.view.map().roots.map((r) => r.title)).toEqual(["Clients", "Calendrier", "Neuf"]),
    );
    expect(m.view.selected()).toEqual([2]);
    expect(m.notices).toEqual([]);
  });

  it("annuler après un changement venu d'ailleurs n'est pas refait : la carte est rechargée", async () => {
    const m = await mount();
    click(find("Grands comptes"));
    key(m.view.element, "Delete");
    await vi.waitFor(() => expect(m.view.map().roots[0]?.children).toHaveLength(1));
    changeElsewhere(m);
    key(m.view.element, "z", { metaKey: true });
    await vi.waitFor(() => expect(m.notices).toEqual(["La carte est rechargée."]));
    expect(m.saved).toEqual([]);
  });

  it("une carte lue pendant un geste n'est pas montrée : le fichier est relu à la fin, puis une carte venue d'ailleurs l'est", async () => {
    const m = await mount();
    click(find("Grands comptes"));
    key(m.view.element, "Delete");
    m.view.setMap({ ...sample(), roots: [node("Étranger")], places: [{ x: 0, y: 0 }] });
    await vi.waitFor(() => expect(m.edits).toHaveLength(1));
    await vi.waitFor(() =>
      expect(m.view.map().roots.map((r) => r.title)).toEqual(["Clients", "Calendrier"]),
    );
    expect(titles()).not.toContain("Étranger");
    const other = structuredClone(m.disk.map);
    other.roots.push(node("Plus tard"));
    other.places.push({ x: 0, y: 700 });
    m.disk.map = other;
    m.view.setMap(structuredClone(other));
    await vi.waitFor(() => expect(titles()).toContain("Plus tard"));
  });

  it("les gestes se jouent l'un après l'autre, chacun sur la carte que le précédent a rendue", async () => {
    const m = await mount();
    click(find("Grands comptes"));
    key(m.view.element, "Delete");
    click(find("Calendrier"));
    key(m.view.element, "Delete");
    await vi.waitFor(() => expect(m.edits).toHaveLength(2));
    await vi.waitFor(() => expect(m.view.map().roots.map((r) => r.title)).toEqual(["Clients"]));
    expect(m.view.map().roots[0]?.children.map((c) => c.title)).toEqual(["Artisans"]);
  });
});
