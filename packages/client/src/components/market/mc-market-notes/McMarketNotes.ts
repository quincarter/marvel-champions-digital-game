import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { MarketTextStyles } from "../shared/market.styles.js";
import type { MarketNoteModel } from "../market.types.js";
import { McMarketNotesStyles } from "./mc-market-notes.styles.js";

/**
 * # Market notes
 * The two notes under the receipt (units recorded, unspent units carry over): a mark, a title and a line each.
 *
 * @element mc-market-notes
 * @prop model - `MarketNoteModel[]`.
 */
export class McMarketNotes extends LitElement {
  static override styles = [MarketTextStyles, McMarketNotesStyles];

  static override properties: PropertyDeclarations = {
    model: { attribute: false },
  };

  declare model: readonly MarketNoteModel[] | null;

  constructor() {
    super();
    this.model = null;
  }

  override render() {
    const notes = this.model;
    if (!notes) return nothing;
    return html`${notes.map(
      (note) =>
        html`<div class="note">
          <div class="head">
            <span class="row-title icon" data-tone=${note.tone} aria-hidden="true">${note.icon}</span
            ><span class="row-title">${note.title}</span>
          </div>
          <span class="body detail">${note.detail}</span>
        </div>`,
    )}`;
  }
}
