import { McCameoSection } from "./McCameoSection.js";

if (!customElements.get("mc-cameo-section")) {
  customElements.define("mc-cameo-section", McCameoSection);
}

export { McCameoSection };
