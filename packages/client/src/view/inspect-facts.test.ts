import { PLAYABLE_CARDS } from "@mc/content";
import { applyCommand, cardsInPlay, legalActions, type Command, type GameState, type InstanceId } from "@mc/engine";
import { afterEach, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { putInPlay } from "../store/dev-play-area-full-game.js";
import { SessionStore } from "../store/session-store.js";
import { inspectFactsOf } from "./inspect-facts.js";
import { inspectModel } from "./inspect-model.js";

/** Spider-Man against Rhino, at his first turn; `others` sit down after him. */
async function firstTurn(...others: readonly string[]): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: ["core-spider-man-justice", ...others].map((starterDeckId) => ({ starterDeckId })),
    seed: 7,
  });
  await nextTurn(store);
  return store.state.game!;
}

const player = (state: GameState) => state.players[0]!;

/** `state` with the player's first hand cards made into `codes`. */
function inHand(state: GameState, codes: readonly string[]): GameState {
  const cards = Object.fromEntries(codes.map((code) => [code, PLAYABLE_CARDS.find((c) => c.id === code)!]));
  const hand = player(state).hand;
  return {
    ...state,
    cardPool: { ...state.cardPool, ...cards },
    instances: {
      ...state.instances,
      ...Object.fromEntries(codes.map((code, i) => [hand[i]!, { ...state.instances[hand[i]!]!, cardId: code }])),
    },
  } as GameState;
}

/** As a hero: the engine's own form change. */
function asHero(state: GameState): GameState {
  const result = applyCommand(state, { type: "changeForm", playerId: player(state).playerId } as Command, POOL_DEPS);
  if (!result.ok) throw new Error("could not change form");
  return result.state;
}

/** `state` with a minion of the encounter deck engaged with the player, with `patch` on it. */
function withMinion(state: GameState, code: string, patch: object = {}): [GameState, InstanceId] {
  const [deckId, pile] = Object.entries(state.encounterDecks)[0]!;
  const id = pile.deck[0]!;
  const card = PLAYABLE_CARDS.find((c) => c.id === code)!;
  const seat = player(state);
  return [
    {
      ...state,
      cardPool: { ...state.cardPool, [code]: card },
      encounterDecks: { ...state.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(1) } },
      players: [{ ...seat, playArea: [...seat.playArea, id] }, ...state.players.slice(1)],
      instances: {
        ...state.instances,
        [id]: { ...state.instances[id]!, cardId: card.id, faceup: true, engagedWith: seat.playerId, ...patch },
      },
    },
    id,
  ];
}

const code = (name: string): string => PLAYABLE_CARDS.find((c) => c.name === name)!.id;

function factsFor(state: GameState, instanceId: InstanceId) {
  const viewerId = player(state).playerId;
  const legal = legalActions(state, viewerId, POOL_DEPS);
  const model = inspectModel(state, instanceId, legal, viewerId, POOL_DEPS)!;
  return { facts: inspectFactsOf({ state, deps: POOL_DEPS, model, instanceId, viewerId, legal }), legal, model };
}

const lineOf = (facts: ReturnType<typeof factsFor>["facts"], lead: string) =>
  facts.lines.find((line) => line.lead.startsWith(lead));

afterEach(useEnglish);

