/** What `mc-admin-toggle` carries: which setting, and what it is to become. */
export interface AdminToggleDetail {
  readonly key: "liveList" | "proxy" | "findable";
  readonly value: boolean;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-toggle": CustomEvent<AdminToggleDetail>;
  }
}
