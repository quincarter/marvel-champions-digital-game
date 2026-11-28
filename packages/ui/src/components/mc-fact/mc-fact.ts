import { McFact } from "./McFact.js";

if (!customElements.get("mc-fact")) {
  customElements.define("mc-fact", McFact);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-fact": McFact;
  }
}

export { McFact };
