/**
 * Issue #1876. A player's card with the setup keyword enters play once at RRG 1.8 Appendix II step 11 (p. 51), so what
 * its other keywords place on it as it enters play is placed once: the printed number of "Uses" counters (RRG 1.8
 * "Uses", p. 46) and the printed hinder (p. 22), the same as when the card is played.
 *
 * Synthetic cards only: the engine never names a card.
 */
import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import { DEFAULT_DEPS } from "./abilities.js";
import { replay, startSession } from "./engine.js";
import { createGame } from "./setup.js";
import type { GameState } from "./state.js";
import { driveSession } from "./testing/drive.js";
import { stubEnvironment, stubMainScheme, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, HERO, seatIdentities, VILLAIN } from "./testing/scenario.js";

const USES = { name: "uses", count: 3, counterType: "charge" } as const;
const SETUP = { name: "setup" } as const;

const SUPPORT = stubSupport({ id: "setup-support", cost: 0, keywords: [SETUP, USES] });
const UPGRADE = stubUpgrade({ id: "setup-upgrade", cost: 0, keywords: [SETUP, USES] });
/** Found in the player's set-aside area rather than their deck. */
const PERMANENT = stubUpgrade({ id: "setup-permanent", cost: 0, keywords: [{ name: "permanent" }, SETUP, USES] });
const HINDERED = stubSupport({ id: "setup-hinder", cost: 0, keywords: [SETUP, { name: "hinder", value: 2 }] });
/** From the encounter deck, which enters play by its own path. */
const ENVIRONMENT = stubEnvironment({ id: "setup-environment", keywords: [SETUP, USES] });
const SCHEME = stubMainScheme({
  id: "once-scheme",
  stages: [{ startingThreat: flat(0), targetThreat: flat(999), acceleration: flat(0) }],
});

function begin() {
  const [identity] = seatIdentities(HERO, 1);
  const own = [SUPPORT, UPGRADE, PERMANENT, HINDERED];
  const created = createGame(
    {
      seed: 7,
      cards: [...DEFAULT_CARDS, identity!, ...own, ENVIRONMENT, SCHEME],
      villainCardId: VILLAIN.id,
      mainSchemeCardId: SCHEME.id,
      encounterDeck: [ENVIRONMENT.id],
      includeIdentitySets: false,
      players: [{ identityCardId: identity!.id, deck: [...DEFAULT_DECK, ...own.map((card) => card.id)] }],
    },
    DEFAULT_DEPS,
  );
  if (!created.ok) throw new Error(created.error.message);
  return driveSession(startSession(created.state), DEFAULT_DEPS).session;
}

const only = (state: GameState, id: CardId) => {
  const found = Object.values(state.instances).filter((instance) => instance.cardId === id);
  expect(found).toHaveLength(1);
  return found[0]!;
};

describe("a setup-keyword card enters play once", () => {
  const session = begin();

  it.each([
    ["a support in the player's deck", SUPPORT.id],
    ["an upgrade in the player's deck", UPGRADE.id],
    ["a permanent upgrade in the player's set-aside area", PERMANENT.id],
    ["an environment in the encounter deck", ENVIRONMENT.id],
  ])("%s has the printed number of uses counters", (_name, id) => {
    expect(only(session.state, id).counters).toEqual({ charge: 3 });
  });

  it("a player's card with hinder has the printed threat", () => {
    expect(only(session.state, HINDERED.id).threat).toBe(2);
  });

  it("replays to the same state", () => {
    const replayed = replay(session.log, DEFAULT_DEPS);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });
});
