import { afterEach, describe, expect, test } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import type { InstanceId, LegalActions } from "@mc/engine";
import { DEFENSE_LOCKOUT_TAG } from "./defense-lockout.js";
import { deckTopStatus } from "./deck-top.js";
import {
  CANT_AFFORD_TAG,
  handTagWord,
  NEUTRAL_PLAY_TAG,
  noTargetTag,
  unpayableTag,
  type HandTag,
} from "./hand-reason.js";

/** Every `no_valid_target` play message in `packages/engine/src/actions.ts` (and `attach-cost.ts`) this tag knows. */
const MAPPED: readonly (readonly [string, string])[] = [
  ["play only if your identity has the Hero trait", "needs Hero"],
  ["Prerequisite: your identity must have the DEFENDER trait", "needs DEFENDER"],
  ["play only if you control a Avenger character", "needs Avenger in play"],
  ["play only if you control an Elite character", "needs Elite in play"],
  ["this card's play restriction is not met", "restricted"],
  ["this event's condition is not met", "condition unmet"],
  ["this event has no valid target", "no target"],
  ["upgrade has no valid host", "no target"],
  ["nothing in play to attach Mjolnir to", "no target"],
  ["nothing in play to deal damage to for the cost", "no target"],
  // `enterPlayBarMessage` (packages/engine/src/rules.ts): a rule on a card, then a campaign's own words.
  ["Teddy Altman: Winged Shape cannot enter play", "can't enter play"],
  ["Professor X cannot enter play during this game", "can't enter play"],
  ["Giganto cannot enter play unless it is revealed", "can't enter play"],
];

describe("noTargetTag", () => {
  test.each(MAPPED)("maps %j to %j", (message, tag) => {
    expect(noTargetTag(message)).toBe(tag);
  });

  test("a message it does not know reads neutral, never a guess", () => {
    expect(noTargetTag("nothing to attack")).toBe(NEUTRAL_PLAY_TAG);
    expect(noTargetTag("you cannot play that card right now")).toBe("can't play");
    expect(noTargetTag("play only if your hero is the Hero trait now")).toBe("can't play");
  });
});

/**
 * `insufficient_resources` messages for costs that are not resources: `packages/engine/src/actions.ts`,
 * `each-player-cost.ts` and `remove-threat-cost.ts`.
 */
const UNPAYABLE: readonly (readonly [string, string])[] = [
  // What Doesn't Kill Me with under 2 damage on the hero (#1123).
  ["not enough damage to heal as a cost", "nothing to heal"],
  ["your identity cannot be healed", "can't heal"],
  ["your identity cannot take all 2 damage this cost needs", "can't take damage"],
  ["your identity cannot take the damage this cost needs", "can't take damage"],
  ["Jennifer Walters cannot take all 1 damage this cost needs from each player", "can't take damage"],
  ["your characters cannot take all 3 indirect damage this cost needs", "can't take damage"],
  ["no all-purpose counters to remove", "needs counters"],
  ["not enough web counters", "needs counters"],
  ["no card in play to remove this cost's threat from", "no threat"],
  ["not enough threat there to remove 2", "no threat"],
  ["not enough threat there to remove at least 1", "no threat"],
  ["threat cannot be removed from that card", "no threat"],
  ["no card in play has the threat this cost removes for scheme", "no threat"],
];

describe("unpayableTag", () => {
  test.each(UNPAYABLE)("maps %j to %j", (message, tag) => {
    expect(unpayableTag(message)).toBe(tag);
  });

  test("a resource shortfall still reads can't afford", () => {
    expect(unpayableTag("need 2, paid 1")).toBe(CANT_AFFORD_TAG);
    expect(unpayableTag("only physical resources can pay for this card")).toBe(CANT_AFFORD_TAG);
  });
});

/**
 * The tags the hand's own `shortReason` (`scenes/board/hand.ts`) and the faceup deck top (`deck-top.ts`) return besides
 * the two readers above.
 */
const SHORT_REASON_TAGS: readonly HandTag[] = [
  "wrong form",
  "exhausted",
  "limit",
  "needs partner",
  "not an action",
  "already flipped",
  "illegal",
  DEFENSE_LOCKOUT_TAG,
  deckTopStatus({ kind: "choice" } as LegalActions, "top" as InstanceId).tag!,
  "used",
  "not your turn",
];

describe("handTagWord in Spanish (#1579)", () => {
  afterEach(useEnglish);

  const produced = [
    ...new Set<HandTag>([
      ...MAPPED.map(([message]) => noTargetTag(message)),
      ...UNPAYABLE.map(([message]) => unpayableTag(message)),
      unpayableTag("need 2, paid 1"),
      noTargetTag("nothing to attack"),
      ...SHORT_REASON_TAGS,
    ]),
  ];

  test.each(produced)("words %j in Spanish", (tag) => {
    useSpanish();
    expect(handTagWord(tag)).not.toBe(tag);
  });
});
