// Lecteur de PDF (fiche 0145, spécification doc/specs/lecteur-de-pdf.md) : un PDF lu dans la note, page par page, avec sa
// barre d'outils (page précédente et suivante, « 1 sur 2 », zoom, ouverture par le Mac). Il dessine les pages visibles
// seulement, à la résolution de l'écran. Il ne connaît ni l'éditeur ni Tauri : il reçoit de quoi lire le fichier et l'ouvrir.
import { percentText } from "../../i18n/dates";
import { t } from "../../i18n";
import { appIcon } from "../../components/base/app-icons";
import { canvasIcon } from "../../components/base/canvas-icons";
import { setHelp } from "../../components/base/tooltip";
import {
  openPdf,
  type PageRender,
  type PdfDocument,
  type PdfFailure,
  PdfFailed,
} from "./pdf-engine";
import {
  effectiveZoom,
  pixelRatio,
  shownPage,
  steppedZoom,
  typedPage,
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_STEPS,
  type ZoomChoice,
} from "./pdf-zoom";
import "./pdf-reader.css";

export interface PdfReaderOptions {
  /** Le nom du fichier, pour le lecteur d'écran. */
  readonly name: string;
  /** Les octets du PDF ; rejette si le fichier est introuvable. */
  readonly load: () => Promise<Uint8Array>;
  /** Ouvre le PDF avec l'application par défaut du Mac. */
  readonly open: () => void;
  /** Ouvre le PDF (par défaut, pdf.js) : les tests y mettent un faux moteur. */
  readonly engine?: (bytes: Uint8Array) => Promise<PdfDocument>;
}

export interface PdfReader {
  readonly element: HTMLElement;
  /** Libère le PDF : à appeler quand le lecteur quitte l'écran. */
  destroy(): void;
}

/** Ce que dit le lecteur d'un PDF qu'il ne peut pas afficher. */
function failureText(reason: PdfFailure): string {
  switch (reason) {
    case "missing":
      return t("editeur-pdf-introuvable");
    case "password":
      return t("editeur-pdf-mot-de-passe");
    case "unreadable":
      return t("editeur-pdf-illisible");
  }
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  created.className = className;
  return created;
}

/** Un bouton-icône : son nom d'aide (et son raccourci) dit ce qu'il fait. */
function iconButton(
  icon: SVGElement,
  name: string,
  shortcut: string | undefined,
  run: () => void,
): HTMLButtonElement {
  const button = element("button", "pdf-reader-button");
  button.type = "button";
  button.setAttribute("aria-label", name);
  setHelp(button, name, shortcut);
  button.append(icon);
  button.addEventListener("click", run);
  return button;
}

const zoomValue = (choice: ZoomChoice) => String(choice);

class Reader implements PdfReader {
  readonly element = element("div", "pdf-reader");
  private readonly previous: HTMLButtonElement;
  private readonly next: HTMLButtonElement;
  private readonly pageInput = element("input", "pdf-reader-page-input");
  private readonly pageTotal = element("span", "pdf-reader-page-total");
  private readonly zoomOut: HTMLButtonElement;
  private readonly zoomIn: HTMLButtonElement;
  private readonly zoomList = element("select", "pdf-reader-zoom");
  private readonly area = element("div", "pdf-reader-pages");
  private readonly message = element("p", "pdf-reader-message");
  private readonly places: HTMLElement[] = [];
  private readonly canvases = new Map<number, { canvas: HTMLCanvasElement; zoom: number }>();
  private readonly renders = new Map<number, PageRender>();
  private readonly visible = new Set<number>();
  private readonly watchers: { disconnect(): void }[] = [];
  private document: PdfDocument | null = null;
  private destroyed = false;
  private choice: ZoomChoice = "auto";
  private zoom = 1;
  private page = 1;
  /** La page où l'on vient d'aller, et le défilement qui y mène : tant que la zone y est, c'est cette page, même la dernière. */
  private goal: { page: number; top: number } | null = null;
  private frame = 0;

  constructor(private readonly options: PdfReaderOptions) {
    this.element.setAttribute("role", "group");
    this.element.setAttribute("aria-label", t("editeur-pdf-lecteur", { nom: options.name }));
    this.previous = iconButton(appIcon("chevron"), t("editeur-pdf-page-precedente"), "←", () =>
      this.goTo(this.page - 1),
    );
    this.previous.classList.add("pdf-reader-previous");
    this.next = iconButton(appIcon("chevron"), t("editeur-pdf-page-suivante"), "→", () =>
      this.goTo(this.page + 1),
    );
    this.zoomOut = iconButton(canvasIcon("zoom-out"), t("commun-zoom-arriere"), "⌘−", () =>
      this.step(-1),
    );
    this.zoomIn = iconButton(canvasIcon("zoom-in"), t("commun-zoom-avant"), "⌘+", () =>
      this.step(1),
    );
    const open = iconButton(
      appIcon("external-link"),
      t("editeur-pdf-ouvrir-app"),
      undefined,
      options.open,
    );
    this.element.append(this.buildBar(open), this.area, this.message);
    this.message.textContent = t("editeur-pdf-chargement");
    this.message.setAttribute("role", "status");
    this.area.tabIndex = 0;
    this.area.setAttribute("aria-label", t("editeur-pdf-pages", { nom: options.name }));
    this.area.hidden = true;
    this.setEnabled(false);
    this.element.addEventListener("keydown", (event) => this.onKey(event));
    this.area.addEventListener("scroll", () => this.scheduleShownPage());
    void this.start();
  }

