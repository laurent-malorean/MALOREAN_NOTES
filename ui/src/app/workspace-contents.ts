// Les contenus que l'espace de travail crée d'un geste : les notes à partir d'un modèle, la note du jour
// du journal et le reporting de la semaine ; tous trois ont leur rubrique dans les réglages.
import { createJournal, type JournalDeps } from "./journal";
import { createReporting, type ReportingDeps } from "./reporting";
import { createTemplates, type Templates, type TemplatesDeps } from "./templates";

export interface WorkspaceContentsDeps extends Pick<TemplatesDeps, "picker" | "show" | "run"> {
  readonly backend: TemplatesDeps["backend"] & JournalDeps["backend"] & ReportingDeps["backend"];
  readonly storage: TemplatesDeps["storage"] & JournalDeps["storage"];
  readonly screen: TemplatesDeps["screen"];
  readonly columns: TemplatesDeps["columns"] & JournalDeps["columns"] & ReportingDeps["columns"];
  readonly workspace: TemplatesDeps["workspace"] &
    JournalDeps["workspace"] &
    ReportingDeps["workspace"];
}

export interface WorkspaceContents {
  readonly templates: Templates;
  readonly journal: ReturnType<typeof createJournal>;
  readonly reporting: ReturnType<typeof createReporting>;
}

/** Les modèles, le journal et le reporting, créés avec ce que l'application leur partage. */
export function createWorkspaceContents(deps: WorkspaceContentsDeps): WorkspaceContents {
  const { backend, screen, columns, workspace, storage, run } = deps;
  return {
    templates: createTemplates(deps),
    journal: createJournal({ backend, storage, screen, columns, workspace }),
    reporting: createReporting({ backend, screen, columns, workspace, run }),
  };
}
