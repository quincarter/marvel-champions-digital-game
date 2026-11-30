import { McRewindPhoto } from "./McRewindPhoto.js";

if (!customElements.get("mc-rewind-photo")) {
  customElements.define("mc-rewind-photo", McRewindPhoto);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-rewind-photo": McRewindPhoto;
  }
}
