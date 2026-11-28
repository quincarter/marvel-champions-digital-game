import { McInspectChips } from "./McInspectChips.js";

if (!customElements.get("mc-inspect-chips")) {
  customElements.define("mc-inspect-chips", McInspectChips);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-chips": McInspectChips;
  }
}

export { McInspectChips };
