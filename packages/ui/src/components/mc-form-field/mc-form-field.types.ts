/** The properties of `mc-form-field`; every text arrives already translated. */
export interface McFormFieldProps {
  readonly label: string;
  readonly value: string;
  readonly type: "text" | "email" | "password";
  readonly autocomplete: string;
  /** Faint text in the empty field. */
  readonly placeholder: string;
  /** The line under the field; `error` takes its place. */
  readonly help: string;
  readonly error: string;
  readonly disabled: boolean;
  readonly locked: boolean;
}
