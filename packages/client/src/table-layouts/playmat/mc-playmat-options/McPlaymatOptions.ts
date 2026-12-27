import "@mc/ui";
import { ThemeStyles, type McSegmentOption, type PressEvent, type SlideDetail, type StepDetail } from "@mc/ui";
import { surroundingScale } from "@mc/ui/layout-scale";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { CardLanguage } from "../../../art/card-language.js";
import { settleElements } from "../../../dom/element-settle.js";
import { collectStops } from "../../../dom/element-stops.js";
import { switchRow } from "../../../dom/switch-row.js";
import { extras, refreshUnlocks } from "../../../progression/progression.js";
import { appSession } from "../../../session.js";
import { onSyncApplied } from "../../../sync/sync-events.js";
import { formFactorFor } from "../../../view/layout.js";
import { LAYOUT_OPTIONS_CHANGE, type LayoutOptionsChange, type LayoutOptionsElement } from "../../table-layout.js";
import { HERO_MATS, MATCH_HERO, VILLAIN_MATS, matLockOf, type MatEntry } from "../mat-catalogue.js";
import { matOptionsOf, withMatOptions, type MatOptions } from "../mat-options.js";
import { MAT_WORDS, OWN_PICTURE_FAILURES } from "../mat-words.js";
import "../mc-mat-shelf/mc-mat-shelf.js";
import type { MatPickAction } from "../mc-mat-shelf/mc-mat-shelf.types.js";
import "../mc-own-picture/mc-own-picture.js";
import type { OwnPictureFileDetail, OwnPictureFitDetail } from "../mc-own-picture/mc-own-picture.types.js";
import {
  currentOwnPicture,
  onOwnPictureChange,
  OwnPictureFailure,
  removeOwnPicture,
  saveOwnPicture,
  setOwnPictureFit,
  type OwnPictureError,
} from "../own-picture.js";
import { heroTilesOf, villainTilesOf } from "./mat-tiles.js";
import { McPlaymatOptionsStyles } from "./mc-playmat-options.styles.js";

const STRENGTH_STEP = 0.1;

/**
 * # Playmat options
 * What this layout adds under the layout tiles (Table view and Settings): "Match my hero", your mats, the villain's,
 * your own picture, how strongly pictures print, whether the mats roll out and which side the schemes lie on. It reads
 * and writes the app's settings itself (`mat-options.ts`), so a change is on the live table at once. A locked mat says
 * what opens it and is not chosen.
 *
 * @element mc-playmat-options
 * @prop language - The app's language.
 * @attr stop-prefix - Before each focus stop's key.
 * @fires mc-layout-options-change - Its controls are not the ones they were, or one asks for the focus: the screen
 *   reads its focus stops afresh. The generic presses of its own controls stop here.
 */
export class McPlaymatOptions extends LitElement implements LayoutOptionsElement {
  static override styles = [ThemeStyles, McPlaymatOptionsStyles];

  static override properties: PropertyDeclarations = {
    language: { type: String },
    stopPrefix: { type: String, attribute: "stop-prefix" },
    lock: { state: true },
    editing: { state: true },
    busy: { state: true },
    failure: { state: true },
    strengthDraft: { state: true },
  };

  declare language: CardLanguage;
  declare stopPrefix: string;
  /** The locked mat last pressed, whose line is said under its shelf. */
  declare lock: { readonly side: "hero" | "villain"; readonly id: string } | null;
  declare editing: boolean;
  declare busy: boolean;
  declare failure: OwnPictureError | null;
  declare strengthDraft: number | null;
  #stops: (() => void)[] = [];
  /** The controls the screen was last told of; null before it was told anything. */
  #told: readonly HTMLElement[] | null = null;
  /** Whether it was hidden when the screen was last told. */
  #toldHidden = false;
  /** The stop to put the focus on once it is drawn. */
  #focusStop: string | null = null;

  constructor() {
    super();
    this.language = "en";
    this.stopPrefix = "";
    this.lock = null;
    this.editing = false;
    this.busy = false;
    this.failure = null;
    this.strengthDraft = null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const again = (): void => this.requestUpdate();
    addEventListener("resize", again);
    this.#told = null;
    this.#stops = [onOwnPictureChange(again), onSyncApplied(again), () => removeEventListener("resize", again)];
    // What is earned may have changed since the app last looked.
    void refreshUnlocks().then(again, () => undefined);
  }

