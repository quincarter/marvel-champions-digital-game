import { McAccountMovePick } from "./McAccountMovePick.js";

if (!customElements.get("mc-account-move-pick")) customElements.define("mc-account-move-pick", McAccountMovePick);

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-move-pick": McAccountMovePick;
  }
}
