import { expect, type Page, test } from "@playwright/test";
import { CLAUDE_UNAVAILABLE } from "./fake-claude";
import { waitForNote } from "./journey";
import { LANGUAGES, type Language } from "./languages";
import { expectNoOverflow } from "./layout-overflow";

// Les langues plus longues que le français et l'anglais (spécification multilingue, étapes 3 et 4 : le portugais, puis
// l'allemand, la plus longue) : aucun texte coupé ni débordant dans les réglages, la barre du haut, les menus, les fenêtres
// et la colonne Claude, à la plus petite fenêtre (900 de large) comme à une grande.

const SIZES = [
  { width: 900, height: 600 },
  { width: 1100, height: 700 },
  { width: 1500, height: 900 },
];

async function launch(
  page: Page,
  language: Language,
  size: { width: number; height: number },
  extra = {},
) {
  const { notes } = language;
  const params = new URLSearchParams({
    notes: JSON.stringify({
      [`${notes.first.toLowerCase()}.md`]: {
        content: `# ${notes.first}\n\n${notes.firstText}`,
        modified: 30,
      },
      [`${notes.folder}/${notes.second.toLowerCase()}.md`]: {
        content: `# ${notes.second}\n\n${notes.secondText}`,
        modified: 20,
      },
    }),
    folders: JSON.stringify([notes.folder]),
    remembered: "1",
    connection: "key",
    ...extra,
  });
  await page.setViewportSize(size);
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, notes.first);
}

const claudeButton = (page: Page) => page.getByRole("button", { name: "Claude", exact: true });
const column = (page: Page) => page.getByRole("region", { name: "Claude Code" });

type Size = { width: number; height: number };

function barAndSettings(language: Language, size: Size) {
  test("la barre du haut et l'écran principal", async ({ page }) => {
    await launch(page, language, size);
    await expectNoOverflow(page, "écran principal");
  });

  test("les réglages, catégorie par catégorie", async ({ page }) => {
    await launch(page, language, size);
    await page.getByRole("button", { name: language.settings, exact: true }).click();
    const tabs = page.getByRole("dialog", { name: language.settings }).getByRole("tab");
    const count = await tabs.count();
    for (let index = 0; index < count; index += 1) {
      await tabs.nth(index).click();
      await expectNoOverflow(page, `réglages, catégorie ${index + 1}`);
    }
  });

  test("les menus, la palette et la fenêtre d'un nouveau contenu", async ({ page }) => {
    await launch(page, language, size);
    await page.getByRole("button", { name: language.newContent }).click();
    await expectNoOverflow(page, "menu de création");
    await page.getByRole("menuitem", { name: language.creation[3] }).click();
    await expectNoOverflow(page, "fenêtre de nom d'une carte mentale");
    await page.keyboard.press("Escape");
    await page
      .locator(".folder-item", { hasText: language.notes.folder })
      .click({ button: "right" });
    await expectNoOverflow(page, "menu d'un dossier");
    await page.keyboard.press("Escape");
    await page.locator(".note-item", { hasText: language.notes.first }).click({ button: "right" });
    await expectNoOverflow(page, "menu d'une note");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Meta+Shift+P");
    await expectNoOverflow(page, "palette de commandes");
  });
}

function claudeColumn(language: Language, size: Size) {
  test("la colonne Claude : vide, avec une conversation, avec son compte", async ({ page }) => {
    await launch(page, language, size, { claudeAgents: "1" });
    await claudeButton(page).click();
    await expectNoOverflow(page, "colonne Claude, vide");
    await column(page).locator(".claude-account-toggle").click();
    await expectNoOverflow(page, "colonne Claude, compte ouvert");
    await page.keyboard.press("Escape");
    const input = column(page).getByRole("textbox");
    await input.fill(language.question);
    await input.press("Enter");
    await column(page).locator(".claude-summary").waitFor();
    await expectNoOverflow(page, "colonne Claude, après une réponse");
    await column(page).getByText(language.agentMap).click();
    await expectNoOverflow(page, "colonne Claude, carte des agents");
  });

  for (const state of Object.keys(CLAUDE_UNAVAILABLE)) {
    test(`la colonne Claude quand Claude Code est indisponible (${state})`, async ({ page }) => {
      await launch(page, language, size, { claude: state });
      await claudeButton(page).click();
      await expectNoOverflow(page, `colonne Claude, Claude Code indisponible (${state})`);
    });
  }
}

/** Le texte de l'annotation la plus longue : cinq lignes dans un panneau étroit. */
const LONG_REMARK =
  "Vérifier avec le client le délai de livraison, le prix de l'option et la date de la prochaine réunion de suivi avec toute l'équipe commerciale avant d'envoyer le devis final pour signature.";

