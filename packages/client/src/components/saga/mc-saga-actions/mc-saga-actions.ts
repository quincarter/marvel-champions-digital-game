import { McSagaActions } from "./McSagaActions.js";

if (!customElements.get("mc-saga-actions")) {
  customElements.define("mc-saga-actions", McSagaActions);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-saga-actions": McSagaActions;
  }
}
