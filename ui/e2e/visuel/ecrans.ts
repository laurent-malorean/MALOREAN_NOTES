import { expect, type Page } from "@playwright/test";
import { waitForNote } from "../journey";

// Les huit écrans de la régression visuelle (fiche 0175) : un espace de travail figé (faux Rust des parcours),
// une heure figée, puis, pour chaque écran, les gestes qui l'ouvrent et l'état qu'on attend avant la photo.

type Notes = Record<string, { content: string; modified: number }>;

/** L'heure de la fenêtre pendant les photos : le « aujourd'hui » du cahier, les retards du CRM, l'agenda en dépendent. */
export const FIXED_TIME = new Date("2026-11-30T10:00:00+01:00");

const NOTE = [
  "# Plan de lancement",
  "",
  "La **bêta fermée** commence en janvier, avec les *premiers artisans* ; voir [[Courses]].",
  "",
  "## Étapes",
  "",
  "- Recruter dix testeurs",
  "- [ ] Écrire le guide",
  "- [x] Choisir le nom",
  "",
  "> Une citation pour le ton.",
  "",
  "```rust",
  'fn main() { println!("bonjour"); }',
  "```",
  "",
].join("\n");

const MAP = [
  "---",
  "type: carte-mentale",
  "racines: [{x: 0, y: 0}]",
  "---",
  "# Lancement du produit",
  "",
  "- Clients <!-- couleur: bleu -->",
  "  - Artisans",
  "    - Plombiers",
  "    - Électriciens <!-- couleur: vert -->",
  "  - [[Grands comptes]]",
  "- Calendrier <!-- couleur: orange -->",
  "  - Bêta *fermée*",
  "  - Lancement public",
  "",
].join("\n");

const card = (id: string, type: string, extra: Record<string, unknown>) => ({ id, type, ...extra });
const CANVAS = JSON.stringify({
  nodes: [
    card("a1a1a1a1a1a1a1a1", "group", { x: 0, y: 0, width: 640, height: 360, color: "4" }),
    card("b2b2b2b2b2b2b2b2", "text", {
      ...{
        text: "# Idées\n\nun **texte** avec [[Courses]]",
        x: 30,
        y: 40,
        width: 260,
        height: 150,
      },
    }),
    card("c3c3c3c3c3c3c3c3", "text", {
      ...{ text: "Priorité haute", x: 380, y: 40, width: 220, height: 80, color: "1" },
    }),
    card("d4d4d4d4d4d4d4d4", "file", { file: "plan.md", x: 30, y: 230, width: 260, height: 100 }),
  ],
  edges: [
    {
      ...{ id: "0101010101010101", fromNode: "b2b2b2b2b2b2b2b2", fromSide: "right" },
      ...{ toNode: "c3c3c3c3c3c3c3c3", toSide: "left", label: "détaille" },
    },
  ],
});

const action = (title: string, status: string, date: string) =>
  `---\ntype: crm-action\nstatut: ${status}\ndate: '${date}'\n---\n# ${title}\n`;
const event = (title: string, header: string[]) =>
  `---\ntype: agenda-12-evenement\n${header.map((l) => `${l}\n`).join("")}---\n# ${title}\n`;

const NOTEBOOK = [
  "---\ntype: cahier-de-recherche\n---\n# Levures\n",
  "## 2026\n\n### Novembre\n\n#### Lundi 16\n",
  "- 18:30 - Houblon A\n  mousse abondante\n- 19:05 - Houblon B, plus amer\n",
  "#### Vendredi 27\n\n- 09:10 - Seconde fermentation lancée\n",
].join("\n");

