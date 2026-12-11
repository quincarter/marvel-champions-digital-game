import { McBetweenSeats } from "./McBetweenSeats.js";

if (!customElements.get("mc-between-seats")) customElements.define("mc-between-seats", McBetweenSeats);

declare global {
  interface HTMLElementTagNameMap {
    "mc-between-seats": McBetweenSeats;
  }
}
