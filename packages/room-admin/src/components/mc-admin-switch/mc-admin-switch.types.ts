import type { SwitchView } from "../../protocol/admin-protocol.js";

/** What `mc-admin-toggle` carries: which setting, and what it is to become. */
export interface AdminToggleDetail {
  readonly key: SwitchView["key"];
  readonly value: boolean;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-toggle": CustomEvent<AdminToggleDetail>;
  }
}
