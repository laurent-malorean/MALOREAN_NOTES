// La partie « Brancher une IA » de l'écran de réglages (fiche 0056) : sans clé de branchement, une
// phrase et un bouton pour en créer une ; avec une clé, sa date, la clé et deux blocs de
// configuration à copier (Claude, Codex), et « Révoquer la clé ». Tout se fait à la souris.
import type { AiWorkspaceItem, ConnectionInfo, ConnectionKeyItem } from "../bridge";
import { t } from "../i18n";

// Les textes de cette partie tels que le catalogue les donne à la lecture du module, pour les tests ;
// l'écran, lui, les lit à chaque rendu (la langue peut changer).
export const connectionLoading = () => t("reglages-branchement-lecture");
export const connectionPurpose = () => t("reglages-branchement-objet");

export const workspacesTitle = () => t("reglages-branchement-espaces-titre");
export const workspacesHelp = () => t("reglages-branchement-espaces-aide");
export const workspacesLoading = () => t("reglages-branchement-espaces-lecture");
export const workspacesEmpty = () => t("reglages-branchement-espaces-vide");
/** L'information sous les cases : une IA extérieure lit le web sans que l'application le voie ni le retienne (fiche 0157). */
export const webReadingNotice = () => t("reglages-branchement-web");

/** Les fichiers où coller les blocs de configuration (documentation de Claude Code et de Codex). */
export const CLAUDE_CONFIG_FILE = ".mcp.json";
export const CODEX_CONFIG_FILE = "~/.codex/config.toml";

/** La phrase sous chaque bloc : où le coller ; le nom du fichier est mis en style code. */
interface Where {
  before: string;
  file: string;
  after: string;
}
/** Tient la place du nom du fichier dans la phrase du catalogue, pour la couper en deux autour du nom. */
const FILE_MARK = "\u0001";
/** La phrase coupée autour du nom du fichier : ce que le catalogue écrit avant, et après. */
function whereOf(sentence: string, file: string): Where {
  const [before, after] = sentence.split(FILE_MARK) as [string, string];
  return { before, file, after };
}
const claudeWhere = () =>
  whereOf(t("reglages-branchement-coller-claude", { fichier: FILE_MARK }), CLAUDE_CONFIG_FILE);
const codexWhere = () =>
  whereOf(t("reglages-branchement-coller-codex", { fichier: FILE_MARK }), CODEX_CONFIG_FILE);
/** Les phrases entières, nom du fichier compris, telles que le catalogue les donne à la lecture du module : pour les tests. */
export const claudeConfigWhere = () =>
  t("reglages-branchement-coller-claude", {
    fichier: CLAUDE_CONFIG_FILE,
  });
export const codexConfigWhere = () =>
  t("reglages-branchement-coller-codex", {
    fichier: CODEX_CONFIG_FILE,
  });

/** Ce que l'on copie : la clé, ou l'un des deux blocs de configuration. */
export type Copyable = "key" | "claude" | "codex";

export interface ConnectionHandlers {
  create(): void;
  revoke(): void;
  /** Coche (`allowed`) ou décoche l'espace de travail `name` pour les IA. */
  allow(name: string, allowed: boolean): void;
  /** Copie ; rend vrai si c'est fait (le bouton le confirme), faux sinon (l'erreur est dite ailleurs). */
  copy(what: Copyable): Promise<boolean>;
}

/** Combien de temps le bouton « Copier » dit « Copié » avant de redevenir « Copier ». */
export const COPIED_FOR_MS = 2000;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string,
): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  created.className = className;
  created.textContent = text;
  return created;
}

function button(text: string, label: string, onClick: () => void): HTMLButtonElement {
  const created = element("button", "tool", text);
  created.type = "button";
  created.setAttribute("aria-label", label);
  created.addEventListener("click", onClick);
  return created;
}

