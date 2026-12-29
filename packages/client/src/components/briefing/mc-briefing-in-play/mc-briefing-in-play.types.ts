import type { PictureSource } from "@mc/ui";
import type { CardFace } from "../../../art/art-source.js";

/** One card setup puts on the table. `wide` for a scheme, which is printed sideways. */
export interface InPlayCard {
  readonly cardId: string;
  readonly name: string;
  readonly picture: PictureSource;
  readonly wide: boolean;
  /** The face that lies in play: what the picture, the hover card and Inspect all show. */
  readonly face: CardFace;
}
