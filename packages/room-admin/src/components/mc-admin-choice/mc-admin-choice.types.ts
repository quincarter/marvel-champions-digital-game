export interface AdminChoiceOption {
  readonly key: string;
  readonly label: string;
  readonly detail: string;
}

/** What `mc-admin-choose` carries: the key of the option pressed. */
export interface AdminChooseDetail {
  readonly value: string;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-choose": CustomEvent<AdminChooseDetail>;
  }
}
