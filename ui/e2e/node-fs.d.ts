// Les deux fonctions de Node que les parcours lisent (le catalogue de textes, `french-texts.ts`) : le projet n'ajoute
// pas `@types/node` pour cela.
declare module "node:fs" {
  export function readFileSync(path: URL, encoding: "utf8"): string;
  export function readdirSync(path: URL): string[];
}
