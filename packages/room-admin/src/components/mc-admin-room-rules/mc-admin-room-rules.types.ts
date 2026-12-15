import type { AdminRoomLimit } from "../../api/admin-api.types.js";

/**
 * What `mc-admin-rules-save` carries: the rules for new rooms as they are set now. `limits` holds the typed text of each
 * number that was changed (and isn't locked); the worker reads and checks it.
 */
export interface AdminRulesSaveDetail {
  readonly roomsNeedPassword: boolean;
  readonly limits: Readonly<Partial<Record<AdminRoomLimit, string>>>;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-rules-save": CustomEvent<AdminRulesSaveDetail>;
  }
}
