import { McMediaStrip } from "./McMediaStrip.js";

if (!customElements.get("mc-media-strip")) customElements.define("mc-media-strip", McMediaStrip);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-strip": McMediaStrip;
  }
}

export { McMediaStrip };
