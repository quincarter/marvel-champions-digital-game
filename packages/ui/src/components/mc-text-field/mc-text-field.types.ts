/** What `mc-input` carries: the text now in the field. */
export interface McInputDetail {
  readonly value: string;
}

/** What `mc-field-focus` carries: whether the caret is in the field now (the screen route stands aside while it is). */
export interface McFieldFocusDetail {
  readonly focused: boolean;
}

/** What `mc-submit` carries from a `submits` text field: the text when Enter was pressed. */
export interface McTextSubmitDetail {
  readonly value: string;
}

declare global {
  interface HTMLElementEventMap {
    "mc-input": CustomEvent<McInputDetail>;
    "mc-field-focus": CustomEvent<McFieldFocusDetail>;
  }
}
