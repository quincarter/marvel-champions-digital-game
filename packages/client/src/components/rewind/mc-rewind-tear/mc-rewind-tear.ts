import { McRewindTear } from "./McRewindTear.js";

if (!customElements.get("mc-rewind-tear")) {
  customElements.define("mc-rewind-tear", McRewindTear);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-rewind-tear": McRewindTear;
  }
}