/** Une note annotée : deux passages (dont l'annotation est longue) et un second paragraphe, pour refuser une sélection sur deux blocs. */
async function launchAnnotated(page: Page, language: Language, size: Size) {
  const { first } = language.notes;
  const content = [
    `# ${first}`,
    "Un ==passage annoté==[^a-1111] dans un paragraphe, puis ==un second passage==[^a-2222] plus loin.",
    "Un second paragraphe, pour une sélection sur plusieurs blocs.",
    `[^a-1111]: Court : livraison ?\n[^a-2222]: ${LONG_REMARK}`,
  ].join("\n\n");
  await launch(page, language, size, {
    notes: JSON.stringify({ [`${first.toLowerCase()}.md`]: { content, modified: 30 } }),
    folders: "[]",
  });
  await expect(page.locator(".annotation-card")).toHaveCount(2);
}

/**
 * Sélectionne dans le texte de la note, par la sélection du navigateur que l'éditeur suit : de `start` à la fin de `end`
 * (de `start` à sa propre fin sans `end`).
 */
async function select(page: Page, start: string, end = start) {
  await page.locator(".cm-content").focus();
  await page.evaluate(
    ([first, last]) => {
      const nodes = (text: string) => {
        const walker = document.createTreeWalker(
          document.querySelector(".cm-content") as Element,
          NodeFilter.SHOW_TEXT,
        );
        for (let node = walker.nextNode(); node; node = walker.nextNode())
          if ((node.textContent ?? "").includes(text)) return node;
        throw new Error(`texte introuvable : ${text}`);
      };
      const begin = nodes(first as string);
      const finish = nodes(last as string);
      const range = document.createRange();
      range.setStart(begin, (begin.textContent ?? "").indexOf(first as string));
      range.setEnd(
        finish,
        (finish.textContent ?? "").indexOf(last as string) + (last as string).length,
      );
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    },
    [start, end],
  );
}

function annotationPanel(language: Language, size: Size) {
  test("le panneau des annotations : au repos, une carte en modification, une annotation en attente", async ({
    page,
  }) => {
    await launchAnnotated(page, language, size);
    await expectNoOverflow(page, "panneau des annotations");
    await page.locator(".annotation-card .annotation-text").nth(1).click();
    await expectNoOverflow(page, "carte d'annotation en modification");
    await page.keyboard.press("Escape");
    await select(page, "second paragraphe");
    await page.keyboard.press("Meta+Shift+M");
    await expect(page.locator(".annotation-card")).toHaveCount(3);
    await expectNoOverflow(page, "annotation en attente");
  });

  test("le panneau des annotations, texte large puis étroit (panneaux latéraux cachés puis montrés)", async ({
    page,
  }) => {
    await launchAnnotated(page, language, size);
    for (const state of ["panneaux latéraux cachés", "panneaux latéraux montrés"]) {
      await page.keyboard.press("Meta+0");
      await expectNoOverflow(page, `panneau des annotations, ${state}`);
    }
  });
}

function annotationMenus(language: Language, size: Size) {
  test("le menu de la sélection : Annoter, puis grisé avec sa raison au pied du menu et en bulle d'aide", async ({
    page,
  }) => {
    await launchAnnotated(page, language, size);
    await select(page, "second paragraphe");
    await page.locator(".cm-line", { hasText: "second paragraphe" }).click({ button: "right" });
    await expect(page.getByRole("menuitem")).toHaveCount(4);
    await expectNoOverflow(page, "menu de la sélection avec Annoter");
    await page.keyboard.press("Escape");
    await select(page, "dans un paragraphe", "Un second paragraphe");
    await page.locator(".cm-line", { hasText: "second paragraphe" }).click({ button: "right" });
    const annotate = page.locator(".context-menu button[disabled]").last();
    await expect(annotate).toBeVisible();
    await annotate.hover({ force: true });
    await expect(page.getByRole("tooltip")).toBeVisible();
    await expectNoOverflow(page, "menu de la sélection, Annoter grisé et sa bulle d'aide");
  });

  test("la palette grise « Annoter la sélection » avec sa raison ; Cmd+Maj+M sans sélection dit pourquoi", async ({
    page,
  }) => {
    await launchAnnotated(page, language, size);
    await page.locator(".cm-line").first().click();
    await page.keyboard.press("Meta+Shift+P");
    const grey = page.locator(".picker-option-disabled");
    await expect(grey).toHaveCount(1);
    await grey.scrollIntoViewIfNeeded();
    await expectNoOverflow(page, "palette, Annoter la sélection grisée");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Meta+Shift+M");
    await expect(page.locator(".toast").first()).toBeVisible();
    await expectNoOverflow(page, "message de Cmd+Maj+M sans sélection");
  });

  test("la recherche : « Dans une annotation », la liste et l'aperçu", async ({ page }) => {
    await launchAnnotated(page, language, size);
    await page.locator("input.search-field").fill("livraison");
    await expect(page.locator(".search-in-annotation").first()).toBeVisible();
    await expectNoOverflow(page, "recherche, résultat Dans une annotation");
  });
}

for (const language of LANGUAGES) {
  test.describe(language.code, () => {
    test.use({ locale: language.macs[0] });
    for (const size of SIZES) {
      test.describe(`fenêtre de ${size.width} sur ${size.height}`, () => {
        barAndSettings(language, size);
        claudeColumn(language, size);
        annotationPanel(language, size);
        annotationMenus(language, size);
      });
    }
  });
}