  private buildBar(open: HTMLButtonElement): HTMLElement {
    const bar = element("div", "pdf-reader-bar");
    bar.setAttribute("role", "toolbar");
    this.pageInput.type = "text";
    this.pageInput.inputMode = "numeric";
    this.pageInput.setAttribute("aria-label", t("editeur-pdf-numero-page"));
    this.pageInput.addEventListener("keydown", (event) => this.onPageKey(event));
    this.pageInput.addEventListener("blur", () => this.showPage());
    this.zoomList.setAttribute("aria-label", t("commun-niveau-de-zoom"));
    const choices: ZoomChoice[] = ["auto", "width", ...ZOOM_STEPS];
    for (const choice of choices) {
      const option = document.createElement("option");
      option.value = zoomValue(choice);
      option.textContent =
        choice === "auto"
          ? t("editeur-pdf-zoom-auto")
          : choice === "width"
            ? t("editeur-pdf-zoom-largeur")
            : percentText(choice);
      this.zoomList.append(option);
    }
    this.zoomList.addEventListener("change", () => {
      const value = this.zoomList.value;
      this.setZoom(value === "auto" || value === "width" ? value : Number(value));
    });
    const pages = element("span", "pdf-reader-pages-group");
    pages.append(this.previous, this.pageInput, this.pageTotal, this.next);
    const zoom = element("span", "pdf-reader-zoom-group");
    zoom.append(this.zoomOut, this.zoomList, this.zoomIn);
    const spacer = element("span", "pdf-reader-spacer");
    bar.append(pages, spacer, zoom, open);
    return bar;
  }

  private async start(): Promise<void> {
    try {
      const bytes = await this.options.load().catch(() => {
        throw new PdfFailed("missing");
      });
      const document = await (this.options.engine ?? openPdf)(bytes);
      if (this.destroyed) return document.destroy();
      this.document = document;
      this.show(document);
    } catch (error) {
      if (!this.destroyed) this.fail(error instanceof PdfFailed ? error.reason : "unreadable");
    }
  }

  private fail(reason: PdfFailure): void {
    this.message.textContent = failureText(reason);
    this.message.setAttribute("role", "alert");
    this.element.classList.add("pdf-reader-failed");
  }

