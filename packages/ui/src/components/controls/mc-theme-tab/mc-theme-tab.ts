import { McThemeTab } from "./McThemeTab.js";

if (!customElements.get("mc-theme-tab")) {
  customElements.define("mc-theme-tab", McThemeTab);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-theme-tab": McThemeTab;
  }
}

export { McThemeTab };
