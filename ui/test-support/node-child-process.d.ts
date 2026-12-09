// La seule fonction de Node que demande le choix d'un port libre (`free-port.ts`) : le projet n'ajoute pas
// `@types/node` pour cela.
declare module "node:child_process" {
  export function execFileSync(file: string, args: string[], options: { encoding: "utf8" }): string;
}
