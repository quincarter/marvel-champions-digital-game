import { html, LitElement, type PropertyDeclarations } from "lit";
import { BaseStyles } from "@mc/ui";
import { McMediaStripStyles } from "./mc-media-strip.styles.js";

/**
 * # Media setup: the download strip
 * A thin ink strip along the top of a routed page while the installed app's media downloads in the background (#1486):
 * the percent, what is downloading and the time left, and a red bar along its foot. It is only a readout: nothing in it
 * takes focus or a press, so the page under it works as it does without it.
 *
 * @element mc-media-strip
 * @prop percent - The percent, already formatted.
 * @prop heading - What is downloading ("Downloading cards").
 * @prop detail - The box and the time left.
 * @prop fraction - 0 to 1: the bar.
 * @prop label - The progress bar's accessible name.
 */
export class McMediaStrip extends LitElement {
  static override styles = [BaseStyles, McMediaStripStyles];

  static override properties: PropertyDeclarations = {
    percent: { type: String },
    heading: { type: String },
    detail: { type: String },
    fraction: { type: Number },
    label: { type: String },
  };

  declare percent: string;
  declare heading: string;
  declare detail: string;
  declare fraction: number;
  declare label: string;

  constructor() {
    super();
    this.percent = "";
    this.heading = "";
    this.detail = "";
    this.fraction = 0;
    this.label = "";
  }

  protected override updated(): void {
    const share = Math.min(1, Math.max(0, Number.isFinite(this.fraction) ? this.fraction : 0));
    this.style.setProperty("--mc-strip-done", `${(share * 100).toFixed(1)}%`);
  }

  override render() {
    const share = Math.min(1, Math.max(0, Number.isFinite(this.fraction) ? this.fraction : 0));
    return html`<div
      class="strip"
      role="progressbar"
      aria-label=${this.label}
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow=${Math.round(share * 100)}
      aria-valuetext=${`${this.percent} ${this.heading}`}
    >
      <span class="pct">${this.percent}</span>
      <span class="text"><span class="heading">${this.heading}</span><span class="detail">${this.detail}</span></span>
      <span class="bar"></span>
    </div>`;
  }
}