describe("Inspect's Right now facts", () => {
  const KICK = "01005";

  test("an attack that can be played says so, how to pay, and who it can hit", async () => {
    const state = asHero(inHand(await firstTurn(), [KICK]));
    const kick = player(state).hand[0]!;
    const { facts } = factsFor(state, kick);
    expect(facts.now).toEqual({ tone: "yes", text: "You can play this now. Pay 3 from your hand." });
    expect(lineOf(facts, "Can hit")?.text).toBe("Rhino");
    expect(facts.words.map((word) => word.label)).toContain("(attack)");
    expect(lineOf(facts, "Traits")?.text).toBe("Aerial, Attack, Superpower");
  });

  test("Guard keeps the villain out, and the guard card is one that matters", async () => {
    const [state, mercenary] = withMinion(asHero(inHand(await firstTurn(), [KICK])), code("Hydra Mercenary"));
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(lineOf(facts, "Can hit")?.text).toBe("Hydra Mercenary");
    expect(lineOf(facts, "Not Rhino")?.text).toBe("Hydra Mercenary has Guard, so Rhino cannot be attacked yet.");
    expect(facts.cards).toContain(mercenary);
    expect(facts.words.map((word) => word.id)).toContain("guard");
  });

  test("a Tough enemy is said to swallow the damage, and only that enemy", async () => {
    const base = asHero(inHand(await firstTurn(), [KICK]));
    const [state, sandman] = withMinion(base, code("Sandman"), {
      statuses: { tough: true, stunned: false, confused: false },
    });
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.cards).toContain(sandman);
    expect(lineOf(facts, "Against Sandman")?.text).toBe(
      "It has a Tough status card, so all 8 damage would be prevented.",
    );
    expect(facts.lines.filter((line) => line.lead.startsWith("Against"))).toHaveLength(1);
  });

  test("a card in play that can pay is named with the hand", async () => {
    const shooter = code("Web-Shooter");
    const state = asHero(putInPlay(inHand(await firstTurn(), [KICK]), [shooter]));
    const webShooter = cardsInPlay(state).find((id) => state.instances[id]!.cardId === shooter)!;
    const ready = {
      ...state,
      instances: {
        ...state.instances,
        [webShooter]: { ...state.instances[webShooter]!, exhausted: false, counters: { web: 3 } },
      },
    } as GameState;
    const { facts } = factsFor(ready, player(ready).hand[0]!);
    expect(facts.now?.text).toBe("You can play this now. Pay 3 from your hand and your Web-Shooter.");
    expect(facts.cards).toContain(webShooter);
  });

  test("a hero card in alter-ego form says it cannot be played and why, and claims no target", async () => {
    const state = inHand(await firstTurn(), [KICK]);
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.tone).toBe("no");
    expect(facts.now?.text).toMatch(/^You can't play this now\. Only usable in hero form/);
    expect(lineOf(facts, "Can hit")).toBeUndefined();
    expect(lineOf(facts, "Not ")).toBeUndefined();
  });

  test("an identity's own resource is named as its ability, not as a card of yours", async () => {
    const state = inHand(await firstTurn(), [code("Helicarrier")]);
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.text).toBe("You can play this now. Pay 3 from your hand and your identity's ability.");
  });

  test("nothing is worked out about a facedown card", async () => {
    const state = asHero(await firstTurn());
    const hidden = Object.values(state.encounterDecks)[0]!.deck[0]!;
    const { facts } = factsFor(state, hidden);
    expect(facts).toEqual({ now: null, lines: [], words: [], cards: [] });
  });

  test("a card that could never choose the villain says nothing about him", async () => {
    const [state] = withMinion(asHero(inHand(await firstTurn(), [code("Relentless Assault")])), code("Sandman"));
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(lineOf(facts, "Not ")).toBeUndefined();
  });

  test("a stunned hero's attack says it only removes the status, and claims no target", async () => {
    const base = asHero(inHand(await firstTurn(), [KICK]));
    const hero = player(base).identity.instanceId;
    const state = {
      ...base,
      instances: {
        ...base.instances,
        [hero]: { ...base.instances[hero]!, statuses: { ...base.instances[hero]!.statuses, stunned: 1 } },
      },
    } as GameState;
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.text).toContain("Playing it only removes your Stunned status card.");
    expect(lineOf(facts, "Can hit")).toBeUndefined();
  });

  test("a facedown encounter card is never a target or a chip", async () => {
    const state = asHero(inHand(await firstTurn(), [KICK]));
    const hidden = new Set(Object.values(state.encounterDecks).flatMap((pile) => pile.deck));
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.cards.filter((id) => hidden.has(id))).toEqual([]);
  });

  test.each([
    ["Tooth and Claw", "56008"],
    ["Slice and Dice", "35009"],
  ])("%s hits more than once, so Tough is only said to stop the first hit", async (_name, card) => {
    const base = asHero(inHand(await firstTurn(), [card]));
    const [state] = withMinion(base, code("Sandman"), { statuses: { tough: 1, stunned: 0, confused: 0 } });
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(lineOf(facts, "Against Sandman")?.text).toBe(
      "It has a Tough status card, so the first hit would be prevented.",
    );
  });

  test("an event of resource cost 0 with a cost of its own is not said to cost nothing", async () => {
    const state = asHero(inHand(await firstTurn(), ["17003"]));
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.text).toBe("You can play this now. Its resource cost is 0.");
  });

  test("an upgrade says what it can attach to, whatever its ability's label", async () => {
    const state = asHero(inHand(await firstTurn(), ["60006"]));
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(lineOf(facts, "Can attach to")?.text).toBeTruthy();
    expect(lineOf(facts, "Can thwart")).toBeUndefined();
  });

  test("another player's hand is named by their hero, never as yours", async () => {
    const base = asHero(inHand(await firstTurn("core-iron-man-aggression"), ["53019"]));
    // Threat to remove, so the alliance event has something to do.
    const state = {
      ...base,
      instances: Object.fromEntries(
        Object.entries(base.instances).map(([id, instance]) => [
          id,
          base.cardPool[instance.cardId]?.type === "main_scheme" ? { ...instance, threat: 5 } : instance,
        ]),
      ),
    } as GameState;
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.text).toBe("You can play this now. Pay 4 from your hand and Tony Stark's hand.");
  });

  test.each([
    ["Cybernetic Arm", "54002", "It has a Tough status card, so this damage would be prevented."],
    ["Grim Resolve", "43010", "It has a Tough status card, so this damage would be prevented."],
    ["Web-Shooter", "01008", "It has a Tough status card, so all 8 damage would be prevented."],
  ])("paying with %s decides whether a number is promised against Tough", async (_name, payer, said) => {
    const [base] = withMinion(asHero(inHand(await firstTurn(), [KICK])), code("Sandman"), {
      statuses: { tough: 1, stunned: 0, confused: 0 },
    });
    const state = putInPlay(base, [payer]);
    const id = cardsInPlay(state).find((each) => state.instances[each]!.cardId === payer)!;
    const ready = {
      ...state,
      instances: { ...state.instances, [id]: { ...state.instances[id]!, exhausted: false, counters: { web: 3 } } },
    } as GameState;
    const { facts } = factsFor(ready, player(ready).hand[0]!);
    expect(facts.cards).toContain(id);
    expect(lineOf(facts, "Against Sandman")?.text).toBe(said);
  });

  test("facedown enemies are counted by their role's name, with no chip", async () => {
    const drone = { faceup: false, facedownAs: { kind: "minion", traits: ["Drone"] } };
    const [one, first] = withMinion(asHero(inHand(await firstTurn(), [KICK])), code("Sandman"), drone);
    const [state, second] = withMinion(one, code("Sandman"), drone);
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(lineOf(facts, "Can hit")?.text).toBe("Rhino, Drone (2)");
    expect(facts.cards).not.toContain(first);
    expect(facts.cards).not.toContain(second);
  });

  test("what the play is paid with arrives later, and 'Pay 3' stands until then", async () => {
    const state = asHero(inHand(await firstTurn(), [KICK]));
    const viewerId = player(state).playerId;
    const instanceId = player(state).hand[0]!;
    const legal = legalActions(state, viewerId, POOL_DEPS);
    const model = inspectModel(state, instanceId, legal, viewerId, POOL_DEPS)!;
    const input = { state, deps: POOL_DEPS, model, instanceId, viewerId, legal };
    expect(inspectFactsOf({ ...input, askPayment: () => null }).now?.text).toBe("You can play this now. Pay 3.");
  });

  test("speaks Spanish, for a card that can be played", async () => {
    const [state] = withMinion(asHero(inHand(await firstTurn(), [KICK])), code("Hydra Mercenary"));
    useSpanish();
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.text).toBe("Puedes jugarla ahora. Paga 3 con cartas de tu mano.");
    expect(facts.lines.map((line) => `${line.lead} ${line.text}`)).toEqual([
      "Puede golpear a. Hydra Mercenary",
      "No a Rhino. Hydra Mercenary tiene Guardia, así que todavía no se puede atacar a Rhino.",
      // A trait whose Spanish print is not in the catalog (`trait-names.ts`) keeps the English one.
      "Rasgos. Aéreo, Attack, Superpower",
    ]);
  });

  test("speaks Spanish, for a card that is refused", async () => {
    const state = inHand(await firstTurn(), [KICK]);
    useSpanish();
    const { facts } = factsFor(state, player(state).hand[0]!);
    expect(facts.now?.text).toBe(
      "Ahora no puedes jugarla. Solo se puede usar en forma de héroe. Estás en forma de alter ego.",
    );
  });
});
