import { ThemeStyles, type SlideDetail, type StepDetail } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations, type PropertyValues } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import type { CardLanguage } from "../../../art/card-language.js";
import { picturePlace } from "../mat-bake.js";
import { ownCrop } from "../mat-choice.js";
import { MAT_WORDS } from "../mat-words.js";
import { MAX_ZOOM, type OwnPicture, type OwnPictureFit } from "../own-picture.js";
import { McOwnPictureStyles } from "./mc-own-picture.styles.js";

/** The preview's shape, in the units `picturePlace` places a picture on: about a mat's. */
const MAT = { width: 500, height: 200 } as const;
/** An arrow's nudge, as a share of the picture. */
const NUDGE = 0.05;
const ZOOM_STEP = 0.25;
const DARKEN_STEP = 0.1;
const SLOP = 6;

const within = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const percent = (share: number): string => `${share * 100}%`;

export type Direction = "up" | "down" | "left" | "right";

interface Drag {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly from: OwnPictureFit;
  moved: boolean;
}

const sameFit = (a: OwnPictureFit, b: OwnPictureFit): boolean =>
  a.zoom === b.zoom && a.darken === b.darken && a.focus.x === b.focus.x && a.focus.y === b.focus.y;

/** Whether the browser would open its file window now: it asks for a key or a click, which a pad's button is not. */
const mayOpenFiles = (): boolean => navigator.userActivation?.isActive !== false;

/**
 * # Own picture
 * The player's picture for their mat: choose one, place it (drag it, or press the preview and move it with the arrows),
 * zoom and darken it, use it, replace it or remove it. Presentational: the owner keeps the picture and says what failed.
 * The preview places the picture as the table does; the table prints it in two inks.
 *
 * @element mc-own-picture
 * @prop picture - `OwnPicture`, "loading" or null.
 * @prop inUse - The player's mat is this picture now.
 * @prop busy - A chosen file is being made ready.
 * @prop failure - What went wrong, in words, or "".
 * @attr stop-prefix - Its stops are this and `place`, `zoom-down`, `zoom-up`, `darken-down`, `darken-up`, `use`,
 *   `choose`, `remove`.
 * @fires mc-own-file - A file was chosen.
 * @fires mc-own-fit - The picture was moved, zoomed or darkened (on release).
 * @fires mc-own-use - Use it.
 * @fires mc-own-remove - Remove it.
 */
export class McOwnPicture extends LitElement {
  static override styles = [ThemeStyles, McOwnPictureStyles];

  static override properties: PropertyDeclarations = {
    picture: { attribute: false },
    inUse: { type: Boolean, attribute: "in-use" },
    busy: { type: Boolean },
    failure: { type: String },
    language: { type: String },
    stopPrefix: { type: String, attribute: "stop-prefix" },
    draft: { state: true },
    moving: { state: true },
    refused: { state: true },
  };

  declare picture: OwnPicture | "loading" | null;
  declare inUse: boolean;
  declare busy: boolean;
  declare failure: string;
  declare language: CardLanguage;
  declare stopPrefix: string;
  /** The fit while a drag or a slider is under way, and until the kept one comes back. */
  declare draft: OwnPictureFit | null;
  /** The arrows move the picture, not the focus. */
  declare moving: boolean;
  /** The file window could not be opened by the last press: said, so the press is not met with nothing. */
  declare refused: boolean;
  #drag: Drag | null = null;
  /** The fit last asked to be kept. */
  #committed: OwnPictureFit | null = null;
  /** The kind of pointer last pressed on the preview, and whether that press moved the picture. */
  #pointer = "";
  #dragged = false;

  constructor() {
    super();
    this.picture = null;
    this.inUse = false;
    this.busy = false;
    this.failure = "";
    this.language = "en";
    this.stopPrefix = "";
    this.draft = null;
    this.moving = false;
    this.refused = false;
  }

