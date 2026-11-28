import js from "@eslint/js";
import tseslint from "typescript-eslint";

// Mêmes limites qu'en Rust (doc/developpement/code.md).
export default tseslint.config(
  {
    ignores: ["node_modules/", "src/bridge/generated/"],
  },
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
      "eslint-comments/require-description": "off",
    },
  },
  {
    // Dates, nombres, tri et noms de pays suivent la langue de l'interface (fiche 0120) : ils passent par `src/i18n/`,
    // jamais par une langue écrite en dur ni par `Intl` appelé directement. Les trois fichiers de la liste lisent encore
    // `Intl.NumberFormat("fr-FR")` : à retirer d'ici dès que leur module (réglages) passe par `numberText`.
    files: ["src/**/*.ts"],
    ignores: [
      "src/i18n/**",
      "**/*.test.ts",
      ...["src/screens/settings-view.ts", "src/state/index-status.ts", "src/state/meaning.ts"],
    ],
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
      ],
    },
  },
  {
    files: ["**/*.test.ts"],
    rules: { "max-lines-per-function": "off" },
  },
);
