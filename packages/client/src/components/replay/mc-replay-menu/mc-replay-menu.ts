import { McReplayMenu } from "./McReplayMenu.js";

if (!customElements.get("mc-replay-menu")) {
  customElements.define("mc-replay-menu", McReplayMenu);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-replay-menu": McReplayMenu;
  }
}

export { McReplayMenu };
