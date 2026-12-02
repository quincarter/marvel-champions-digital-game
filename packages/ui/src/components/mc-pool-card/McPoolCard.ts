import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { tapped } from "../../shared/tapped.js";
import { PRESS_EVENT, type PressDetail } from "../../shared/press/press.types.js";
import type { PictureSource } from "../../shared/picture.types.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-card-art/mc-card-art.js";
import type { PoolCardVariant } from "./mc-pool-card.types.js";
import { McPoolCardStyles } from "./mc-pool-card.styles.js";

/**
 * # Pool card
 * One card of a card pool, as the Collection's grid and the deck builder's Card view both draw it: the scan fitted whole
 * (`mc-card-art`: a mouse over it opens the card popover, a hold or right-click inspects), a cost pip, the name and a
 * caption, a heavier red frame while the deck holds a copy, and a `controls` slot under the face for what a screen adds
 * (the builder's minus and plus strip). A tap on the face (never on the controls) raises `mc-pressed` with the card id.
 *
 * @element mc-pool-card
 * @prop picture - The scan (`PictureSource`).
 * @attr card-id - The card; names the face's keys and the hover.
 * @prop face - A non-default face of the card (what hover and Inspect open on).
 * @attr title-text - The name, already fitted by the screen.
 * @attr cost - The printed cost, or absent for none (no pip).
 * @attr caption - The line under the name.
 * @attr strong - The caption is a note to read (drawn stronger).
 * @attr copies - Copies in the deck: any draws the heavier frame.
 * @attr show-count - Also mark the copies as "x2" on the picture (the Collection; the builder's strip says it).
 * @attr highlighted - The heavier frame with no copies (the card the stats pane shows).
 * @attr dimmed - A card the deck cannot hold (another aspect's search match): dimmed, dashed frame.
 * @attr rules - The `deck` variant's strip of rules under the scan.
 * @attr cost-color - The cost badge's colour (a CSS colour): the card's aspect. On the `flat` and `boxed` faces the badge
 *   is a disc over the printed cost, in this colour.
 * @attr cost-ink - The number's colour on that badge (a CSS colour), for a light one.
 * @attr variant - flat (default) | boxed | deck.
 * @slot controls - Under the face, outside the tap area.
 * @fires mc-pressed - `{ action: <card id>, hold: false }` (`PressDetail`).
 */
export class McPoolCard extends LitElement {
  static override styles = [ThemeStyles, McPoolCardStyles];

  static override properties: PropertyDeclarations = {
    picture: { attribute: false },
    cardId: { type: String, attribute: "card-id" },
    face: { attribute: false },
    titleText: { type: String, attribute: "title-text" },
    cost: { type: Number },
    caption: { type: String },
    strong: { type: Boolean },
    copies: { type: Number },
    showCount: { type: Boolean, attribute: "show-count" },
    rules: { type: String },
    costColor: { type: String, attribute: "cost-color" },
    costInk: { type: String, attribute: "cost-ink" },
    highlighted: { type: Boolean },
    dimmed: { type: Boolean, reflect: true },
    held: { type: Boolean, reflect: true },
    variant: { type: String, reflect: true },
  };

  declare picture: PictureSource | null;
  declare cardId: string;
  declare face: unknown;
  declare titleText: string;
  declare cost: number | null;
  declare caption: string;
  declare strong: boolean;
  declare copies: number;
  declare showCount: boolean;
  declare rules: string;
  declare costColor: string;
  declare costInk: string;
  declare highlighted: boolean;
  declare dimmed: boolean;
  declare held: boolean;
  declare variant: PoolCardVariant;

  constructor() {
    super();
    this.picture = null;
    this.cardId = "";
    this.face = undefined;
    this.titleText = "";
    this.cost = null;
    this.caption = "";
    this.strong = false;
    this.copies = 0;
    this.showCount = false;
    this.rules = "";
    this.costColor = "";
    this.costInk = "";
    this.highlighted = false;
    this.dimmed = false;
    this.held = false;
    this.variant = "flat";
  }

  /** The scan: where a screen anchors the card popover. */
  get artBox(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>("mc-card-art");
  }

  /** The tappable face: where a screen anchors what a tap opens. */
  get faceBox(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".face");
  }

  /** The press: what a tap on the face does, and what the focus route's Enter does on a screen with no stop of its own. */
  press(): void {
    this.dispatchEvent(
      new CustomEvent<PressDetail>(PRESS_EVENT, {
        detail: { action: this.cardId, hold: false },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** The card the finger went down on: a tap that lifts after the face was reused for another card presses nothing. */
  #armed: string | null = null;

  #tapped = (): void => {
    const armed = this.#armed;
    this.#armed = null;
    if (armed !== null && armed !== this.cardId) return;
    this.press();
  };

  override click(): void {
    this.press();
  }

  protected override willUpdate(): void {
    this.held = this.copies > 0 || this.highlighted;
  }

  /** The badge's colours as custom properties, when the screen gave the card's aspect (the styles read them). */
  #badgeStyle(hasCost: boolean) {
    if (!this.costColor || !hasCost) return styleMap({});
    return styleMap({ "--mc-cost-fill": this.costColor, ...(this.costInk ? { "--mc-cost-ink": this.costInk } : {}) });
  }

  #deck(id: string) {
    const hasCost = this.cost !== null && this.cost !== undefined;
    return html`<div class="frame">
      <div
        class="face"
        data-key=${`open:${id}`}
        ${tapped(this.#tapped)}
        @pointerdown=${() => (this.#armed = this.cardId)}
      >
        <div class="top">
          <div class="pip" data-key=${`cost:${id}`} style=${this.#badgeStyle(hasCost)}>${hasCost ? this.cost : ""}</div>
          <div class="who">
            <div class="title" data-key=${`name:${id}`}>${this.titleText}</div>
            <div class="line" data-key=${`caption:${id}`}>${this.caption}</div>
          </div>
        </div>
        <div class="art" data-key=${`art:${id}`}>
          <mc-card-art .picture=${this.picture} card-id=${id} .face=${this.face} .frame=${0}></mc-card-art>
        </div>
        <div class="rules">${this.rules}</div>
        <span class="count">×${this.copies}</span>
      </div>
    </div>`;
  }

  override render() {
    const id = this.cardId;
    if (this.variant === "deck") return this.#deck(id);
    return html`<div class="frame">
      <div
        class="face"
        data-key=${`open:${id}`}
        ${tapped(this.#tapped)}
        @pointerdown=${() => (this.#armed = this.cardId)}
      >
        <div class="art" data-key=${`art:${id}`}>
          <mc-card-art
            .picture=${this.picture}
            card-id=${id}
            .face=${this.face}
            .frame=${this.variant === "boxed" ? 2 : 0}
          ></mc-card-art>
          ${
            this.cost !== null && this.cost !== undefined
              ? html`<span class="cost" data-key=${`cost:${id}`} style=${this.#badgeStyle(true)}>${this.cost}</span>`
              : nothing
          }
          ${this.showCount && this.copies > 0 ? html`<span class="count">×${this.copies}</span>` : nothing}
        </div>
        <div class="caption">
          <div class="title" data-key=${`name:${id}`}>${this.titleText}</div>
          <div class="line ${this.strong ? "strong" : ""}" data-key=${`caption:${id}`}>${this.caption}</div>
        </div>
      </div>
      <slot name="controls"></slot>
    </div>`;
  }
}
