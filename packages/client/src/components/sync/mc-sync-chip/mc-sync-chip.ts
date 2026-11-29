import { McSyncChip } from "./McSyncChip.js";

if (!customElements.get("mc-sync-chip")) {
  customElements.define("mc-sync-chip", McSyncChip);
}

declare global {
  interface HTMLElementTagNameMap {
    "mc-sync-chip": McSyncChip;
  }
}
