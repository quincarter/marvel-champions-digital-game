import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { HostCardWatch } from "@mc/ui";
import type { SeatsTeamAvatarModel } from "../seats.types.js";
import { McSeatsAvatarStyles } from "./mc-seats-avatar.styles.js";

/**
 * # Seats avatar
 * One seat on the team bubble: a round art crop of the seated hero, or a dashed slot with its number; the picking seat
 * wears the heavy red frame and a filled number tab. It takes no press (the bubble around it is the one control).
 *
 * A seat with a hero is a card picture for the desktop hover popover, showing the hero (identity) face. It is hover-only
 * (`HostCardWatch` with `hoverOnly`): a hold or right-click on it would compete with the bubble's own press, so it adds no
 * Inspect. The size is `--avatar` (the bubble sets it).
 *
 * @element mc-seats-avatar
 * @prop avatar - The seat (`SeatsTeamAvatarModel`).
 */
export class McSeatsAvatar extends LitElement {
  static override styles = [McSeatsAvatarStyles];

  static override properties: PropertyDeclarations = { avatar: { attribute: false } };

  declare avatar: SeatsTeamAvatarModel | null;

  constructor() {
    super();
    this.avatar = null;
    new HostCardWatch(
      this,
      () => (this.avatar?.cardId ? { cardId: this.avatar.cardId, face: { kind: "hero" } } : null),
      () => true,
    );
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("role", "img");
  }

  /** The host carries the seat's label and frame (the styles key off `data-frame`). */
  override willUpdate(): void {
    if (!this.avatar) return;
    this.setAttribute("aria-label", this.avatar.label);
    this.dataset.frame = this.avatar.frame;
  }

  override render() {
    const avatar = this.avatar;
    if (!avatar) return nothing;
    return html`${
        avatar.picture
          ? html`<mc-picture-tile class="art" .picture=${avatar.picture} .frame=${1}></mc-picture-tile>`
          : nothing
      }<span class="number">${avatar.number}</span>`;
  }
}
