import { McFrozenBreakdown } from "./McFrozenBreakdown.js";

if (!customElements.get("mc-frozen-breakdown")) {
  customElements.define("mc-frozen-breakdown", McFrozenBreakdown);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-frozen-breakdown": McFrozenBreakdown;
  }
}
