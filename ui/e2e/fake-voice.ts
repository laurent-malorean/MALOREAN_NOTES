// Saisie vocale simulée pour les parcours (fiche 0103) : le moteur répond comme le contrat de la spécification
// (§ 13), sans micro. Les parcours jouent des événements écrits d'avance par `window.backend.emitVoice`.
// Comme le vrai moteur : une écoute à la fois, le texte provisoire en cours est rendu en `fixed` à l'arrêt, puis
// `ended`. Paramètre d'adresse `voice` : `old` (macOS trop ancien), `denied` (accès refusé), `undecided` (le
// premier clic fait demander l'accès, accordé).
import { emit } from "@tauri-apps/api/event";
import { detailText } from "../src/bridge/error-message";
import type {
  VoiceEventItem,
  VoiceInputStatusItem,
  VoiceLanguageItem,
  VoiceSettingsItem,
} from "../src/bridge";

type Handler = (args: Record<string, unknown>) => unknown;

export interface FakeVoiceState {
  access: "allowed" | "denied" | "undecided";
  tooOld: boolean;
  /** La langue choisie ; `null` : celle du Mac (français). */
  chosen: string | null;
  languages: VoiceLanguageItem[];
  listening: boolean;
  /** Le dernier texte provisoire envoyé : rendu en texte fixé à l'arrêt. */
  provisional: string;
  starts: number;
  stops: number;
  privacyOpened: number;
  prepared: string[];
  /** Le message dont la prochaine préparation de langue échoue. */
  failNextPrepare: string | null;
  /** Faux : le moteur ne dit rien après le démarrage, le parcours joue lui-même les événements (préparation…). */
  silentStart: boolean;
  /** Durée de la préparation d'une langue, en millisecondes. */
  prepareDelay: number;
  /** Le raccourci gardé (écrit comme dans les menus) ; `null` : celui de départ. */
  shortcut: string | null;
  beeps: boolean;
}

export interface FakeVoice {
  voice: FakeVoiceState;
  /** Envoie un événement de la saisie vocale à l'interface, comme le moteur. */
  emitVoice: (event: VoiceEventItem) => Promise<void>;
}

const MAC_LANGUAGE = "fr-FR";
const TOO_OLD = "Saisie vocale : macOS 26 minimum";
const DENIED = "La saisie vocale a besoin du micro et de la reconnaissance vocale.";

export function fakeVoiceState(params: URLSearchParams): FakeVoice {
  const mode = params.get("voice");
  const voice: FakeVoiceState = {
    access: mode === "denied" || mode === "undecided" ? mode : "allowed",
    tooOld: mode === "old",
    chosen: null,
    languages: [
      { id: "en-US", name: "anglais (États-Unis)", ready: false },
      { id: MAC_LANGUAGE, name: "français (France)", ready: true },
    ],
    listening: false,
    provisional: "",
    starts: 0,
    stops: 0,
    privacyOpened: 0,
    prepared: [],
    failNextPrepare: null,
    silentStart: false,
    prepareDelay: 0,
    shortcut: null,
    beeps: false,
  };
  return {
    voice,
    emitVoice: async (event) => {
      if (event.kind === "provisional") voice.provisional = event.text;
      if (event.kind === "fixed") voice.provisional = "";
      if (event.kind === "ended") voice.listening = false;
      await emit("voice-input-event", event);
    },
  };
}

function status(voice: FakeVoiceState): VoiceInputStatusItem {
  if (voice.tooOld)
    return { kind: "unavailable", code: "systemTooOld", error: detailText(TOO_OLD) };
  const language = voice.chosen ?? MAC_LANGUAGE;
  return {
    kind: "available",
    access: voice.access,
    language,
    languageName: voice.languages.find((each) => each.id === language)?.name ?? null,
    usingMacLanguage: voice.chosen === null,
    languages: voice.languages,
    listening: voice.listening,
  };
}

const DEFAULT_SHORTCUT = "Ctrl+Maj+D";
const TYPES_TEXT =
  "Cette touche tape du texte : ajoutez Ctrl ou Cmd (avec Option ou Maj si vous voulez). Seules une touche de modificateur (Cmd, Option, Ctrl, Maj) et F1 à F12 servent seules.";
