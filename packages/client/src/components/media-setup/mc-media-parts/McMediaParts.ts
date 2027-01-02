import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BaseStyles, type ControlGlyph, tapped } from "@mc/ui";
import { withGlyph } from "../media-glyph.js";
import { MediaStepStyles } from "../media-setup.styles.js";
import {
  MEDIA_BACK_EVENT,
  MEDIA_LATER_EVENT,
  MEDIA_START_EVENT,
  MEDIA_TOGGLE_EVENT,
  type MediaPartRow,
  type MediaStartDetail,
} from "../media-setup.types.js";
import { McMediaPartsStyles } from "./mc-media-parts.styles.js";

/**
 * # Media setup: what to download
 * One row per part with its size (a part the game needs is ticked and fixed; the rest are switches), the total, the free
 * space after, and the buttons. On a metered connection (`metered`) a notice asks, and the buttons are Download now,
 * Wait for Wi-Fi and Not now; otherwise Download and Not now. `blocked` (the total does not fit) disables Download.
 *
 * @element mc-media-parts
 * @prop rows - `MediaPartRow[]`.
 * @prop addShare - The download's share of the free space now, 0 to 1 (the blue part of the bar).
 * @fires mc-media-toggle - `detail`: a switch row's id.
 * @fires mc-media-start - `detail`: `{ wifiOnly }`: Download sends `false` only on mobile data (the player chose it); on
 * Wi-Fi it sends `true`, so the choice stands as Wi-Fi only if the download resumes on mobile data later.
 * @fires mc-media-later - Not now.
 */
export class McMediaParts extends LitElement {
  static override styles = [BaseStyles, MediaStepStyles, McMediaPartsStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    body: { type: String },
    rows: { attribute: false },
    totalLabel: { type: String },
    total: { type: String },
    freeLabel: { type: String },
    freeAfter: { type: String },
    addShare: { type: Number },
    metered: { type: Boolean },
    meteredNotice: { type: String },
    blocked: { type: Boolean },
    blockedNotice: { type: String },
    notice: { type: String },
    download: { type: String },
    waitLabel: { type: String },
    laterLabel: { type: String },
    confirmGlyph: { attribute: false },
    backGlyph: { attribute: false },
    backLabel: { type: String },
  };

  declare heading: string;
  declare body: string;
  declare rows: readonly MediaPartRow[];
  declare totalLabel: string;
  declare total: string;
  declare freeLabel: string;
  declare freeAfter: string;
  declare addShare: number;
  declare metered: boolean;
  declare meteredNotice: string;
  declare blocked: boolean;
  declare blockedNotice: string;
  declare notice: string;
  declare download: string;
  declare waitLabel: string;
  declare laterLabel: string;
  declare confirmGlyph: ControlGlyph | undefined;
  declare backGlyph: ControlGlyph | undefined;
  declare backLabel: string;

  constructor() {
    super();
    this.heading = "";
    this.body = "";
    this.rows = [];
    this.totalLabel = "";
    this.total = "";
    this.freeLabel = "";
    this.freeAfter = "";
    this.addShare = 0;
    this.metered = false;
    this.meteredNotice = "";
    this.blocked = false;
    this.blockedNotice = "";
    this.notice = "";
    this.download = "";
    this.waitLabel = "";
    this.laterLabel = "";
    this.confirmGlyph = undefined;
    this.backGlyph = undefined;
    this.backLabel = "";
  }

  protected override updated(): void {
    const share = Math.min(1, Math.max(0, Number.isFinite(this.addShare) ? this.addShare : 0));
    this.style.setProperty("--mc-media-add", `${(share * 100).toFixed(1)}%`);
  }

  #start(wifiOnly: boolean): void {
    this.dispatchEvent(
      new CustomEvent<MediaStartDetail>(MEDIA_START_EVENT, { detail: { wifiOnly }, bubbles: true, composed: true }),
    );
  }

  #toggle(id: string): void {
    this.dispatchEvent(new CustomEvent<string>(MEDIA_TOGGLE_EVENT, { detail: id, bubbles: true, composed: true }));
  }

  #later(): void {
    this.dispatchEvent(new CustomEvent(MEDIA_LATER_EVENT, { bubbles: true, composed: true }));
  }

  #row(row: MediaPartRow) {
    const inner = html`<span class="box" aria-hidden="true">${row.on ? "✓" : ""}</span>
      <span class="text"><span class="name">${row.name}</span><span class="sub">${row.sub}</span></span>
      <span class="size">${row.size}</span>`;
    if (row.required) return html`<div class="part" data-on="true">${inner}</div>`;
    return html`<button
      class="part"
      role="checkbox"
      aria-checked=${row.on ? "true" : "false"}
      data-on=${row.on ? "true" : "false"}
      data-stop=${`part:${row.id}`}
      ${tapped(() => this.#toggle(row.id), undefined, { click: true })}
    >
      ${inner}
    </button>`;
  }

  readonly #back = (): void => {
    this.dispatchEvent(new CustomEvent(MEDIA_BACK_EVENT, { bubbles: true, composed: true }));
  };

  override render() {
    return html`<mc-media-frame wide>
      <div class="content">
        <h1>${this.heading}</h1>
        <p>${this.body}</p>
        <div class="rows">
          ${repeat(
            this.rows,
            ({ id }) => id,
            (row) => this.#row(row),
          )}
        </div>
        <div class="total">
          <div class="line"><span class="label">${this.totalLabel}</span><span class="amount">${this.total}</span></div>
          <div class="space"><div class="add"></div></div>
          <div class="free"><span>${this.freeLabel}</span><span class="value">${this.freeAfter}</span></div>
        </div>
        ${
          this.blocked || this.notice
            ? html`<div class="notice" role="alert">
                <span class="bang">!</span><span>${this.blocked ? this.blockedNotice : this.notice}</span>
              </div>`
            : this.metered
              ? html`<div class="notice"><span class="bang">!</span><span>${this.meteredNotice}</span></div>`
              : nothing
        }
      </div>
      <div slot="foot" class="actions">
        ${withGlyph(
          this.confirmGlyph,
          html`<button
            class="cta"
            data-stop="download"
            ?disabled=${this.blocked}
            ${tapped(() => this.#start(!this.metered), undefined, { click: true, enabled: () => !this.blocked })}
          >
            ${this.download} ▸
          </button>`,
        )}
        ${
          this.metered
            ? html`<button
                class="quiet plain"
                data-stop="wifi"
                ?disabled=${this.blocked}
                ${tapped(() => this.#start(true), undefined, { click: true, enabled: () => !this.blocked })}
              >
                ${this.waitLabel}
              </button>`
            : nothing
        }
        <button class="quiet plain" data-stop="later" ${tapped(() => this.#later(), undefined, { click: true })}>
          ${this.laterLabel}
        </button>
        ${
          this.backLabel
            ? withGlyph(
                this.backGlyph,
                html`<button class="quiet plain" data-stop="back" ${tapped(this.#back, undefined, { click: true })}>
                  ${this.backLabel}
                </button>`,
              )
            : nothing
        }
      </div>
    </mc-media-frame>`;
  }
}
