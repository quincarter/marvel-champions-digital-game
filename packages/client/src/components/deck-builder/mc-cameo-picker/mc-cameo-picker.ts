import "../mc-cameo-option/mc-cameo-option.js";
import { McCameoPicker } from "./McCameoPicker.js";

if (!customElements.get("mc-cameo-picker")) {
  customElements.define("mc-cameo-picker", McCameoPicker);
}

export { McCameoPicker };
