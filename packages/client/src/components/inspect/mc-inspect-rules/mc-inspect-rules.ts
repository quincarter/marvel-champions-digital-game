import { McInspectRules } from "./McInspectRules.js";

if (!customElements.get("mc-inspect-rules")) {
  customElements.define("mc-inspect-rules", McInspectRules);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-rules": McInspectRules;
  }
}

export { McInspectRules };
