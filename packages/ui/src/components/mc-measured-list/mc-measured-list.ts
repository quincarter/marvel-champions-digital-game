import { McMeasuredList } from "./McMeasuredList.js";

if (!customElements.get("mc-measured-list")) {
  customElements.define("mc-measured-list", McMeasuredList);
}

export { McMeasuredList };
