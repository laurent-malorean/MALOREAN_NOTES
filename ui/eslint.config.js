import js from "@eslint/js";
import tseslint from "typescript-eslint";

// Mêmes limites qu'en Rust (doc/developpement/code.md).
export default tseslint.config(
  // Un commentaire `eslint-disable` qui ne désactive plus rien est une exception périmée : ESLint la refuse (par défaut il avertit seulement).
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    // Analyse typée : les règles qui ont besoin des types du projet (doc/developpement/code.md).
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ["eslint.config.js", "vitest.stryker.config.ts"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: false, requireDefaultForNonUnion: false },
      ],
      "@typescript-eslint/prefer-readonly": "error",
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      "max-lines": ["error", { max: 600 }],
      complexity: ["error", 10],
      "max-params": ["error", 6],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": "allow-with-description" },
      ],
    },
  },
  {
    // Dates, nombres, tri et noms de pays suivent la langue de l'interface (fiche 0120) : ils passent par `src/i18n/`,
    // jamais par une langue écrite en dur ni par `Intl` appelé directement.
    files: ["src/**/*.ts"],
    // motif : `src/i18n/` est le seul endroit qui appelle `Intl` et les dates ; un test peut citer une langue écrite en dur
    ignores: ["src/i18n/**", "**/*.test.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.object.name='Intl']",
          message:
            "Dates, nombres, tri et pays passent par src/i18n/dates.ts ou countries.ts (fiche 0120).",
        },
        {
          selector: "CallExpression[callee.property.name='localeCompare'][arguments.length>=2]",
          message:
            "Un tri suit la langue de l'interface : compareText de src/i18n/dates.ts (fiche 0120).",
        },
        {
          selector:
            "CallExpression[callee.property.name=/^toLocale(Upper|Lower)Case$/][arguments.length>=1]",
          message:
            "La casse suit la langue de l'interface : upperFirst ou lowerCase de src/i18n/dates.ts (fiche 0120).",
        },
        {
          selector: "CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/]",
          message:
            "Une date ou un nombre suit la langue de l'interface : src/i18n/dates.ts (fiche 0120).",
        },
        {
          // Remplacer tout le texte d'un éditeur efface ce qui suit ses positions (annotation en attente, annotations
          // lues, carte en modification, sélection) : une relecture ne remplace que ce qui diffère (fiche 0183).
          selector:
            "ObjectExpression:has(> Property[key.name='from'][value.value=0]):has(> Property[key.name='to'][value.property.name='length']):has(> Property[key.name='insert'])",
          message:
            "Ne remplacez pas tout le texte : differingPart de src/state/external-change.ts ne remplace que ce qui diffère (fiche 0183).",
        },
      ],
    },
  },
  {
    files: ["**/*.test.ts"],
    // motif : un fichier de test est une suite de cas, la longueur de sa fonction `describe` ne dit rien de sa clarté
    rules: { "max-lines-per-function": "off" },
  },
  // Sens des dépendances entre niveaux du design system (fiche 0164) : un composant de base n'emploie ni composant
  // assemblé ni écran, un composant assemblé n'emploie aucun écran. Les tests des composants assemblés en sont exceptés :
  // ils peuvent monter un écran pour vérifier l'emploi du composant. Aucun test de composant de base n'en a besoin
  // (retirer l'exception ne change aucun résultat, vérifié le 04/12/2026) : celui qui en aurait besoin l'ajoute, motivée.
  // Preuves : scripts/test-controle-composants.sh.
  {
    files: ["src/components/assembled/**/*.ts"],
    // motif : un test d'un composant assemblé monte un écran pour vérifier l'emploi du composant (voir le commentaire plus haut)
    ignores: ["**/*.test.ts"],
    rules: { "@typescript-eslint/no-restricted-imports": ["error", componentImports([])] },
  },
  {
    files: ["src/components/base/**/*.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        componentImports([
          {
            group: ["**/assembled/*", "**/assembled"],
            message: "Un composant de base n'emploie aucun composant assemblé (fiche 0164).",
          },
        ]),
      ],
    },
  },
);

/** Ce qu'un composant ne peut pas importer (fiche 0164), plus les interdits propres à son niveau (`extra`). */
function componentImports(extra) {
  return {
    patterns: [
      ...extra,
      {
        group: ["**/screens/*", "**/screens", "**/app/*", "**/app", "**/essai/*", "**/essai"],
        message:
          "Un composant n'emploie ni écran, ni module de l'application, ni code d'essai : il reçoit ce qu'il lui faut en paramètre (fiche 0164).",
      },
      {
        group: ["**/main", "**/entry"],
        message: "Un composant n'emploie pas l'assemblage de l'interface (fiche 0164).",
      },
      {
        group: ["**/bridge", "**/bridge/*"],
        allowTypeImports: true,
        message:
          "Un composant n'appelle pas Rust : seul `import type` est permis depuis bridge/ ; l'écran lui passe les données (fiche 0164).",
      },
    ],
  };
}
