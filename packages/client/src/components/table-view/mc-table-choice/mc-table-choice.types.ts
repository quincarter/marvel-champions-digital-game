/** What `mc-table-choice` says to its host (bubbles and composed). */
export const TABLE_CHOICE_EVENT = "mc-table-choice";

export type TableChoiceDetail =
  /** The player's answer: play on this layout. */
  | { readonly type: "use"; readonly id: string }
  /** The Back button of a flow that has one. */
  | { readonly type: "back" };

declare global {
  interface HTMLElementEventMap {
    "mc-table-choice": CustomEvent<TableChoiceDetail>;
  }
}
