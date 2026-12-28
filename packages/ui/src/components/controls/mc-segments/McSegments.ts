import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-segment-cell/mc-segment-cell.js";
import type { McSegmentOption } from "./mc-segments.types.js";
import { McSegmentsStyles } from "./mc-segments.styles.js";

/** Past this many cells a strip is `many`: it takes its own line and, where narrow, folds into rows. */
const MANY_OPTIONS = 6;
/** A strip whose every label is this short or shorter keeps each on one line; a longer one lets labels wrap. */
const SHORT_LABEL = 6;

/**
 * # Segments
 * A strip of `mc-segment-cell`s on an ink ground, one per option, equal in width (a card size, a guide level, a choice
 * a search found). Each cell is its own focus stop and raises its own `mc-pressed`; this holds no state.
 *
 * @element mc-segments
 * With a `heading` it is a settings row: the title over a line of `detail` on the left and the strip on the right
 * (`--segments-width`, 300px, wide), the strip dropping under the words where the row is too narrow for both. Without
 * one it is the bare strip, as it always was.
 *
 * A strip of more than six cells (the volume steps) never squeezes them: in a row it takes the whole line under the words,
 * and below 560px wide it folds into rows of five (short labels, each kept on one line over a 44px target) or rows of two
 * (any label longer than six characters, which then wraps).
 *
 * @prop options - The cells (`McSegmentOption`).
 * @attr look - cell | tile.
 * @attr heading - The row's title; none: the bare strip.
 * @attr detail - The line under the title.
 * @attr page - A row of a paper page (Settings), as `mc-switch-row`'s: its cells are white, the chosen one ink.
 * @attr dimmed - Faded but still adjustable (a row whose feature is off).
 */
export class McSegments extends LitElement {
  static override styles = McSegmentsStyles;

  static override properties: PropertyDeclarations = {
    options: { attribute: false },
    look: { type: String, reflect: true },
    heading: { type: String },
    detail: { type: String },
    dimmed: { type: Boolean, reflect: true },
    page: { type: Boolean, reflect: true },
  };

  declare options: readonly McSegmentOption[];
  declare look: "cell" | "tile";
  declare heading: string;
  declare detail: string;
  declare dimmed: boolean;
  declare page: boolean;

  constructor() {
    super();
    this.options = [];
    this.look = "cell";
    this.heading = "";
    this.detail = "";
    this.dimmed = false;
    this.page = false;
  }

  override render() {
    const many = this.options.length > MANY_OPTIONS;
    const short = this.options.every((option) => option.label.length <= SHORT_LABEL);
    const strip = html`<div class=${many ? (short ? "strip many short" : "strip many long") : "strip"} role="group">
      ${repeat(
        this.options,
        (option) => option.stop,
        (option) =>
          html`<mc-segment-cell
            .stop=${option.stop}
            .label=${option.label}
            .detail=${option.detail ?? ""}
            .look=${this.look}
            ?page=${this.page}
            ?selected=${option.selected}
            .action=${option.action}
          ></mc-segment-cell>`,
      )}
    </div>`;
    if (!this.heading) return strip;
    return html`<div class="row">
      <div class="text">
        <span class="heading">${this.heading}</span>
        ${this.detail ? html`<span class="detail">${this.detail}</span>` : nothing}
      </div>
      ${strip}
    </div>`;
  }
}