/** Le bouton « Copier » d'un texte : après la copie il passe au vert, « ✓ Copié », puis redevient « Copier ». */
function copyButton(title: string, copy: () => Promise<boolean>): HTMLButtonElement {
  const created = button(
    t("commun-copier"),
    t("reglages-branchement-copier-nom", { titre: title }),
    () => {
      void copy().then((copied) => {
        if (!copied) return;
        show(true);
        setTimeout(() => show(false), COPIED_FOR_MS);
      });
    },
  );
  // Lu à voix haute quand le bouton change de nom.
  created.setAttribute("aria-live", "polite");
  const show = (done: boolean) => {
    created.textContent = done ? t("reglages-branchement-copie") : t("commun-copier");
    created.setAttribute(
      "aria-label",
      done
        ? t("reglages-branchement-copie-nom", { titre: title })
        : t("reglages-branchement-copier-nom", { titre: title }),
    );
    created.classList.toggle("copied", done);
  };
  return created;
}

/** Un texte à copier, sous son titre (et sa phrase « où le coller », s'il en a une), avec son bouton « Copier ». */
function copyable(
  title: string,
  text: string,
  tag: "code" | "pre",
  copy: () => Promise<boolean>,
  where?: Where,
): HTMLElement {
  const block = element("div", "connection-copyable", "");
  const body = element(tag, "connection-text", text);
  body.setAttribute("aria-label", title);
  block.append(element("p", "setting-help", title));
  if (where) {
    const line = element("p", "setting-help connection-where", where.before);
    line.append(element("code", "", where.file), where.after);
    block.append(line);
  }
  block.append(body, copyButton(title, copy));
  return block;
}

/** Une case à cocher par espace de travail : les IA ne voient que les espaces cochés. */
function workspaceChecks(
  workspaces: readonly AiWorkspaceItem[] | null,
  handlers: ConnectionHandlers,
): HTMLElement {
  const block = element("div", "allowed-workspaces", "");
  block.append(
    element("p", "setting-help allowed-workspaces-title", t("reglages-branchement-espaces-titre")),
  );
  block.append(element("p", "setting-help", t("reglages-branchement-espaces-aide")));
  if (!workspaces) {
    block.append(element("p", "setting-help", t("reglages-branchement-espaces-lecture")));
  } else if (workspaces.length === 0) {
    block.append(element("p", "setting-help", t("reglages-branchement-espaces-vide")));
  }
  for (const workspace of workspaces ?? []) {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = workspace.allowed;
    box.addEventListener("change", () => handlers.allow(workspace.name, box.checked));
    const label = document.createElement("label");
    label.className = "allowed-workspace";
    label.append(box, element("span", "", workspace.name));
    block.append(label);
  }
  block.append(element("p", "setting-help connection-web-notice", t("reglages-branchement-web")));
  return block;
}

function withKey(key: ConnectionKeyItem, handlers: ConnectionHandlers): HTMLElement[] {
  return [
    element("p", "setting-help", t("reglages-branchement-cle-creee", { date: key.createdOn })),
    copyable(t("reglages-branchement-cle"), key.secret, "code", () => handlers.copy("key")),
    copyable(
      t("reglages-branchement-config-claude"),
      key.claudeConfig,
      "pre",
      () => handlers.copy("claude"),
      claudeWhere(),
    ),
    copyable(
      t("reglages-branchement-config-codex"),
      key.codexConfig,
      "pre",
      () => handlers.copy("codex"),
      codexWhere(),
    ),
    button(t("commun-revoquer-la-cle"), t("commun-revoquer-la-cle"), handlers.revoke),
  ];
}

/** Le cadre vide de cette partie, que `renderConnectionSettings` remplit à chaque changement. */
export function connectionSettingsGroup(): HTMLElement {
  const fieldset = document.createElement("fieldset");
  fieldset.className = "connection-settings";
  return fieldset;
}

/** Remplit `fieldset` ; `info` vaut `null` tant que l'état est lu. */
export function renderConnectionSettings(
  fieldset: HTMLElement,
  info: ConnectionInfo | null,
  workspaces: readonly AiWorkspaceItem[] | null,
  handlers: ConnectionHandlers,
): void {
  const legend = document.createElement("legend");
  legend.textContent = t("reglages-categorie-branchement");
  const purpose = element("p", "setting-help", t("reglages-branchement-objet"));
  const body = !info
    ? [element("p", "setting-help", t("reglages-branchement-lecture"))]
    : info.key
      ? withKey(info.key, handlers)
      : [button(t("reglages-branchement-creer"), t("reglages-branchement-creer"), handlers.create)];
  fieldset.replaceChildren(legend, purpose, workspaceChecks(workspaces, handlers), ...body);
}
