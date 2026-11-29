import { McAftermathComic } from "./McAftermathComic.js";

if (!customElements.get("mc-aftermath-comic")) {
  customElements.define("mc-aftermath-comic", McAftermathComic);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-comic": McAftermathComic;
  }
}
