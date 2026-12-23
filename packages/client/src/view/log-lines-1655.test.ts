/**
 * Issue #1655 (reported by @bluefireF5ran), the cases no scripted card here plays: an identity that changes form after
 * its attack (Silver Surfer), a card discarded and then put into play facedown (Mitigated Threat), a surge whose card is
 * hidden again (Execution), and what must stay hidden. Built from the events the engine emits; the rest is played in
 * `log-lines-1655-played.test.ts`.
 */
import { activeVillain, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { inLanguage } from "../i18n/translate.js";
import { SessionStore } from "../store/session-store.js";
import { appendEvents, emptyLog } from "./log-lines.js";
import { shownLine } from "./log-words.js";

let state: GameState;
let me: PlayerId;
let identity: InstanceId;
let villain: InstanceId;
let handCard: InstanceId;
let deckCard: InstanceId;
let encounterCard: InstanceId;
let encounterDeck: Extract<Extract<GameEvent, { type: "cardMoved" }>["from"], { kind: "encounterDeck" }>;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  state = store.state.game!;
  const seat = state.players[0]!;
  me = seat.playerId;
  identity = seat.identity.instanceId;
  villain = activeVillain(state).instanceId;
  handCard = seat.hand[0]!;
  deckCard = seat.deck[0]!;
  const [deckId, pile] = Object.entries(state.encounterDecks)[0]!;
  encounterCard = pile.deck[0]!;
  encounterDeck = { kind: "encounterDeck", deckId: deckId as typeof encounterDeck.deckId };
}, 60_000);

const lines = (events: readonly GameEvent[], at: GameState = state): string[] =>
  appendEvents(emptyLog(), events, at, me, POOL_DEPS)
    .lines.map(shownLine)
    .map((line) => line.text);
/** A facedown minion with no trait, as Mitigated Threat became. */
const MINION = { kind: "minion", traits: [] };
const cardIdOf = (id: InstanceId) => state.instances[id]!.cardId;
const nameOf = (id: InstanceId): string => state.cardPool[cardIdOf(id)]!.name;
const withInstance = (id: InstanceId, change: object): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...state.instances[id]!, ...change } },
});
const inForm = (form: "hero" | "alterEgo"): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, identity: { ...player.identity, form } })),
});
const hit: GameEvent = { type: "damageDealt", targetInstanceId: "" as InstanceId, amount: 7, sourceInstanceId: null };
const moved = (
  id: InstanceId,
  from: Extract<GameEvent, { type: "cardMoved" }>["from"],
  to: Extract<GameEvent, { type: "cardMoved" }>["to"],
  more: { wasFaceup?: true } = {},
): GameEvent => ({ type: "cardMoved", instanceId: id, cardId: cardIdOf(id), from, to, ...more });

describe("an identity that changes form later in the command (Silver Surfer)", () => {
  const attack = (): GameEvent => ({ ...hit, targetInstanceId: villain, sourceInstanceId: identity }) as GameEvent;

  test("its damage is from the hero it was, and later damage from the face it shows", () => {
    const events: GameEvent[] = [attack(), { type: "formChanged", playerId: me, to: "alterEgo" }, attack()];
    const damage = lines(events, inForm("alterEgo")).filter((line) => line.includes("took 7 damage"));
    expect(damage).toEqual([
      expect.stringMatching(/from Spider-Man \(Peter Parker\)\.$/),
      expect.stringMatching(/from Peter Parker\.$/),
    ]);
  });

  test("a change to hero form names the alter-ego before it", () => {
    const events: GameEvent[] = [attack(), { type: "formChanged", playerId: me, to: "hero", fromHeroFormIndex: null }];
    expect(lines(events, inForm("hero"))[0]).toMatch(/from Peter Parker\.$/);
  });
});