  override disconnectedCallback(): void {
    for (const stop of this.#stops) stop();
    this.#stops = [];
    super.disconnectedCallback();
  }

  /** A phone still gets today's table, where no mat shows. Lifted when this layout has a phone table of its own. */
  get #phone(): boolean {
    // In the page's own pixels, which the game sizes its table by.
    const scale = surroundingScale(this);
    return formFactorFor(innerWidth / scale.x, innerHeight / scale.y).startsWith("phone");
  }

  protected override updated(): void {
    void settleElements(this, () => this.isConnected).then((settled) => {
      if (settled) this.#tell();
    });
  }

  /** A slider moving redraws without changing a control, and the screen is not told of it. */
  #tell(): void {
    const controls = collectStops(this.renderRoot).map((stop) => stop.element);
    const focus = this.#focusStop;
    const same = this.#told?.length === controls.length && controls.every((one, i) => this.#told![i] === one);
    // Hidden or shown again is news by itself: the room around it follows, and its controls can only be read then.
    if (same && !focus && this.#toldHidden === Boolean(this.hidden)) return;
    this.#toldHidden = Boolean(this.hidden);
    this.#told = controls;
    this.#focusStop = null;
    const detail: LayoutOptionsChange = focus ? { focus } : {};
    this.dispatchEvent(new CustomEvent(LAYOUT_OPTIONS_CHANGE, { detail, bubbles: true, composed: true }));
  }

