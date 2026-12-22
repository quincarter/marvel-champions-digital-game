import { McAccountGamePick } from "./McAccountGamePick.js";

if (!customElements.get("mc-account-game-pick")) {
  customElements.define("mc-account-game-pick", McAccountGamePick);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-game-pick": McAccountGamePick;
  }
}
