import { McInspectSections } from "./McInspectSections.js";

if (!customElements.get("mc-inspect-sections")) {
  customElements.define("mc-inspect-sections", McInspectSections);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-sections": McInspectSections;
  }
}

export { McInspectSections };
