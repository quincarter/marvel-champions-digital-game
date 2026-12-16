import { McUnlockActions } from "./McUnlockActions.js";

if (!customElements.get("mc-unlock-actions")) {
  customElements.define("mc-unlock-actions", McUnlockActions);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-actions": McUnlockActions;
  }
}
