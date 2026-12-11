// Les textes de la partie « Brancher une IA » de l'écran de réglages, tels que le catalogue les donne
// au moment de l'appel : ce que les tests attendent à l'écran.
import { t } from "../src/i18n";
import { CLAUDE_CONFIG_FILE, CODEX_CONFIG_FILE } from "../src/screens/connection-settings";

export const connectionLoading = () => t("reglages-branchement-lecture");
export const connectionPurpose = () => t("reglages-branchement-objet");

export const workspacesTitle = () => t("reglages-branchement-espaces-titre");
export const workspacesHelp = () => t("reglages-branchement-espaces-aide");
export const workspacesLoading = () => t("reglages-branchement-espaces-lecture");
export const workspacesEmpty = () => t("reglages-branchement-espaces-vide");
/** L'information sous les cases : une IA extérieure lit le web sans que l'application le voie ni le retienne (fiche 0157). */
export const webReadingNotice = () => t("reglages-branchement-web");

/** Les phrases entières qui disent où coller chaque bloc, nom du fichier compris. */
export const claudeConfigWhere = () =>
  t("reglages-branchement-coller-claude", { fichier: CLAUDE_CONFIG_FILE });
export const codexConfigWhere = () =>
  t("reglages-branchement-coller-codex", { fichier: CODEX_CONFIG_FILE });
