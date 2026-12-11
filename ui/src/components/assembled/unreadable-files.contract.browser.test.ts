// Contrat de l'encadré des fichiers illisibles (fiche 0164, `doc/developpement/design-system.md` § 4.2) : lu comme une
// remarque, son titre puis un lien par fichier, chacun atteint par Tab et ouvert par Entrée ou un clic, focus clavier
// à l'anneau commun ; rien quand aucun fichier n'est illisible ; un chemin long passe à la ligne.
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "../../theme.css";
import "../../style.css";
import { origin, spokenName, tabbable } from "../../../test-support/contract";
import { unreadableFiles } from "./unreadable-files";

function mount(paths: readonly string[] = ["inbox/a.md", "inbox/b.md"]) {
  const opened: string[] = [];
  const box = unreadableFiles({
    title: `${paths.length} fichiers illisibles`,
    files: paths.map((path) => ({ path, text: `${path} : raison` })),
    open: (path) => opened.push(path),
    className: "ecran",
  });
  if (box !== null) document.body.append(box);
  const links = [...(box?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
  return { box, opened, links };
}

afterEach(() => document.body.replaceChildren());

describe("contrat de l'encadré des fichiers illisibles", () => {
  it("une remarque : le titre, puis un lien par fichier, avec sa ligne", () => {
    const { box, links } = mount();
    expect(box?.getAttribute("role")).toBe("note");
    expect(box?.classList.contains("ecran")).toBe(true);
    expect(box?.querySelector(".unreadable-files-title")?.textContent).toBe(
      "2 fichiers illisibles",
    );
    expect(links.map(spokenName)).toEqual(["inbox/a.md : raison", "inbox/b.md : raison"]);
    expect(links.every((link) => link.classList.contains("link"))).toBe(true);
  });

  it("rien quand aucun fichier n'est illisible", () => {
    expect(mount([]).box).toBeNull();
  });

  it("chaque fichier atteint par Tab, ouvert par Entrée ou un clic", async () => {
    origin();
    const { box, opened, links } = mount();
    expect(tabbable(box as HTMLElement)).toEqual(links);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(links[0]);
    await userEvent.keyboard("{Enter}");
    links[1]?.click();
    expect(opened).toEqual(["inbox/a.md", "inbox/b.md"]);
  });

  it("le focus clavier se voit : l'anneau commun autour du lien", async () => {
    origin();
    const { links } = mount();
    await userEvent.keyboard("{Tab}");
    expect(getComputedStyle(links[0] as HTMLElement).outlineStyle).toBe("solid");
  });

  it("le cadre et le titre prennent la couleur d'avertissement ; un chemin long passe à la ligne", () => {
    const { box, links } = mount([`inbox/${"a".repeat(300)}.md`]);
    const element = box as HTMLElement;
    element.style.width = "200px";
    const title = element.querySelector(".unreadable-files-title") as HTMLElement;
    expect(getComputedStyle(element).borderTopColor).toBe(getComputedStyle(title).color);
    expect((links[0] as HTMLElement).scrollWidth).toBeLessThanOrEqual(
      (links[0] as HTMLElement).clientWidth,
    );
  });
});
