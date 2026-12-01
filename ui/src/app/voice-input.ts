// Saisie vocale (fiche 0103, spécification « saisie-vocale ») : le micro de la bande du haut, le texte du moteur
// écrit dans l'éditeur de la colonne active, les messages et l'onglet « Saisie vocale » des réglages.
// Les règles (ordre des événements, silence, texte provisoire fixé à l'arrêt) sont celles du moteur.
import type * as Bridge from "../bridge";
import type { VoiceEventItem, VoiceInputStatusItem, VoiceSettingsItem } from "../bridge";
import { errorMessage } from "../bridge/error-message";
import type { Dictation } from "../editor/voice/dictation";
import { createFieldDictation, type EntryDictation } from "../editor/voice/entry-dictation";
import { dictatableField, type TextField } from "../editor/voice/text-field";
import { t } from "../i18n";
import { microphoneButtons, showMicrophone } from "../screens/microphone";
import type { Pane } from "../screens/note-pane";
import {
  type VoiceChoices,
  voiceGroup,
  type VoiceSetting,
  type VoiceSettingState,
} from "../screens/voice-setting";
import { type Columns, shownNote } from "../state/columns";
import { chooseShortcut } from "../state/commands";
import {
  deniedMessage,
  levelOf,
  microphoneOf,
  openMacosSettings,
  sessionAfter,
  type VoiceSession,
} from "../state/voice-input";
import { conflictOf } from "../state/voice-shortcut";
import type { OpenColumns } from "./columns";
import type { MessageAction, MessageKind } from "./messages";
import { type Beeper, createBeeper } from "./voice-beep";

export interface VoiceInputDeps {
  readonly backend: Pick<
    typeof Bridge,
    | "voiceInputStatus"
    | "startVoiceInput"
    | "stopVoiceInput"
    | "onVoiceInputEvent"
    | "openVoicePrivacySettings"
    | "chooseVoiceLanguage"
    | "prepareVoiceLanguage"
    | "voiceInputSettings"
    | "chooseVoiceShortcut"
    | "chooseVoiceBeeps"
    | "errorMessage"
  >;
  readonly columns: Pick<OpenColumns, "activePane" | "current">;
  /** Un élément de l'écran : les micros (ceux de la barre de mise en forme de chaque colonne, ceux des cahiers) se cherchent dans son document. */
  readonly bar: HTMLElement;
  /** Les bips du début et de la fin ; ceux de Web Audio si rien n'est donné. */
  readonly beeper?: Beeper;
  show(message: string, kind?: MessageKind, action?: MessageAction): void;
  error(error: unknown): void;
  run(action: Promise<unknown>): void;
}

export interface VoiceInput {
  /** Le clic sur le micro, ou son raccourci : démarre l'écoute au curseur, ou l'arrête. */
  toggle(): void;
  /** Échap : arrête l'écoute en cours ; faux s'il n'y en avait pas. */
  escape(): boolean;
  /** Les colonnes ont changé : l'écoute s'arrête si l'on a changé de contenu. */
  follow(columns: Columns): void;
  /** Ce que montre la colonne active a changé : le micro se règle (éditeur de texte ou champ de texte, ou rien où écrire). */
  refresh(): void;
  /** Le focus est dans un champ de texte où la dictée peut écrire (fiche 0140) : le raccourci marche même dans une fenêtre ouverte. */
  inField(): boolean;
  /** Pourquoi la langue de l'interface ne peut pas changer maintenant (une écoute dure ou se prépare), ou rien. */
  languageRefusal(): string | null;
  /** L'onglet « Saisie vocale » des réglages. */
  settingsGroups(): HTMLElement[];
}

/** Le champ de texte ordinaire où écrit l'écoute (fiche 0140), avec la dictée liée à lui le temps de l'écoute. */
interface FieldTarget {
  readonly element: TextField;
  readonly dictation: EntryDictation;
}

/** Où écrit l'écoute en cours : le champ de texte qui avait le focus au départ, sinon l'éditeur de la colonne qui était active (ou la zone de saisie de son cahier de recherche). */
interface Target {
  readonly pane: Pane;
  readonly column: number;
  readonly dictation: Dictation;
  readonly field: FieldTarget | null;
}

/**
 * Les micros posés ailleurs que dans la bande du haut : celui de la zone de saisie d'un cahier de recherche (fiche 0131) et celui
 * de l'en-tête de la fenêtre d'une action du CRM (fiche 0140), dont le fond assombri garde la souris. Chacun est le même que celui de
 * la bande du haut, en plus.
 */
const ZONE_MICROPHONE = ".notebook-entry-microphone, .panel-microphone";

