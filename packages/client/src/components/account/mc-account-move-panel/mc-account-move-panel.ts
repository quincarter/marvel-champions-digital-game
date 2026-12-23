import { McAccountMovePanel } from "./McAccountMovePanel.js";

if (!customElements.get("mc-account-move-panel")) customElements.define("mc-account-move-panel", McAccountMovePanel);

declare global {
  interface HTMLElementTagNameMap {
    "mc-account-move-panel": McAccountMovePanel;
  }
}
