import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { BaseStyles, type ControlGlyph, tapped } from "@mc/ui";
import { withGlyph } from "../media-glyph.js";
import { MediaStepStyles } from "../media-setup.styles.js";
import { MEDIA_MOBILE_EVENT, MEDIA_PLAY_EVENT, MEDIA_RETRY_EVENT, type MediaSplashPart } from "../media-setup.types.js";
import { McMediaSplashStyles } from "./mc-media-splash.styles.js";

/**
 * # Media setup: the download splash
 * While the cards come in: a percent and the megabytes done, a bar, the speed and the time left, what is downloading now,
 * and a line per part. Play now leaves early (the download goes on); a failure says so, with Try again. The page leaves
 * for the Title by itself once the cards are in.
 *
 * @element mc-media-splash
 * @prop fraction - 0 to 1.
 * @prop parts - `MediaSplashPart[]`.
 * @fires mc-media-play - Play now was pressed.
 * @prop waiting - The download waits for Wi-Fi: the failure notice offers `mobileLabel` instead of Try again.
 * @fires mc-media-retry - Try again was pressed.
 * @fires mc-media-mobile - Download on mobile data now was pressed.
 */
export class McMediaSplash extends LitElement {
  static override styles = [BaseStyles, MediaStepStyles, McMediaSplashStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    percent: { type: String },
    doneLabel: { type: String },
    fraction: { type: Number },
    speed: { type: String },
    left: { type: String },
    nowLabel: { type: String },
    current: { type: String },
    parts: { attribute: false },
    failure: { type: String },
    retryLabel: { type: String },
    waiting: { type: Boolean },
    mobileLabel: { type: String },
    play: { type: String },
    confirmGlyph: { attribute: false },
    playNote: { type: String },
    progressLabel: { type: String },
  };

  declare heading: string;
  declare percent: string;
  declare doneLabel: string;
  declare fraction: number;
  declare speed: string;
  declare left: string;
  declare nowLabel: string;
  declare current: string;
  declare parts: readonly MediaSplashPart[];
  declare failure: string;
  declare retryLabel: string;
  declare waiting: boolean;
  declare mobileLabel: string;
  declare play: string;
  declare confirmGlyph: ControlGlyph | undefined;
  declare playNote: string;
  declare progressLabel: string;

  constructor() {
    super();
    this.heading = "";
    this.percent = "";
    this.doneLabel = "";
    this.fraction = 0;
    this.speed = "";
    this.left = "";
    this.nowLabel = "";
    this.current = "";
    this.parts = [];
    this.failure = "";
    this.retryLabel = "";
    this.waiting = false;
    this.mobileLabel = "";
    this.play = "";
    this.confirmGlyph = undefined;
    this.playNote = "";
    this.progressLabel = "";
  }

  protected override updated(): void {
    const share = Math.min(1, Math.max(0, Number.isFinite(this.fraction) ? this.fraction : 0));
    this.style.setProperty("--mc-media-done", `${(share * 100).toFixed(1)}%`);
  }

  #say(type: string): void {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true }));
  }

  override render() {
    const share = Math.min(1, Math.max(0, Number.isFinite(this.fraction) ? this.fraction : 0));
    return html`<mc-media-frame>
      <div class="content">
        <h1>${this.heading}</h1>
        <div class="progress">
          <div class="headline">
            <span class="pct">${this.percent}</span><span class="done">${this.doneLabel}</span>
          </div>
          <div
            class="bar"
            role="progressbar"
            aria-label=${this.progressLabel}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow=${Math.round(share * 100)}
          >
            <div class="fill"></div>
          </div>
          <div class="meta"><span>${this.speed}</span><span>${this.left}</span></div>
        </div>
        <div class="now" role="status">
          <span class="label">${this.nowLabel}</span>
          <span class="current">${this.current}</span>
        </div>
        <ul class="parts">
          ${this.parts.map(
            (part) =>
              html`<li class="part" data-status=${part.status}>
                <span class="dot" aria-hidden="true"
                  >${part.status === "done" ? "✓" : part.status === "failed" ? "!" : ""}</span
                >
                <span class="text"><span class="name">${part.name}</span><span class="state">${part.state}</span></span>
                <span class="size">${part.size}</span>
              </li>`,
          )}
        </ul>
        ${
          this.failure
            ? html`<div class="failure" role="alert">
                <span>${this.failure}</span>
                ${
                  this.waiting
                    ? html`<button
                        data-stop="mobile"
                        ${tapped(() => this.#say(MEDIA_MOBILE_EVENT), undefined, { click: true })}
                      >
                        ${this.mobileLabel}
                      </button>`
                    : this.retryLabel
                      ? html`<button
                          data-stop="retry"
                          ${tapped(() => this.#say(MEDIA_RETRY_EVENT), undefined, { click: true })}
                        >
                          ${this.retryLabel}
                        </button>`
                      : nothing
                }
              </div>`
            : nothing
        }
      </div>
      <div slot="foot" class="actions">
        ${withGlyph(this.confirmGlyph, html`<button class="quiet" data-stop="play" ${tapped(() => this.#say(MEDIA_PLAY_EVENT), undefined, { click: true })}>${this.play} ▸</button>`)}
        <span class="small">${this.playNote}</span>
      </div>
    </mc-media-frame>`;
  }
}