  private show(document: PdfDocument): void {
    this.message.hidden = true;
    this.area.hidden = false;
    document.pages.forEach((size, index) => {
      const place = element("div", "pdf-reader-page");
      place.dataset["page"] = String(index + 1);
      place.setAttribute("role", "img");
      place.setAttribute("aria-label", t("editeur-pdf-page-numero", { numero: index + 1 }));
      place.dataset["width"] = String(size.width);
      this.places.push(place);
      this.area.append(place);
    });
    this.pageTotal.textContent = t("editeur-pdf-sur", { total: document.pages.length });
    this.setEnabled(true);
    const intersections = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const number = Number((entry.target as HTMLElement).dataset["page"]);
          if (entry.isIntersecting) this.visible.add(number);
          else this.visible.delete(number);
          this.refresh(number);
        }
      },
      { root: this.area, rootMargin: "100% 0px" },
    );
    this.places.forEach((place) => intersections.observe(place));
    const resizes = new ResizeObserver(() => this.layout());
    resizes.observe(this.area);
    this.watchers.push(intersections, resizes);
    this.layout();
  }

  private setEnabled(on: boolean): void {
    for (const control of [this.pageInput, this.zoomList]) control.disabled = !on;
    if (!on)
      for (const button of [this.previous, this.next, this.zoomOut, this.zoomIn])
        button.disabled = true;
  }

  /** Pose chaque page à sa taille au zoom choisi, en gardant la même place dans la même page. */
  private layout(): void {
    const document = this.document;
    if (document === null) return;
    const style = getComputedStyle(this.area);
    const available =
      this.area.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const widest = Math.max(...document.pages.map((size) => size.width));
    const zoom = effectiveZoom(this.choice, widest, available);
    const anchor = this.places[this.page - 1];
    const inside = anchor
      ? (this.area.scrollTop - anchor.offsetTop) / (anchor.offsetHeight || 1)
      : 0;
    if (zoom !== this.zoom) this.goal = null;
    this.zoom = zoom;
    document.pages.forEach((size, index) => {
      const place = this.places[index] as HTMLElement;
      place.style.width = `${Math.round(size.width * zoom)}px`;
      place.style.height = `${Math.round(size.height * zoom)}px`;
    });
    if (anchor && this.goal === null)
      this.area.scrollTop = anchor.offsetTop + inside * anchor.offsetHeight;
    this.zoomList.value = zoomValue(this.choice);
    this.zoomOut.disabled = zoom <= MIN_ZOOM;
    this.zoomIn.disabled = zoom >= MAX_ZOOM;
    for (const number of this.visible) this.refresh(number);
    this.updateShownPage();
  }

  /** Dessine la page `number` si elle est visible et pas déjà à ce zoom ; libère son dessin si elle ne l'est plus. */
  private refresh(number: number): void {
    const document = this.document;
    if (document === null) return;
    if (!this.visible.has(number)) {
      this.renders.get(number)?.cancel();
      this.renders.delete(number);
      this.canvases.get(number)?.canvas.remove();
      this.canvases.delete(number);
      return;
    }
    const drawn = this.canvases.get(number);
    if (drawn?.zoom === this.zoom) return;
    this.renders.get(number)?.cancel();
    const size = document.pages[number - 1] as { width: number; height: number };
    const ratio = pixelRatio(
      window.devicePixelRatio,
      size.width * this.zoom,
      size.height * this.zoom,
    );
    const canvas = element("canvas", "pdf-reader-canvas");
    const zoom = this.zoom;
    const render = document.render(number, canvas, zoom, ratio);
    this.renders.set(number, render);
    void render.done
      .then((finished) => {
        if (!finished || this.renders.get(number) !== render) return;
        this.renders.delete(number);
        this.canvases.get(number)?.canvas.remove();
        this.canvases.set(number, { canvas, zoom });
        (this.places[number - 1] as HTMLElement).append(canvas);
      })
      .catch(() => {
        // Une page qui ne se dessine pas reste blanche : le reste du PDF se lit.
        if (this.renders.get(number) === render) this.renders.delete(number);
      });
  }

  private setZoom(choice: ZoomChoice): void {
    this.choice = choice;
    this.layout();
  }

  private step(direction: 1 | -1): void {
    this.setZoom(steppedZoom(this.zoom, direction));
  }

  /** Va à la page `number` (entre 1 et le nombre de pages) : son haut en haut de la zone. */
  private goTo(number: number): void {
    const document = this.document;
    if (document === null) return;
    const page = Math.min(Math.max(number, 1), document.pages.length);
    const place = this.places[page - 1] as HTMLElement;
    const wanted = place.offsetTop - parseFloat(getComputedStyle(this.area).paddingTop);
    const top = Math.max(0, Math.min(wanted, this.area.scrollHeight - this.area.clientHeight));
    this.goal = { page, top };
    this.area.scrollTop = top;
    this.setPage(page);
  }

  private setPage(page: number): void {
    this.page = page;
    this.showPage();
    const count = this.places.length;
    this.previous.disabled = page <= 1;
    this.next.disabled = page >= count;
  }

  private showPage(): void {
    if (this.document !== null) this.pageInput.value = String(this.page);
  }

  private scheduleShownPage(): void {
    if (this.frame !== 0) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.updateShownPage();
    });
  }

  private updateShownPage(): void {
    if (this.goal !== null && Math.abs(this.area.scrollTop - this.goal.top) < 2)
      return this.setPage(this.goal.page);
    this.goal = null;
    const places = this.places.map((place) => ({
      top: place.offsetTop,
      height: place.offsetHeight,
    }));
    this.setPage(shownPage(places, this.area.scrollTop, this.area.clientHeight));
  }

  private onPageKey(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      const number = typedPage(this.pageInput.value, this.places.length);
      if (number !== null) this.goTo(number);
      this.showPage();
      this.area.focus();
      event.preventDefault();
    } else if (event.key === "Escape") {
      this.showPage();
      this.area.focus();
      event.preventDefault();
      event.stopPropagation();
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (this.document === null) return;
    if (event.metaKey && !event.altKey) return this.onCommandKey(event);
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target === this.pageInput || event.target === this.zoomList) return;
    const moves: Record<string, () => void> = {
      ArrowLeft: () => this.goTo(this.page - 1),
      PageUp: () => this.goTo(this.page - 1),
      ArrowRight: () => this.goTo(this.page + 1),
      PageDown: () => this.goTo(this.page + 1),
      Home: () => this.goTo(1),
      End: () => this.goTo(this.places.length),
    };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    move();
  }

  /** ⌘+, ⌘−, ⌘0 : le zoom du lecteur, pris avant la barre des menus (`preventDefault`). */
  private onCommandKey(event: KeyboardEvent): void {
    const bigger = event.key === "+" || event.key === "=" || event.code === "NumpadAdd";
    const smaller = event.key === "-" || event.code === "NumpadSubtract";
    const reset = event.code === "Digit0" || event.code === "Numpad0";
    if (!bigger && !smaller && !reset) return;
    event.preventDefault();
    if (reset) this.setZoom("auto");
    else this.step(bigger ? 1 : -1);
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    for (const watcher of this.watchers) watcher.disconnect();
    for (const render of this.renders.values()) render.cancel();
    this.document?.destroy();
    this.document = null;
  }
}

export function createPdfReader(options: PdfReaderOptions): PdfReader {
  return new Reader(options);
}
