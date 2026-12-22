import { ThemeStyles } from "@mc/ui";
import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { accountEvent } from "../shared/account-events.types.js";
import type { AccountMovePanelModel } from "../shared/account-move.types.js";
import { McAccountMovePanelStyles } from "./mc-account-move-panel.styles.js";

/**
 * # Account: move to another account
 * A heading, what to say and what can be done: the entry under "Your data", the review before saves are set aside, and
 * every state of a move under way (waiting, delivered, the removal's report). Stops: `move:<action>`.
 *
 * Needs `@mc/ui` defined (`mc-button`).
 *
 * @element mc-account-move-panel
 * @prop model - `AccountMovePanelModel`.
 * @fires mc-account - `move`.
 */
export class McAccountMovePanel extends LitElement {
  static override styles = [ThemeStyles, McAccountMovePanelStyles];

  static override properties: PropertyDeclarations = { model: { attribute: false } };

  declare model: AccountMovePanelModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`${m.heading ? html`<h2>${m.heading}</h2>` : nothing} ${m.lines.map((line) => html`<p>${line}</p>`)}
      <p class="status" role="status" data-tone=${m.status?.tone ?? "info"}>${m.status?.text ?? nothing}</p>
      ${m.buttons.map(
        (button) =>
          html`<mc-button
            data-stop=${`move:${button.action}`}
            kind=${button.primary ? "primary" : "secondary"}
            wrap
            .label=${button.label}
            ?disabled=${button.disabled ?? false}
            @mc-press=${(event: Event) => {
              event.stopPropagation();
              if (!button.disabled) this.dispatchEvent(accountEvent({ type: "move", action: button.action }));
            }}
          ></mc-button>`,
      )}`;
  }
}
