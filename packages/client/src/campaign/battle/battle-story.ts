/**
 * The story told during a battle (#1681): what set a line off, who says it and what it changes later in the campaign.
 * Data only, and flavor only: `view/battle-story-model.ts` matches it against the game's own events, and nothing here
 * is ever read by a rule. A box writes its lines in `battle/<campaignId>.ts`, by campaign node.
 */

/** What sets a line off. Card ids are the face as it was at that moment (`schemeDefeated`, `characterDefeated`). */
export type BattleMoment =
  /** The battle opens. */
  | { readonly kind: "opening" }
  /** A scheme or character with one of these cards was defeated. */
  | { readonly kind: "defeated"; readonly cardIds: readonly string[] }
  /** The main scheme moved on to this stage (1-based). */
  | { readonly kind: "mainSchemeStage"; readonly stage: number }
  /** The villain turned to this side (Hela's Wounded side is B). */
  | { readonly kind: "villainSide"; readonly side: string }
  /** A card printed on both sides turned over to its back (Avengers Tower to its Damaged side). */
  | { readonly kind: "turnedOver"; readonly cardId: string }
  /** Another version of the villain took its place (the next Loki). */
  | { readonly kind: "villainReplaced" };

/**
 * Who says it. `you` is a hero the player picked: whoever's turn it is, else the first player. So `you` lines are
 * written for any hero to say.
 */
export type BattleVoice = "you" | "villain" | "narrator";

export interface BattleBeat {
  /** Unique in its box; each beat shows once a game. */
  readonly id: string;
  readonly on: BattleMoment;
  /** Only when this campaign log flag is set (or, with `is: false`, is not): how an earlier issue ended. */
  readonly when?: { readonly flag: string; readonly is: boolean };
  readonly voice: BattleVoice;
  /** `{you}` is that hero's name, `{friend}` another hero in the game, and `{first}` the first player's hero. */
  readonly text: string;
  /** The line when there is no other hero for `{friend}`. Required when `text` names one. */
  readonly solo?: string;
  /** What it means for the game now or later, in plain words and true to the rulebook page in `citation`. */
  readonly note?: string;
  readonly citation?: string;
}

/** A box's battle lines by campaign node id. */
export type BattleStory = Readonly<Record<string, readonly BattleBeat[]>>;
