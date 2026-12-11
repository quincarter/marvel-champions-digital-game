import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { FeatureRelay } from "../../../dom/feature-relay.js";
import { type LobbyEvent } from "../room-lobby.types.js";
import { LOBBY_FEATURE } from "../room-lobby.feature.js";
import { lobbyButtons } from "../lobby-button-row.js";
import { McLobbyCampaignStyles } from "./mc-lobby-campaign.styles.js";
import type { LobbyCampaignModel } from "./mc-lobby-campaign.types.js";
import "../mc-lobby-resume/mc-lobby-resume.js";

/**
 * # Lobby campaign banner
 * What a campaign room plays: a small "CAMPAIGN" heading, the run's name, the issue it is on next and its heroes, then the
 * buttons the model offers (the campaign log, read from the room's copy, for anyone who holds a copy; Stop the campaign for
 * the host). Every press is an `mc-lobby-button` whose command the section's `FeatureRelay` turns into `mc-room-lobby`.
 *
 * @element mc-lobby-campaign
 * A Resume section (`mc-lobby-resume`) closes it when the model carries one.
 *
 * @prop model - The banner (`LobbyCampaignModel`); null draws nothing.
 * @fires mc-room-lobby - `{ type: "campaign", what }` from a button, or from the Resume section's prompt.
 */
export class McLobbyCampaign extends LitElement {
  static override styles = [McLobbyCampaignStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: LobbyCampaignModel | null;

  constructor() {
    super();
    this.model = null;
    new FeatureRelay<LobbyEvent>(this, LOBBY_FEATURE);
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<section class="banner" aria-label=${m.heading}>
      <span class="heading">${m.heading}</span>
      <span class="name">${m.name}</span>
      ${m.issue ? html`<p class="issue">${m.issue}</p>` : nothing}
      <p class="heroes">${m.heroes}</p>
      ${m.holdingUp ? html`<p class="holding" role="status">${m.holdingUp}</p>` : nothing}
      ${m.buttons.length > 0 ? html`<div class="buttons">${lobbyButtons(m.buttons)}</div>` : nothing}
      ${m.note ? html`<p class="note">${m.note}</p>` : nothing}
      ${m.resume ? html`<mc-lobby-resume .model=${m.resume}></mc-lobby-resume>` : nothing}
    </section>`;
  }
}
