import type { PictureSource } from "@mc/ui";

/** One card setup puts on the table. `wide` for a scheme, which is printed sideways. */
export interface InPlayCard {
  readonly cardId: string;
  readonly name: string;
  readonly picture: PictureSource;
  readonly wide: boolean;
}
