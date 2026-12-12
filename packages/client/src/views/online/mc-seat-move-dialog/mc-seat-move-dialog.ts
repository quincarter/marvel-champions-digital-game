import { McSeatMoveDialog } from "./McSeatMoveDialog.js";

if (!customElements.get("mc-seat-move-dialog")) {
  customElements.define("mc-seat-move-dialog", McSeatMoveDialog);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-seat-move-dialog": McSeatMoveDialog;
  }
}
