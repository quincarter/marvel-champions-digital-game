import { McInspectActions } from "./McInspectActions.js";

if (!customElements.get("mc-inspect-actions")) {
  customElements.define("mc-inspect-actions", McInspectActions);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-inspect-actions": McInspectActions;
  }
}

export { McInspectActions };
