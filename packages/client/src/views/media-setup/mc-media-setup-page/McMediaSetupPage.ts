import { SignalWatcher } from "@lit-labs/signals";
import { html, LitElement, type PropertyDeclarations, type TemplateResult } from "lit";
import { BaseStyles, type ControlGlyph } from "@mc/ui";
import {
  CARD_LANGUAGES,
  CARD_LANGUAGE_NAMES,
  deviceCardLanguage,
  type CardLanguage,
} from "../../../art/card-language.js";
import "../../../components/media-setup/mc-media-frame/mc-media-frame.js";
import "../../../components/media-setup/mc-media-language/mc-media-language.js";
import "../../../components/media-setup/mc-media-parts/mc-media-parts.js";
import "../../../components/media-setup/mc-media-splash/mc-media-splash.js";
import "../../../components/media-setup/mc-media-why/mc-media-why.js";
import "../../../components/table-view/mc-table-choice/mc-table-choice.js";
import type { TableChoiceDetail } from "../../../components/table-view/mc-table-choice/mc-table-choice.types.js";
import type {
  MediaPartRow,
  MediaSplashPart,
  MediaStartDetail,
} from "../../../components/media-setup/media-setup.types.js";
import { en } from "../../../i18n/en.js";
import { t, type MessageKey } from "../../../i18n/translate.js";
import { touchInUse } from "../../../platform/input-device.js";
import { PressSpan } from "../../../dom/press-span.js";
import type { MediaDownloadStore } from "../../../shared/stores/media-download.store.js";
import {
  duePacks,
  installerBytes,
  readableBox,
  remainingBytes,
  type MediaPart,
  type PartProgress,
} from "../../../view/media-download-model.js";
import { partialBytes, roomShort } from "../../../view/media-settings-model.js";
import {
  bytesLabel,
  currentLabelOf,
  defaultParts,
  endMediaRestart,
  markPartsAsked,
  markPlayNow,
  markSetupFinished,
  forgetWaitKnown,
  markWaitKnown,
  markWhySeen,
  missingCardPacks,
  minutesLeft,
  offeredParts,
  percentLabel,
  readMediaSetup,
  speedLabel,
} from "../../../view/media-setup-model.js";
import { markTableChoiceAnswered, tableChoiceWords } from "../../../view/table-choice.js";
import type { LayoutChoice } from "../../../view/table-view-model.js";
import { MEDIA_STEP_EVENT, type MediaStepDetail } from "../../../components/media-setup/media-setup.types.js";
import { McMediaSetupPageStyles } from "./mc-media-setup-page.styles.js";

export type MediaSetupStep = "language" | "table" | "why" | "parts" | "splash";

/** "225 / 450 MB"; both units are written when they differ ("500 MB / 1.2 GB"). */
function soFarLabel(doneBytes: number, bytes: number, lang: CardLanguage): string {
  const done = bytesLabel(doneBytes, lang);
  const all = bytesLabel(bytes, lang);
  const unit = all.slice(all.lastIndexOf(" "));
  return `${done.endsWith(unit) ? done.slice(0, -unit.length) : done} / ${all}`;
}

/** How the flow ended: the cards are in, the player left the splash early, or chose Not now. */
export type MediaSetupExit = "done" | "play" | "later";

/**
 * The "after" bar of the why step: an update that changes no media is one new installer. The first builds without media
 * came out at about 75 MB (Android, iOS) and 116 MB (macOS); only the Linux AppImage, with its own WebKit, is larger.
 */
export const UPDATE_AFTER_BYTES = 120e6;

/**
 * # Media setup (page)
 * The installed app's first launch (#1486), the page of the routed `mc-media-setup-route`: Language, then Choose your
 * table (#659, on a device that has not answered it), then Why it downloads (once, to a player updating from an older
 * version), then What to download, then the Splash while the cards come in. It composes the
 * five step elements and holds the step and the parts picked; the download itself is the media store's
 * (`shared/stores/media-download.store.ts`), so it goes on after the page is gone.
 *
 * @element mc-media-setup-page
 * @prop store - The media download store.
 * @prop lang - The language the flow opens in; a pick changes it.
 * @prop showWhy - Show the "why it downloads" step.
 * @prop askTable - Show the "Choose your table" step.
 * @prop tableChoices - The layouts it offers, worded in a language.
 * @prop useTable - Keeps the layout it is answered with.
 * @prop reducedMotion - The game's own reduced-motion setting, for that step's pictures.
 * @prop setLanguage - Applies a picked language to the app (text and card pictures).
 * @prop confirmGlyph - The Start glyph on the step's main button while a controller is in use (`ControlGlyph`).
 * @prop confirmQuietGlyph - The same glyph on the splash's quiet (paper) Play now button.
 * @prop backGlyph - The B glyph on the Back button of the why and parts steps.
 * @prop onExit - Called once, with how the flow ended.
 */
