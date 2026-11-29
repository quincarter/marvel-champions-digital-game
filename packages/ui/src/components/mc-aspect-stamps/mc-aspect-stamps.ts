import { McAspectStamps } from "./McAspectStamps.js";

if (!customElements.get("mc-aspect-stamps")) {
  customElements.define("mc-aspect-stamps", McAspectStamps);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aspect-stamps": McAspectStamps;
  }
}

export { McAspectStamps };
