import { McMomentBoard } from "./McMomentBoard.js";

if (!customElements.get("mc-moment-board")) {
  customElements.define("mc-moment-board", McMomentBoard);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-moment-board": McMomentBoard;
  }
}
