import { McCoverActions } from "./McCoverActions.js";

if (!customElements.get("mc-cover-actions")) {
  customElements.define("mc-cover-actions", McCoverActions);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-cover-actions": McCoverActions;
  }
}
