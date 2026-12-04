/** One setup variant card: the pack's own words, and whether it is on. */
export interface SetupVariantTile {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly on: boolean;
  /** The villain stages the variant uses, first and last. */
  readonly villainStages: readonly [number, number];
}
