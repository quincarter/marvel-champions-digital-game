import { McAftermathStory } from "./McAftermathStory.js";

if (!customElements.get("mc-aftermath-story")) {
  customElements.define("mc-aftermath-story", McAftermathStory);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-aftermath-story": McAftermathStory;
  }
}
