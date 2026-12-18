import { html, LitElement, type PropertyDeclarations } from "lit";
import { HostCardWatch } from "../../shared/card-watch.controller.js";
import type { PictureSource } from "../../shared/picture.types.js";
import { ThemeStyles } from "../../shared/theme.styles.js";
import "../mc-picture-tile/mc-picture-tile.js";
import { McCardArtStyles } from "./mc-card-art.styles.js";

/**
 * # Card art
 * A card's picture (a scan fitted whole, or a hero's face cropped) that says "a card is here": a mouse over it raises the
 * card hover events and a hold or right-click raises Inspect (`watchCard`), which the client wires to the popover and to
 * the Inspect screen. It takes no press of its own: the part that holds it does (`onTap`, or a `McPress`).
 *
 * @element mc-card-art
 * @prop picture - The picture (`PictureSource`); null draws the plain ground.
 * @attr card-id - The card this stands for; empty: no hover and no Inspect.
 * @prop face - Which face of the card to show when it is not the default one.
 * @attr frame - The ink frame's width in px (2; 0 for none).
 * @attr ground - spent | ink | parchment (parchment).
 * @attr hover-only - Raise the hover events only: no `mc-card-inspect`, for a picture inside a part that owns the hold.
 * @fires mc-card-hover - The mouse moved onto the picture (`watchCard`).
 * @fires mc-card-hover-end - The mouse left it.
 * @fires mc-card-inspect - A hold or a right-click.
 * @fires mc-image-error - A picture that carries a retry key failed to load (from the tile).
 */
export class McCardArt extends LitElement {
  static override styles = [ThemeStyles, McCardArtStyles];

  static override properties: PropertyDeclarations = {
    picture: { attribute: false },
    cardId: { type: String, attribute: "card-id" },
    face: { attribute: false },
    frame: { type: Number },
    ground: { type: String },
    hoverOnly: { type: Boolean, attribute: "hover-only" },
  };

  declare picture: PictureSource | null;
  declare cardId: string;
  declare face: unknown;
  declare frame: number;
  declare hoverOnly: boolean;
  declare ground: "spent" | "ink" | "parchment";
  constructor() {
    super();
    this.picture = null;
    this.cardId = "";
    this.face = undefined;
    this.frame = 2;
    this.ground = "parchment";
    this.hoverOnly = false;
    // The one card watcher (`HostCardWatch`, shared with `mc-picture-tile`): binds while a card is named and re-reads it
    // after every update, so a cell reused for another card or face swaps the hover under a resting mouse.
    new HostCardWatch(
      this,
      () => (this.cardId ? { cardId: this.cardId, ...(this.face !== undefined ? { face: this.face } : {}) } : null),
      () => this.hoverOnly,
    );
  }

  override render() {
    return html`<mc-picture-tile
      corners
      .picture=${this.picture}
      .frame=${this.frame}
      .ground=${this.ground}
    ></mc-picture-tile>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-card-art": McCardArt;
  }
}
