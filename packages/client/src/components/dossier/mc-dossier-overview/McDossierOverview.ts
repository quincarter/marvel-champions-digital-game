import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../mc-dossier-hidden/mc-dossier-hidden.js";
import "../mc-dossier-pool/mc-dossier-pool.js";
import "../mc-dossier-seat-card/mc-dossier-seat-card.js";
import "../mc-dossier-still/mc-dossier-still.js";
import "../mc-dossier-table/mc-dossier-table.js";
import "../mc-dossier-track/mc-dossier-track.js";
import "../mc-dossier-wallets/mc-dossier-wallets.js";
import "../mc-dossier-world/mc-dossier-world.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierOverviewModel } from "../dossier.types.js";
import { McDossierOverviewStyles } from "./mc-dossier-overview.styles.js";

/**
 * # Dossier overview
 * The Overview tab: the left column (the hidden-evidence envelope, then the wallets, the campaign pool or the locked hero cards,
 * whichever the box has, then the ladder, the track, the side schemes and the missions) beside the world column ("still in play
 * for" and "The world"). A phone stacks the world column under the left one.
 *
 * @element mc-dossier-overview
 * @prop model - `DossierOverviewModel`.
 * @attr phone - One column.
 */
export class McDossierOverview extends LitElement {
  static override styles = [DossierTextStyles, McDossierOverviewStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    phone: { type: Boolean, reflect: true },
  };

  declare model: DossierOverviewModel | null;
  declare phone: boolean;

  constructor() {
    super();
    this.model = null;
    this.phone = false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<div class="left">
        ${m.hidden ? html`<mc-dossier-hidden .model=${m.hidden}></mc-dossier-hidden>` : nothing}
        ${
          m.wallets
            ? html`<mc-dossier-wallets .model=${m.wallets}></mc-dossier-wallets>`
            : m.pool
              ? html`<mc-dossier-pool .model=${m.pool}></mc-dossier-pool>`
              : html`<div class="seats">
                  ${repeat(
                    m.seats,
                    (seat) => seat.cardId,
                    (seat) => html`<mc-dossier-seat-card .model=${seat}></mc-dossier-seat-card>`,
                  )}
                </div>`
        }
        ${m.ladder ? html`<mc-dossier-track .model=${m.ladder}></mc-dossier-track>` : nothing}
        ${m.reputation ? html`<mc-dossier-track .model=${m.reputation}></mc-dossier-track>` : nothing}
        ${m.sideSchemes ? html`<mc-dossier-table .model=${m.sideSchemes}></mc-dossier-table>` : nothing}
        ${m.missions ? html`<mc-dossier-table .model=${m.missions}></mc-dossier-table>` : nothing}
      </div>
      <div class="right">
        ${m.still ? html`<mc-dossier-still .model=${m.still}></mc-dossier-still>` : nothing}
        ${m.world ? html`<mc-dossier-world .model=${m.world}></mc-dossier-world>` : nothing}
      </div>`;
  }
}
