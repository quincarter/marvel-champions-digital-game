import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { CardWatchController } from "@mc/ui";
import "../mc-seats-part/mc-seats-part.js";
import { SeatsElement } from "../SeatsElement.js";
import type { SeatsTeamModel } from "../seats.types.js";
import { McSeatsTeamStyles } from "./mc-seats-team.styles.js";

/**
 * # Seats team bubble
 * The collapsed seats: one bubble row with each seat as an avatar (the hero's art crop, or a dashed empty
 * slot with its number; the picking seat wears the heavy red frame and a filled number tab, so it never rests on color
 * alone), a short summary and the word that opens or shuts the seat cards. The whole bubble is one stop, `team-toggle`.
 * An avatar that shows a hero is a card picture for the hover popover (`data-card`).
 *
 * @element mc-seats-team
 * @prop model - The bubble (`SeatsTeamModel`).
 * @attr compact - The narrow layouts (phone, tablet portrait, phone landscape): smaller avatars, the summary wrapping to two lines.
 * @fires mc-seats - `{ type: "toggle", what: "team" }`.
 */
export class McSeatsTeam extends SeatsElement {
  static override styles = [McSeatsTeamStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    compact: { type: Boolean, reflect: true },
  };

  declare model: SeatsTeamModel | null;
  declare compact: boolean;

  constructor() {
    super();
    this.model = null;
    this.compact = false;
    new CardWatchController(this, ".avatar[data-card]");
  }

  override render() {
    const team = this.model;
    if (!team) return nothing;
    return html`<mc-seats-part .action=${{ type: "toggle", what: "team" }}
      ><button
        type="button"
        class="bubble"
        data-stop="team-toggle"
        data-open=${team.open ? "true" : "false"}
        aria-expanded=${team.open ? "true" : "false"}
        aria-label=${`${team.summary}. ${team.action}`}
      >
        <span class="avatars">
          ${repeat(
            team.avatars,
            (avatar) => avatar.index,
            (avatar) =>
              html`<span
                class="avatar"
                role="img"
                data-frame=${avatar.frame}
                data-card=${avatar.cardId ?? nothing}
                aria-label=${avatar.label}
              >
                ${
                  avatar.picture
                    ? html`<mc-picture-tile class="art" .picture=${avatar.picture} .frame=${1}></mc-picture-tile>`
                    : nothing
                }
                <span class="number">${avatar.number}</span>
              </span>`,
          )}
        </span>
        <span class="summary">${team.summary}</span>
        <span class="action">${team.action}</span>
      </button></mc-seats-part
    >`;
  }
}
