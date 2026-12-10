// Essai de l'application réelle (fiche 0054) : le titre d'une fiche de CRM change, son nom de fichier jamais (les autres
// fiches y renvoient). Une personne, une entreprise, un projet et une action sont renommés par les gestes du CRM, puis
// leur titre `#` est changé dans le texte et enregistré comme le fait l'éditeur ; les fichiers sont relus sur le disque.
import type { Scenario, Trial } from "../runner";
import { type Env, listDisk, notesFolder, readText } from "./env";

const KINDS = ["personnes", "entreprises", "projets", "actions"] as const;

/** Les noms des fichiers de chaque dossier de fiches du CRM, sur le disque. */
async function fileNames(folder: string): Promise<Record<string, string[]>> {
  const names: Record<string, string[]> = {};
  for (const kind of KINDS) names[kind] = (await listDisk(`${folder}/${kind}`)) ?? [];
  return names;
}

/** Les fiches créées par les boutons du CRM (le vrai pont) ; rend leurs références. */
async function fiches(env: Env, crm: string) {
  const company = await env.bridge.createCrmCompany(crm, "Acme Titres");
  const person = await env.bridge.createCrmPerson(crm, "Anne Petit", company);
  const project = await env.bridge.createCrmProject(crm, "Projet titre");
  const action = await env.bridge.createCrmAction(crm, {
    ...{ title: "Action titre", status: null, date: "2026-12-02", people: [person] },
    ...{ channel: null, project, color: null, tags: [], linkedNotes: [], description: "" },
  });
  return { company, person, project, action };
}

/** Le titre `#` de chaque fiche changé dans son texte, enregistré comme l'éditeur l'enregistre. */
async function retitleByText(
  env: Env,
  folder: string,
  root: string,
  names: Record<string, string[]>,
) {
  const saved: string[] = [];
  for (const kind of KINDS)
    for (const name of names[kind] ?? []) {
      const path = `${folder}/${kind}/${name}`;
      const read = await env.bridge.readNote(path);
      const text = read.content.replace(/^# .*$/m, `# Titre changé dans le texte ${kind}`);
      saved.push((await env.bridge.saveNote(path, text, read.fingerprint)).path);
    }
  const text = await readText(`${root}/${folder}/personnes/${names.personnes?.[0] ?? ""}`);
  return { saved, text };
}

async function retitle(env: Env, trial: Trial): Promise<void> {
  const crm = (await env.bridge.createCrm("", "Fiches titres")).path;
  const folder = crm.replace(/\.md$/, "");
  const root = notesFolder(env);
  const refs = await fiches(env, crm);
  const before = await fileNames(`${root}/${folder}`);
  trial.measure("fichiers avant", before);
  await env.bridge.changeCrmCompany(crm, refs.company, {
    kind: "rename",
    name: "Acme Titres Renommée",
  });
  await env.bridge.changeCrmPerson(crm, refs.person, { kind: "rename", name: "Anne Petit-Durand" });
  await env.bridge.changeCrmProject(crm, refs.project, {
    kind: "rename",
    name: "Projet au titre changé",
  });
  await env.bridge.changeCrmAction(crm, refs.action, {
    kind: "title",
    title: "Action au titre changé",
  });
  const renamed = await fileNames(`${root}/${folder}`);
  for (const kind of KINDS)
    trial.check(
      `${kind} : renommée par le CRM, même nom de fichier`,
      (before[kind]?.length ?? 0) === 1 &&
        JSON.stringify(renamed[kind]) === JSON.stringify(before[kind]),
      `${JSON.stringify(before[kind])} → ${JSON.stringify(renamed[kind])}`,
    );
  const { saved, text } = await retitleByText(env, folder, root, before);
  const after = await fileNames(`${root}/${folder}`);
  trial.measure("chemins rendus par l'enregistrement", saved);
  for (const kind of KINDS)
    trial.check(
      `${kind} : titre changé dans le texte, même nom de fichier`,
      JSON.stringify(after[kind]) === JSON.stringify(before[kind]),
      `${JSON.stringify(before[kind])} → ${JSON.stringify(after[kind])}`,
    );
  trial.check(
    "le nouveau titre est bien écrit dans la fiche",
    text?.includes("# Titre changé dans le texte personnes") === true,
    text ?? "absente",
  );
}

export const crmFicheTitleScenarios = (env: Env): Scenario[] => [
  {
    name: "CRM : changer le titre d'une fiche garde son nom de fichier",
    run: (t) => retitle(env, t),
  },
];
