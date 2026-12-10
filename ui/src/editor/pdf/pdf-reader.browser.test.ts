import { afterEach, describe, expect, it, vi } from "vitest";
import { readerPdf } from "../../../test-support/pdf-fixture";
import { percentText } from "../../i18n/dates";
import "../../theme.css";
import { PdfFailed, type PageRender, type PdfDocument, type PdfFailure } from "./pdf-engine";
import { createPdfReader, type PdfReader, type PdfReaderOptions } from "./pdf-reader";

const readers: PdfReader[] = [];

afterEach(() => {
  for (const reader of readers.splice(0)) reader.destroy();
  document.body.replaceChildren();
});

/** Un lecteur posé dans une zone de 700 pixels de large, comme la colonne d'une note. */
function mount(options: Partial<PdfReaderOptions> = {}, width = 700) {
  const host = document.createElement("div");
  host.style.cssText = `width:${width}px`;
  document.body.replaceChildren(host);
  const opened: string[] = [];
  const reader = createPdfReader({
    name: "lecteur.pdf",
    load: readerPdf,
    open: () => opened.push("ouvert"),
    ...options,
  });
  readers.push(reader);
  host.append(reader.element);
  const find = <T extends Element>(selector: string) => {
    const found = reader.element.querySelector<T>(selector);
    if (found === null) throw new Error(`introuvable : ${selector}`);
    return found;
  };
  return {
    reader,
    opened,
    find,
    area: () => find<HTMLElement>(".pdf-reader-pages"),
    input: () => find<HTMLInputElement>(".pdf-reader-page-input"),
    zoomList: () => find<HTMLSelectElement>(".pdf-reader-zoom"),
    button: (name: string) => find<HTMLButtonElement>(`button[aria-label="${name}"]`),
    pages: () => [...reader.element.querySelectorAll<HTMLElement>(".pdf-reader-page")],
    canvasOf: (page: number) =>
      reader.element.querySelector<HTMLCanvasElement>(`[data-page="${page}"] canvas`),
  };
}

/**
 * Attendre ce que fait le vrai moteur de PDF (pdf.js : son module, son travailleur, le dessin d'une page) : sous un Mac
 * chargé, son premier chargement prend plusieurs secondes, bien plus que la seconde d'attente par défaut de `vi.waitFor`
 * (un fichier illisible y échouait, doc/developpement/code.md, « Temps de la CI »). Les faux moteurs, eux, gardent
 * l'attente par défaut.
 */
const byEngine = (assertion: () => void) => vi.waitFor(assertion, { timeout: 20_000 });

const ready = (m: ReturnType<typeof mount>) => byEngine(() => expect(m.canvasOf(1)).not.toBeNull());

