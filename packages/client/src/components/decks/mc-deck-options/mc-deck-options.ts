import { McDeckOptions } from "./McDeckOptions.js";

if (!customElements.get("mc-deck-options")) {
  customElements.define("mc-deck-options", McDeckOptions);
}

export { McDeckOptions };
