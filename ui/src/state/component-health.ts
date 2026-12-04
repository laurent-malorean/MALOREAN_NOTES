// L'état des composants (fiche 0169), tel que la catégorie « Journal technique » des réglages le dit : Rust donne, pour chaque
// composant, un état et une raison en identifiants fixes ; ce module en fait des textes du catalogue. Chaque identifiant a sa clé
// (un `Record` complet : une raison de plus côté Rust est une erreur de compilation ici tant qu'elle n'a pas son texte).
import type {
  ComponentHealthItem,
  ComponentItem,
  HealthReasonItem,
  HealthStatusItem,
} from "../bridge";
import { t } from "../i18n";

const COMPONENT_TEXTS: Record<ComponentItem, () => string> = {
  workspace: () => t("reglages-composant-workspace"),
  "notes-index": () => t("reglages-composant-notes-index"),
  "meaning-search": () => t("reglages-composant-meaning-search"),
  "app-tools": () => t("reglages-composant-app-tools"),
  "technical-log": () => t("reglages-composant-technical-log"),
  preferences: () => t("reglages-composant-preferences"),
};

const STATUS_TEXTS: Record<HealthStatusItem, () => string> = {
  operational: () => t("reglages-etat-operational"),
  degraded: () => t("reglages-etat-degraded"),
  unavailable: () => t("reglages-etat-unavailable"),
  unknown: () => t("reglages-etat-unknown"),
};

const REASON_TEXTS: Record<HealthReasonItem, () => string> = {
  "no-workspace-open": () => t("reglages-raison-no-workspace-open"),
  "workspace-readable": () => t("reglages-raison-workspace-readable"),
  "workspace-unreadable": () => t("reglages-raison-workspace-unreadable"),
  "index-answers": () => t("reglages-raison-index-answers"),
  "index-to-rebuild": () => t("reglages-raison-index-to-rebuild"),
  "index-unreadable": () => t("reglages-raison-index-unreadable"),
  "meaning-model-missing": () => t("reglages-raison-meaning-model-missing"),
  "meaning-ready": () => t("reglages-raison-meaning-ready"),
  "meaning-vectors-incomplete": () => t("reglages-raison-meaning-vectors-incomplete"),
  "meaning-unreadable": () => t("reglages-raison-meaning-unreadable"),
  "tools-listening": () => t("reglages-raison-tools-listening"),
  "tools-closed": () => t("reglages-raison-tools-closed"),
  "log-writable": () => t("reglages-raison-log-writable"),
  "log-mute": () => t("reglages-raison-log-mute"),
  "log-folder-unusable": () => t("reglages-raison-log-folder-unusable"),
  "preferences-readable": () => t("reglages-raison-preferences-readable"),
  "preferences-set-aside": () => t("reglages-raison-preferences-set-aside"),
  "preferences-unreadable": () => t("reglages-raison-preferences-unreadable"),
  "not-checkable": () => t("reglages-raison-not-checkable"),
};

/** Une ligne de la liste : le composant, son état et la raison de cet état, en textes de la langue de l'interface. */
export interface HealthLine {
  readonly name: string;
  readonly status: HealthStatusItem;
  readonly statusText: string;
  readonly reason: string;
}

/** La ligne d'un composant. */
export function healthLine(item: ComponentHealthItem): HealthLine {
  return {
    name: COMPONENT_TEXTS[item.component](),
    status: item.status,
    statusText: STATUS_TEXTS[item.status](),
    reason: REASON_TEXTS[item.reason](),
  };
}
