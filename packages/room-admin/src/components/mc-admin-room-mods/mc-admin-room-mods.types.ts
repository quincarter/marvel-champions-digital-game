import type { AdminModRule } from "../../api/admin-api.types.js";

/** What `mc-admin-mod-rule` carries: the rule pressed. */
export interface AdminModRuleDetail {
  readonly rule: AdminModRule;
}

/** What `mc-admin-mod-choose` carries: the mod to add to the owner's list, or to take out. */
export interface AdminModChooseDetail {
  readonly id: string;
  readonly on: boolean;
}

/** What `mc-admin-mod-find` carries: the search as typed. */
export interface AdminModFindDetail {
  readonly query: string;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-mod-rule": CustomEvent<AdminModRuleDetail>;
    "mc-admin-mod-choose": CustomEvent<AdminModChooseDetail>;
    "mc-admin-mod-find": CustomEvent<AdminModFindDetail>;
  }
}
