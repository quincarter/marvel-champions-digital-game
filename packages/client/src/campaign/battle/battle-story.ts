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
  /**
   * A card became this other one, its far side (Light at the End, a Manhattan main scheme once it fills). Not one the
   * campaign log recorded on that side, which setup only puts back (a Board Member who turned in an earlier issue).
   */
  | { readonly kind: "becameCard"; readonly cardIds: readonly string[] }
  /** The villain would have been defeated and was not: its card or the main scheme reset it (Batroc, Apocalypse). */
  | { readonly kind: "villainReset" }
  /** The villain took damage and stays in play with no hit points left (a Horseman while another still stands). */
  | { readonly kind: "villainHeldAtZero" }
  /** The villain healed itself by its own ability (Citizen V, in place of activating). */
  | { readonly kind: "villainHealsItself" }
  /** This card was to enter play and could not: a card with its unique name is there already (RRG v1.8 pp. 45-46). */
  | { readonly kind: "keptOut"; readonly cardIds: readonly string[] }
  /** Another version of the villain took its place (the next Loki). */
  | { readonly kind: "villainReplaced" }
  /** A player card went into this scenario area (The Collection), once setup was over. */
  | { readonly kind: "playerCardTaken"; readonly area: string }
  /** This card, or one of these, became attached to a hero or to the villain (the Power Stone changing hands). */
  | { readonly kind: "attached"; readonly cardId: string | readonly string[]; readonly to: "hero" | "villain" }
  /** An ability took this kind of counter off this card, or off one of these. */
  | { readonly kind: "counterRemoved"; readonly cardId: string | readonly string[]; readonly counter: string }
  /** This ability of a card, or one of these, resolved: one that does something else instead of the usual thing. */
  | { readonly kind: "abilityResolved"; readonly abilityId: string | readonly string[] };

/**
 * Who says it. `you` is a hero the player picked: whoever's turn it is, else the first player. So `you` lines are
 * written for any hero to say.
 */
export type BattleVoice = "you" | "villain" | "narrator";

/** What a campaign log field must hold: at least `atLeast` (default 1), or with `is: false` less than that. */
export interface LogCondition {
  readonly flag: string;
  readonly is: boolean;
  readonly atLeast?: number;
  /** For a field that holds one of several names (Age of Apocalypse's mission): it counts 1 when it is this one. */
  readonly equals?: string;
}

export interface BattleBeat {
  /** Unique in its box; each beat shows once a game. */
  readonly id: string;
  readonly on: BattleMoment;
  /**
   * Only when the campaign log holds this, or every one of a list: how an earlier issue ended. A set flag or card counts
   * 1, a number itself, a list its length; a field kept per hero is added up.
   */
  readonly when?: LogCondition | readonly LogCondition[];
  /** Only against this villain, by its encounter set: any of Fear No Evil's scenarios can have any of its underlings. */
  readonly villain?: string;
  /** Not told while this hero is playing: their ally cannot come into play, so it did not (RRG v1.8 p. 45, unique). */
  readonly unlessHero?: string;
  /** Told only while this hero is playing: that battle's own wording where `unlessHero` drops the usual one. */
  readonly onlyHero?: string;
  /**
   * Not once this beat has been told, by something earlier in the same command too: a mission turns over after its last
   * attempt, but also after its defeat.
   */
  readonly unless?: string;
  /** Not for a command that also sets one of these beats off, in any order; a later command still tells it. */
  readonly notWith?: readonly string[];
  readonly voice: BattleVoice;
  /**
   * `{you}` is that hero's name, `{friend}` another hero in the game, and `{first}` the first player's hero. `{holder}`,
   * in `text` or `note`, is the owner of the card a `playerCardTaken` beat saw go, the hero holding the card an
   * `attached` beat names, else the hero `when`'s field names.
   */
  readonly text: string;
  /** The line when there is no other hero for `{friend}`. Required when `text` names one. */
  readonly solo?: string;
  /** What it means for the game now or later, in plain words and true to the rulebook page in `citation`. */
  readonly note?: string;
  readonly citation?: string;
}

/** A box's battle lines by campaign node id. */
export type BattleStory = Readonly<Record<string, readonly BattleBeat[]>>;
