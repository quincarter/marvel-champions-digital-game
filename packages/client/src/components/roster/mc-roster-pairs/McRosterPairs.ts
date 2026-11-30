import { html, LitElement, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { ThemeStyles } from "@mc/ui";
import type { RosterPairModel } from "../roster.types.js";
import { McRosterPairsStyles } from "./mc-roster-pairs.styles.js";

/**
 * # Roster Team-Up strip
 * One row per pair, on the seat grid's own columns: a stem down from the middle of each partner's column that can reach the strip,
 * a line across between the two stems and a pill centred on it (the pair's picture in a ring, then its words, shrunk by an ellipsis
 * rather than run over the line). The words say the pair, so the strip never rests on the drawing alone.
 *
 * @element mc-roster-pairs
 * @prop pairs - `RosterPairModel[]`.
 * @attr columns - The seat grid's columns.
 * @attr phone - The phone's narrower gap between the columns.
 */
export class McRosterPairs extends LitElement {
  static override styles = [ThemeStyles, McRosterPairsStyles];

  static override properties: PropertyDeclarations = {
    pairs: { attribute: false },
    columns: { type: Number },
    phone: { type: Boolean, reflect: true },
  };

  declare pairs: readonly RosterPairModel[];
  declare columns: number;
  declare phone: boolean;

  constructor() {
    super();
    this.pairs = [];
    this.columns = 4;
    this.phone = false;
  }

  override render() {
    this.style.setProperty("--columns", String(this.columns));
    return html`${repeat(
      this.pairs,
      (pair) => pair.key,
      (pair) => {
        const [a, b] = pair.seats.map((seat) => (seat - 1) % this.columns) as [number, number];
        const [first, second] = a < b ? [a, b] : [b, a];
        return html`<div class="row" style=${`--a:${first};--b:${second}`}>
          ${pair.reach.map((reaches, index) => (reaches ? html`<span class="stem" style=${`--at:${(pair.seats[index]! - 1) % this.columns}`}></span>` : nothing))}
          <span class="line"></span>
          <span class="pill">
            ${pair.picture ? html`<mc-picture-tile class="ring" .picture=${{ ...pair.picture, cover: { x: 0.5, y: 0.5 } }} .frame=${0}></mc-picture-tile>` : nothing}
            <span class="caption">${pair.caption.toLocaleUpperCase()}</span>
          </span>
        </div>`;
      },
    )}`;
  }
}