export class McMediaSetupPage extends SignalWatcher(LitElement) {
  static override styles = [BaseStyles, McMediaSetupPageStyles];

  static override properties: PropertyDeclarations = {
    store: { attribute: false },
    lang: { attribute: false },
    showWhy: { type: Boolean },
    askTable: { type: Boolean },
    reducedMotion: { type: Boolean },
    confirmGlyph: { attribute: false },
    confirmQuietGlyph: { attribute: false },
    backGlyph: { attribute: false },
    step: { state: true },
    picked: { state: true },
  };

  declare store: MediaDownloadStore | null;
  declare lang: CardLanguage;
  declare showWhy: boolean;
  declare askTable: boolean;
  declare reducedMotion: boolean;
  declare confirmGlyph: ControlGlyph | undefined;
  declare confirmQuietGlyph: ControlGlyph | undefined;
  declare backGlyph: ControlGlyph | undefined;
  declare step: MediaSetupStep;
  declare picked: ReadonlySet<MediaPart>;
  setLanguage: (lang: CardLanguage) => void = () => {};
  onExit: (exit: MediaSetupExit) => void = () => {};
  tableChoices: (lang: CardLanguage) => readonly LayoutChoice[] = () => [];
  useTable: (id: string) => void = () => {};
  #exited = false;
  /** The language the app was last set to from this page (a pick, or Next on the language it opened on). */
  #applied: CardLanguage | null = null;
  /** The Wi-Fi choice the download was started with, kept for a Play now so the resumed download honors it. */
  #wifiOnly = true;

  constructor() {
    super();
    this.store = null;
    this.lang = "en";
    this.showWhy = false;
    this.askTable = false;
    this.reducedMotion = false;
    this.confirmGlyph = undefined;
    this.confirmQuietGlyph = undefined;
    this.backGlyph = undefined;
    this.step = "language";
    this.picked = defaultParts("en");
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#unbindPress = this.#press.bind(this);
    void this.store?.refresh();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#unbindPress?.();
    this.#unbindPress = null;
    this.#focusOwed = false;
    this.#announced = [];
  }

  protected override updated(): void {
    const store = this.store;
    // The cards are in: on to the Title. Music goes on in the background.
    // Only once the cards are in: a run that does not carry them (music started from Settings) ends without them.
    if (
      this.step === "splash" &&
      store &&
      store.plan.get().length > 0 &&
      store.summary.get().blockingDone &&
      this.#cardsIn()
    ) {
      this.#exit("done");
    }
    this.#focusFirst();
    void this.#announceStops();
  }

  /** The step and controls last told to the route: the step's name, then each control (the element, its key, disabled). */
  #announced: readonly unknown[] = [];

