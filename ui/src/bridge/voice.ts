// Le pont vers la saisie vocale : l'état, les réglages, la langue, l'écoute et ses événements ; arguments au nom de ceux de Rust.
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { VoiceEventItem } from "./generated/VoiceEventItem";
import type { VoiceInputStatusItem } from "./generated/VoiceInputStatusItem";
import type { VoiceLanguageItem } from "./generated/VoiceLanguageItem";
import type { VoiceSettingsItem } from "./generated/VoiceSettingsItem";

export type { VoiceEventItem, VoiceInputStatusItem, VoiceLanguageItem, VoiceSettingsItem };

/** L'état de la saisie vocale : le micro peut-il servir, l'accès, la langue utilisée, les langues du Mac. */
export const voiceInputStatus = () => invoke<VoiceInputStatusItem>("voice_input_status");
/** Le raccourci et les bips de la saisie vocale. */
export const voiceInputSettings = () => invoke<VoiceSettingsItem>("voice_input_settings");
/** Choisit le raccourci de la saisie vocale (`null` : Ctrl+Maj+D) ; rend les réglages, le raccourci écrit comme dans les menus. */
export const chooseVoiceShortcut = (shortcut: string | null) =>
  invoke<VoiceSettingsItem>("choose_voice_shortcut", { shortcut });
/** Choisit si la saisie vocale bippe au début et à la fin. */
export const chooseVoiceBeeps = (beeps: boolean) =>
  invoke<VoiceSettingsItem>("choose_voice_beeps", { beeps });
/** Choisit la langue de la saisie vocale (`id` comme `fr-FR`) ; `null` : la langue du Mac. Refusé pendant l'écoute. */
export const chooseVoiceLanguage = (language: string | null) =>
  invoke<null>("choose_voice_language", { language });
/** Prépare le modèle d'une langue (le télécharge s'il manque) ; rend la main quand il est prêt. */
export const prepareVoiceLanguage = (language: string) =>
  invoke<null>("prepare_voice_language", { language });
/** Démarre la saisie vocale et rend la main aussitôt ; la suite arrive par `onVoiceInputEvent`. */
export const startVoiceInput = () => invoke<null>("start_voice_input");
/** Arrête la saisie vocale en cours (sans effet s'il n'y en a pas) : le texte provisoire est fixé, puis vient la fin. */
export const stopVoiceInput = () => invoke<null>("stop_voice_input");
/** Ouvre la page Confidentialité des réglages de macOS, où l'on rend l'accès au micro. */
export const openVoicePrivacySettings = () => invoke<null>("open_voice_privacy_settings");
/** Même nom côté Rust (`VOICE_INPUT_EVENT`). */
const VOICE_INPUT_EVENT = "voice-input-event";
/** Les événements de la saisie vocale, dans l'ordre, jusqu'à `ended`. */
export const onVoiceInputEvent = (handler: (event: VoiceEventItem) => void) =>
  listen<VoiceEventItem>(VOICE_INPUT_EVENT, (event) => handler(event.payload));
