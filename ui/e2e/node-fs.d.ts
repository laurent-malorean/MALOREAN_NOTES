// Les fonctions de Node que les parcours (le catalogue de textes, `french-texts.ts`) et la configuration de Vitest (les
// fichiers à gestes réels, `test-support/gesture-files.ts`) lisent : le projet n'ajoute pas `@types/node` pour cela.
declare module "node:fs" {
  export function readFileSync(path: URL, encoding: "utf8"): string;
  export function readdirSync(path: URL, options?: { recursive: true }): string[];
}
