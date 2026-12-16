import { html, LitElement, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { McUnlockBadgeStyles } from "./mc-unlock-badge.styles.js";

/**
 * # Unlock badge
 * A stamp for one reward of the win ("Expert campaign unlocked", "+3 champion points"): big Bangers lettering on a tilted plate that
 * slams down onto the page when it is shown.
 *
 * @element mc-unlock-badge
 * @prop text - The words, already translated.
 * @attr kind - expert (red plate, the default) | points (ink plate).
 * @attr shown - The reveal has reached it.
 * @attr calm - Reduced motion: no transition.
 */
export class McUnlockBadge extends LitElement {
  static override styles = [ThemeStyles, McUnlockBadgeStyles];

  static override properties: PropertyDeclarations = {
    text: { type: String },
    kind: { type: String, reflect: true },
    shown: { type: Boolean, reflect: true },
    calm: { type: Boolean, reflect: true },
  };

  declare text: string;
  declare kind: "expert" | "points";
  declare shown: boolean;
  declare calm: boolean;

  constructor() {
    super();
    this.text = "";
    this.kind = "expert";
    this.shown = false;
    this.calm = false;
  }

  override render() {
    return html`<span class="plate">${this.text}</span>`;
  }
}
