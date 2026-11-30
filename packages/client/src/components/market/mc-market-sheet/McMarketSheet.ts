import { html, nothing, type PropertyDeclarations } from "lit";
import "../mc-market-receipt/mc-market-receipt.js";
import { MarketElement } from "../shared/MarketElement.js";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketSheetModel } from "../market.types.js";
import { McMarketSheetStyles } from "./mc-market-sheet.styles.js";

/**
 * # Market receipt sheet
 * The phone's receipt: a modal dialog over the screen with "This visit" and a Close button (`mc-dialog`: the box is a dialog named by
 * its label, the page behind is inert while it is open, and a tap on the scrim or the Close button closes it).
 *
 * @element mc-market-sheet
 * @prop model - `MarketSheetModel`.
 * @fires mc-market - `{ type: "receipt", open: false }`.
 */
export class McMarketSheet extends MarketElement {
  static override styles = [MarketTextStyles, McMarketSheetStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: MarketSheetModel | null;

  constructor() {
    super();
    this.model = null;
  }

  /** The dialog box, for the page's modal controller. */
  get dialog(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>("mc-dialog");
  }

  /** Close, the control focus goes to when the sheet opens. */
  get closeButton(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(".close");
  }

  override render() {
    const m = this.model;
    if (!m) return nothing;
    return html`<mc-dialog
      .width=${460}
      .label=${m.label}
      @mc-dialog-dismiss=${(event: Event) => {
        event.stopPropagation();
        this.emit({ type: "receipt", open: false });
      }}
    >
      <mc-market-receipt bare .model=${m.receipt}></mc-market-receipt>
      <mc-button
        slot="footer"
        class="close"
        kind="secondary"
        data-stop="receipt-close"
        .label=${m.close}
        @mc-press=${(event: Event) => {
          event.stopPropagation();
          this.emit({ type: "receipt", open: false });
        }}
      ></mc-button>
    </mc-dialog>`;
  }
}