describe("a card hidden by the end of the command", () => {
  /** `id` in play facedown, engaged with the player, as the command left it. */
  const facedown = (id: InstanceId): GameState => {
    const at = withInstance(id, { facedownAs: MINION, faceup: false, engagedWith: me });
    const others = (zone: readonly InstanceId[]) => zone.filter((card) => card !== id);
    return {
      ...at,
      players: at.players.map((player) => ({
        ...player,
        hand: others(player.hand),
        deck: others(player.deck),
        playArea: [...player.playArea, id],
      })),
    };
  };
  const discarded = (): GameEvent => ({ type: "cardDiscardedFromHand", playerId: me, instanceId: handCard });

  test("discarded and then put into play facedown: the discard names it, the facedown minion is never named", () => {
    const enters: GameEvent[] = [
      moved(handCard, { kind: "discard", playerId: me }, { kind: "playArea", playerId: me }),
      {
        type: "cardPutIntoPlayFacedown",
        instanceId: handCard,
        playerId: me,
        as: "minion",
        from: "discard",
      } as GameEvent,
      { ...hit, targetInstanceId: identity, sourceInstanceId: handCard } as GameEvent,
    ];
    const told = lines(
      [moved(handCard, { kind: "hand", playerId: me }, { kind: "discard", playerId: me }), discarded(), ...enters],
      facedown(handCard),
    );
    expect(told[0]).toBe(`You discard ${nameOf(handCard)}.`);
    expect(told.slice(1).join("\n")).not.toContain(nameOf(handCard));
  });

  test("a card put into play facedown from the deck is not named by the move", () => {
    const told = lines(
      [
        moved(deckCard, { kind: "deck", playerId: me }, { kind: "playArea", playerId: me }),
        { type: "cardPutIntoPlayFacedown", instanceId: deckCard, playerId: me, as: "minion" } as GameEvent,
      ],
      facedown(deckCard),
    );
    expect(told.join("\n")).not.toContain(nameOf(deckCard));
  });

  test("a surging card is named though it is back in the deck (Execution)", () => {
    expect(lines([{ type: "surgeTriggered", instanceId: encounterCard, playerId: me }])[0]).toContain(
      nameOf(encounterCard),
    );
  });

  test("a card shuffled away from play is named only when the engine says it was faceup", () => {
    const damage = { ...hit, targetInstanceId: identity, sourceInstanceId: encounterCard } as GameEvent;
    const from = { kind: "attachment", hostInstanceId: villain } as const;
    const first = (more: { wasFaceup?: true }) => lines([damage, moved(encounterCard, from, encounterDeck, more)])[0];
    expect(first({ wasFaceup: true })).toContain(`from ${nameOf(encounterCard)}`);
    expect(first({})).not.toContain(nameOf(encounterCard));
  });
});

describe("damage prevented", () => {
  const prevented = (more: object): GameEvent =>
    ({ type: "damagePrevented", targetInstanceId: villain, amount: 1, reason: "effect", ...more }) as GameEvent;

  test("says how much was stopped before the rest lands, and by which card when it is known", () => {
    const events = [prevented({ preventerInstanceId: identity }), prevented({})];
    const name = nameOf(villain);
    const by = lines(events);
    expect(by[0]).toMatch(new RegExp(`^.+ prevents 1 damage to ${name}\\.$`));
    expect(by[1]).toBe(`1 damage to ${name} is prevented.`);
    expect(inLanguage("es", () => lines(events))[1]).toBe(`Se evita 1 de daño a ${name}.`);
  });
});

test("an unpaid cost that stops a card being played keeps to that card's own line", () => {
  const unpaid: GameEvent = {
    type: "costDamageSettled",
    instanceId: handCard,
    playerId: me,
    amount: 2,
    taken: 0,
    paid: false,
  };
  expect(lines([unpaid])).toEqual([expect.stringContaining("cost was not paid")]);
  expect(lines([unpaid, { type: "playCostNotPaid", instanceId: handCard, playerId: me }])).toHaveLength(1);
  expect(lines([{ ...unpaid, taken: 2, paid: true }])).toEqual([]);
});

test("an eliminated player's cards leaving the game are not told one by one", () => {
  const away = moved(handCard, { kind: "hand", playerId: me }, { kind: "removedFromGame" });
  expect(lines([away])).toHaveLength(1);
  expect(lines([{ ...away, why: { kind: "playerEliminated" } } as GameEvent])).toEqual([]);
});
