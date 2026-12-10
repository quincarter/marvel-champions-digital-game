import { McBetweenPrompt } from "./McBetweenPrompt.js";

if (!customElements.get("mc-between-prompt")) customElements.define("mc-between-prompt", McBetweenPrompt);

declare global {
  interface HTMLElementTagNameMap {
    "mc-between-prompt": McBetweenPrompt;
  }
}