const key = (target: Element, init: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

describe("le lecteur de PDF", () => {
  it("montre la page 1 nette, « 1 sur 3 », et la barre d'outils", async () => {
    const m = mount();
    expect(m.reader.element.textContent).toContain("Chargement du PDF");
    await ready(m);
    expect(m.input().value).toBe("1");
    expect(m.find(".pdf-reader-page-total").textContent).toBe("sur 3");
    expect(m.pages()).toHaveLength(3);
    const canvas = m.canvasOf(1) as HTMLCanvasElement;
    // Net : un pixel d'écran pour chaque pixel que l'écran affiche (2 sur un Retina).
    const shown = canvas.getBoundingClientRect().width;
    expect(canvas.width).toBeGreaterThanOrEqual(Math.floor(shown * window.devicePixelRatio) - 1);
    expect(m.button("Page précédente").disabled).toBe(true);
    expect(m.button("Page suivante").disabled).toBe(false);
    expect(m.reader.element.getAttribute("aria-label")).toBe("Lecteur de PDF : lecteur.pdf");
  });

  it("chaque bouton-icône a son nom d'aide, et son raccourci quand il en a un", async () => {
    const m = mount();
    await ready(m);
    const helps = [...m.reader.element.querySelectorAll<HTMLButtonElement>("button")].map(
      (button) => [button.title, button.dataset["shortcut"] ?? null],
    );
    expect(helps).toEqual([
      ["Page précédente", "←"],
      ["Page suivante", "→"],
      ["Zoom arrière", "⌘−"],
      ["Zoom avant", "⌘+"],
      ["Ouvrir dans l'application par défaut", null],
    ]);
  });

  it("passe à la page suivante et à la précédente, et grise les boutons aux extrémités", async () => {
    const m = mount();
    await ready(m);
    m.button("Page suivante").click();
    expect(m.input().value).toBe("2");
    expect(m.area().scrollTop).toBeGreaterThan(400);
    expect(m.button("Page précédente").disabled).toBe(false);
    m.button("Page suivante").click();
    expect(m.input().value).toBe("3");
    expect(m.button("Page suivante").disabled).toBe(true);
    m.button("Page précédente").click();
    expect(m.input().value).toBe("2");
  });

  it("la page 3, la dernière, reste la page montrée même quand elle ne peut pas être en haut", async () => {
    const m = mount();
    await ready(m);
    m.button("Page suivante").click();
    m.button("Page suivante").click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(m.input().value).toBe("3");
  });

  it("dessine la page qui apparaît quand on y va", async () => {
    const m = mount();
    await ready(m);
    m.button("Page suivante").click();
    await byEngine(() => expect(m.canvasOf(2)).not.toBeNull());
  });

  it("va à la page tapée, bornée entre 1 et le nombre de pages", async () => {
    const m = mount();
    await ready(m);
    const input = m.input();
    input.value = "3";
    key(input, { key: "Enter" });
    expect(input.value).toBe("3");
    input.value = "99";
    key(input, { key: "Enter" });
    expect(input.value).toBe("3");
    input.value = "0";
    key(input, { key: "Enter" });
    expect(input.value).toBe("1");
    expect(m.area().scrollTop).toBe(0);
  });

  it("un numéro qui n'en est pas un, ou Échap, rend le numéro de la page montrée", async () => {
    const m = mount();
    await ready(m);
    const input = m.input();
    input.value = "abc";
    key(input, { key: "Enter" });
    expect(input.value).toBe("1");
    input.value = "2";
    const escape = key(input, { key: "Escape" });
    expect(input.value).toBe("1");
    expect(escape.defaultPrevented).toBe(true);
    input.value = "3";
    input.dispatchEvent(new FocusEvent("blur"));
    expect(input.value).toBe("1");
  });

  it("suit le défilement : le numéro est celui de la page la plus visible", async () => {
    const m = mount();
    await ready(m);
    const second = m.pages()[1] as HTMLElement;
    m.area().scrollTop = second.offsetTop - 10;
    await vi.waitFor(() => expect(m.input().value).toBe("2"));
    m.area().scrollTop = 0;
    await vi.waitFor(() => expect(m.input().value).toBe("1"));
  });

  it("le zoom automatique ajuste la page à la largeur sans dépasser 125 %", async () => {
    const m = mount();
    await ready(m);
    expect(m.zoomList().value).toBe("auto");
    expect(m.pages()[0]?.style.width).toBe("500px");
    expect(m.pages()[0]?.style.height).toBe("667px");
  });

  it("« Largeur de la page » remplit la largeur, et suit la largeur du lecteur", async () => {
    const m = mount();
    await ready(m);
    m.zoomList().value = "width";
    m.zoomList().dispatchEvent(new Event("change"));
    const wide = parseInt(m.pages()[0]?.style.width ?? "0", 10);
    expect(wide).toBeGreaterThan(600);
    expect(wide).toBeLessThanOrEqual(700);
    (m.reader.element.parentElement as HTMLElement).style.width = "500px";
    await vi.waitFor(() =>
      expect(parseInt(m.pages()[0]?.style.width ?? "0", 10)).toBeLessThan(500),
    );
  });

  it("zoome par la liste, par − et + (de 50 % à 200 %), et regrise les boutons aux bornes", async () => {
    const m = mount();
    await ready(m);
    const list = m.zoomList();
    expect([...list.options].map((option) => option.textContent)).toEqual([
      "Zoom automatique",
      "Largeur de la page",
      ...[0.5, 0.75, 1, 1.25, 1.5, 2].map(percentText),
    ]);
    expect(percentText(0.5)).toMatch(/^50\s%$/);
    list.value = "0.5";
    list.dispatchEvent(new Event("change"));
    expect(m.pages()[0]?.style.width).toBe("200px");
    expect(m.button("Zoom arrière").disabled).toBe(true);
    m.button("Zoom avant").click();
    expect(list.value).toBe("0.75");
    expect(m.pages()[0]?.style.width).toBe("300px");
    expect(m.button("Zoom arrière").disabled).toBe(false);
    for (let n = 0; n < 5; n++) m.button("Zoom avant").click();
    expect(list.value).toBe("2");
    expect(m.pages()[0]?.style.width).toBe("800px");
    expect(m.button("Zoom avant").disabled).toBe(true);
    m.button("Zoom arrière").click();
    expect(list.value).toBe("1.5");
  });

  it("redessine la page nette au nouveau zoom", async () => {
    const m = mount();
    await ready(m);
    const before = (m.canvasOf(1) as HTMLCanvasElement).width;
    m.button("Zoom avant").click();
    await byEngine(() => expect((m.canvasOf(1) as HTMLCanvasElement).width).not.toBe(before));
    expect(m.reader.element.querySelectorAll('[data-page="1"] canvas')).toHaveLength(1);
  });

  it("⌘+ ⌘− ⌘0 zooment, pris avant la barre des menus", async () => {
    const m = mount();
    await ready(m);
    const area = m.area();
    const plus = key(area, { key: "+", metaKey: true });
    expect(plus.defaultPrevented).toBe(true);
    expect(m.zoomList().value).toBe("1.5");
    key(area, { key: "=", metaKey: true });
    expect(m.zoomList().value).toBe("2");
    key(area, { key: "-", metaKey: true });
    key(area, { code: "NumpadSubtract", key: "Subtract", metaKey: true });
    expect(m.zoomList().value).toBe("1.25");
    key(area, { code: "NumpadAdd", key: "Add", metaKey: true });
    expect(m.zoomList().value).toBe("1.5");
    const reset = key(area, { code: "Digit0", key: "à", metaKey: true });
    expect(reset.defaultPrevented).toBe(true);
    expect(m.zoomList().value).toBe("auto");
    key(area, { code: "Numpad0", key: "0", metaKey: true });
    expect(m.zoomList().value).toBe("auto");
  });

  it("laisse passer les autres ⌘ et les touches avec Contrôle ou Option", async () => {
    const m = mount();
    await ready(m);
    const area = m.area();
    expect(key(area, { key: "b", metaKey: true }).defaultPrevented).toBe(false);
    expect(key(area, { key: "ArrowRight", ctrlKey: true }).defaultPrevented).toBe(false);
    expect(key(area, { key: "ArrowRight", altKey: true }).defaultPrevented).toBe(false);
    expect(key(area, { key: "+", metaKey: true, altKey: true }).defaultPrevented).toBe(false);
    expect(m.input().value).toBe("1");
  });

  it("les flèches gauche et droite, Page précédente et suivante, Début et Fin changent de page", async () => {
    const m = mount();
    await ready(m);
    const area = m.area();
    expect(key(area, { key: "ArrowRight" }).defaultPrevented).toBe(true);
    expect(m.input().value).toBe("2");
    key(area, { key: "PageDown" });
    expect(m.input().value).toBe("3");
    key(area, { key: "ArrowLeft" });
    expect(m.input().value).toBe("2");
    key(area, { key: "PageUp" });
    expect(m.input().value).toBe("1");
    key(area, { key: "End" });
    expect(m.input().value).toBe("3");
    key(area, { key: "Home" });
    expect(m.input().value).toBe("1");
    // Haut et bas font défiler la zone, sans que le lecteur les prenne.
    expect(key(area, { key: "ArrowDown" }).defaultPrevented).toBe(false);
  });

  it("les flèches ne changent pas de page quand on tape le numéro ou qu'on choisit le zoom", async () => {
    const m = mount();
    await ready(m);
    expect(key(m.input(), { key: "ArrowRight" }).defaultPrevented).toBe(false);
    expect(key(m.zoomList(), { key: "ArrowLeft" }).defaultPrevented).toBe(false);
    expect(m.input().value).toBe("1");
  });

  it("« Ouvrir dans l'application par défaut » ouvre le PDF par le Mac", async () => {
    const m = mount();
    await ready(m);
    m.button("Ouvrir dans l'application par défaut").click();
    expect(m.opened).toEqual(["ouvert"]);
  });

  // Le moteur dit pourquoi un PDF ne s'ouvre pas (pdf-engine.browser.test.ts, avec le vrai pdf.js et les vrais fichiers) ;
  // ici, le lecteur reçoit ce verdict tout de suite : charger pdf.js et son processus de travail à froid prend plus
  // d'une seconde sur une machine chargée, et ce temps n'est pas ce que ces tests vérifient.
  it("un PDF protégé par un mot de passe : un message clair, les commandes de lecture grisées, l'ouverture possible", async () => {
    const m = mount({ engine: failingEngine("password") });
    await vi.waitFor(() => expect(m.reader.element.querySelector("[role=alert]")).not.toBeNull());
    expect(m.reader.element.textContent).toContain("protégé par un mot de passe");
    expect(m.area().hidden).toBe(true);
    expect(m.button("Page suivante").disabled).toBe(true);
    expect(m.button("Zoom avant").disabled).toBe(true);
    expect(m.input().disabled).toBe(true);
    expect(m.zoomList().disabled).toBe(true);
    m.button("Ouvrir dans l'application par défaut").click();
    expect(m.opened).toEqual(["ouvert"]);
  });

  it("un fichier illisible : un message clair", async () => {
    const m = mount({ engine: failingEngine("unreadable") });
    await vi.waitFor(() => expect(m.reader.element.textContent).toContain("illisible"));
  });

  it("un fichier introuvable : un message clair", async () => {
    const m = mount({ load: () => Promise.reject(new Error("404")) });
    await vi.waitFor(() => expect(m.reader.element.textContent).toContain("introuvable"));
  });

  it("un moteur qui échoue sans le dire : le PDF est dit illisible", async () => {
    const m = mount({ engine: () => Promise.reject(new Error("panne")) });
    await vi.waitFor(() => expect(m.reader.element.textContent).toContain("illisible"));
  });
});

/** Un moteur qui refuse le PDF pour cette raison, comme le vrai le fait (pdf-engine.browser.test.ts). */
const failingEngine = (reason: PdfFailure) => () => Promise.reject(new PdfFailed(reason));

/** Un faux moteur : `count` pages de 400 × 500, des dessins comptés, rien de dessiné. */
function fakeEngine(count: number) {
  const log = { rendered: [] as number[], cancelled: 0, destroyed: 0 };
  const document: PdfDocument = {
    pages: Array.from({ length: count }, () => ({ width: 400, height: 500 })),
    render: (page): PageRender => {
      log.rendered.push(page);
      let cancel = () => {};
      const done = new Promise<boolean>((resolve) => {
        cancel = () => {
          log.cancelled++;
          resolve(false);
        };
        setTimeout(() => resolve(true), 0);
      });
      return { done, cancel };
    },
    destroy: () => void log.destroyed++,
  };
  return { log, engine: () => Promise.resolve(document) };
}

describe("le lecteur de PDF, pages à dessiner", () => {
  it("ne dessine que les pages proches de la zone visible, et libère celles qui s'éloignent", async () => {
    const { log, engine } = fakeEngine(40);
    const m = mount({ engine });
    await vi.waitFor(() => expect(m.canvasOf(1)).not.toBeNull());
    expect(log.rendered.length).toBeLessThan(10);
    expect(m.canvasOf(40)).toBeNull();
    m.button("Page suivante").click();
    m.input().value = "40";
    key(m.input(), { key: "Enter" });
    await vi.waitFor(() => expect(m.canvasOf(40)).not.toBeNull());
    await vi.waitFor(() => expect(m.canvasOf(1)).toBeNull());
    expect(m.reader.element.querySelectorAll("canvas").length).toBeLessThan(10);
  });

  it("libère le PDF quand le lecteur disparaît", async () => {
    const { log, engine } = fakeEngine(3);
    const m = mount({ engine });
    await vi.waitFor(() => expect(m.canvasOf(1)).not.toBeNull());
    m.reader.destroy();
    expect(log.destroyed).toBe(1);
  });

  it("un lecteur détruit avant la fin du chargement libère le PDF dès qu'il arrive", async () => {
    const { log, engine } = fakeEngine(3);
    const m = mount({ engine });
    m.reader.destroy();
    await vi.waitFor(() => expect(log.destroyed).toBe(1));
    expect(m.reader.element.querySelectorAll("canvas")).toHaveLength(0);
  });

  it("un lecteur détruit avant que le PDF soit refusé n'affiche rien de plus", async () => {
    const m = mount({ engine: () => Promise.reject(new Error("panne")) });
    m.reader.destroy();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(m.reader.element.textContent).toContain("Chargement");
  });

  it("une page qui ne se dessine pas reste blanche, les autres se lisent", async () => {
    const { engine } = fakeEngine(3);
    const broken = async () => {
      const document = await engine();
      return {
        ...document,
        render: (page: number, ...rest: [HTMLCanvasElement, number, number]) =>
          page === 1
            ? { done: Promise.reject(new Error("page cassée")), cancel: () => {} }
            : document.render(page, ...rest),
      };
    };
    const m = mount({ engine: broken });
    await vi.waitFor(() => expect(m.canvasOf(2)).not.toBeNull());
    expect(m.canvasOf(1)).toBeNull();
  });
});
