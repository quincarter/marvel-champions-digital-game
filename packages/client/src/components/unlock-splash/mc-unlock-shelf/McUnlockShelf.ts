import { html, LitElement, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import { McUnlockShelfStyles } from "./mc-unlock-shelf.styles.js";

/**
 * # Unlock shelf
 * A labelled row of tiles that slides in as one: its heading, then each slotted tile in turn (staggered, left to right, a row after
 * a row). The tiles are the slot's children (`mc-unlock-hero`, `mc-unlock-scenario`); the shelf only reveals them.
 *
 * @element mc-unlock-shelf
 * @prop label - The heading, already translated.
 * @attr shown - The reveal has reached this shelf (before: invisible, after: in place).
 * @attr variant - tall (heroes, the default) | wide (scenarios): the tile's minimum width.
 * @attr calm - Reduced motion: no transition.
 * @slot - The tiles.
 */
export class McUnlockShelf extends LitElement {
  static override styles = [ThemeStyles, McUnlockShelfStyles];

  static override properties: PropertyDeclarations = {
    label: { type: String },
    shown: { type: Boolean, reflect: true },
    variant: { type: String, reflect: true },
    calm: { type: Boolean, reflect: true },
  };

  declare label: string;
  declare shown: boolean;
  declare variant: "tall" | "wide";
  declare calm: boolean;

  constructor() {
    super();
    this.label = "";
    this.shown = false;
    this.variant = "tall";
    this.calm = false;
  }

  override render() {
    return html`<h2 class="label">${this.label.toLocaleUpperCase()}</h2>
      <div class="row"><slot></slot></div>`;
  }
}
