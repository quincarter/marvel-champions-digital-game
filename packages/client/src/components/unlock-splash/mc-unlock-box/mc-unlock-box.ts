import { McUnlockBox } from "./McUnlockBox.js";

if (!customElements.get("mc-unlock-box")) {
  customElements.define("mc-unlock-box", McUnlockBox);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-box": McUnlockBox;
  }
}
