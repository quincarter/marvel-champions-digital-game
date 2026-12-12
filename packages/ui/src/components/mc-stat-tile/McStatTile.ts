import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import type { PictureSource } from "../../shared/picture.types.js";
import { BaseStyles, InkTextStyles, TextClipStyles, TileTypeStyles } from "../../shared/styles/index.js";
import "../mc-picture-tile/mc-picture-tile.js";
import "../mc-progress-bar/mc-progress-bar.js";
import "../mc-segment-bar/mc-segment-bar.js";
import type { SegmentBarPart } from "../mc-segment-bar/mc-segment-bar.types.js";
import { McStatTileStyles } from "./mc-stat-tile.styles.js";
import type { McStatTileProps, StatTileFigure, StatTileLayout, StatTileVariant } from "./mc-stat-tile.types.js";

/**
 * # Stat tile
 * One boxed fact, in six variants of the one frame. `count` (the default) is a boxed count sized by its parent (a flex
 * row of equal cells: see `mc-stat-tiles`); the rest are the Stats Overview tiles: `small` (a caption, a Bangers
 * headline, a line), `figures` (a caption over labelled figures), `split` (a caption over a stacked bar whose parts carry
 * their own words, so a split is never read by colour alone), `record` (the ink headline: wins and losses in big letters,
 * the rate, a track filled to the share won, the streak) and `portrait` (a picture with its words; `layout` `hero` is a
 * banner, standing tall on a wide Overview, and `stack` a picture over the words).
 *
 * A tile with a `stop` is a focus stop with nothing to press (a pad or keyboard walks every tile).
 *
 * @element mc-stat-tile
 * @attr variant - count | small | figures | split | record | portrait.
 * @attr text - count: the words in the box.
 * @attr label - The caption.
 * @attr layout - portrait: hero | stack.
 * @attr dark - The ink ground with paper words.
 * @attr data-stop - The tile focus stop.
 * @cssprop --stat-value-size - small: the headline's size (24px).
 * @cssprop --stat-detail-wrap - small: `normal` lets the line under it wrap instead of being cut (nowrap).
 */
export class McStatTile extends LitElement implements McStatTileProps {
  static override styles = [BaseStyles, InkTextStyles, TextClipStyles, TileTypeStyles, McStatTileStyles];

  static override properties: PropertyDeclarations = {
    variant: { type: String, reflect: true },
    text: { type: String },
    label: { type: String },
    value: { type: String },
    detail: { type: String },
    lines: { attribute: false },
    parts: { attribute: false },
    summary: { type: String },
    record: { type: String },
    rate: { type: String },
    fraction: { type: Number },
    name: { type: String },
    extra: { type: String },
    picture: { attribute: false },
    layout: { type: String, reflect: true },
    dark: { type: Boolean, reflect: true },
    stop: { type: String, reflect: true, attribute: "data-stop" },
  };

  declare variant: StatTileVariant;
  declare text: string;
  declare label: string;
  declare value: string;
  declare detail: string;
  declare lines: readonly StatTileFigure[];
  declare parts: readonly SegmentBarPart[];
  /** `split`: what a screen reader says for the whole bar, already translated (empty: the parts' own words and counts). */
  declare summary: string;
  declare record: string;
  declare rate: string;
  declare fraction: number;
  declare name: string;
  declare extra: string;
  declare picture: PictureSource | null;
  declare layout: StatTileLayout;
  declare dark: boolean;
  declare stop: string;

  constructor() {
    super();
    this.variant = "count";
    this.text = "";
    this.label = "";
    this.value = "";
    this.detail = "";
    this.lines = [];
    this.parts = [];
    this.summary = "";
    this.record = "";
    this.rate = "";
    this.fraction = 0;
    this.name = "";
    this.extra = "";
    this.picture = null;
    this.layout = "stack";
    this.dark = false;
    this.stop = "";
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Found by the route, never tabbed to: the route owns the keyboard.
    if (this.stop && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
  }

  protected override updated(): void {
    if (this.stop && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
  }

  override render() {
    switch (this.variant) {
      case "small":
        return html`<span class="caption">${this.label}</span>
          <div class="value display" title=${this.value}>${this.value}</div>
          <div class="body" title=${this.detail}>${this.detail}</div>`;
      case "figures":
        return html`<span class="caption">${this.label}</span>
          <dl>
            ${this.lines.map(
              (line) =>
                html`<dt>${line.label}</dt>
                  <dd>${line.value}</dd>`,
            )}
          </dl>`;
      case "split":
        return html`<span class="caption">${this.label}</span>
          <mc-segment-bar .parts=${this.parts} .summary=${this.summary} .height=${28} labels></mc-segment-bar>
          <div class="body">${this.detail}</div>`;
      case "record":
        return html`<div class="top">
            <span class="caption">${this.label}</span><span class="caption">${this.rate}</span>
          </div>
          <div class="record display">${this.record}</div>
          <mc-progress-bar .fraction=${this.fraction} .label=${`${this.label} ${this.rate}`}></mc-progress-bar>
          <div class="body">${this.detail}</div>`;
      case "portrait":
        return html`<mc-picture-tile
            .picture=${this.picture ?? { src: null }}
            .frame=${0}
            ground="parchment"
          ></mc-picture-tile>
          <div class="words">
            <span class="caption">${this.label}</span>
            <div class="name display" title=${this.name}>${this.name}</div>
            <div class="line body">${this.detail}</div>
            ${this.extra ? html`<div class="line extra body">${this.extra}</div>` : nothing}
          </div>`;
      default:
        return html`<span>${this.text}</span>`;
    }
  }
}
