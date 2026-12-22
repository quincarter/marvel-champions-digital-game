/** What `mc-admin-welcome-save` carries: the message as typed; "" takes it away. */
export interface AdminWelcomeSaveDetail {
  readonly text: string;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-welcome-save": CustomEvent<AdminWelcomeSaveDetail>;
  }
}
