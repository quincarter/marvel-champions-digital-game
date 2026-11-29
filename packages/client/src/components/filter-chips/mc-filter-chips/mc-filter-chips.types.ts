/** One chip of a filter group. */
export interface FilterChip {
  /** Stable: `all`, `ally`, ... The chip's node, its focus stop and the pick all key on it. */
  readonly id: string;
  /** Translated. */
  readonly label: string;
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
