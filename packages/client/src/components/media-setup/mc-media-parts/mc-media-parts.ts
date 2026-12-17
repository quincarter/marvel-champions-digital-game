import { McMediaParts } from "./McMediaParts.js";

if (!customElements.get("mc-media-parts")) customElements.define("mc-media-parts", McMediaParts);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-parts": McMediaParts;
  }
}

export { McMediaParts };
