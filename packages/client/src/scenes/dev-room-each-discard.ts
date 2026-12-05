/**
 * Dev-only fixture for `e2e/room-each-hero-discard.spec.ts` (issue #1218): a pack of nine copies-limited supports, each
 * with "Action: Each player discards 1 card from hand -> discard this card" (`cost.eachPlayer.discardFromHand`), the
 * shape of Atlantis (community pack `ff-namor-dh`), and the two seats' decks made of them, so a hand holds the card and
 * a fodder choice whatever the shuffle. Nine titles because a legal deck holds at most three copies of a title. Reached
 * only from `boot-dev-jump.ts` (`?screen=room-play-host&each=1`), behind `__MC_TEST_HOOKS__`, so a production build never
 * carries it.
 */

import { starterDeckSetup } from "@mc/cards";
import type { AbilityRegistry } from "@mc/engine";
import type { AnyCard } from "@mc/content";
import type { PackRuntime } from "../packs/pack-runtime.js";

/** Card ids `x.e2e-each-discard.01` to `.09`; a card's ability is `<card id>.action`. */
export const EACH_DISCARD_PREFIX = "x.e2e-each-discard.";
const IDS = Array.from({ length: 9 }, (_, i) => `${EACH_DISCARD_PREFIX}0${i + 1}`);
const TITLES = [
  "Tidal Toll",
  "Rising Tide",
  "Undertow",
  "Riptide",
  "Ebb Flow",
  "Surge Tax",
  "Brine Levy",
  "Kelp Tithe",
  "Reef Due",
];

const cards = IDS.map(
  (id, i) =>
    ({
      id,
      type: "support",
      name: TITLES[i],
      setCode: "e2e-each-discard",
      cycleId: "e2e-each-discard",
      collectorNumber: String(i + 1),
      quantityInSet: 1,
      unique: false,
      cost: 0,
      resourceIcons: { wild: 1 },
      aspect: "basic",
      traits: [],
      keywords: [],
      deckLimit: 3,
      text: {
        printed: "Action: Each player discards 1 card from hand -> discard this card.",
        current: "Action: Each player discards 1 card from hand -> discard this card.",
      },
      abilities: [{ id: `${id}.action` }],
    }) as unknown as AnyCard,
);

const abilities = Object.fromEntries(
  IDS.map((id) => [
    `${id}.action`,
    {
      trigger: { kind: "action" },
      cost: { eachPlayer: { discardFromHand: 1 } },
      effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
    },
  ]),
) as unknown as AbilityRegistry;

export const eachDiscardPack: PackRuntime = {
  id: "e2e-each-discard",
  version: "1.0.0",
  name: "E2E each-player discard",
  requires: [],
  cards,
  abilities,
  decks: [],
};

/**
 * A seat's deck: its Core starter deck's 15 hero cards (a legal deck needs them) and 25 of the test supports in place
 * of the aspect and basic cards (three of each title, one of the last), which makes 40 (`DECK_MIN_CARDS`).
 */
export function eachDiscardDeck(starterDeckId: string): readonly string[] {
  // The hero's own cards are 01002 to 01009 (Spider-Man) and 01011 to 01018 (Captain Marvel), before any aspect card.
  const hero = starterDeckSetup(starterDeckId).deck.filter((id) => id <= "01018");
  const supports = IDS.flatMap((id) => [id, id, id]).slice(0, 40 - hero.length);
  return [...hero, ...supports];
}