const UNKNOWN_KEY =
  "Cette touche ne peut pas servir de raccourci : choisissez une touche de modificateur seule, F1 à F12, ou Ctrl ou Cmd avec une lettre, un chiffre ou F1 à F12.";
const FN_KEY =
  "La touche Fn ne peut pas servir de raccourci : l'application ne la voit pas. Choisissez une autre touche.";

function settings(voice: FakeVoiceState): VoiceSettingsItem {
  const shortcut = voice.shortcut ?? DEFAULT_SHORTCUT;
  return { shortcut, defaultShortcut: voice.shortcut === null, beeps: voice.beeps };
}

/** Pourquoi le moteur refuse ce raccourci (mêmes règles que le domaine, version courte) ; rien s'il est valable. */
function refusal(written: string): string | null {
  if (/^(Ctrl|Alt|Cmd|Maj) (gauche|droite)$/.test(written)) return null;
  const parts = written.split("+");
  const key = parts.pop() ?? "";
  if (key === "Fn" || parts.includes("Fn")) return FN_KEY;
  if (/^F([1-9]|1[0-2])$/.test(key)) return null;
  if (!/^[A-Z0-9]$/.test(key)) return UNKNOWN_KEY;
  return parts.includes("Ctrl") || parts.includes("Cmd") ? null : TYPES_TEXT;
}

/** Le raccourci et les bips, gardés comme le fait le moteur : une touche seule, F1 à F12 ou Ctrl ou Cmd avec une touche ; le raccourci de départ se garde comme « rien ». */
function fakeVoiceSettings(voice: FakeVoiceState): Record<string, Handler> {
  return {
    voice_input_settings: () => settings(voice),
    choose_voice_shortcut: ({ shortcut }) => {
      const written = (shortcut as string | null) ?? null;
      const refused = written === null ? null : refusal(written);
      if (refused !== null) throw { message: refused };
      voice.shortcut = written === DEFAULT_SHORTCUT ? null : written;
      return settings(voice);
    },
    choose_voice_beeps: ({ beeps }) => {
      voice.beeps = beeps as boolean;
      return settings(voice);
    },
  };
}

export function fakeVoice(state: FakeVoice): Record<string, Handler> {
  const { voice, emitVoice } = state;
  const unavailable = () => {
    if (voice.tooOld) throw { message: TOO_OLD };
  };
  const finish = async (events: VoiceEventItem[]) => {
    for (const event of events) await emitVoice(event);
  };
  return {
    voice_input_status: () => status(voice),
    ...fakeVoiceSettings(voice),
    choose_voice_language: ({ language }) => {
      unavailable();
      if (voice.listening)
        throw { message: "Arrêtez la saisie vocale avant de changer de langue." };
      voice.chosen = (language as string | null) ?? null;
      return null;
    },
    prepare_voice_language: async ({ language }) => {
      unavailable();
      await new Promise((resolve) => setTimeout(resolve, voice.prepareDelay));
      if (voice.failNextPrepare !== null) {
        const message = voice.failNextPrepare;
        voice.failNextPrepare = null;
        throw { message };
      }
      voice.prepared.push(language as string);
      for (const each of voice.languages) if (each.id === language) each.ready = true;
      return null;
    },
    start_voice_input: () => {
      unavailable();
      if (voice.listening) throw { message: "La saisie vocale est déjà en cours." };
      voice.listening = true;
      voice.starts += 1;
      // Comme le moteur : la main est rendue aussitôt, la suite arrive par des événements.
      if (voice.silentStart) return null;
      setTimeout(() => {
        if (voice.access === "denied") {
          const error = detailText(DENIED);
          void finish([{ kind: "failed", reason: "accessDenied", error }, { kind: "ended" }]);
          return;
        }
        voice.access = "allowed";
        void emitVoice({ kind: "listening" });
      }, 0);
      return null;
    },
    stop_voice_input: () => {
      if (!voice.listening) return null;
      voice.stops += 1;
      const rest = voice.provisional;
      setTimeout(() => {
        const flush: VoiceEventItem[] = rest === "" ? [] : [{ kind: "fixed", text: rest }];
        void finish([...flush, { kind: "ended" }]);
      }, 0);
      return null;
    },
    open_voice_privacy_settings: () => void (voice.privacyOpened += 1),
  };
}
