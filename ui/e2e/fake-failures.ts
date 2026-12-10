// Les échecs que le faux Rust des parcours joue sur demande, comme le vrai : une erreur de Rust (clé du texte et ses
// valeurs) rendue une fois par la prochaine commande de ce nom (paramètre `failures` de l'adresse), et un renommage
// qui échoue après l'écriture à chaque enregistrement (paramètre `renamingFails` : le nom que le titre demandait).

export interface FakeFailures {
  failures: Record<string, { key: string; params: Record<string, string> }>;
  renamingFails: string | null;
}

export const fakeFailuresState = (params: URLSearchParams): FakeFailures => ({
  failures: JSON.parse(params.get("failures") ?? "{}") as FakeFailures["failures"],
  renamingFails: params.get("renamingFails"),
});

/** Rend l'erreur demandée pour `command`, une seule fois. */
export function failOnce(backend: FakeFailures, command: string): void {
  const failure = backend.failures[command];
  if (failure === undefined) return;
  Reflect.deleteProperty(backend.failures, command);
  throw failure;
}
