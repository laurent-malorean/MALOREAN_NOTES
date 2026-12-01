// Saisie vocale dans tous les champs de texte de l'application (fiche 0140) : la cible de l'écoute, les arrêts propres à un champ, le
// micro de l'en-tête d'une fenêtre qui recouvre l'écran. La logique de `app/voice-input.ts` avec un faux moteur.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settle } from "../../test-support/app-fixture";
import { click, ready } from "../../test-support/voice-input-fixture";
import { columnsStarted, noteOpened } from "../state/columns";
import { chooseShortcut } from "../state/commands";
import "../theme.css";
import "../style.css";

const columns = noteOpened(columnsStarted, "a.md");

beforeEach(() => {
  document.body.replaceChildren();
  chooseShortcut("voice-input", null);
});

describe("saisie vocale : les champs de texte de l'application (fiche 0140)", () => {
  /** Un champ de texte dans le document, qui a le focus ; sans éditeur de texte dans la colonne. */
  function focused(tag: "textarea" | "input" = "textarea", value = "") {
    const field = document.createElement(tag);
    field.value = value;
    document.body.append(field);
    field.focus();
    field.setSelectionRange(value.length, value.length);
    return field;
  }

  it("le micro est actif dès qu'un champ de texte a le focus, grisé dès qu'il le perd (bulle : placez le curseur)", async () => {
    const s = await ready();
    s.state.editor = null;
    s.voice.refresh();
    expect(s.button().disabled).toBe(true);
    const field = focused();
    expect(s.button().disabled).toBe(false);
    expect(s.button().title).toBe("Saisie vocale");
    field.blur();
    expect(s.button().disabled).toBe(true);
    expect(s.button().title).toBe("Saisie vocale : placez le curseur dans un champ de texte");
  });

  it("le micro reste grisé pour un mot de passe, une case, un champ en lecture seule ou écarté", async () => {
    const s = await ready();
    s.state.editor = null;
    for (const make of [
      () => Object.assign(document.createElement("input"), { type: "password" }),
      () => Object.assign(document.createElement("input"), { type: "checkbox" }),
      () => Object.assign(document.createElement("textarea"), { readOnly: true }),
      () => {
        const box = document.createElement("input");
        box.setAttribute("data-no-dictation", "");
        return box;
      },
    ]) {
      const field = make();
      document.body.append(field);
      field.focus();
      s.voice.refresh();
      expect(s.button().disabled).toBe(true);
      field.remove();
    }
  });

  it("la dictée écrit dans le champ qui a le focus au départ, à son curseur, pas dans l'éditeur", async () => {
    const s = await ready();
    const field = focused("textarea", "Début");
    await click(s);
    expect(s.dictation.begin).not.toHaveBeenCalled();
    expect(field.classList.contains("dictating")).toBe(true);
    // Son liseré prend la couleur du micro à l'écoute.
    const probe = document.createElement("span");
    probe.style.color = "var(--danger)";
    document.body.append(probe);
    expect(getComputedStyle(field).outlineStyle).toBe("solid");
    expect(getComputedStyle(field).outlineColor).toBe(getComputedStyle(probe).color);
    probe.remove();
    s.send({ kind: "listening" });
    s.send({ kind: "provisional", text: "de suite" });
    expect(field.value).toBe("Début de suite");
    s.send({ kind: "fixed", text: "de suite." });
    s.send({ kind: "provisional", text: "Et" });
    expect(field.value).toBe("Début de suite. Et");
    expect(s.dictation.provisional).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field);
  });

  it("la dictée écrit aussi dans une ligne de texte, et un second clic l'arrête : le texte provisoire est fixé", async () => {
    const s = await ready();
    s.state.editor = null;
    const field = focused("input", "Titre");
    await click(s);
    s.send({ kind: "listening" });
    s.send({ kind: "provisional", text: "du jour" });
    await click(s);
    expect(s.calls).toContain("arrêter");
    s.send({ kind: "fixed", text: "du jour" });
    s.send({ kind: "ended" });
    expect(field.value).toBe("Titre du jour");
    expect(field.classList.contains("dictating")).toBe(false);
    expect(s.button().title).toBe("Saisie vocale");
  });

  it("le champ qui perd le focus arrête la dictée : le texte provisoire est fixé, le moteur n'écrit plus", async () => {
    const s = await ready();
    const field = focused("textarea", "A");
    await click(s);
    s.send({ kind: "listening" });
    s.send({ kind: "provisional", text: "b" });
    field.blur();
    await settle();
    expect(s.calls).toContain("arrêter");
    s.send({ kind: "provisional", text: "perdu" });
    s.send({ kind: "fixed", text: "perdu" });
    s.send({ kind: "ended" });
    expect(field.value).toBe("A b");
    expect(field.classList.contains("dictating")).toBe(false);
  });

  it("le champ qui disparaît arrête la dictée", async () => {
    const s = await ready();
    s.state.editor = null;
    const field = focused();
    await click(s);
    s.send({ kind: "listening" });
    field.remove();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(s.calls).toContain("arrêter");
    s.send({ kind: "ended" });
    expect(s.button().disabled).toBe(true);
  });

  it("un changement de note ou de colonne ne l'arrête pas : seul le champ compte", async () => {
    const s = await ready();
    focused();
    await click(s);
    s.send({ kind: "listening" });
    s.voice.follow(noteOpened(columns, "b.md"));
    s.voice.follow({ ...columns, active: 5 });
    await settle();
    expect(s.calls).not.toContain("arrêter");
  });

  it("Échap arrête la dictée d'un champ", async () => {
    const s = await ready();
    focused();
    await click(s);
    s.send({ kind: "listening" });
    expect(s.voice.escape()).toBe(true);
    await settle();
    expect(s.calls).toContain("arrêter");
  });

  it("une zone qui a sa propre dictée (cahier de recherche) n'est pas prise pour un champ ordinaire", async () => {
    const s = await ready();
    const field = focused();
    field.setAttribute("data-no-dictation", "");
    await click(s);
    expect(s.dictation.begin).toHaveBeenCalledTimes(1);
    expect(field.classList.contains("dictating")).toBe(false);
  });

  it("Échap dans le champ dicté arrête la dictée avant tout le reste : la fenêtre qui le contient n'est pas fermée", async () => {
    const s = await ready();
    const field = focused();
    const reached = vi.fn();
    document.addEventListener("keydown", reached);
    await click(s);
    s.send({ kind: "listening" });
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    field.dispatchEvent(escape);
    await settle();
    document.removeEventListener("keydown", reached);
    expect(reached).not.toHaveBeenCalled();
    expect(escape.defaultPrevented).toBe(true);
    expect(s.calls).toContain("arrêter");
  });

  it("Échap hors d'une dictée de champ passe son chemin", async () => {
    const s = await ready();
    const field = focused();
    const reached = vi.fn();
    document.addEventListener("keydown", reached);
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    field.dispatchEvent(escape);
    document.removeEventListener("keydown", reached);
    expect(reached).toHaveBeenCalledTimes(1);
    expect(escape.defaultPrevented).toBe(false);
    expect(s.calls).not.toContain("arrêter");
    // Une autre touche, pendant la dictée, aussi.
    await click(s);
    s.send({ kind: "listening" });
    document.addEventListener("keydown", reached);
    field.dispatchEvent(
      new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }),
    );
    document.removeEventListener("keydown", reached);
    expect(reached).toHaveBeenCalledTimes(2);
    expect(s.calls).not.toContain("arrêter");
  });

  it("dit si le focus est dans un champ où écrire (les fenêtres du clavier s'en servent)", async () => {
    const s = await ready();
    expect(s.voice.inField()).toBe(false);
    const field = focused();
    expect(s.voice.inField()).toBe(true);
    field.blur();
    expect(s.voice.inField()).toBe(false);
  });
});

describe("saisie vocale : le micro de l'en-tête d'une fenêtre qui recouvre l'écran (fiche 0140)", () => {
  it("a l'état et la bulle des autres micros, et un clic démarre puis arrête la dictée du champ qui a le focus", async () => {
    const s = await ready();
    s.state.editor = null;
    const panelMicrophone = document.createElement("button");
    panelMicrophone.className = "panel-microphone";
    document.body.append(panelMicrophone);
    const field = document.createElement("textarea");
    document.body.append(field);
    field.focus();
    expect(panelMicrophone.disabled).toBe(false);
    expect(panelMicrophone.title).toBe("Saisie vocale");
    panelMicrophone.click();
    await settle();
    expect(s.calls).toContain("démarrer");
    s.send({ kind: "listening" });
    expect(panelMicrophone.getAttribute("aria-pressed")).toBe("true");
    panelMicrophone.click();
    await settle();
    expect(s.calls).toContain("arrêter");
  });
});
