import type { PictureSource } from "@mc/ui";
import type { OtherIdentityFace } from "../../../engine/identity-face-key.js";

/** One card of a strip: the card, what the stats say of it, and its picture. */
export interface StatsCardModel {
  /** The card's focus stop: `card:<strip id>:<card id>` (an identity's other face adds it to the id: `cardFaceKeyOf`). */
  readonly key: string;
  readonly cardId: string;
  /** The face shown, hovered and inspected when it is not the card's own. */
  readonly face?: OtherIdentityFace;
  /** "12 played", "3 times". */
  readonly value: string;
  readonly detail: string;
  readonly picture: PictureSource | null;
}

export interface McStatsCardProps {
  card: StatsCardModel | null;
}
