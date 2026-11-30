// La langue simulée pour les parcours : la langue de travail de Rust, les noms du journal, et la langue de l'interface
// gardée par Rust, qui survit au rechargement de la page comme `preferences.json`.
const LANGUAGE_KEY = "fake.interface-language";

export function fakeLanguage(): Record<string, (args: Record<string, string>) => unknown> {
  return {
    set_working_language: ({ language = "fr" }) => language,
    journal_names: () => ["Journal"],
    interface_language: () => sessionStorage.getItem(LANGUAGE_KEY),
    choose_interface_language: ({ language }) =>
      void (language
        ? sessionStorage.setItem(LANGUAGE_KEY, language)
        : sessionStorage.removeItem(LANGUAGE_KEY)),
  };
}
