// Essai de l'application réelle (fiche 0054) : les scénarios, dans l'ordre où ils se jouent. Les cinq premiers
// partagent l'espace de travail `notes` (le canvas fait par le premier sert aux deux suivants) ; le dernier
// ouvre l'espace de travail `recherche` ; celui du sélecteur d'espace de travail ajoute `essai-bis` avant lui. Les
// menus du clic droit (icônes) se jouent juste avant la recherche, sur les notes et l'onglet laissés par les autres. Le
// journal ouvre son propre espace de travail puis rouvre `essai`, juste avant la recherche.
import type { Scenario } from "../runner";
import { annotationsScenarios } from "./annotations";
import { annotationsDisplayScenarios } from "./annotations-display";
import { annotationsLinesScenarios } from "./annotations-lines";
import { annotationsReloadScenarios } from "./annotations-reload";
import { annotationsSplitScenarios } from "./annotations-split";
import { annotationsTypedScenarios } from "./annotations-typed";
import { canvasScenariosFor } from "./canvas";
import { crmScenarios } from "./crm";
import { crmTabsScenarios } from "./crm-tabs";
import { crmActionScenarios } from "./crm-action";
import { crmFicheTitleScenarios } from "./crm-fiche-title";
import { displayToolsScenarios } from "./display-tools";
import type { Env } from "./env";
import { exportScenarios } from "./export";
import { failureMessagesScenarios } from "./failure-messages";
import { filesCaseScenarios } from "./files-case";
import { foldersHeightScenarios } from "./folders-height";
import { inOutScenarios } from "./in-out";
import { inboxScenarios } from "./inbox";
import { journalScenarios } from "./journal";
import { linkMenuScenarios } from "./link-menu";
import { listsScenarios } from "./lists";
import { menuIconsScenarios } from "./menu-icons";
import { newContentMenuScenarios } from "./new-content-menu";
import { noteScenarios } from "./notes";
import { pdfReaderScenarios } from "./pdf-reader";
import { renameScenarios } from "./rename";
import { renameFailureScenarios } from "./rename-failure";
import { searchScenarios } from "./search";
import { settingsScenarios } from "./settings";
import { tagFieldScenarios } from "./tag-field";
import { trashCaseScenarios } from "./trash-case";
import { windowBarScenarios } from "./window-bar";
import { workspaceSwitcherScenarios } from "./workspace-switcher";

export function scenariosFor(env: Env): Scenario[] {
  return [
    ...canvasScenariosFor(env),
    ...exportScenarios(env),
    ...noteScenarios(env),
    ...pdfReaderScenarios(env),
    ...crmScenarios(env),
    ...crmTabsScenarios(env),
    ...crmActionScenarios(env),
    ...newContentMenuScenarios(env),
    ...linkMenuScenarios(env),
    ...tagFieldScenarios(env),
    ...settingsScenarios(env),
    ...inOutScenarios(env),
    ...inboxScenarios(env),
    ...windowBarScenarios(),
    ...displayToolsScenarios(),
    ...workspaceSwitcherScenarios(env),
    ...foldersHeightScenarios(),
    ...menuIconsScenarios(),
    ...renameScenarios(env),
    ...annotationsScenarios(env),
    ...annotationsTypedScenarios(),
    ...annotationsLinesScenarios(env),
    ...annotationsDisplayScenarios(env),
    ...annotationsReloadScenarios(env),
    ...listsScenarios(env),
    ...filesCaseScenarios(env),
    ...trashCaseScenarios(env),
    ...crmFicheTitleScenarios(env),
    ...renameFailureScenarios(env),
    ...annotationsSplitScenarios(env),
    ...failureMessagesScenarios(env),
    ...journalScenarios(env),
    ...searchScenarios(env),
  ];
}
