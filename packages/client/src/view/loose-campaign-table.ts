/**
 * What a campaign box's motion needs that no card data says, by kind (`loose-campaign-changes.ts` reads everything else
 * off the cards and the state): which counters move a marker or lock a cell, what is stamped as a kind goes off, and
 * which faces of a position card stand higher.
 */
import type { StatusCounts } from "@mc/engine";

/** A counter that stands for a marker passing from one scheme to another. */
export const MARKER_COUNTERS: ReadonlySet<string> = new Set(["glider"]);

/** A counter that keeps something shut: each one off is told, and the last one opens it. */
export const LOCK_COUNTERS: ReadonlySet<string> = new Set(["lock"]);

export type CampaignWord =
  | "free"
  | "dong"
  | "click"
  | "up"
  | "down"
  | "enthralled"
  | "teamUp"
  | "myTurn"
  | "captured"
  | keyof StatusCounts;

/** A card that flips once these counters are on it: what is stamped, and the color washed over the table. */
export const FILLED_COUNTERS: Readonly<Record<string, { readonly word: CampaignWord; readonly wash: number }>> = {
  charm: { word: "enthralled", wash: 0x2f9e3f },
};

/** A face with one of these traits rings or calls out as it comes up. */
export const FACE_WORDS: Readonly<Record<string, CampaignWord>> = { RINGING: "dong" };

/** A position card's other side is the higher one: turning to it says "Up!", back from it "Down!". */
export const POSITION_TRAITS: ReadonlySet<string> = new Set(["HERO POSITION", "VILLAIN POSITION"]);
/** A place with this trait is picked by a wheel, when it was set aside, before it takes the last one's place. */
export const WHEEL_TRAIT = "SHOW";
/** The card that is the wheel: it shows one of these as it stands. */
export const WHEEL_CARD_TRAITS: ReadonlySet<string> = new Set(["SPINNING", "STOPPED"]);
