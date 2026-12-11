// Aide des tests du pont : les commandes envoyées à Rust, relevées par une doublure de Tauri.
import { mockIPC } from "@tauri-apps/api/mocks";

/** Une commande envoyée à Rust, avec ses arguments. */
export interface Call {
  readonly command: string;
  readonly args: unknown;
}

/** Remplace Tauri : relève chaque commande et répond `answer` ; la liste se remplit au fil des appels. */
export function recordCalls(answer: unknown = null): Call[] {
  const calls: Call[] = [];
  mockIPC((command, args) => {
    calls.push({ command, args });
    return answer;
  });
  return calls;
}
