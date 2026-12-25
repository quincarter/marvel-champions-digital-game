import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { freshOf, markTemplate } from "../../campaign/mc-campaign-mark/mark-template.js";
import { DossierTextStyles } from "../shared/dossier.styles.js";
import type { DossierWalletsModel } from "../dossier.types.js";
import { McDossierWalletsStyles } from "./mc-dossier-wallets.styles.js";

/**
 * # Dossier wallets
 * Wallets (Galaxy's Most Wanted): one bordered card per seat, two to a row, with the seat's balance in big letters and the cards its
 * Market visits granted, or a dash for none.
 *
 * @element mc-dossier-wallets
 * @prop model - `DossierWalletsModel`.
 */
export class McDossierWallets extends LitElement {
  static override styles = [DossierTextStyles, McDossierWalletsStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: DossierWalletsModel | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-section-heading label=${m.heading}></mc-section-heading>
      <div class="grid mc-enter-rows">
        ${m.wallets.map(
          (wallet) =>
            html`<div class="wallet" data-fresh=${freshOf(wallet.mark)}>
              ${markTemplate(wallet.mark)}
              <span class="label dim">${wallet.title}</span>
              <span class="display balance">${wallet.balance}</span>
              ${
                wallet.cards.length === 0
                  ? html`<span class="body none">—</span>`
                  : wallet.cards.map((name) => html`<span class="body card">${name}</span>`)
              }
            </div>`,
        )}
      </div>`;
  }
}
