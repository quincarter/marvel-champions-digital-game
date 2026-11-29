/** What the online join block is given. */
export interface McOnlineJoinProps {
  readonly detail: string;
  /** The code as the scene accepted it (the field adopts it only when it differs from what it holds). */
  readonly value: string;
  readonly placeholder: string;
  /** "Join", or an ellipsis while the join opens. */
  readonly goLabel: string;
  /** A room is opening: the button and Enter do nothing. */
  readonly disabled: boolean;
}
