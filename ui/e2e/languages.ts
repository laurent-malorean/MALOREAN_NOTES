// Les langues ajoutées au français et à l'anglais, telles que les parcours les rejouent (spécification multilingue, étapes 3
// et 4) : ce qu'il faut pour trouver un bouton, un onglet, une entrée de menu dans la langue, et les notes d'essai écrites
// dans la langue. Une langue de plus : une entrée de `LANGUAGES`, puis ses parcours (`languages.spec.ts`,
// `languages-layout.spec.ts`, `language.spec.ts`) la rejouent sans autre ligne.

/** Les noms des langues de la liste du réglage « Langue », chacun dans sa propre langue, dans l'ordre de la liste. */
export const LANGUAGE_NAMES = [
  "Français",
  "English",
  "Português (Brasil)",
  "Italiano",
  "Español",
  "Deutsch",
];

/** « Automatique » dans chaque langue de l'interface (le premier choix de la liste). */
export const AUTOMATIC: Readonly<Record<string, string>> = {
  fr: "Automatique",
  en: "Automatic",
  "pt-BR": "Automático",
  it: "Automatico",
  es: "Automático",
  de: "Automatisch",
};

export interface Language {
  /** Le code du catalogue, et celui de l'attribut `lang` de la page. */
  readonly code: string;
  /** Les langues préférées d'un Mac que cette langue reconnaît : la première est le code exact. */
  readonly macs: readonly string[];
  /** Le nom de la langue dans la liste du réglage. */
  readonly name: string;
  readonly settings: string;
  /** Le nom de la touche Majuscule dans un raccourci écrit (`Cmd+Maiusc+N`). */
  readonly shift: string;
  readonly trash: string;
  /** Les catégories des réglages, dans l'ordre de la colonne. */
  readonly tabs: readonly string[];
  readonly languageField: string;
  readonly newContent: string;
  /** Les entrées du menu de création, dans l'ordre : note, modèle, cahier de recherche, carte mentale, canvas, CRM, agenda 12. */
  readonly creation: readonly [string, string, string, string, string, string, string];
  readonly palette: string;
  readonly create: string;
  readonly agentMap: string;
  /** Le début du message d'erreur quand il n'y a pas de dossier des modèles. */
  readonly noTemplates: string;
  /** Les notes d'essai : titre et texte de la première, du dossier et de la note du dossier. */
  readonly notes: {
    readonly first: string;
    readonly firstText: string;
    readonly folder: string;
    readonly second: string;
    readonly secondText: string;
  };
  /** Les noms donnés aux contenus créés : canvas, carte mentale, CRM, cahier de recherche, agenda 12. */
  readonly names: readonly [string, string, string, string, string];
  /** Ce qu'on demande à Claude dans la colonne. */
  readonly question: string;
  /** Une date en toutes lettres, comme la langue l'écrit. */
  readonly date: RegExp;
}

