import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-seats-avatar/mc-seats-avatar.js";
import "../mc-seats-part/mc-seats-part.js";
import { SeatsElement } from "../SeatsElement.js";
import type { SeatsTeamModel } from "../seats.types.js";
import { McSeatsTeamStyles } from "./mc-seats-team.styles.js";

/**
 * # Seats team bubble
 * The collapsed seats: one bubble row with each seat as an avatar (`mc-seats-avatar`: the hero's art crop, or a dashed
 * empty slot with its number; the picking seat wears the heavy red frame and a filled number tab, so it never rests on
 * color alone), a summary and the word that opens or shuts the seat cards. The summary is two lines: the active seat's
 * status ("Seat 4 is picking") first, which wraps rather than truncates, and the seated heroes under it, which truncate
 * on their own. With `deck` (the narrow layouts, shut) a third line names one hero's deck, truncated the same way. The
 * whole bubble is one stop, `team-toggle`.
 *
 * @element mc-seats-team
 * @prop model - The bubble (`SeatsTeamModel`).
 * @attr compact - The narrow layouts (phone, tablet portrait, phone landscape): smaller avatars, the summary on its own row when it does not fit beside them.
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
        aria-label=${[team.summary, team.deck, team.action].filter(Boolean).join(". ")}
      >
        <span class="avatars">
          ${repeat(
            team.avatars,
            (avatar) => avatar.index,
            (avatar) => html`<mc-seats-avatar ?small=${this.compact} .avatar=${avatar}></mc-seats-avatar>`,
          )}
        </span>
        <span class="summary">
          ${team.status ? html`<span class="status">${team.status}</span>` : nothing}
          <span class="heroes">${team.heroes}</span>
          ${team.deck ? html`<span class="deck">${team.deck}</span>` : nothing}
        </span>
        <span class="action">${team.action}</span>
      </button></mc-seats-part
    >`;
  }
}