const NOTES: Notes = {
  "courses.md": { content: "# Courses\n- lait\n- pain", modified: 20 },
  "plan.md": { content: NOTE, modified: 90 },
  "Idées/lancement.md": { content: MAP, modified: 10 },
  "Idées/schéma.canvas": { content: CANVAS, modified: 11 },
  "clients.md": { content: "---\ntype: crm\n---\n# Clients\n", modified: 12 },
  "clients/personnes/marie-durand.md": {
    content: "---\ntype: crm-personne\n---\n# Marie Durand\n",
    modified: 5,
  },
  "clients/actions/2026-11-20-devis.md": {
    content: action("Devis", "TODO", "2026-11-20"),
    modified: 1,
  },
  "clients/actions/2026-12-02-appel.md": {
    content: action("Appel", "TODO", "2026-12-02"),
    modified: 2,
  },
  "clients/actions/2026-11-25-email.md": {
    content: action("Email", "Progress", "2026-11-25"),
    modified: 3,
  },
  "clients/actions/2026-11-18-contrat.md": {
    content: action("Contrat", "Done", "2026-11-18"),
    modified: 4,
  },
  "Pro/salons.md": { content: "---\ntype: agenda-12\n---\n# Salons\n", modified: 13 },
  "Pro/salons/embedded.md": {
    content: event("Salon Embedded World", [
      ...["mois: 2", "jour: 10", "annee: 2027", "jour-fin: 13", "pays: DE", "ville: Nuremberg"],
    ]),
    modified: 6,
  },
  "Pro/salons/audit.md": { content: event("Audit ISO", ["mois: 1", "jour: 15"]), modified: 7 },
  "Labo/levures.md": { content: NOTEBOOK, modified: 14 },
};

/**
 * Lance l'application sur l'espace figé et attend la note ouverte au lancement. Le thème est choisi comme le ferait
 * l'utilisateur (le réglage « Apparence », gardé par la fenêtre) : les Réglages montrent le bon choix.
 */
export async function launch(page: Page, appearance: "light" | "dark") {
  await page.clock.setFixedTime(FIXED_TIME);
  await page.addInitScript(
    (value) => localStorage.setItem("malorean.settings", JSON.stringify({ appearance: value })),
    appearance,
  );
  const params = new URLSearchParams({
    notes: JSON.stringify(NOTES),
    folders: JSON.stringify(["Idées", "Labo", "Pro"]),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await waitForNote(page, "Plan de lancement");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", appearance);
}

const openFromList = async (page: Page, folder: string, title: string) => {
  await page.locator(".folder-item", { hasText: folder }).click();
  await page.locator(".note-item", { hasText: title }).click();
};

/** Un écran photographié : son nom (celui de ses photos) et les gestes qui l'amènent dans son état final. */
export interface Screen {
  name: string;
  open: (page: Page) => Promise<void>;
}

export const SCREENS: Screen[] = [
  {
    name: "editeur",
    open: async (page) => {
      await expect(page.locator(".note-item")).not.toHaveCount(0);
    },
  },
  {
    name: "reglages",
    open: async (page) => {
      await page.getByRole("button", { name: "Réglages" }).click();
      await expect(page.getByRole("dialog", { name: "Réglages" })).toBeVisible();
    },
  },
  {
    name: "recherche",
    open: async (page) => {
      await page.getByRole("searchbox", { name: "Rechercher" }).fill("lancement");
      await expect(page.locator(".search-words .search-result").first()).toBeVisible();
    },
  },
  {
    name: "carte-mentale",
    open: async (page) => {
      await openFromList(page, "Idées", "Lancement du produit");
      await expect(page.locator(".mind-map-node", { hasText: "Électriciens" })).toBeVisible();
    },
  },
  {
    name: "canvas",
    open: async (page) => {
      await openFromList(page, "Idées", "schéma");
      await expect(page.locator(".canvas-arrow-label")).toHaveText("détaille");
    },
  },
  {
    name: "crm",
    open: async (page) => {
      await page.locator(".note-item", { hasText: "Clients" }).click();
      await expect(page.locator(".crm-card")).toHaveCount(4);
    },
  },
  {
    name: "agenda-12",
    open: async (page) => {
      await openFromList(page, "Pro", "Salons");
      await expect(page.locator(".agenda-month")).toHaveCount(12);
    },
  },
  {
    name: "cahier-de-recherche",
    open: async (page) => {
      await openFromList(page, "Labo", "Levures");
      await expect(page.locator(".notebook-entry")).toBeVisible();
      await expect(page.locator(".cm-content")).toContainText("Seconde fermentation");
    },
  },
];
