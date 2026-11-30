import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import type { RosterNoteModel } from "../roster.types.js";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";
import { McRosterNoteStyles } from "./mc-roster-note.styles.js";

/**
 * # Roster note
 * A thin ink frame with two lines, LOCKED in ink and FREE in green, each with its detail, and (a wide screen) the box's note about
 * its cast at the right. The words carry the meaning; the green only agrees.
 *
 * @element mc-roster-note
 * @prop model - `RosterNoteModel`.
 */
export class McRosterNote extends LitElement {
  static override styles = [ThemeStyles, CampaignTextStyles, McRosterNoteStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: RosterNoteModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="lines">
        <p>
          <span class="word row-title">${m.locked.word.toLocaleUpperCase()}</span
          ><span class="detail">${m.locked.detail}</span>
        </p>
        <p>
          <span class="word free row-title heal">${m.free.word.toLocaleUpperCase()}</span
          ><span class="detail">${m.free.detail}</span>
        </p>
      </div>
      ${m.cast ? html`<p class="cast label">${m.cast.toLocaleUpperCase()}</p>` : nothing}`;
  }
}
