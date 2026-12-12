import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type LobbyEvent } from "../room-lobby.types.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import { lobbyButtons } from "../lobby-button-row.js";
import { McLobbySeatBannerStyles } from "./mc-lobby-seat-banner.styles.js";
import type { LobbySeatBannerModel } from "./mc-lobby-seat-banner.types.js";

/**
 * # Lobby seat banner
 * The line about the player's own seat on another device (#886), drawn under the header beside the host's hand-over line:
 * "Moving your seat here...", why a move did not happen (with Close), "Your seat is on your other device now" (with Take it
 * back when this device may) or "You're playing on another device" with Continue here. Words arrive translated.
 *
 * @element mc-lobby-seat-banner
 * @prop model - The banner (`LobbySeatBannerModel`); null draws nothing.
 * @attr kind - Mirrors `model.kind` for the stylesheet.
 * @fires mc-room-lobby - `{ type: "setting", key }` from the claim and Close buttons.
 */
export class McLobbySeatBanner extends LitElement {
  static override styles = [McLobbySeatBannerStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    kind: { type: String, reflect: true },
  };

  declare model: LobbySeatBannerModel | null;
  declare kind: string;

  constructor() {
    super();
    this.model = null;
    this.kind = "";
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
  }

  protected override willUpdate(): void {
    this.kind = this.model?.kind ?? "";
    this.hidden = this.model === null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    const buttons = [...(m.claim ? [m.claim] : []), ...(m.close ? [m.close] : [])];
    return html`<section class="banner" role="status" aria-label=${m.heading}>
      <p class="heading">${m.heading}</p>
      ${m.detail ? html`<p class="detail">${m.detail}</p>` : nothing}
      ${buttons.length > 0 ? html`<div class="buttons">${lobbyButtons(buttons)}</div>` : nothing}
    </section>`;
  }
}