export const LANGUAGES: readonly Language[] = [
  {
    code: "pt-BR",
    macs: ["pt-BR", "pt-PT"],
    name: "Português (Brasil)",
    settings: "Ajustes",
    shift: "Shift",
    trash: "Lixeira",
    tabs: [
      "Exibição",
      "Escrita",
      "Favoritos",
      "IN/OUT",
      "Inbox",
      "Entrada de voz",
      "Registro técnico",
      "Claude",
      "Codex",
      "Índice",
      "Conectar uma IA",
    ],
    languageField: "Idioma da interface",
    newContent: "Novo conteúdo",
    creation: [
      "Nota",
      "Nota a partir de um modelo",
      "Caderno de pesquisa",
      "Mapa mental",
      "Canvas",
      "CRM",
      "Agenda 12",
    ],
    palette: "Paleta de comandos",
    create: "Criar",
    agentMap: "Mapa de agentes",
    noTemplates: "Nenhuma pasta de modelos",
    notes: {
      first: "Compras",
      firstText: "pão",
      folder: "Projetos",
      second: "Ideias",
      secondText: "escrever",
    },
    names: [
      "Quadro de plano",
      "Mapa de ideias",
      "CRM de vendas",
      "Caderno do laboratório",
      "Feiras",
    ],
    question: "Conte os artigos",
    date: /\d{1,2}º? de (janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}/,
  },
  {
    code: "it",
    macs: ["it", "it-IT", "it-CH"],
    name: "Italiano",
    settings: "Impostazioni",
    shift: "Maiusc",
    trash: "Cestino",
    tabs: [
      "Visualizzazione",
      "Scrittura",
      "Preferiti",
      "IN/OUT",
      "Inbox",
      "Input vocale",
      "Registro tecnico",
      "Claude",
      "Codex",
      "Indice",
      "Collega un’IA",
    ],
    languageField: "Lingua dell’interfaccia",
    newContent: "Nuovo contenuto",
    creation: [
      "Nota",
      "Nota da modello",
      "Quaderno di ricerca",
      "Mappa mentale",
      "Canvas",
      "CRM",
      "Agenda 12",
    ],
    palette: "Riquadro comandi",
    create: "Crea",
    agentMap: "Mappa degli agenti",
    noTemplates: "Nessuna cartella dei modelli",
    notes: {
      first: "Spesa",
      firstText: "pane",
      folder: "Progetti",
      second: "Idee",
      secondText: "scrivere",
    },
    names: [
      "Lavagna del piano",
      "Mappa delle idee",
      "CRM vendite",
      "Quaderno del laboratorio",
      "Fiere",
    ],
    question: "Conta gli articoli",
    date: /\d{1,2}º? (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) \d{4}/,
  },
  {
    code: "es",
    macs: ["es", "es-ES", "es-MX", "es-419"],
    name: "Español",
    settings: "Ajustes",
    shift: "Mayús",
    trash: "Papelera",
    tabs: [
      "Pantalla",
      "Escritura",
      "Favoritos",
      "IN/OUT",
      "Inbox",
      "Entrada de voz",
      "Registro técnico",
      "Claude",
      "Codex",
      "Índice",
      "Conectar una IA",
    ],
    languageField: "Idioma de la interfaz",
    newContent: "Nuevo contenido",
    creation: [
      "Nota",
      "Nota desde una plantilla",
      "Cuaderno de investigación",
      "Mapa mental",
      "Canvas",
      "CRM",
      "Agenda 12",
    ],
    palette: "Paleta de comandos",
    create: "Crear",
    agentMap: "Mapa de agentes",
    noTemplates: "Ninguna carpeta de plantillas",
    notes: {
      first: "Compra",
      firstText: "pan",
      folder: "Proyectos",
      second: "Ideas",
      secondText: "escribir",
    },
    names: [
      "Pizarra del plan",
      "Mapa de ideas",
      "CRM de ventas",
      "Cuaderno del laboratorio",
      "Ferias",
    ],
    question: "Cuenta los artículos",
    date: /\d{1,2} de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) de \d{4}/,
  },
  {
    code: "de",
    macs: ["de", "de-DE", "de-AT", "de-CH"],
    name: "Deutsch",
    settings: "Einstellungen",
    shift: "Umschalt",
    trash: "Papierkorb",
    tabs: [
      "Anzeige",
      "Schreiben",
      "Favoriten",
      "IN/OUT",
      "Inbox",
      "Spracheingabe",
      "Protokoll",
      "Claude",
      "Codex",
      "Index",
      "KI verbinden",
    ],
    languageField: "Sprache der Oberfläche",
    newContent: "Neuer Inhalt",
    creation: [
      "Notiz",
      "Notiz aus Vorlage",
      "Forschungsheft",
      "Mindmap",
      "Canvas",
      "CRM",
      "Agenda 12",
    ],
    palette: "Befehlspalette",
    create: "Erstellen",
    agentMap: "Agentenkarte",
    noTemplates: "Kein Vorlagenordner",
    notes: {
      first: "Einkauf",
      firstText: "Brot",
      folder: "Projekte",
      second: "Ideen",
      secondText: "schreiben",
    },
    names: ["Plantafel", "Ideenkarte", "Vertriebs-CRM", "Laborheft", "Messen"],
    question: "Zähle die Artikel",
    date: /\d{1,2}\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember) \d{4}/,
  },
];
