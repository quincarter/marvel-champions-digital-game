/**
 * #1193: a modular set set aside with a main scheme ("Setup: Choose 1 of the following modular sets and set it aside with
 * this main scheme", DesignHacker's Doctor Doom) is shuffled in by that scheme's "Shuffle the selected modular set into
 * the encounter deck" and by nothing else: `shuffleInSetAsideModularSet { boundToSelf }`, and a random pick skips it.
 */
import { HOOD_CARDS, flat, type CardId, type MainSchemeCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { playerId, type InstanceId } from "./ids.js";
import { activeEncounterDeckId } from "./query.js";
import { createGame, type GameSetupConfig } from "./setup.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubTreachery } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, HERO, VILLAIN, giveCard } from "./testing/scenario.js";
import { copiesOf } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const SHUFFLE_BOUND = stubAbility(
  "scheme.setup",
  def({
    trigger: { kind: "setup" },
    effects: [{ kind: "shuffleInSetAsideModularSet", boundToSelf: true, bind: "set" }],
  }),
);
const SCHEME = stubMainScheme({
  id: "bound-scheme",
  stages: [{ startingThreat: flat(0), targetThreat: flat(20), acceleration: flat(1), abilities: [SHUFFLE_BOUND.ref] }],
});
const deps = depsOf(SHUFFLE_BOUND);
const setCards = (setId: string): readonly CardId[] =>
  HOOD_CARDS.filter((c) => "encounterSetIds" in c && (c.encounterSetIds as readonly string[]).includes(setId)).flatMap(
    (c) => copiesOf(c.id, c.quantityInSet),
  );
const HYDE = setCards("mister_hyde");
const ARMORY = setCards("ransacked_armory");

function game(config: Partial<GameSetupConfig>): GameState {
  const result = createGame(
    {
      seed: 24,
      cards: [...DEFAULT_CARDS, ...HOOD_CARDS, BLANK, SCHEME],
      villainCardId: VILLAIN.id,
      mainSchemeCardId: SCHEME.id,
      encounterDeck: copiesOf(BLANK.id, 20),
      players: [{ identityCardId: HERO.id, deck: DEFAULT_DECK }],
      ...config,
    },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}
const encounterDeck = (state: GameState): readonly InstanceId[] =>
  state.encounterDecks[activeEncounterDeckId(state)]!.deck;

describe("#1193 modular sets set aside with a main scheme", () => {
  const idsOf = (state: GameState, cards: readonly CardId[]): InstanceId[] =>
    Object.values(state.instances)
      .filter((instance) => cards.includes(instance.cardId))
      .map((instance) => instance.instanceId);

  it("the scheme's Setup shuffles in exactly the set bound to it and leaves the others aside", () => {
    const after = game({
      setAsideModularSets: [
        { encounterSetId: "mister_hyde", cardIds: HYDE, boundTo: SCHEME.id },
        { encounterSetId: "ransacked_armory", cardIds: ARMORY },
      ],
    });
    for (const id of idsOf(after, HYDE)) {
      expect(encounterDeck(after)).toContain(id);
      expect(after.encounterSetAside).not.toContain(id);
    }
    for (const id of idsOf(after, ARMORY)) {
      expect(encounterDeck(after)).not.toContain(id);
      expect(after.encounterSetAside).toContain(id);
    }
    expect(after.setAsideModularSets?.map((set) => set.encounterSetId)).toEqual(["ransacked_armory"]);
  });

  it("a set bound to another scheme stays aside", () => {
    const after = game({
      setAsideModularSets: [{ encounterSetId: "mister_hyde", cardIds: HYDE, boundTo: "another-scheme" as CardId }],
    });
    expect(after.setAsideModularSets?.map((set) => [set.encounterSetId, set.boundTo])).toEqual([
      ["mister_hyde", "another-scheme"],
    ]);
    for (const id of idsOf(after, HYDE)) expect(after.encounterSetAside).toContain(id);
  });
});

/**
 * Schemes modelled as named stages of one card (#1192, Doom's schemes 10a-14a) each set their own choice aside: a set
 * bound to a stage's `printedCardId` is shuffled in only by that stage's own text, while it is showing.
 */
describe("#1193 modular sets set aside with one stage of a main scheme", () => {
  const p1 = playerId("p1");
  const FIRST = "staged-10a" as CardId;
  const SECOND = "staged-11a" as CardId;
  const REVEALED = stubAbility(
    "staged.second.revealed",
    def({ trigger: { kind: "whenRevealed" }, effects: [{ kind: "shuffleInSetAsideModularSet", boundToSelf: true }] }),
  );
  const TO_SECOND = stubAbility(
    "to-second.action",
    def({ trigger: { kind: "action" }, effects: [{ kind: "advanceMainScheme", to: { stageNumber: 1, name: "B" } }] }),
  );
  const TO_SECOND_CARD = stubEvent({ id: "to-second", cost: 0, abilities: [TO_SECOND.ref] });
  const stagedDeps = depsOf(SHUFFLE_BOUND, REVEALED, TO_SECOND);
  const base = stubMainScheme({
    id: "staged-scheme",
    stages: [
      { startingThreat: flat(0), targetThreat: flat(20), acceleration: flat(0), abilities: [SHUFFLE_BOUND.ref] },
      { startingThreat: flat(0), targetThreat: flat(20), acceleration: flat(0), aSideAbilities: [REVEALED.ref] },
    ],
  });
  const [a, b] = base.stages;
  const STAGED: MainSchemeCard = {
    ...base,
    stages: [
      { ...a!, stageNumber: 1, name: "A", printedCardId: FIRST, completionToCardText: true },
      { ...b!, stageNumber: 1, name: "B", printedCardId: SECOND, completionToCardText: true },
    ],
  };

  function staged(): GameState {
    const result = createGame(
      {
        seed: 24,
        cards: [...DEFAULT_CARDS, ...HOOD_CARDS, BLANK, STAGED, TO_SECOND_CARD],
        villainCardId: VILLAIN.id,
        mainSchemeCardId: STAGED.id,
        encounterDeck: copiesOf(BLANK.id, 20),
        players: [{ identityCardId: HERO.id, deck: [...DEFAULT_DECK, TO_SECOND_CARD.id] }],
        setAsideModularSets: [
          { encounterSetId: "mister_hyde", cardIds: HYDE, boundTo: FIRST },
          { encounterSetId: "ransacked_armory", cardIds: ARMORY, boundTo: SECOND },
        ],
      },
      stagedDeps,
    );
    if (!result.ok) throw new Error(result.error.message);
    return runCommands(result.state, stagedDeps).state;
  }
  const inDeck = (state: GameState, cards: readonly CardId[]): boolean[] =>
    Object.values(state.instances)
      .filter((instance) => cards.includes(instance.cardId))
      .map((instance) => encounterDeck(state).includes(instance.instanceId));

  it("the first stage's Setup shuffles in only its own set; the second stage's set waits", () => {
    const state = staged();
    expect(inDeck(state, HYDE).every(Boolean)).toBe(true);
    expect(inDeck(state, ARMORY).some(Boolean)).toBe(false);
    expect(state.setAsideModularSets?.map((set) => [set.encounterSetId, set.boundTo])).toEqual([
      ["ransacked_armory", SECOND],
    ]);
  });

  it("advancing to the second stage reveals it, and its When Revealed shuffles in its own set", () => {
    const given = giveCard(staged(), p1, TO_SECOND_CARD.id);
    const { state } = runCommands(given.state, stagedDeps, {
      type: "playCard",
      playerId: p1,
      cardInstanceId: given.id,
      payment: [],
      attachToInstanceId: null,
    });
    expect(state.mainScheme.stageIndex).toBe(1);
    expect(inDeck(state, ARMORY).every(Boolean)).toBe(true);
    expect(state.setAsideModularSets ?? []).toEqual([]);
  });
});
