import type { FormState } from "../../protocol/admin-protocol.js";

export interface AdminFormField {
  readonly key: NonNullable<FormState["field"]>;
  readonly label: string;
  readonly type: "text" | "password";
  readonly autocomplete: string;
  readonly help?: string;
}

/** What `mc-admin-submit` carries: what is in each field. */
export interface AdminSubmitDetail {
  readonly values: Readonly<Record<string, string>>;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-submit": CustomEvent<AdminSubmitDetail>;
  }
}
