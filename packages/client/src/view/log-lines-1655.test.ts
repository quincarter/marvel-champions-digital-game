/**
 * Issue #1655 (reported by @bluefireF5ran), the cases built from the events the engine emits: an identity that changes
 * form after its attack (Silver Surfer is in a community pack), a card discarded and then put into play facedown
 * (Mitigated Threat: the facedown minion comes from another pack's scenario), a surge whose card is hidden again
 * (Execution), and what must stay hidden. The rest is played in `log-lines-1655-played.test.ts`.
 */
import { activeVillain, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { inLanguage } from "../i18n/translate.js";
import { SessionStore } from "../store/session-store.js";
import { appendCardHistory, cardHistoryOf, emptyCardHistoryLog } from "./card-history.js";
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

describe("a card put into play from a deck or discard pile", () => {
  const entry = (from: "deck" | "discard", to: "playArea" | "attachment", why = true): GameEvent => ({
    type: "cardMoved",
    instanceId: deckCard,
    cardId: cardIdOf(deckCard),
    from: { kind: from, playerId: me },
    to: to === "playArea" ? { kind: to, playerId: me } : { kind: to, hostInstanceId: identity },
    ...(why ? { why: { kind: "putIntoPlay" as const } } : {}),
  });

  // The state has the card back facedown in the deck, as a log folded from the whole game does (#1060).
  test.each([
    ["deck", "playArea", "from your deck"],
    ["discard", "playArea", "from your discard pile"],
    ["deck", "attachment", "from your deck"],
    ["discard", "attachment", "from your discard pile"],
  ] as const)("a card put into play from the %s to the %s is told, wherever it is by now", (from, to, where) => {
    expect(lines([entry(from, to)])).toEqual([`You put ${nameOf(deckCard)} into play ${where}.`]);
  });

  test("one that lands with another player says whose deck it came from and who has it", () => {
    const other = "p2" as PlayerId;
    const move = { ...entry("deck", "playArea"), to: { kind: "playArea", playerId: other } } as GameEvent;
    const [line] = lines([move]);
    expect(line).toMatch(new RegExp(`^${nameOf(deckCard)} is put into play from your deck for .+\\.$`));
    expect(inLanguage("es", () => lines([move]))[0]).toMatch(/ entra en juego desde tu mazo para .+\.$/);
  });

  test("a move the engine does not call that (a drawn obligation, a facedown card) is not told", () => {
    expect(lines([entry("deck", "playArea", false), entry("deck", "attachment", false)])).toEqual([]);
  });
});

test("a few cards removed from a deck are named one by one; half a deck is one line with a count", () => {
  const removals = (count: number): GameEvent[] =>
    state.players[0]!.deck.slice(0, count).map((id) => ({
      type: "cardMoved",
      instanceId: id,
      cardId: cardIdOf(id),
      from: { kind: "deck", playerId: me },
      to: { kind: "removedFromGame" },
    }));
  expect(lines(removals(2))).toEqual(
    state.players[0]!.deck.slice(0, 2).map((id) => `${nameOf(id)} is removed from the game from your deck.`),
  );
  expect(lines(removals(20))).toEqual(["20 cards are removed from the game from your deck."]);
  // A deck kept faceup (Magik's) shows each new top card between the removals: only the one left on top is told.
  const top = { type: "deckTopShown", playerId: me, instanceId: deckCard, cardId: cardIdOf(deckCard) } as GameEvent;
  expect(lines(removals(20).flatMap((removal) => [removal, top]))).toEqual([
    "20 cards are removed from the game from your deck.",
    expect.stringContaining(nameOf(deckCard)),
  ]);
  // Inspect is about the one card.
  const log = appendCardHistory(emptyCardHistoryLog(), removals(20));
  expect(cardHistoryOf(log, deckCard, state, me, POOL_DEPS).map((line) => line.text)).toEqual([
    `${nameOf(deckCard)} is removed from the game from your deck.`,
  ]);
  expect(inLanguage("es", () => lines(removals(20)))).toEqual(["20 cartas se retiran de la partida desde tu mazo."]);
});

describe("a whole game worded at once keeps hidden what was hidden then", () => {
  const defeated = (id: InstanceId, extra = {}): GameEvent =>
    ({ type: "characterDefeated", instanceId: id, cardId: cardIdOf(id), ...extra }) as GameEvent;
  const boost = {
    type: "boostCardDealt",
    enemyInstanceId: "x",
    instanceId: "x",
    outsideActivation: true,
  } as unknown as GameEvent;
  const boostOf = (id: InstanceId) => ({ ...boost, enemyInstanceId: villain, instanceId: id }) as GameEvent;

  test("a facedown boost card is not named for a defeat before the deck was shuffled, or after the deal", () => {
    const shuffled = { type: "deckShuffled", zone: encounterDeck, order: [encounterCard] } as unknown as GameEvent;
    const boostLine = (events: readonly GameEvent[]) => lines(events).find((text) => text.includes("boost card"));
    const hidden = `${nameOf(villain)} was dealt a facedown boost card.`;
    expect(boostLine([defeated(encounterCard), boostOf(encounterCard)])).toContain(nameOf(encounterCard));
    expect(boostLine([defeated(encounterCard), shuffled, boostOf(encounterCard)])).toBe(hidden);
    expect(boostLine([boostOf(encounterCard), defeated(encounterCard)])).toBe(hidden);
  });

  test("a card played before it became a Drone is told under its own name", () => {
    const played = { type: "cardPlayed", playerId: me, instanceId: deckCard, cardId: cardIdOf(deckCard) } as GameEvent;
    const entered = {
      type: "cardMoved",
      instanceId: deckCard,
      cardId: cardIdOf(deckCard),
      from: { kind: "deck", playerId: me },
      to: { kind: "playArea", playerId: me },
    } as GameEvent;
    const drone = { facedownAs: { kind: "minion", traits: ["Drone"] } };
    const hit = { type: "damageDealt", targetInstanceId: deckCard, sourceInstanceId: identity, amount: 1 } as GameEvent;
    const told = lines([played, entered, hit, defeated(deckCard, drone)]);
    expect(told[0]).toContain(nameOf(deckCard));
    expect(told.find((text) => text.includes("1 damage"))).toContain("Drone");
  });
});

test("a card that turned into another is named as it was before, though it sits hidden in a deck by now", () => {
  const before = Object.keys(state.cardPool).find((id) => state.cardPool[id]!.name !== nameOf(encounterCard))!;
  const area = { kind: "villainArea" } as const;
  const events = [
    { ...hit, targetInstanceId: encounterCard },
    {
      type: "cardFlippedToOtherFace",
      instanceId: encounterCard,
      from: before,
      to: cardIdOf(encounterCard),
      typeChanged: true,
    },
    { ...hit, targetInstanceId: encounterCard },
    moved(encounterCard, area, encounterDeck, { wasFaceup: true }),
  ] as GameEvent[];
  const told = lines(events).filter((line) => line.includes("7 damage"));
  expect(told[0]).toContain(state.cardPool[before]!.name);
  expect(told[1]).toContain(nameOf(encounterCard));
});

describe("Inspect's history of a dealt encounter card", () => {
  const deal = (source: "ability" | "surge"): GameEvent[] => [
    moved(encounterCard, encounterDeck, { kind: "dealtEncounter", playerId: me }),
    { type: "encounterCardDealt", instanceId: encounterCard, playerId: me, source } as GameEvent,
  ];
  const historyOf = (...commands: (readonly GameEvent[])[]) =>
    cardHistoryOf(
      commands.reduce((log, events) => appendCardHistory(log, events), emptyCardHistoryLog()),
      encounterCard,
      state,
      me,
      POOL_DEPS,
    ).map((line) => line.text);

  test("does not credit a card from an earlier command with the deal", () => {
    const earlier = { type: "characterDefeated", instanceId: handCard, cardId: cardIdOf(handCard) } as GameEvent;
    const [told] = historyOf([earlier], deal("ability"));
    expect(told).toMatch(/dealt a facedown encounter card/);
    expect(told).not.toContain(nameOf(handCard));
  });

  test("says a surge dealt it, which the log leaves to the line of the card that surged", () => {
    expect(lines(deal("surge"))).toEqual([]);
    expect(historyOf(deal("surge"))).toEqual([expect.stringMatching(/dealt a facedown encounter card/)]);
  });
});

test("two weapons swapped by Armed to the Teeth are one line, not a move each as well", () => {
  const on = (hostInstanceId: InstanceId) => ({ kind: "attachment", hostInstanceId }) as const;
  const swapped = {
    type: "cardsSwapped",
    how: "leftAndEntered",
    outgoing: handCard,
    incoming: deckCard,
    cardIds: [cardIdOf(handCard), cardIdOf(deckCard)],
  } as GameEvent;
  const events = [moved(handCard, on(identity), on(villain)), moved(deckCard, on(villain), on(identity)), swapped];
  expect(lines(events)).toHaveLength(1);
});

describe("a facedown Drone passed between players (#291)", () => {
  const other = "p2" as PlayerId;
  const drone = { kind: "minion", traits: ["Drone"] } as const;
  const area = (playerId: PlayerId) => ({ kind: "playArea", playerId }) as const;
  const deck = () => ({ kind: "deck", playerId: me }) as const;
  const move = (from: object, to: object): GameEvent =>
    ({ type: "cardMoved", instanceId: deckCard, cardId: cardIdOf(deckCard), from, to }) as GameEvent;
  const hit = (amount: number): GameEvent =>
    ({ type: "damageDealt", targetInstanceId: deckCard, sourceInstanceId: identity, amount }) as GameEvent;
  const entry = (): GameEvent[] => [
    move(deck(), area(me)),
    { type: "cardPutIntoPlayFacedown", instanceId: deckCard, playerId: me, as: "minion" } as GameEvent,
  ];
  const historyOf = (events: readonly GameEvent[], at: GameState) =>
    cardHistoryOf(appendCardHistory(emptyCardHistoryLog(), events), deckCard, at, null, POOL_DEPS)
      .map((line) => line.text)
      .join(" ");

  test("twice, and still facedown: its card is never named, in the log or in Inspect", () => {
    const now = withInstance(deckCard, { facedownAs: drone, faceup: false });
    const events = [...entry(), hit(1), move(area(me), area(other)), hit(2), move(area(other), area(me)), hit(3)];
    const told = lines(events, now).join(" ");
    expect(told).toMatch(/[123] damage/);
    expect(told).not.toContain(nameOf(deckCard));
    expect(historyOf(events, now)).toContain("2 damage");
    expect(historyOf(events, now)).not.toContain(nameOf(deckCard));
  });

  test("and then defeated: the hits before the pass were on a Drone", () => {
    const defeat = {
      type: "characterDefeated",
      instanceId: deckCard,
      cardId: cardIdOf(deckCard),
      facedownAs: drone,
    } as unknown as GameEvent;
    const now = withInstance(deckCard, { faceup: true });
    const told = lines([...entry(), hit(1), move(area(me), area(other)), hit(2), defeat], now);
    for (const amount of [1, 2]) expect(told.find((text) => text.includes(`${amount} damage`))).toContain("Drone");
  });
});

test("damage reduced to nothing says so; damage reduced in part leaves the rest to the next line", () => {
  const reduced = { type: "damagePrevented", targetInstanceId: villain, amount: 1, reason: "reduced" } as GameEvent;
  const none = { ...reduced, nothingTaken: true } as GameEvent;
  const name = nameOf(villain);
  expect(lines([reduced])).toEqual([`Damage to ${name} reduced by 1.`]);
  expect(lines([none])).toEqual([`Damage to ${name} reduced by 1, to 0.`]);
  expect(inLanguage("es", () => lines([none]))).toEqual([`El daño a ${name} se reduce en 1, a 0.`]);
});

test("a win by a card's text names the card, whatever was defeated earlier in a whole game's log", () => {
  const won: GameEvent = { type: "gameEnded", outcome: { result: "win", reason: "villainDefeated" } };
  const defeated = { type: "characterDefeated", instanceId: villain, cardId: cardIdOf(villain) } as GameEvent;
  const byCard: GameEvent = { ...won, wonByInstanceId: state.mainScheme.instanceId };
  expect(lines([defeated, byCard]).at(-1)).toMatch(/ ended the game\. You win\.$/);
  expect(lines([won]).at(-1)).toBe("The villain is defeated. You win.");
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
    expect(inLanguage("es", () => lines(events))[1]).toBe(`Daño evitado a ${name}: 1.`);
    // Groot's own Flora Colossus: the character is not named twice.
    expect(lines([prevented({ preventerInstanceId: villain })])).toEqual([`${name} prevents 1 damage.`]);
  });
});

test("an unpaid damage cost is told only when it stopped an ability: a card's play or a resource has its own line", () => {
  const unpaid = { type: "costDamageSettled", instanceId: handCard, playerId: me, amount: 2, taken: 0 } as const;
  expect(lines([{ ...unpaid, paid: false, stoppedAbility: true }])).toEqual([
    expect.stringContaining("0 of its 2 damage was taken"),
  ]);
  expect(lines([{ ...unpaid, paid: false }])).toEqual([]);
  expect(lines([{ ...unpaid, taken: 2, paid: true }])).toEqual([]);
});
