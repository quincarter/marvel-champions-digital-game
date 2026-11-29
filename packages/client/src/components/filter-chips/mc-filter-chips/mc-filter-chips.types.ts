/** One chip of a filter group. */
export interface FilterChip {
  /** Stable: `all`, `ally`, ... The chip's node, its focus stop and the pick all key on it. */
  readonly id: string;
  /** Translated. */
  readonly label: string;
  /** Set for a group where any number are on (cost and icon chips); left out, the chip is on when it is the `selected` id. */
  readonly selected?: boolean;
}

/** What `mc-filter-pick` carries: the id of the chip pressed. */
export interface FilterPickDetail {
  readonly id: string;
}

declare global {
  interface HTMLElementEventMap {
    "mc-filter-pick": CustomEvent<FilterPickDetail>;
  }
}
