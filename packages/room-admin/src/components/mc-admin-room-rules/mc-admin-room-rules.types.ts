/** What `mc-admin-rules-save` carries: the rules for new rooms as they are set now. */
export interface AdminRulesSaveDetail {
  readonly roomsNeedPassword: boolean;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-rules-save": CustomEvent<AdminRulesSaveDetail>;
  }
}
