import { McUnlockBadge } from "./McUnlockBadge.js";

if (!customElements.get("mc-unlock-badge")) {
  customElements.define("mc-unlock-badge", McUnlockBadge);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-badge": McUnlockBadge;
  }
}
