import { html, type PropertyDeclarations } from "lit";
import { McSelectable } from "../../../shared/press/McSelectable.js";
import { McPressCardStyles } from "./mc-press-card.styles.js";

/**
 * # Press card
 * A framed white card that is itself a control (a difficulty, Tower Defense's toggle, a modular set): a thin outline,
 * or a 4px red border when chosen. Its content is slotted; a tap raises `action`, a hold raises `holdAction`.
 *
 * @element mc-press-card
 * @attr selected - Chosen: the red border, and `aria-pressed` (the shared `McSelectable` semantics, so a chosen card is announced).
 * @attr dim - Unavailable: faded.
 * @prop action - What a tap raises.
 * @prop holdAction - What a hold or Inspect raises, or none.
 * @slot - The card's content.
 * @cssprop --press-card-inner-height - The content's height (auto; 100% for content that fills a card of a set height).
 * @cssprop --press-card-pad - The padding round the content (8px 10px; 0 for art that runs to the frame).
 * @cssprop --press-card-border - The border at rest (a thin ink outline).
 * @cssprop --press-card-on-border - The border when chosen (4px red), where red beside it means something is wrong.
 * @cssprop --press-card-on-fill - The fill when chosen (the card's own).
 * @fires mc-pressed - `PressDetail`.
 */
export class McPressCard extends McSelectable {
  static override styles = [McPressCardStyles];

  static override properties: PropertyDeclarations = {
    ...McSelectable.properties,
    dim: { type: Boolean, reflect: true },
  };

  declare dim: boolean;

  constructor() {
    super();
    this.dim = false;
  }

  override render() {
    return html`<div class="frame">
      <div class="inner"><slot></slot></div>
    </div>`;
  }
}
