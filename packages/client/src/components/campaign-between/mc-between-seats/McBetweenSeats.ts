import { html, nothing, type PropertyDeclarations } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { BetweenElement } from "../shared/BetweenElement.js";
import { BetweenTextStyles } from "../shared/between.styles.js";
import type { BetweenSeatModel } from "../campaign-between.types.js";
import { McBetweenSeatsStyles } from "./mc-between-seats.styles.js";

/**
 * # Between scenarios seats
 * Every seat's status as one row of the table: the hero, who holds it, and whether it is done, deciding, waiting or away. The words
 * carry the status; the colour of the marker only repeats it. My own seat says so.
 *
 * @element mc-between-seats
 * @prop heading - The section heading, already translated.
 * @prop seats - `BetweenSeatModel[]`.
 */
export class McBetweenSeats extends BetweenElement {
  static override styles = [BetweenTextStyles, McBetweenSeatsStyles];

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    seats: { attribute: false },
  };

  declare heading: string;
  declare seats: readonly BetweenSeatModel[];

  constructor() {
    super();
    this.heading = "";
    this.seats = [];
  }

  override render() {
    if (this.seats.length === 0) return nothing;
    return html`<h2 class="label">${this.heading}</h2>
      <ul>
        ${repeat(
          this.seats,
          (seat) => seat.seatNumber,
          (seat) =>
            html`<li class="seat" data-status=${seat.status} ?data-mine=${seat.mine}>
              <span class="mark" aria-hidden="true"></span>
              <span class="who">
                <span class="row-title">${seat.heroName}</span>
                <span class="body holder">${seat.holder}</span>
              </span>
              <span class="status label">${seat.statusLabel}</span>
            </li>`,
        )}
      </ul>`;
  }
}
