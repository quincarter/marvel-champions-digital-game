import type { AdminChatLineRef } from "../../api/admin-api.types.js";

/** What `mc-admin-remove-line` carries. */
export interface AdminRemoveLineDetail {
  readonly line: AdminChatLineRef;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-remove-line": CustomEvent<AdminRemoveLineDetail>;
  }
}
