import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketWalletModel } from "../market.types.js";
import { McMarketWalletStyles } from "./mc-market-wallet.styles.js";

/**
 * # Market wallet
 * One seat's wallet: the hero's name and what its units go from and to ("6 → 4U"). The seat that is shopping has a heavy frame and a
 * card ground and is marked as current (a word for assistive technology as well); the others are dim. A long name goes on its own
 * line over the balance rather than being cut.
 *
 * @element mc-market-wallet
 * @prop model - `MarketWalletModel`.
 */
export class McMarketWallet extends LitElement {
  static override styles = [MarketTextStyles, McMarketWalletStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
    active: { type: Boolean, reflect: true },
  };

  declare model: MarketWalletModel | null;
  declare active: boolean;

  constructor() {
    super();
    this.model = null;
    this.active = false;
  }

  protected override willUpdate(): void {
    this.active = this.model?.active ?? false;
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<span class="row-title name">${m.name.toLocaleUpperCase()}</span>
      <span class="display balance">${m.balance}</span>`;
  }
}