  /**
   * Tells the route to read the focus stops again, only when the step or its set of controls changed (Try again appearing
   * on the splash, say): the splash redraws several times a second while it downloads. The step element renders after this
   * page does, so its controls are read once it has.
   */
  async #announceStops(): Promise<void> {
    const drawn = this.renderRoot.firstElementChild as LitElement | null;
    await drawn?.updateComplete;
    if (!drawn || !this.isConnected) return;
    const controls = [...(drawn.shadowRoot?.querySelectorAll<HTMLElement>("[data-stop]") ?? [])];
    const now = [this.step, ...controls.flatMap((c) => [c, c.dataset.stop, c.hasAttribute("disabled")])];
    if (now.length === this.#announced.length && now.every((value, i) => value === this.#announced[i])) return;
    this.#announced = now;
    this.dispatchEvent(
      new CustomEvent<MediaStepDetail>(MEDIA_STEP_EVENT, {
        detail: { step: this.step },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** The cards of the language chosen are in: installed, or finished in the run under way (the installed list follows at its end). */
  #cardsIn(): boolean {
    const store = this.store;
    if (!store) return true;
    const missing = missingCardPacks(store.packs, this.lang, store.installedNames.get());
    if (missing.length === 0) return true;
    // Before the installed list catches up, a finished cards part counts only for a run of this language that carries
    // every missing card pack: the store may still hold an earlier plan (another language's, or a fill-in that covers
    // only part of the cards) while the page's start waits its turn.
    const planned = new Set(store.plan.get().map((p) => p.name));
    return (
      store.runLanguage === this.lang &&
      missing.every((p) => planned.has(p.name)) &&
      store.parts.get().some((p) => p.part === "cards" && p.state === "done")
    );
  }

  #shownStep: MediaSetupStep | null = null;

  /** The first control of a new step (the one it marks `data-first-stop`, else its first) takes focus, so the keyboard and a pad's confirm work at once. */
  #focusFirst(): void {
    if (this.#shownStep === this.step) return;
    this.#shownStep = this.step;
    // A step drawn on a finger's lift: the focus the phone gives that tap is still to come, on whatever now lies under
    // the finger (the next step's Back, after Use). The first control is focused after it, so Enter or A goes on.
    if (this.#press.on) this.#focusOwed = true;
    else this.#firstControl()?.focus({ preventScroll: true });
  }

  /** A press is over: focus the step drawn during it, if it was not focused yet. */
  #pressEnded(): void {
    if (!this.#focusOwed || !this.isConnected) return;
    this.#focusOwed = false;
    this.#firstControl()?.focus({ preventScroll: true });
  }

  readonly #press = new PressSpan(() => this.#pressEnded());
  #unbindPress: (() => void) | null = null;
  #focusOwed = false;

  #firstControl(): HTMLElement | null {
    const step = this.renderRoot.firstElementChild as HTMLElement | null;
    const root = step?.shadowRoot;
    return (
      root?.querySelector<HTMLElement>("[data-first-stop]") ??
      root?.querySelector<HTMLElement>("[data-stop]:not([disabled])") ??
      null
    );
  }

  #exit(exit: MediaSetupExit): void {
    if (this.#exited) return;
    this.#exited = true;
    // Done: the cards are in, so a later update's cards download without the flow. Play now: the cards are still on their
    // way, so the download resumes at the next launches with the same choice (and is finished once they are in).
    if (exit === "done") markSetupFinished(this.picked);
    else if (exit === "play") markPlayNow(this.picked, this.#wifiOnly);
    // Not now in a rerun from Settings: the player stays the finished one they were.
    else endMediaRestart();
    this.onExit(exit);
  }

  #pickLanguage(id: string): void {
    const lang = CARD_LANGUAGES.find((l) => l === id);
    if (!lang) return;
    this.lang = lang;
    this.picked = defaultParts(lang);
    this.#applied = lang;
    this.setLanguage(lang);
  }

  #afterLanguage(): void {
    // The step opened on the device's language and the player went on without picking: that is their choice.
    if (this.#applied !== this.lang) {
      this.#applied = this.lang;
      this.picked = defaultParts(this.lang);
      this.setLanguage(this.lang);
    }
    this.step = this.askTable ? "table" : this.#afterTable();
  }

  #afterTable(): MediaSetupStep {
    return this.showWhy ? "why" : "parts";
  }

  #answerTable(detail: TableChoiceDetail): void {
    if (detail.type === "back") {
      this.goBack();
      return;
    }
    this.useTable(detail.id);
    markTableChoiceAnswered();
    this.step = this.#afterTable();
  }

  /**
   * B (and the Back buttons): one step back. Parts goes to Why when it was shown, else to Language; Why goes to Language. The
   * first step and the splash (a download under way) stay. True when a step was left.
   */
  goBack(): boolean {
    const beforeWhy: MediaSetupStep = this.askTable ? "table" : "language";
    if (this.step === "parts") this.step = this.showWhy ? "why" : beforeWhy;
    else if (this.step === "why") this.step = beforeWhy;
    else if (this.step === "table") this.step = "language";
    else return false;
    return true;
  }

