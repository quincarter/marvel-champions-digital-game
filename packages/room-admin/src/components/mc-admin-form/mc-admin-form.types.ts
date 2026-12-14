import type { FormState } from "../../protocol/admin-protocol.js";
import type { AdminChoiceOption } from "../mc-admin-choice/mc-admin-choice.types.js";

interface FieldBase {
  readonly key: NonNullable<FormState["field"]>;
  readonly label: string;
  /** What is in it before anybody types. */
  readonly value?: string;
  readonly help?: string;
  /** What a text field says while empty. */
  readonly placeholder?: string;
}

export interface AdminTextField extends FieldBase {
  readonly type: "text" | "password";
  readonly autocomplete: string;
  /** Shown, but not changed here, and left out of what is sent. */
  readonly locked?: boolean;
}

export interface AdminChoiceField extends FieldBase {
  readonly type: "choice";
  /** A line between the question and the answers. */
  readonly intro?: string;
  /** Shown, but not changed here, and left out of what is sent. */
  readonly locked?: boolean;
  readonly options: readonly AdminChoiceOption[];
}

export type AdminFormField = AdminTextField | AdminChoiceField;

/** What `mc-admin-submit` carries: what is in each field. */
export interface AdminSubmitDetail {
  readonly values: Readonly<Record<string, string>>;
}

declare global {
  interface HTMLElementEventMap {
    "mc-admin-submit": CustomEvent<AdminSubmitDetail>;
  }
}