  protected override willUpdate(changed: PropertyValues): void {
    // A change that could not be kept: show what is kept.
    if (changed.has("failure") && this.failure) this.draft = this.#committed = null;
    if (!changed.has("picture")) return;
    const before = changed.get("picture") as OwnPicture | "loading" | null | undefined;
    const kept = this.#kept;
    // Another picture, or none: nothing held belongs to it.
    if (!kept || !before || before === "loading" || before.version !== kept.version) {
      this.draft = this.#committed = this.#drag = null;
    } else if (!this.#drag && this.#committed && this.draft && sameFit(kept.fit, this.#committed)) {
      // The last change asked for has landed. An older one landing meanwhile leaves the newer one showing, and so
      // does a slider still being moved (its draft is past what was committed).
      if (sameFit(this.draft, this.#committed)) this.draft = null;
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener("pointerdown", this.#pressedElsewhere, true);
  }

  override disconnectedCallback(): void {
    document.removeEventListener("pointerdown", this.#pressedElsewhere, true);
    super.disconnectedCallback();
  }

  /** A press anywhere else ends move mode: a tapped button takes no focus on iOS, so no `blur` follows. */
  readonly #pressedElsewhere = (event: PointerEvent): void => {
    if (this.moving && !event.composedPath().includes(this.renderRoot.querySelector(".preview")!)) this.moving = false;
  };

  get #kept(): OwnPicture | null {
    return this.picture === "loading" ? null : this.picture;
  }

  get #fit(): OwnPictureFit | null {
    return this.draft ?? this.#kept?.fit ?? null;
  }

  #say(name: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  #commit(fit: OwnPictureFit): void {
    this.draft = this.#committed = fit;
    this.#say("mc-own-fit", { fit });
  }

  #choose(): void {
    this.refused = !mayOpenFiles();
    if (this.refused) return;
    this.renderRoot.querySelector<HTMLInputElement>("input")?.click();
  }

