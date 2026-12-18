import { McMediaFrame } from "./McMediaFrame.js";

if (!customElements.get("mc-media-frame")) customElements.define("mc-media-frame", McMediaFrame);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-frame": McMediaFrame;
  }
}

export { McMediaFrame };
