import { McBalancedPane } from "./McBalancedPane.js";

if (!customElements.get("mc-balanced-pane")) {
  customElements.define("mc-balanced-pane", McBalancedPane);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-balanced-pane": McBalancedPane;
  }
}
