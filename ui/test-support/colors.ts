// Couleurs calculées par le navigateur, pour les tests : valeur d'une variable du thème, luminance et contraste
// (formule du WCAG). Code de test seulement.

/** Une couleur du thème (`--nom`), telle que le navigateur la calcule pour la propriété donnée. */
export function themed(name: string, property: "color" | "backgroundColor" = "color"): string {
  const probe = document.createElement("i");
  probe.style[property] = `var(--${name})`;
  document.body.append(probe);
  const value = getComputedStyle(probe)[property];
  probe.remove();
  return value;
}

/** Les canaux d'une couleur calculée : `rgb(…)`, `rgba(…)` (0 à 255) ou `color(srgb …)` (0 à 1), puis l'opacité. */
export function channels(color: string): number[] {
  return color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
}

/** Rouge, vert, bleu entre 0 et 1, quelle que soit l'écriture de la couleur calculée. */
export function unitChannels(color: string): number[] {
  const raw = channels(color).slice(0, 3);
  return color.startsWith("color(") ? raw : raw.map((c) => c / 255);
}

/** L'opacité d'une couleur calculée (1 si elle n'en dit rien). */
export function alpha(color: string): number {
  const raw = channels(color);
  if (color.startsWith("color(")) return raw[3] ?? 1;
  return color.startsWith("rgba") ? (raw[3] ?? 1) : 1;
}

export function luminance(color: string): number {
  const [r, g, b] = unitChannels(color).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}