  #afterWhy(): void {
    markWhySeen();
    this.step = "parts";
  }

  #toggle(id: string): void {
    const part = offeredParts(this.lang).find((p) => p === id);
    if (!part || part === "cards") return;
    const next = new Set(this.picked);
    if (next.has(part)) next.delete(part);
    else next.add(part);
    this.picked = next;
  }

  async #start(detail: MediaStartDetail): Promise<void> {
    const store = this.store;
    if (!store) return;
    this.step = "splash";
    this.#wifiOnly = detail.wifiOnly;
    markPartsAsked(offeredParts(this.lang));
    // They chose to wait for Wi-Fi: the Title need not say that it waits.
    const due = duePacks(store.packs, this.lang, this.picked, store.installedNames.get());
    if (detail.wifiOnly && store.mediaState.get()?.metered) markWaitKnown(due);
    else forgetWaitKnown(due);
    this.#noteChoice();
    // Everything asked for was installed already: nothing to wait for. A start queued behind another one (the music
    // player's or Settings' Download still starting) has an empty plan too, but nothing of the player's is in yet.
    if (
      (await store.start(this.lang, this.picked, { wifiOnly: detail.wifiOnly, replace: true, asked: true })) ===
      "nothing"
    )
      this.#exit("done");
  }

  /**
   * Closing the game here leaves the download running, or the next launch picks it up (#1621), so that launch has to know
   * what it is for. A rerun from Settings has the player's earlier record to go back to instead.
   */
  #noteChoice(): void {
    const state = this.store?.mediaState.get();
    if ((state?.stays || state?.resumes) && !readMediaSetup().before) markPlayNow(this.picked, this.#wifiOnly);
  }

  /** Waiting for Wi-Fi, the player chose mobile data: the same parts, no Wi-Fi-only stop. */
  #mobileNow(): void {
    const store = this.store;
    if (!store) return;
    this.#wifiOnly = false;
    forgetWaitKnown(duePacks(store.packs, this.lang, this.picked, store.installedNames.get()));
    this.#noteChoice();
    void store.start(this.lang, this.picked, { wifiOnly: false, asked: true });
  }

  #retry(): void {
    // Same parts and the same Wi-Fi choice; the store does nothing while another pack still downloads.
    void this.store?.retry();
  }

  /** Words in the language chosen now (it can change under the page, before the app's own language does). */
  #t(key: MessageKey, params?: Record<string, string | number>): string {
    return t(key, params, this.lang);
  }

  #languageStep(): TemplateResult {
    // Only a real match: on a French device no language "matches your device".
    const device = deviceCardLanguage(globalThis.navigator?.languages ?? []);
    return html`<mc-media-language
      .kicker=${this.#t("media.language.kicker")}
      .heading=${this.#t("media.language.title")}
      .body=${this.#t("media.language.body")}
      .later=${this.#t("media.language.later")}
      .cta=${this.#t("media.language.cta")}
      .confirmGlyph=${this.confirmGlyph}
      .picked=${this.lang}
      .options=${CARD_LANGUAGES.map((id) => ({
        id,
        name: CARD_LANGUAGE_NAMES[id],
        sub: this.#t(`media.language.sub.${id}`) + (id === device ? ` · ${this.#t("media.language.device")}` : ""),
      }))}
      @mc-media-pick=${(event: CustomEvent<string>) => this.#pickLanguage(event.detail)}
      @mc-media-next=${() => this.#afterLanguage()}
    ></mc-media-language>`;
  }

  #tableStep(): TemplateResult {
    return html`<mc-table-choice
      .choices=${this.tableChoices(this.lang)}
      .words=${tableChoiceWords(this.lang)}
      .backLabel=${this.#t("common.back")}
      .confirmGlyph=${this.confirmGlyph}
      .backGlyph=${this.backGlyph}
      .touching=${touchInUse}
      ?reduced-motion=${this.reducedMotion}
      @mc-table-choice=${(event: CustomEvent<TableChoiceDetail>) => this.#answerTable(event.detail)}
    ></mc-table-choice>`;
  }

  #whyStep(): TemplateResult {
    const store = this.store;
    // What the player's own installer used to carry, not every language on offer.
    const everything = store ? installerBytes(store.packs, this.lang) : 0;
    return html`<mc-media-why
      .stamp=${this.#t("media.why.stamp")}
      .heading=${this.#t("media.why.title")}
      .body=${this.#t("media.why.body")}
      .beforeLabel=${this.#t("media.why.before")}
      .beforeSize=${bytesLabel(everything, this.lang)}
      .afterLabel=${this.#t("media.why.after")}
      .afterSize=${`~${bytesLabel(UPDATE_AFTER_BYTES, this.lang)}`}
      .afterShare=${everything > 0 ? UPDATE_AFTER_BYTES / everything : 0.04}
      .points=${[this.#t("media.why.point1"), this.#t("media.why.point2"), this.#t("media.why.point3")]}
      .cta=${this.#t("media.why.cta")}
      .confirmGlyph=${this.confirmGlyph}
      .backGlyph=${this.backGlyph}
      .backLabel=${this.#t("common.back")}
      @mc-media-back=${() => this.goBack()}
      @mc-media-next=${() => this.#afterWhy()}
    ></mc-media-why>`;
  }

  #partsStep(): TemplateResult {
    const store = this.store;
    const lang = this.lang;
    const packs = store?.packs ?? [];
    const installed = store?.installedNames.get() ?? new Set<string>();
    const remaining = remainingBytes(packs, lang, this.picked, installed);
    const rows: MediaPartRow[] = [];
    let total = 0;
    for (const part of offeredParts(lang)) {
      const bytes = remaining[part];
      const on = this.picked.has(part);
      if (on) total += bytes;
      if (bytes <= 0 && part !== "cards") continue;
      const key = part === "cards" ? `media.parts.cards.${lang}` : `media.parts.${part}`;
      rows.push({
        id: part,
        name: this.#t(`${key}.name` as MessageKey),
        sub: this.#t(`${key}.sub` as MessageKey),
        size: `${part === "keepEnglish" ? "+" : ""}${bytesLabel(bytes, lang)}`,
        on,
        required: part === "cards",
      });
    }
    // Unpacking needs the zip and its files at once, so the room needed is about twice the download. A free space of 0 blocks;
    // only a value the shell did not give skips the check.
    const stateNow = store?.mediaState.get() ?? null;
    const free = stateNow?.freeBytes ?? 0;
    const known = stateNow !== null && Number.isFinite(stateNow.freeBytes);
    const onDisk = partialBytes(duePacks(packs, lang, this.picked, installed), stateNow);
    const blocked = known && roomShort(total, free, onDisk);
    const adds = Math.max(0, total - onDisk);
    return html`<mc-media-parts
      .heading=${this.#t("media.parts.title")}
      .body=${this.#t("media.parts.body")}
      .rows=${rows}
      .totalLabel=${this.#t("media.parts.total")}
      .total=${bytesLabel(total, lang)}
      .freeLabel=${this.#t("media.parts.freeAfter")}
      .freeAfter=${known ? bytesLabel(Math.max(0, free - adds), lang) : "—"}
      .addShare=${known && free > 0 ? Math.min(1, adds / free) : known ? 1 : 0}
      .metered=${store?.mediaState.get()?.metered === true}
      .meteredNotice=${this.#t("media.parts.metered")}
      .blocked=${blocked}
      .blockedNotice=${this.#t("media.parts.noRoom")}
      .download=${this.#t("media.parts.download", { size: bytesLabel(total, lang) })}
      .waitLabel=${this.#t("media.parts.waitWifi")}
      .laterLabel=${this.#t("media.parts.notNow")}
      .confirmGlyph=${blocked ? undefined : this.confirmGlyph}
      .backGlyph=${this.backGlyph}
      .backLabel=${this.#t("common.back")}
      @mc-media-back=${() => this.goBack()}
      @mc-media-toggle=${(event: CustomEvent<string>) => this.#toggle(event.detail)}
      @mc-media-start=${(event: CustomEvent<MediaStartDetail>) => void this.#start(event.detail)}
      @mc-media-later=${() => this.#exit("later")}
    ></mc-media-parts>`;
  }

  #currentLabel(name: string | null): string {
    const label = currentLabelOf(name);
    if (!label || name === null) return this.#t("media.splash.starting");
    if (label.kind === "music") return this.#t("media.current.music");
    if (label.kind === "art") return this.#t("media.current.art");
    if (label.kind === "v2Art") return this.#t("media.parts.v2Art.name");
    if (label.kind === "other") return this.#t("media.current.other", { name });
    if (label.box === null) return this.#t("media.current.cardsPlain");
    const key = `unlock.name.${label.box}`;
    const box = key in en ? t(key as MessageKey, undefined, this.lang) : readableBox(label.box);
    return this.#t("media.current.cards", { box });
  }

  #splashParts(parts: readonly PartProgress[]): MediaSplashPart[] {
    const lang = this.lang;
    return parts.map((p) => {
      const name =
        p.part === "music" || p.part === "art" || p.part === "v2Art"
          ? this.#t(`media.parts.${p.part}.name`)
          : this.#t(
              p.part === "cards" ? (`media.parts.cards.${lang}.name` as MessageKey) : "media.parts.cards.en.name",
            );
      const counts = { done: p.packsDone, total: p.packs };
      const state =
        p.state === "done"
          ? this.#t("media.splash.done")
          : p.state === "failed"
            ? this.#t("media.splash.failedPart")
            : p.state === "active"
              ? this.#t(p.part === "music" || p.part === "art" ? "media.splash.packs" : "media.splash.boxes", counts)
              : this.#t(p.part === "music" || p.part === "art" ? "media.splash.next" : "media.splash.waiting");
      const size = p.state === "active" ? soFarLabel(p.doneBytes, p.bytes, lang) : bytesLabel(p.bytes, lang);
      return { name, state, size, status: p.state };
    });
  }

  #splashStep(): TemplateResult {
    const store = this.store;
    const lang = this.lang;
    // Read here so the page redraws, and checks for its end, when the installed list changes.
    void store?.installedNames.get();
    const summary = store?.summary.get();
    const speed = store?.speed.get() ?? null;
    const secs = store?.secondsLeft.get() ?? null;
    const minutes = secs === null ? null : minutesLeft(secs);
    const failed = summary?.failed ?? [];
    const waitingWifi = store?.waitingForWifi.get() === true;
    const failure =
      failed.length === 0 ? "" : waitingWifi ? this.#t("media.splash.waitingWifi") : this.#t("media.splash.failed");
    const { doneBytes, fraction } = store?.arrived.get() ?? { doneBytes: 0, fraction: 0 };
    return html`<mc-media-splash
      .heading=${this.#t("media.splash.title")}
      .percent=${percentLabel(fraction, lang)}
      .doneLabel=${`${bytesLabel(doneBytes, lang)} / ${bytesLabel(summary?.totalBytes ?? 0, lang)}`}
      .fraction=${fraction}
      .progressLabel=${this.#t("media.splash.title")}
      .speed=${speed === null ? "" : speedLabel(speed, lang)}
      .left=${secs === null ? "" : minutes === null ? this.#t("media.splash.leftSoon") : this.#t("media.splash.left", { minutes })}
      .nowLabel=${this.#t("media.splash.now")}
      .current=${this.#currentLabel(summary?.current ?? null)}
      .parts=${this.#splashParts(store?.parts.get() ?? [])}
      .failure=${failure}
      .retryLabel=${store?.running.get() ? "" : this.#t("media.splash.retry")}
      .waiting=${waitingWifi}
      .mobileLabel=${this.#t("media.splash.mobileNow")}
      .play=${this.#t("media.splash.play")}
      .playNote=${this.#t(
        readMediaSetup().before
          ? "media.splash.playNote"
          : store?.outlivesGame
            ? "media.splash.playNoteStays"
            : store?.mediaState.get()?.resumes
              ? "media.splash.playNoteResumes"
              : "media.splash.playNote",
      )}
      .confirmGlyph=${this.confirmQuietGlyph}
      @mc-media-play=${() => this.#exit("play")}
      @mc-media-retry=${() => this.#retry()}
      @mc-media-mobile=${() => this.#mobileNow()}
    ></mc-media-splash>`;
  }

  override render() {
    switch (this.step) {
      case "language":
        return this.#languageStep();
      case "table":
        return this.#tableStep();
      case "why":
        return this.#whyStep();
      case "parts":
        return this.#partsStep();
      default:
        return this.#splashStep();
    }
  }
}
