import { McFilterChips } from "./McFilterChips.js";

if (!customElements.get("mc-filter-chips")) {
  customElements.define("mc-filter-chips", McFilterChips);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-filter-chips": McFilterChips;
  }
}

export { McFilterChips };
