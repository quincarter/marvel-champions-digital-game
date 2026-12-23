import { McCameoOption } from "./McCameoOption.js";

if (!customElements.get("mc-cameo-option")) {
  customElements.define("mc-cameo-option", McCameoOption);
}

export { McCameoOption };
