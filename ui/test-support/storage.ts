// Aide des tests : le stockage de l'interface (`localStorage`) en mémoire, et un stockage refusé.
import type { KeyedStorage } from "../src/state/templates-folder";

/** Un stockage en mémoire ; `items` montre ce qui est gardé et sert à préparer un cas. */
export interface MemoryStorage extends KeyedStorage {
  readonly items: Map<string, string>;
}

/** Un stockage en mémoire, avec les valeurs `initial` déjà gardées. */
export function memoryStorage(initial: Record<string, string> = {}): MemoryStorage {
  const items = new Map(Object.entries(initial));
  return {
    items,
    get length() {
      return items.size;
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

/** Un stockage refusé (navigation privée, quota atteint) : toute lecture et toute écriture échouent ; rien n'est gardé. */
export function refusingStorage(): MemoryStorage {
  const refuse = (): never => {
    throw new Error("stockage refusé");
  };
  return {
    items: new Map(),
    get length() {
      return refuse();
    },
    key: refuse,
    getItem: refuse,
    setItem: refuse,
    removeItem: refuse,
  };
}
