/**
 * A precon seat (`{ starterDeckId }`) may carry an identity printing (issue #1443 §2), as a built seat does (issue
 * #1186): a house-rule printing such as Lost Traits, derived as a `PackIdentityPrinting`, is stamped on the seat at
 * game start and the engine seats `withIdentityPrinting`'s record.
 */

import {
  CORE_STARTER_DECKS,
  cardId,
  trait,
  withPackPrintings,
  type HeroIdentityCard,
  type PackIdentityPrinting,
} from "@mc/content";
import { createGame, traitsOf } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { firstLegal, identityOf, runWith, settle, toHero } from "../testing/harness.js";
import { PLAYABLE_DEPS, playableScenario, playableStarterDeckSetup } from "./index.js";

const starterDeckId = CORE_STARTER_DECKS[0]!.id;
const identityCardId = playableStarterDeckSetup(starterDeckId).identityCardId;
const printingId = "x.house-test.01c";

const heroFaceTraitsOf = (printing?: string): readonly string[] => {
  const config = playableScenario("rhino", {
    players: [printing === undefined ? { starterDeckId } : { starterDeckId, identityPrinting: printing }],
    seed: 1,
  });
  const listed = config.cards.find((card) => card.id === identityCardId) as HeroIdentityCard;
  // Only adds a hero trait: the printed traits plus one.
  const added: PackIdentityPrinting = {
    identityCardId,
    id: cardId(printingId),
    name: "House trait",
    hero: { traits: [...listed.hero.traits, trait("Guardian")] },
  };
  const created = createGame({ ...config, cards: withPackPrintings(config.cards, [added]) }, PLAYABLE_DEPS);
  if (!created.ok) throw new Error(created.error.message);
  const started = settle(created.state, firstLegal, (s) => s.step.phase === "player", PLAYABLE_DEPS);
  expect(started.players[0]!.identityPrinting).toBe(printing);
  const hero = runWith(PLAYABLE_DEPS, started, toHero());
  return traitsOf(hero, identityOf(hero), PLAYABLE_DEPS);
};

describe("a precon seat's identity printing (issue #1443 §2)", () => {
  it("plays with the printing's added trait on its hero face", () => {
    const printed = heroFaceTraitsOf();
    expect(printed).not.toContain("GUARDIAN");
    expect(heroFaceTraitsOf(printingId)).toEqual([...printed, "GUARDIAN"]);
  });

  it("without a printing, plays the printed traits", () => {
    const config = playableScenario("rhino", { players: [{ starterDeckId }], seed: 1 });
    const listed = config.cards.find((card) => card.id === identityCardId) as HeroIdentityCard;
    expect(config.players[0]!.identityPrinting).toBeUndefined();
    expect(heroFaceTraitsOf()).toEqual(listed.hero.traits.map((one) => String(one).toUpperCase()));
  });
});
