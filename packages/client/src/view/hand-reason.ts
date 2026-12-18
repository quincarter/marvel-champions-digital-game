/**
 * The short tag for a `no_valid_target` play refusal on a hand card. The engine words several different refusals with
 * that one code, so the tag is read from its message, and only the messages listed here are known: a trait-gated card
 * (White Queen, New Recruits while in alter-ego form) says what it needs; a card with nothing to aim at says "no
 * target"; anything the list does not know reads as a neutral "can't play" rather than a guess. The full sentence is
 * always in Inspect. `hand-reason.test.ts` lists every engine message mapped here, so a wording change in
 * `packages/engine/src/actions.ts` fails that test instead of quietly changing the tag.
 */

import { languageNow, t, type MessageKey } from "../i18n/translate.js";
import { localizedTraitOf } from "./trait-names.js";

/** Messages that are the whole sentence, with the tag each one gets. */
const EXACT: Readonly<Record<string, FixedHandTag>> = {
  "this card's play restriction is not met": "restricted",
  "this event's condition is not met": "condition unmet",
  "this event has no valid target": "no target",
  "upgrade has no valid host": "no target",
};

export const NEUTRAL_PLAY_TAG = "can't play";
export const ENTER_PLAY_BARRED_TAG = "can't enter play";

export function noTargetTag(message: string): HandTag {
  const exact = EXACT[message.toLowerCase()];
  if (exact) return exact;
  const identityTrait = /^play only if your identity has the (.+) trait$/i.exec(message);
  if (identityTrait) return `needs ${identityTrait[1]}`;
  const prerequisite = /^prerequisite: your identity must have the (.+) trait$/i.exec(message);
  if (prerequisite) return `needs ${prerequisite[1]}`;
  const controlled = /^play only if you control an? (.+) character$/i.exec(message);
  if (controlled) return `needs ${controlled[1]} in play`;
  if (/^nothing in play to /i.test(message)) return "no target";
  // A rule that keeps the card out of play: "Teddy Altman: Winged Shape cannot enter play" (Hulkling's one Shapeshift
  // upgrade), a campaign's "<card> cannot enter play during this game", or a pack card that "cannot enter play unless
  // it is revealed". The full sentence is in Inspect.
  if (/ cannot enter play( during this game| unless it is revealed)?$/i.test(message)) return ENTER_PLAY_BARRED_TAG;
  return NEUTRAL_PLAY_TAG;
}

export const CANT_AFFORD_TAG = "can't afford";

/**
 * The short tag for an `insufficient_resources` play refusal on a hand card. The engine uses that code for every cost
 * that cannot be paid in full (RRG 1.8 "Cost", p. 13), not only resources: What Doesn't Kill Me's "Heal 2 damage from
 * your hero →" with less than 2 damage on the hero read "can't afford" with two [physical] cards in hand (#1123). The
 * costs that are not resources get their own tag, read from the message as `noTargetTag` does; every other message is a
 * resource shortfall. `hand-reason.test.ts` lists each engine message mapped here.
 */
export function unpayableTag(message: string): HandTag {
  if (message === "not enough damage to heal as a cost") return "nothing to heal";
  if (message.endsWith(" cannot be healed")) return "can't heal";
  if (/ damage this cost needs/.test(message)) return "can't take damage";
  if (/^(no|not enough) .+ counters( to remove)?$/.test(message)) return "needs counters";
  // "Remove N threat →" (`remove-threat-cost.ts`).
  if (/threat (this cost removes|there to remove)|this cost's threat from|threat cannot be removed/.test(message)) {
    return "no threat";
  }
  return CANT_AFFORD_TAG;
}

/** Each fixed tag's message, so a hand tag reads in the app's language while the code compares the English one. */
const TAG_WORDS = {
  "wrong form": "board.tag.wrongForm",
  exhausted: "board.tag.exhausted",
  limit: "board.tag.limit",
  "needs partner": "board.tag.needsPartner",
  "not an action": "board.tag.notAnAction",
  "already flipped": "board.tag.alreadyFlipped",
  illegal: "board.tag.illegal",
  restricted: "board.tag.restricted",
  "condition unmet": "board.tag.conditionUnmet",
  "no target": "board.tag.noTarget",
  "can't play": "board.tag.cantPlay",
  "can't enter play": "board.tag.cantEnterPlay",
  "can't afford": "board.tag.cantAfford",
  "nothing to heal": "board.tag.nothingToHeal",
  "can't heal": "board.tag.cantHeal",
  "can't take damage": "board.tag.cantTakeDamage",
  "needs counters": "board.tag.needsCounters",
  "no threat": "board.tag.noThreat",
  "locked out": "board.tag.lockedOut",
  // The faceup deck top's own tags (`deck-top.ts`).
  "decide first": "board.tag.decideFirst",
  used: "board.tag.used",
  "not your turn": "board.tag.notYourTurn",
} as const satisfies Readonly<Record<string, MessageKey>>;

/**
 * Every tag a hand card can show: a fixed one above, or one naming a trait. The tag producers (`noTargetTag`,
 * `unpayableTag`, the hand's `shortReason`) are typed with it, so a new tag that has no Spanish word fails typecheck.
 */
export type FixedHandTag = keyof typeof TAG_WORDS;
export type HandTag = FixedHandTag | `needs ${string}`;

/**
 * A hand tag in the app's language (issue #1579). The tags above stay English, as the code and its tests compare them;
 * this words one for the card corner. A tag naming a trait ("needs Avenger") words the trait as the Spanish cards print
 * it ("Vengador"), or keeps the English one when no Spanish print is known.
 */
export function handTagWord(tag: HandTag): string {
  if (Object.hasOwn(TAG_WORDS, tag)) return t(TAG_WORDS[tag as FixedHandTag]);
  const inPlay = /^needs (.+) in play$/.exec(tag);
  if (inPlay) return t("board.tag.needsInPlay", { what: traitIn(inPlay[1]!) });
  const needs = /^needs (.+)$/.exec(tag);
  if (needs) return t("board.tag.needs", { what: traitIn(needs[1]!) });
  return tag;
}

/** A trait as the card prints it in the app's language, or as the engine wrote it when no print is known. */
const traitIn = (trait: string): string => localizedTraitOf(trait, languageNow()) ?? trait;
