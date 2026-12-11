import { McPastGamesRemove } from "./McPastGamesRemove.js";

if (!customElements.get("mc-past-games-remove")) customElements.define("mc-past-games-remove", McPastGamesRemove);

declare global {
  interface HTMLElementTagNameMap {
    "mc-past-games-remove": McPastGamesRemove;
  }
}