  get #options(): MatOptions {
    return matOptionsOf(appSession().settings);
  }

  #set(patch: Partial<MatOptions>): void {
    const session = appSession();
    session.settings = withMatOptions(session.settings, patch);
    this.requestUpdate();
  }

  #pressed = (event: PressEvent): void => {
    // Ours alone: the screen around has presses of its own.
    event.stopPropagation();
    const action = event.detail.action as Partial<MatPickAction> | null;
    if (action?.type !== "mat" || !action.id || !action.side) return;
    const { side, id } = action as MatPickAction;
    const list: readonly MatEntry[] = side === "hero" ? HERO_MATS : VILLAIN_MATS;
    const entry = list.find((mat) => mat.id === id);
    if (entry && matLockOf(entry, extras())) {
      this.lock = { side, id };
      return;
    }
    this.lock = null;
    if (side === "villain") return this.#set({ villainMat: id as MatOptions["villainMat"] });
    this.editing = id === "own";
    this.failure = null;
    // With no picture yet there is nothing to use: the editor asks for one first.
    if (id === "own" && !this.#picture) {
      this.#focusStop = `${this.stopPrefix}choose`;
      return this.requestUpdate();
    }
    this.#set({ match: false, heroMat: id as MatOptions["heroMat"] });
  };

  get #picture() {
    const own = currentOwnPicture();
    return own === "loading" ? null : own;
  }

  async #keep(work: () => Promise<void>): Promise<void> {
    this.failure = null;
    try {
      await work();
    } catch (error) {
      this.failure = error instanceof OwnPictureFailure ? error.reason : "unavailable";
    }
    this.requestUpdate();
  }

  #file = (event: CustomEvent<OwnPictureFileDetail>): void => {
    const { file } = event.detail;
    this.busy = true;
    void this.#keep(() => saveOwnPicture(file)).finally(() => (this.busy = false));
  };

  #fit = (event: CustomEvent<OwnPictureFitDetail>): void => {
    const { fit } = event.detail;
    void this.#keep(() => setOwnPictureFit(fit));
  };

  #remove = (): void => {
    void this.#keep(async () => {
      await removeOwnPicture();
      if (this.#options.heroMat === "own") this.#set({ heroMat: null, match: true });
    });
  };

  #lockLine(side: "hero" | "villain") {
    const list: readonly MatEntry[] = side === "hero" ? HERO_MATS : VILLAIN_MATS;
    const entry = this.lock?.side === side ? list.find((mat) => mat.id === this.lock?.id) : undefined;
    const lock = entry && matLockOf(entry, extras());
    // Always there, so a screen reader hears it change.
    const words = lock ? `${lock.line[this.language]} ${lock.progress?.[this.language] ?? ""}`.trim() : "";
    // oxfmt-ignore
    return html`<p class="lock" role="status">${words}</p>`;
  }

  #switch(stop: string, title: string, detail: string, on: boolean, press: () => void) {
    const words = MAT_WORDS[this.language];
    // The row raises `mc-pressed`, heard here before the shelves' handler above it in the tree.
    return html`<div
      class="switch"
      @mc-pressed=${(event: Event) => {
        event.stopPropagation();
        press();
      }}
    >
      ${switchRow({
        stop: `${this.stopPrefix}${stop}`,
        title,
        detail,
        state: on ? words.on : words.off,
        on,
        action: stop,
        page: true,
      })}
    </div>`;
  }

  #schemes(side: MatOptions["schemes"]) {
    const words = MAT_WORDS[this.language];
    const cells: McSegmentOption[] = (["left", "right"] as const).map((value) => ({
      stop: `${this.stopPrefix}schemes-${value}`,
      label: words[value],
      selected: value === side,
      action: value,
    }));
    return html`<mc-segments
      page
      heading=${words.schemes}
      detail=${words.schemesDetail}
      .options=${cells}
      @mc-pressed=${(event: PressEvent) => {
        event.stopPropagation();
        this.#set({ schemes: event.detail.action === "right" ? "right" : "left" });
      }}
    ></mc-segments>`;
  }

  #strength(value: number) {
    const words = MAT_WORDS[this.language];
    const shown = this.strengthDraft ?? value;
    const save = (next: number): void => {
      this.strengthDraft = null;
      this.#set({ strength: Math.round(Math.min(1, Math.max(0, next)) * 100) / 100 });
    };
    return html`<mc-volume-slider
      heading=${words.strength}
      detail=${words.strengthDetail}
      label=${new Intl.NumberFormat(this.language, { style: "percent" }).format(shown)}
      .value=${Math.round(shown * 100)}
      .stepLabels=${["−", "+"]}
      .stepNames=${[`${words.strength}: ${words.less}`, `${words.strength}: ${words.more}`]}
      down-stop=${`${this.stopPrefix}strength-down`}
      up-stop=${`${this.stopPrefix}strength-up`}
      @mc-slide=${(event: CustomEvent<SlideDetail>) => {
        event.stopPropagation();
        if (event.detail.commit) save(event.detail.share);
        else this.strengthDraft = event.detail.share;
      }}
      @mc-step=${(event: CustomEvent<StepDetail>) => {
        event.stopPropagation();
        save(value + event.detail.direction * STRENGTH_STEP);
      }}
      @mc-slide-cancel=${() => (this.strengthDraft = null)}
      @mc-press=${(event: Event) => event.stopPropagation()}
    ></mc-volume-slider>`;
  }

  override render() {
    this.hidden = this.#phone;
    if (this.hidden) return nothing;
    const words = MAT_WORDS[this.language];
    const options = this.#options;
    const own = currentOwnPicture();
    const input = {
      options,
      who: extras(),
      language: this.language,
      ownUrl: own === "loading" || !own ? null : own.url,
      editing: this.editing,
    };
    const editor = () =>
      html`<mc-own-picture
        slot="editor"
        language=${this.language}
        stop-prefix=${this.stopPrefix}
        .picture=${own}
        .inUse=${!options.match && options.heroMat === "own"}
        .busy=${this.busy}
        .failure=${this.failure ? OWN_PICTURE_FAILURES[this.language][this.failure] : ""}
        @mc-own-file=${this.#file}
        @mc-own-fit=${this.#fit}
        @mc-own-use=${() => this.#set({ match: false, heroMat: "own" })}
        @mc-own-remove=${this.#remove}
        @mc-press=${(event: Event) => event.stopPropagation()}
      ></mc-own-picture>`;
    const shelf = (side: "hero" | "villain", heading: string) =>
      html`<mc-mat-shelf
        side=${side}
        heading=${heading}
        locked-word=${words.locked}
        stop-prefix=${this.stopPrefix}
        .tiles=${side === "hero" ? heroTilesOf(input) : villainTilesOf(input)}
        >${side === "hero" && this.editing ? editor() : nothing}</mc-mat-shelf
      >`;
    return html`<section aria-labelledby="heading" @mc-pressed=${this.#pressed}>
      <h3 id="heading">${words.heading}</h3>
      ${this.#switch("match", MATCH_HERO[this.language], words.matchDetail, options.match, () => {
        this.lock = null;
        this.#set({ match: !this.#options.match });
      })}
      ${shelf("hero", words.yourMat)} ${this.#lockLine("hero")} ${shelf("villain", words.villainMat)}
      ${this.#lockLine("villain")} ${this.#strength(options.strength)}
      ${this.#switch("roll-out", words.rollOut, words.rollOutDetail, options.rollOut, () =>
        this.#set({ rollOut: !this.#options.rollOut }),
      )}
      ${this.#schemes(options.schemes)}
    </section>`;
  }
}
