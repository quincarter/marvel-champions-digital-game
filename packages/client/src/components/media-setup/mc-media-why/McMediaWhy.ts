import { html, LitElement, type PropertyDeclarations } from "lit";
import { BaseStyles } from "@mc/ui";
import { MediaStepStyles } from "../media-setup.styles.js";
import { MEDIA_NEXT_EVENT } from "../media-setup.types.js";
import { McMediaWhyStyles } from "./mc-media-why.styles.js";

/**
 * # Media setup: why it downloads
 * Shown once, to a player updating from a version that carried its art: art and music now download apart, so an update is
 * small. Two bars compare an update before and after, and three ticked lines say what stays.
 *
 * @element mc-media-why
 * @prop points - The three reassurances.
 * @prop afterShare - How much of the "before" bar the "after" bar fills, 0 to 1.
 * @fires mc-media-next - Continue was pressed.
 */
export class McMediaWhy extends LitElement {
  static override styles = [BaseStyles, MediaStepStyles, McMediaWhyStyles];

  static override properties: PropertyDeclarations = {
    stamp: { type: String },
    heading: { type: String },
    body: { type: String },
    beforeLabel: { type: String },
    beforeSize: { type: String },
    afterLabel: { type: String },
    afterSize: { type: String },
    afterShare: { type: Number },
    points: { attribute: false },
    cta: { type: String },
  };

  declare stamp: string;
  declare heading: string;
  declare body: string;
  declare beforeLabel: string;
  declare beforeSize: string;
  declare afterLabel: string;
  declare afterSize: string;
  declare afterShare: number;
  declare points: readonly string[];
  declare cta: string;

  constructor() {
    super();
    this.stamp = "";
    this.heading = "";
    this.body = "";
    this.beforeLabel = "";
    this.beforeSize = "";
    this.afterLabel = "";
    this.afterSize = "";
    this.afterShare = 0.04;
    this.points = [];
    this.cta = "";
  }

  protected override updated(): void {
    const share = Math.min(1, Math.max(0.02, Number.isFinite(this.afterShare) ? this.afterShare : 0.04));
    this.style.setProperty("--mc-media-share", `${(share * 100).toFixed(1)}%`);
  }

  readonly #next = (): void => {
    this.dispatchEvent(new CustomEvent(MEDIA_NEXT_EVENT, { bubbles: true, composed: true }));
  };

  override render() {
    return html`<mc-media-frame>
      <div class="content">
        <span class="stamp">${this.stamp}</span>
        <h1>${this.heading}</h1>
        <p class="lead">${this.body}</p>
        <div class="compare">
          <div class="row">
            <div class="label"><span>${this.beforeLabel}</span><span class="size">${this.beforeSize}</span></div>
            <div class="track before"></div>
          </div>
          <div class="row">
            <div class="label"><span>${this.afterLabel}</span><span class="size good">${this.afterSize}</span></div>
            <div class="track"><div class="fill"></div></div>
          </div>
        </div>
        <ul class="points">
          ${this.points.map((point) => html`<li><span class="tick" aria-hidden="true">✓</span><span>${point}</span></li>`)}
        </ul>
      </div>
      <div slot="foot" class="actions">
        <button class="cta" data-stop="next" @click=${this.#next}>${this.cta} ▸</button>
      </div>
    </mc-media-frame>`;
  }
}