  #chosen = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Cleared, so the same file chosen again after a failure is heard again.
    input.value = "";
    if (file) this.#say("mc-own-file", { file });
  };

  /** The route's arrows while moving: the picture goes the way pressed. False otherwise, so focus moves on. */
  readonly #steer = (direction: Direction): boolean => {
    const fit = this.#fit;
    if (!this.moving || !fit) return false;
    const dx = direction === "left" ? NUDGE : direction === "right" ? -NUDGE : 0;
    const dy = direction === "up" ? NUDGE : direction === "down" ? -NUDGE : 0;
    this.#commit({ ...fit, focus: { x: within(fit.focus.x + dx, 0, 1), y: within(fit.focus.y + dy, 0, 1) } });
    return true;
  };

  /**
   * Enter or A on the preview (a click with no pointer behind it), or a finger's tap: a finger's drag scrolls the page
   * until then. A mouse drags the picture straight away.
   */
  #toggleMoving = (event: MouseEvent): void => {
    if (event.detail === 0 || (this.#pointer === "touch" && !this.#dragged)) this.moving = !this.moving;
  };

  /** Escape or B while the arrows have the picture: they go back to the focus. */
  readonly #release = (): boolean => {
    if (!this.moving) return false;
    this.moving = false;
    return true;
  };

  #down = (event: PointerEvent): void => {
    this.#pointer = event.pointerType;
    this.#dragged = false;
    const from = this.#fit;
    if (!from || event.button !== 0 || (event.pointerType === "touch" && !this.moving)) return;
    this.#drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from, moved: false };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  };

  #move = (event: PointerEvent): void => {
    const drag = this.#drag;
    const kept = this.#kept;
    if (!drag || drag.id !== event.pointerId || !kept) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) <= SLOP) return;
    drag.moved = true;
    this.#dragged = true;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const at = this.#place(kept, drag.from);
    // The pixels the whole picture covers each way at this zoom: a drag of that far is the whole of it.
    const across = (at.width / MAT.width) * box.width * drag.from.zoom;
    const down = (at.height / MAT.height) * box.height * drag.from.zoom;
    if (across <= 0 || down <= 0) return;
    this.draft = {
      ...drag.from,
      focus: { x: within(drag.from.focus.x - dx / across, 0, 1), y: within(drag.from.focus.y - dy / down, 0, 1) },
    };
  };

  #up = (event: PointerEvent): void => {
    const drag = this.#drag;
    if (!drag || drag.id !== event.pointerId) return;
    this.#drag = null;
    if (drag.moved && this.draft) this.#commit(this.draft);
  };

  #cancel = (event: PointerEvent): void => {
    if (this.#drag?.id !== event.pointerId) return;
    this.#drag = null;
    // Back to what was last asked to be kept, which may still be on its way.
    this.draft = this.#committed;
  };

  #place(kept: OwnPicture, fit: OwnPictureFit) {
    return picturePlace(MAT.width, MAT.height, kept.width / kept.height, "bright", ownCrop(fit).focus);
  }

  #preview(kept: OwnPicture, fit: OwnPictureFit, label: string) {
    const at = this.#place(kept, fit);
    const { crop, focus } = ownCrop(fit);
    const part = {
      left: percent(at.x / MAT.width),
      top: percent(at.y / MAT.height),
      width: percent(at.width / MAT.width),
      height: percent(at.height / MAT.height),
    };
    const whole = {
      width: percent(fit.zoom),
      height: percent(fit.zoom),
      left: percent(-crop.x * fit.zoom),
      top: percent(-crop.y * fit.zoom),
    };
    const marker = {
      left: percent(within((at.x + focus.x * at.width) / MAT.width, 0.02, 0.98)),
      top: percent(within((at.y + focus.y * at.height) / MAT.height, 0.04, 0.96)),
    };
    return html`<button
      type="button"
      class="preview"
      data-stop=${`${this.stopPrefix}place`}
      aria-label=${label}
      aria-pressed=${this.moving}
      .steer=${this.#steer}
      .release=${this.#release}
      @click=${this.#toggleMoving}
      @blur=${() => (this.moving = false)}
      @pointerdown=${this.#down}
      @pointermove=${this.#move}
      @pointerup=${this.#up}
      @pointercancel=${this.#cancel}
    >
      <span class="part" style=${styleMap(part)}>
        <img src=${kept.url} alt="" draggable="false" style=${styleMap(whole)} />
        <span class="shade" style=${styleMap({ opacity: String(fit.darken * 0.8) })}></span>
      </span>
      <span class="marker" style=${styleMap(marker)}></span>
      ${this.moving ? html`<span class="arrows" aria-hidden="true">← ↑ ↓ →</span>` : nothing}
    </button>`;
  }

  #slider(name: "zoom" | "darken", value: number, label: string, set: (share: number, step: number) => OwnPictureFit) {
    const words = MAT_WORDS[this.language];
    return html`<mc-volume-slider
      heading=${words[name]}
      label=${label}
      .value=${Math.round(value * 100)}
      .stepLabels=${["−", "+"]}
      .stepNames=${[`${words[name]}: ${words.less}`, `${words[name]}: ${words.more}`]}
      down-stop=${`${this.stopPrefix}${name}-down`}
      up-stop=${`${this.stopPrefix}${name}-up`}
      data-slider=${name}
      @mc-slide=${(event: CustomEvent<SlideDetail>) => {
        const next = set(event.detail.share, 0);
        if (event.detail.commit) this.#commit(next);
        else this.draft = next;
      }}
      @mc-step=${(event: CustomEvent<StepDetail>) => this.#commit(set(value, event.detail.direction))}
      @mc-slide-cancel=${() => (this.draft = this.#committed)}
    ></mc-volume-slider>`;
  }

  #number(value: number, options: Intl.NumberFormatOptions): string {
    return new Intl.NumberFormat(this.language, options).format(value);
  }

  override render() {
    const words = MAT_WORDS[this.language];
    const kept = this.#kept;
    const fit = this.#fit;
    const button = (stop: string, label: string, press: () => void, disabled = false, kind = "secondary") =>
      html`<mc-button
        plain
        wrap
        kind=${kind}
        data-stop=${`${this.stopPrefix}${stop}`}
        .label=${label}
        ?disabled=${disabled}
        @mc-press=${press}
      ></mc-button>`;
    return html`${
        kept && fit
          ? html`${this.#preview(kept, fit, words.place)}
              <p class="hint" role="status">${this.moving ? words.moving : words.placeHint}</p>
              ${this.#slider(
                "zoom",
                (fit.zoom - 1) / (MAX_ZOOM - 1),
                `${this.#number(fit.zoom, { maximumFractionDigits: 2 })}×`,
                (share, step) => ({
                  ...fit,
                  zoom: within(step ? fit.zoom + step * ZOOM_STEP : 1 + share * (MAX_ZOOM - 1), 1, MAX_ZOOM),
                }),
              )}
              ${this.#slider("darken", fit.darken, this.#number(fit.darken, { style: "percent" }), (share, step) => ({
                ...fit,
                darken: within(step ? fit.darken + step * DARKEN_STEP : share, 0, 1),
              }))}`
          : nothing
      }
      <div class="buttons">
        ${kept ? button("use", this.inUse ? words.inUse : words.use, () => this.#say("mc-own-use", null), this.inUse, "primary") : nothing}
        ${button("choose", kept ? words.replace : words.choose, () => this.#choose(), this.busy || this.picture === "loading")}
        ${kept ? button("remove", words.remove, () => this.#say("mc-own-remove", null), this.busy) : nothing}
      </div>
      <input type="file" accept="image/*" hidden @change=${this.#chosen} />
      <p class="failure" role="alert">${this.refused ? words.pressToChoose : this.failure}</p>
      <p class="note" role="status">${this.busy ? words.busy : `${words.private} ${kept ? words.inks : ""}`}</p>`;
  }
}
