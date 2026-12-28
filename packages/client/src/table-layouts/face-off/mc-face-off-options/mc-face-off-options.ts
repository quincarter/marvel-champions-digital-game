import { McFaceOffOptions } from "./McFaceOffOptions.js";

if (!customElements.get("mc-face-off-options")) customElements.define("mc-face-off-options", McFaceOffOptions);

declare global {
  interface HTMLElementTagNameMap {
    "mc-face-off-options": McFaceOffOptions;
  }
}

export { McFaceOffOptions };
