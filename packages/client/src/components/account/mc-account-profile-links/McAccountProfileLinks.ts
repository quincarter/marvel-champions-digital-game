import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { accountEvent } from "../shared/account-events.types.js";
import { McAccountProfileLinksStyles } from "./mc-account-profile-links.styles.js";
import type { AccountProfileLinksModel } from "./mc-account-profile-links.types.js";

/**
 * # Account profile links
 * The "Your profile" section of the Account page, the profile hub: one button per screen about the player (Cloud sync,
 * Save data, Your stats, Trophy Room, Past games). Always drawn, signed in or not, accounts offered or not. Presentational:
 * a press says `profile-link` with the target, and the screen decides how to open it. Stops: `profile:<target>`.
 *
 * Needs `@mc/ui` defined (`mc-button`).
 *
 * @element mc-account-profile-links
 * @prop model - `AccountProfileLinksModel`.
 * @fires mc-account - `{ type: "profile-link", target }`.
 */
export class McAccountProfileLinks extends LitElement {
  static override styles = [ThemeStyles, McAccountProfileLinksStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountProfileLinksModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<h2>${m.heading}</h2>
      <div class="links">
        ${m.links.map(
          (link) =>
            html`<mc-button
              data-stop=${`profile:${link.target}`}
              kind="secondary"
              .label=${link.label}
              ?disabled=${m.busy ?? false}
              @mc-press=${(event: Event) => {
                event.stopPropagation();
                if (m.busy) return;
                this.dispatchEvent(accountEvent({ type: "profile-link", target: link.target }));
              }}
            ></mc-button>`,
        )}
      </div>`;
  }
}
