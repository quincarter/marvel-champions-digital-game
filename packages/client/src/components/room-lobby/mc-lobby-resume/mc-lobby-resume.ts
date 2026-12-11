import { McLobbyResume } from "./McLobbyResume.js";

if (!customElements.get("mc-lobby-resume")) {
  customElements.define("mc-lobby-resume", McLobbyResume);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-lobby-resume": McLobbyResume;
  }
}
