export interface AdminChoiceOption {
  readonly key: string;
  readonly label: string;
  readonly detail: string;
  /** Can't be chosen, but still shows as chosen when it is the value. */
  readonly disabled?: boolean;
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
