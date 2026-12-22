import { McMediaSplash } from "./McMediaSplash.js";

if (!customElements.get("mc-media-splash")) customElements.define("mc-media-splash", McMediaSplash);

declare global {
  interface HTMLElementTagNameMap {
    "mc-media-splash": McMediaSplash;
  }
}

export { McMediaSplash };
