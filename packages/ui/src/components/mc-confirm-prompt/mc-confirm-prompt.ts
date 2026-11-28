import "../mc-button-row/mc-button-row.js";
import "../mc-dialog/mc-dialog.js";
import "../mc-popup-button/mc-popup-button.js";
import { McConfirmPrompt } from "./McConfirmPrompt.js";

if (!customElements.get("mc-confirm-prompt")) {
  customElements.define("mc-confirm-prompt", McConfirmPrompt);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-confirm-prompt": McConfirmPrompt;
  }
}

export { McConfirmPrompt };
