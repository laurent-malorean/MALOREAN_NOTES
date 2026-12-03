// Atteint par Tab (fiche 0166) : le seul endroit qui met un contrôle dans l'ordre de Tab. WebKit, réglé comme le Mac
// par défaut (« Tabulation pour les éléments » éteint, comme dans la fenêtre de l'application), ne s'arrête que sur les
// champs de texte et les listes déroulantes ; un bouton, une case à cocher, un bouton radio, un curseur ou un lien n'y
// entrent que s'ils portent un `tabindex`. Les composants de base l'appellent à la création (bouton, contrôles de
// choix) ; un élément créé ailleurs l'appelle sur sa ligne de création (`scripts/controle-tabulation.sh` le vérifie).

/**
 * Met l'élément dans l'ordre de Tab (`tabindex="0"`) et le rend. Un `tabindex` déjà posé est gardé : un composant qui
 * tient lui-même l'ordre de Tab (barre de contrôles de la vue, jours du calendrier, onglets) a le dernier mot.
 */
export function reachable<T extends HTMLElement>(element: T): T {
  if (!element.hasAttribute("tabindex")) element.tabIndex = 0;
  return element;
}