const ACTIVE: ReadonlySet<VoiceSession> = new Set(["starting", "preparing", "listening"]);

class VoiceInputGestures implements VoiceInput {
  private engine: VoiceInputStatusItem | null = null;
  private session: VoiceSession = "idle";
  private denied = false;
  private editable = false;
  private level = 0;
  private target: Target | null = null;
  /** Surveille la disparition du champ dicté. */
  private observer: MutationObserver | null = null;
  /** Un échec est en cours : l'état du moteur est relu une fois l'écoute finie. */
  private failed = false;
  private setting: VoiceSetting | null = null;
  private preparing: string | null = null;
  private failure: string | null = null;
  /** Le raccourci et les bips choisis ; rien tant que la lecture n'a pas répondu. */
  private choices: VoiceSettingsItem | null = null;
  private shortcutError: string | null = null;
  /** L'écoute a commencé : la fin appelle son bip. */
  private heard = false;
  private readonly beeper: Beeper;
  private readonly ready: Promise<void>;

  constructor(private readonly deps: VoiceInputDeps) {
    this.beeper = deps.beeper ?? createBeeper(() => new AudioContext());
    deps.backend.onVoiceInputEvent((event) => this.handle(event)).catch(deps.error);
    this.ready = this.readStatus();
    void this.readChoices();
    // L'application passe à l'arrière-plan : l'écoute s'arrête (pas pendant la demande d'accès de macOS).
    document.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest(ZONE_MICROPHONE) !== null)
        this.toggle();
    });
    window.addEventListener("blur", () => this.background());
    document.addEventListener("visibilitychange", () => document.hidden && this.background());
    // Un champ de texte prend ou perd le focus : le micro se règle ; la dictée d'un champ s'arrête quand il le perd.
    document.addEventListener("focusin", () => this.refresh());
    document.addEventListener("keydown", (event) => this.escapeField(event), true);
    document.addEventListener("focusout", (event) => this.focusLeft(event));
  }

  toggle(): void {
    // Le clic ou le raccourci est le geste qui permet au son de partir plus tard, à l'écoute.
    if (this.choices?.beeps) this.beeper.unlock();
    this.deps.run(this.press());
  }

  escape(): boolean {
    if (!ACTIVE.has(this.session)) return false;
    this.stop();
    return true;
  }

  refresh(next: Element | null = this.focused()): void {
    this.editable =
      dictatableField(next) !== null || this.deps.columns.activePane().dictation() !== null;
    this.paint();
  }

  inField(): boolean {
    return dictatableField(this.focused()) !== null;
  }

  follow(columns: Columns): void {
    const { target } = this;
    // Un champ de texte ne tient ni à une note ni à une colonne : il s'arrête quand le champ perd le focus ou disparaît.
    if (target === null || target.field !== null) return;
    const column = columns.list.find((each) => each.id === target.column);
    const unchanged =
      column !== undefined &&
      columns.active === target.column &&
      shownNote(column) === target.pane.note();
    if (unchanged) return;
    // Le texte provisoire est fixé dans la note qu'on quitte, qui est encore montrée ; le moteur n'écrit plus rien.
    this.abandon(target);
  }

  /** Le texte provisoire est fixé là où il est, le moteur n'écrit plus rien, l'écoute s'arrête. */
  private abandon(target: Target): void {
    target.dictation.end();
    this.release();
    this.target = null;
    this.stop();
  }

  /** Le champ de texte qui a le focus, s'il peut recevoir la dictée : la dictée liée à lui, le temps de l'écoute. */
  private fieldTarget(): FieldTarget | null {
    const element = dictatableField(this.focused());
    if (element === null) return null;
    const dictation = createFieldDictation();
    dictation.bind(element);
    return { element, dictation };
  }

  private focused(): Element | null {
    return this.deps.bar.ownerDocument.activeElement;
  }

  /** Le champ dicté quitte le focus : la dictée s'arrête. (Cliquer le micro ne change pas le focus : `mousedown` sans effet.) */
  private focusLeft(event: FocusEvent): void {
    const { target } = this;
    if (target?.field?.element === event.target) this.abandon(target);
    else this.refresh(event.relatedTarget instanceof Element ? event.relatedTarget : null);
  }

  /** Échap dans le champ dicté arrête la dictée, avant la fenêtre qui contient le champ (une chose à la fois) ; ailleurs il passe son chemin. */
  private escapeField(event: KeyboardEvent): void {
    const { target } = this;
    if (event.key !== "Escape" || target?.field?.element !== event.target) return;
    event.stopPropagation();
    event.preventDefault();
    this.escape();
  }

  /** Le champ dicté disparaît du document sans perdre le focus par un événement : la dictée s'arrête. */
  private watch(element: TextField): void {
    const observer = new MutationObserver(() => {
      const { target } = this;
      if (target?.field?.element === element && !element.isConnected) this.abandon(target);
    });
    observer.observe(element.ownerDocument.body, { childList: true, subtree: true });
    this.observer = observer;
  }

  /** La dictée du champ est déliée de lui et le champ n'est plus surveillé. */
  private release(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.target?.field?.dictation.unbind();
  }

  languageRefusal(): string | null {
    const busy = ACTIVE.has(this.session) || this.preparing !== null;
    return busy ? t("reglages-langue-refus-saisie-vocale") : null;
  }

  settingsGroups(): HTMLElement[] {
    const { run } = this.deps;
    const group = voiceGroup({
      choose: (language) => run(this.choose(language)),
      prepare: (language) => run(this.prepare(language)),
      chooseShortcut: (shortcut) => run(this.chooseShortcut(shortcut)),
      resetShortcut: () => run(this.chooseShortcut(null)),
      chooseBeeps: (beeps) => run(this.chooseBeeps(beeps)),
    });
    this.setting = group;
    this.showSetting();
    this.showChoices();
    run(this.readStatus());
    return [group.element];
  }

  private async press(): Promise<void> {
    if (this.session === "ending") return;
    if (ACTIVE.has(this.session)) return this.stop();
    await this.ready;
    if (this.denied) await this.readStatus();
    this.refresh();
    const microphone = microphoneOf(this.input());
    if (microphone.kind !== "unavailable") return this.start();
    if (microphone.enabled) return this.showDenied();
    this.deps.show(microphone.title, "info");
  }

  private async start(): Promise<void> {
    const { columns, backend } = this.deps;
    const pane = columns.activePane();
    const field = this.fieldTarget();
    const dictation = field?.dictation ?? pane.dictation();
    if (dictation === null) return;
    this.target = { pane, column: columns.current().active, dictation, field };
    dictation.begin();
    if (field !== null) this.watch(field.element);
    this.session = "starting";
    this.paint();
    try {
      await backend.startVoiceInput();
    } catch (error) {
      dictation.drop();
      this.release();
      this.target = null;
      this.session = "idle";
      this.paint();
      this.deps.error(error);
    }
  }

  private stop(): void {
    if (!ACTIVE.has(this.session)) return;
    this.session = "ending";
    this.paint();
    this.deps.run(
      this.deps.backend.stopVoiceInput().catch((error: unknown) => {
        this.deps.error(error);
        return this.resync();
      }),
    );
  }

  /** L'arrêt demandé a échoué : le moteur dit s'il écoute encore. */
  private async resync(): Promise<void> {
    await this.readStatus();
    if (this.engine?.kind === "available" && this.engine.listening) this.session = "listening";
    else this.endListening();
    this.paint();
  }

  private background(): void {
    if (this.session === "listening") this.stop();
  }

  private handle(event: VoiceEventItem): void {
    this.session = sessionAfter(this.session, event);
    this.beep(event);
    this.show(event);
    this.paint();
  }

  /** Un bip quand le micro écoute, un autre quand la dictée finit après avoir écouté (silence et erreur compris). */
  private beep(event: VoiceEventItem): void {
    const wanted = this.choices?.beeps === true;
    if (event.kind === "listening" && !this.heard) {
      this.heard = true;
      if (wanted) this.beeper.play("start");
    } else if (event.kind === "ended") {
      if (this.heard && wanted) this.beeper.play("end");
      this.heard = false;
    }
  }

  /** Ce que chaque événement fait au-delà de l'état : écrire dans l'éditeur, dire un message, finir. */
  private show(event: VoiceEventItem): void {
    const dictation = this.target?.dictation;
    if (event.kind === "provisional") dictation?.provisional(event.text);
    else if (event.kind === "fixed") dictation?.fixed(event.text);
    else if (event.kind === "level") this.level = levelOf(event.value);
    else if (event.kind === "silence") this.deps.show(t("saisie-vocale-silence"), "info");
    else if (event.kind === "failed") this.fail(event.reason, errorMessage(event.error));
    else if (event.kind === "ended") this.endListening();
  }

  private endListening(): void {
    this.target?.dictation.end();
    this.release();
    this.target = null;
    this.session = "idle";
    this.level = 0;
    // Le champ dicté a pu disparaître ou perdre le focus pendant l'écoute : le micro se règle sur ce qui a le focus maintenant.
    this.refresh();
    if (this.failed) {
      this.failed = false;
      this.deps.run(this.readStatus());
    }
  }

  /** Le moteur s'arrête sur une erreur : son message est montré tel quel, avec ce qu'on peut faire. */
  private fail(reason: string, message: string): void {
    this.failed = true;
    if (reason === "accessDenied") {
      this.denied = true;
      return this.showDenied(message);
    }
    const retry =
      reason === "languageDownload"
        ? { label: t("commun-reessayer"), run: () => this.start() }
        : undefined;
    this.deps.show(message, "error", retry);
  }

  private showDenied(message = deniedMessage()): void {
    const { backend } = this.deps;
    this.deps.show(message, "error", {
      label: openMacosSettings(),
      run: () => backend.openVoicePrivacySettings(),
    });
  }

  /** Relit ce que dit le moteur ; une erreur est montrée. */
  private readStatus(): Promise<void> {
    return this.deps.backend
      .voiceInputStatus()
      .then((status) => {
        this.engine = status;
        this.denied = status.kind === "available" && status.access === "denied";
        this.paint();
        this.showSetting();
      })
      .catch(this.deps.error);
  }

  /** Lit le raccourci et les bips choisis ; une erreur est montrée. */
  private readChoices(): Promise<void> {
    return this.deps.backend
      .voiceInputSettings()
      .then((choices) => this.applyChoices(choices))
      .catch(this.deps.error);
  }

  /** Les réglages gardés deviennent ceux de l'application : le raccourci partout (bulle, palette, menus), puis l'onglet. */
  private applyChoices(choices: VoiceSettingsItem): void {
    this.choices = choices;
    chooseShortcut("voice-input", choices.defaultShortcut ? null : choices.shortcut);
    this.paint();
    this.showChoices();
  }

  private showChoices(): void {
    const { choices } = this;
    const view: VoiceChoices | null =
      choices === null ? null : { ...choices, shortcutError: this.shortcutError };
    this.setting?.showChoices(view);
  }

  /** Garde le raccourci pressé (`null` : celui de départ), sauf s'il est pris ou invalide : le refus est dit dans l'onglet. */
  private async chooseShortcut(shortcut: string | null): Promise<void> {
    const conflict = shortcut === null ? null : conflictOf(shortcut);
    this.shortcutError = conflict;
    if (conflict === null) {
      try {
        this.applyChoices(await this.deps.backend.chooseVoiceShortcut(shortcut));
        return;
      } catch (error) {
        this.shortcutError = this.deps.backend.errorMessage(error);
      }
    }
    this.showChoices();
  }

  private async chooseBeeps(beeps: boolean): Promise<void> {
    // La case cochée est un geste : le son pourra partir à l'écoute.
    if (beeps) this.beeper.unlock();
    try {
      this.applyChoices(await this.deps.backend.chooseVoiceBeeps(beeps));
    } catch (error) {
      this.deps.error(error);
      this.showChoices();
    }
  }

  private async choose(language: string | null): Promise<void> {
    try {
      await this.deps.backend.chooseVoiceLanguage(language);
    } catch (error) {
      this.deps.error(error);
    }
    await this.readStatus();
  }

  private async prepare(language: string): Promise<void> {
    this.preparing = language;
    this.failure = null;
    this.showSetting();
    try {
      await this.deps.backend.prepareVoiceLanguage(language);
    } catch (error) {
      this.failure = this.deps.backend.errorMessage(error);
    }
    this.preparing = null;
    await this.readStatus();
  }

  private showSetting(): void {
    const state = this.settingState();
    this.setting?.show(state);
  }

  private settingState(): VoiceSettingState {
    const { engine } = this;
    if (engine === null) return { kind: "loading" };
    if (engine.kind === "unavailable")
      return { kind: "unavailable", message: errorMessage(engine.error) };
    return {
      kind: "ready",
      languages: engine.languages,
      chosen: engine.usingMacLanguage ? null : engine.language,
      used: engine.language,
      usedName: engine.languageName,
      preparing: this.preparing,
      failure: this.failure,
    };
  }

  private input() {
    return {
      engine: this.engine,
      session: this.session,
      denied: this.denied,
      editable: this.editable,
    };
  }

  private paint(): void {
    const microphone = microphoneOf(this.input());
    for (const button of microphoneButtons(this.deps.bar))
      showMicrophone(button, microphone, this.level);
    for (const zone of this.deps.bar.ownerDocument.querySelectorAll<HTMLElement>(ZONE_MICROPHONE))
      showMicrophone(zone, microphone, this.level);
  }
}

/** Branche la saisie vocale : les événements du moteur, son état, le micro. */
export function createVoiceInput(deps: VoiceInputDeps): VoiceInput {
  return new VoiceInputGestures(deps);
}
