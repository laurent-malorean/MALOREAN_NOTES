// Démarrage : les styles, la surveillance des modifications faites hors de l'application, puis le lancement
// (sorti de main.ts pour le garder court : doc/developpement/code.md).
import "../theme.css";
import "../style.css";
import type * as Bridge from "../bridge";
import { connectExternalChanges, type ExternalChangesDeps } from "./external-changes";
import { launch, type LaunchDeps } from "./launch";
import type { Messages } from "./messages";
import { fixWorkingLanguage } from "./working-language";

export type StartDeps = Omit<LaunchDeps, "error" | "bridge"> &
  Omit<ExternalChangesDeps, "backend" | "messages"> & {
    readonly bridge: Pick<
      typeof Bridge,
      | "reopenLastWorkspace"
      | "onWorkspaceChanged"
      | "listAllNotes"
      | "setWorkingLanguage"
      | "journalNames"
    >;
    readonly messages: Messages;
  };

/** Surveille les modifications extérieures, donne à Rust la langue de l'interface, puis lance l'application. */
export function start(deps: StartDeps): Promise<void> {
  const { bridge, messages } = deps;
  connectExternalChanges({ ...deps, backend: bridge, messages });
  return fixWorkingLanguage({ bridge, error: messages.error }).then(() =>
    launch({ ...deps, bridge, error: messages.error }),
  );
}
