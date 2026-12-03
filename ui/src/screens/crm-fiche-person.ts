// La fiche d'une personne (fiche 0063, spécification § 9.2) : ses champs, son entreprise, ses notes
// libres, son parcours, toutes ses actions, « Nouvelle action » et « Changer d'entreprise ».
import type { CrmActionItem, CrmPersonItem } from "../bridge";
import { t } from "../i18n";
import { careerLines, personActions } from "../state/crm-fiche";
import { actionLine, NODATA } from "../state/crm-lists";
import { actionList } from "./crm-action-line";
import { actionButton } from "../components/base/button";
import { h } from "../components/base/element";
import { companyForm } from "./crm-fiche-career";
import { type FicheContext, editable, fieldRow, heading, notesField } from "./crm-fiche-ui";

/** Les champs d'une personne : le nom du champ dans le fichier et son libellé. */
const personFields = () =>
  [
    ["role", t("crm-fonction")],
    ["email", t("crm-email")],
    ["phone", t("crm-telephone")],
    ["linkedin", "LinkedIn"],
  ] as const;

const VALUES: Record<string, (person: CrmPersonItem) => string | null> = {
  role: (p) => p.role,
  email: (p) => p.email,
  phone: (p) => p.phone,
  linkedin: (p) => p.linkedin,
};

/** Enregistre un champ ; pour l'e-mail, signale d'abord qu'il est déjà connu d'une autre personne (§ 4.7), sans bloquer. */
async function saveField(
  ctx: FicheContext,
  person: CrmPersonItem,
  field: string,
  value: string,
): Promise<unknown> {
  if (field === "email" && value !== "") {
    const known = await ctx.backend.crmEmailIsKnown(ctx.path, value, person.name);
    ctx.state.warned = known ? value : null;
  } else if (field === "email") ctx.state.warned = null;
  return ctx.backend.changeCrmPerson(ctx.path, person.name, { kind: "field", field, value });
}

/** L'entreprise : un lien vers sa fiche, ou NODATA (sans fiche), et « Changer d'entreprise ». */
function companyRow(ctx: FicheContext, person: CrmPersonItem): HTMLElement {
  const row = h("div", "crm-fiche-field crm-fiche-company");
  const title = person.company === null ? undefined : ctx.lookups.companies.get(person.company);
  const company = person.company;
  row.append(h("span", "crm-fiche-label", t("commun-type-entreprise")));
  if (company === null || title === undefined) row.append(h("span", "crm-name nodata", NODATA));
  else {
    const link = actionButton("crm-name link", title);
    link.addEventListener("click", () => ctx.act.openFiche("company", company));
    row.append(link);
  }
  const change = actionButton("crm-new-button", t("crm-personne-changer-entreprise"));
  change.addEventListener("click", () => {
    const current = person.company ?? "";
    ctx.state.changing = { company: current, day: ctx.crm.today };
    ctx.act.redraw();
  });
  row.append(change);
  return row;
}

/** Les actions d'un groupe, en lignes `date · statut · [projet] · titre`. */
function group(ctx: FicheContext, title: string, actions: readonly CrmActionItem[], empty: string) {
  const section = h("section", "crm-fiche-actions");
  section.append(
    h(
      "h3",
      "crm-fiche-subheading",
      t("crm-groupe-compte", { titre: title, nombre: actions.length }),
    ),
  );
  const lines = actions.map((a) => actionLine(a, ctx.lookups, ctx.crm.today, "person"));
  section.append(actionList(lines, ctx.act.openAction, empty));
  return section;
}

/** « Supprimer la personne » : une confirmation, puis la personne est retirée de ses actions (§ 5.2). */
function deleteButton(ctx: FicheContext, person: CrmPersonItem): HTMLButtonElement {
  const button = actionButton("crm-fiche-delete", t("crm-personne-supprimer"));
  button.addEventListener("click", () => {
    const count = person.openActions.length + person.closedActions.length;
    const question = t("crm-personne-supprimer-question", { nom: person.title, actions: count });
    void ctx.act.confirm(question, t("commun-supprimer")).then((accepted) => {
      if (accepted) void ctx.act.gesture(() => ctx.backend.deleteCrmPerson(ctx.path, person.name));
    });
  });
  return button;
}

/** Le parcours : une ligne par passage ; rien sans passage. */
function career(ctx: FicheContext, person: CrmPersonItem): HTMLElement[] {
  const lines = careerLines(person.career, ctx.lookups);
  if (lines.length === 0) return [];
  const list = h("ul", "crm-career");
  for (const line of lines) list.append(h("li", "", line));
  return [heading(t("crm-personne-parcours")), list];
}

/** Tout ce que montre la fiche de la personne `person`. */
export function personFiche(ctx: FicheContext, person: CrmPersonItem): HTMLElement[] {
  const title = editable(
    ctx,
    {
      ...{ key: "name", label: t("crm-nom"), value: person.title, required: true },
      save: (name) => ctx.backend.changeCrmPerson(ctx.path, person.name, { kind: "rename", name }),
    },
    "crm-fiche-title",
  );
  const fields = personFields().map(([field, label]) =>
    fieldRow(ctx, {
      ...{
        key: field,
        label,
        value: (VALUES[field] as (p: CrmPersonItem) => string | null)(person),
      },
      save: (value) => saveField(ctx, person, field, value),
    }),
  );
  const warning =
    ctx.state.warned !== null && ctx.state.warned === person.email
      ? [h("p", "crm-fiche-warning", t("crm-personne-email-connu"))]
      : [];
  const notes = notesField(ctx, person.notes, (text) =>
    ctx.backend.changeCrmPerson(ctx.path, person.name, { kind: "notes", notes: text }),
  );
  const found = personActions(person, ctx.lookups);
  const newAction = actionButton("crm-new-button", t("crm-nouvelle-action"));
  newAction.addEventListener("click", () => ctx.act.newAction(person.name));
  const head = h("div", "crm-fiche-section-head");
  head.append(heading(t("crm-actions")), newAction);
  return [
    ...[title, companyRow(ctx, person)],
    ...(ctx.state.changing === null ? [] : [companyForm(ctx, person)]),
    ...fields.slice(0, 2),
    ...warning,
    ...fields.slice(2),
    ...career(ctx, person),
    notes,
    head,
    group(ctx, t("crm-personne-ouvertes"), found.open, t("crm-aucune-action-ouverte")),
    group(ctx, t("crm-personne-terminees"), found.closed, t("crm-personne-aucune-terminee")),
    deleteButton(ctx, person),
  ];
}
