import { McMatShelf } from "./McMatShelf.js";

if (!customElements.get("mc-mat-shelf")) customElements.define("mc-mat-shelf", McMatShelf);

declare global {
  interface HTMLElementTagNameMap {
    "mc-mat-shelf": McMatShelf;
  }
}

export { McMatShelf };
