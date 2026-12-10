import { execFileSync } from "node:child_process";

// `process` de Node, sans `@types/node` (voir node-child-process.d.ts).
const { env, execPath } = (
  globalThis as unknown as {
    process: { env: Record<string, string | undefined>; execPath: string };
  }
).process;

// Port réseau des serveurs de test (fiche 0177) : plusieurs dossiers de travail jouent leurs tests d'écran en même temps,
// aucun ne réclame donc un port fixe. Le système donne un port libre (demande du port 0) ; il est gardé dans la
// variable d'environnement `variable`, que les processus de Playwright lancés ensuite héritent : ils relisent cette
// configuration et doivent trouver le même port que le serveur et l'adresse des pages.
const ASK_SYSTEM =
  'const s = require("node:net").createServer(); s.listen(0, () => { console.log(s.address().port); s.close(); });';

/** Le port gardé dans `variable`, ou un port libre choisi par le système et gardé là pour les processus suivants. */
export function freePort(variable: string): number {
  const kept = env[variable];
  if (kept) return Number(kept);
  const port = Number(execFileSync(execPath, ["-e", ASK_SYSTEM], { encoding: "utf8" }).trim());
  env[variable] = String(port);
  return port;
}
