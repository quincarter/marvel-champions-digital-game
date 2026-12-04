import type { PictureSource } from "@mc/ui";

/** The chosen identity above the builder: one card-like row with the hero's picture, name and a "Read card" cue. */
export interface IdentityRowModel {
  readonly cardId: string;
  /** The identity printing the picture shows, when an alternate: the hover opens that printing. */
  readonly printing?: string;
  readonly label: string;
  readonly name: string;
  readonly cue: string;
  readonly picture: PictureSource;
}
