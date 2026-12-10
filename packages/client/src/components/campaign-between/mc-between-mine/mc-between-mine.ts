import { McBetweenMine } from "./McBetweenMine.js";

if (!customElements.get("mc-between-mine")) customElements.define("mc-between-mine", McBetweenMine);

declare global {
  interface HTMLElementTagNameMap {
    "mc-between-mine": McBetweenMine;
  }
}
