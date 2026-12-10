// Attendre un défilement animé (défilement doux, défilement au bord pendant un glissé) sur l'événement qui le termine,
// jamais sur une durée fixe : sous charge, ou en priorité d'arrière-plan, l'animation dépasse n'importe quelle durée
// choisie (une seconde de `vi.waitFor`, 150 ms d'attente). Seul le délai du test borne l'attente.

/** La fin du défilement doux de `element` (`scrollend`) ; à écouter avant le geste qui le lance. */
export function scrollEnd(element: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    element.addEventListener("scrollend", () => resolve(), { once: true });
  });
}

/** Le premier défilement de `element` après lequel `reached` est vrai ; tout de suite s'il l'est déjà. */
export function scrolledUntil(element: HTMLElement, reached: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (reached()) return resolve();
    const check = () => {
      if (!reached()) return;
      element.removeEventListener("scroll", check);
      resolve();
    };
    element.addEventListener("scroll", check);
  });
}
