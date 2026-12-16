import { McUnlockShelf } from "./McUnlockShelf.js";

if (!customElements.get("mc-unlock-shelf")) {
  customElements.define("mc-unlock-shelf", McUnlockShelf);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-unlock-shelf": McUnlockShelf;
  }
}
