import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { ThemeStyles } from "@mc/ui";
import "../../campaign/mc-campaign-pips/mc-campaign-pips.js";
import type { SagaHeadModel } from "../saga.types.js";
import { CampaignTextStyles } from "../../campaign/shared/campaign-text.styles.js";
import { McSagaHeadStyles } from "./mc-saga-head.styles.js";

/**
 * # Saga head
 * The featured volume's status line (the status and the box code in caution yellow, a note about where it stands at the right),
 * its name in Bangers and, once the volume has issues to show, the issue pips. The words are capitalised here, so a spec reading
 * the page sees the capitals the player does.
 *
 * @element mc-saga-head
 * @prop model - `SagaHeadModel`.
 * @attr compact - The smaller name of the stacked layout.
 */
export class McSagaHead extends LitElement {
  static override styles = [ThemeStyles, CampaignTextStyles, McSagaHeadStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    compact: { type: Boolean, reflect: true },
  };

  declare model: SagaHeadModel | null;
  declare compact: boolean;

  constructor() {
    super();
    this.model = null;
    this.compact = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="line label">
        <span class="status">${m.status.toLocaleUpperCase()}</span>
        ${m.right ? html`<span class="right">${m.right.toLocaleUpperCase()}</span>` : nothing}
      </div>
      <h2 class="name display">${m.name.toLocaleUpperCase()}</h2>
      ${m.pips ? html`<mc-campaign-pips .pips=${m.pips} .label=${m.pipsLabel} .height=${this.compact ? 7 : 8}></mc-campaign-pips>` : nothing}`;
  }
}
