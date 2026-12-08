import { abilityId, cardId } from "@mc/content";
import { encounterDeckId, instanceId, playerId, type GameEvent, type InstanceId, type LossCountdown } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  lossCalloutHovers,
  lossCalloutLayout,
  lossCalloutLines,
  lossCalloutsFrom,
  lossCalloutsWanted,
  lossCountdownKey,
  mergeLossCallouts,
  reconcileLossCallout,
  type LossCalloutWords,
} from "./loss-callout.js";

const P1 = playerId("p1");
const OZT = instanceId("ozt");
const SCHEME = instanceId("scheme");
const COLLECTOR = instanceId("collector");
const STORM = instanceId("storm");
const ROGUE = instanceId("rogue");
const CHAMPION = instanceId("champion");
const ATLAS = instanceId("atlas");
const GROW = instanceId("grow");
const MORLOCK_A = instanceId("morlockA");
const MORLOCK_B = instanceId("morlockB");
const STAGE_1 = instanceId("stage1");
const STAGE_2 = instanceId("stage2");

const tucked = (members: readonly InstanceId[], threshold = 4): LossCountdown => ({
  instanceId: OZT,
  cardId: cardId("32104"),
  abilityId: abilityId("32104.operation-zero-tolerance-constant"),
  pile: { kind: "tucked", hostInstanceId: OZT },
  direction: "up",
  current: members.length,
  threshold,
  members,
  measure: "m",
});
const collection = (members: readonly InstanceId[]): LossCountdown => ({
  instanceId: SCHEME,
  cardId: cardId("16073a"),
  abilityId: abilityId("16073b.the-grand-collection-constant"),
  pile: { kind: "scenarioArea", name: "The Collection" },
  direction: "up",
  current: members.length,
  threshold: 5,
  members,
  measure: "m",
});
const ratings = (current: number): LossCountdown => ({
  instanceId: CHAMPION,
  cardId: cardId("39003b"),
  abilityId: abilityId("39003b.the-champion-constant"),
  pile: { kind: "counters", instanceId: CHAMPION, counterType: "ratings" },
  direction: "up",
  current,
  threshold: 10,
  members: [],
  measure: "m",
});
const growth = (current: number): LossCountdown => ({
  instanceId: GROW,
  cardId: cardId("52036"),
  abilityId: abilityId("52036.grow-invulnerable-constant"),
  pile: { kind: "counters", instanceId: ATLAS, counterType: "growth" },
  direction: "up",
  current,
  threshold: 10,
  members: [],
  measure: "m",
});
const morlocks = (members: readonly InstanceId[]): LossCountdown => ({
  instanceId: SCHEME,
  cardId: cardId("40078b"),
  abilityId: abilityId("40078b.mutant-massacre-constant-2"),
  pile: { kind: "inPlay" },
  direction: "down",
  current: members.length,
  threshold: 0,
  members,
  measure: "m",
});
const victory = (stage: InstanceId, members: readonly InstanceId[]): LossCountdown => ({
  instanceId: stage,
  cardId: cardId("32127b"),
  abilityId: abilityId(`${stage}.when-completed`),
  pile: { kind: "victoryDisplay" },
  direction: "up",
  current: members.length,
  threshold: 3,
  members,
  measure: "m",
});

const toOzt = (id: InstanceId): GameEvent => ({
  type: "cardMoved",
  instanceId: id,
  cardId: cardId("32090"),
  from: { kind: "playArea", playerId: P1 },
  to: { kind: "tucked", hostInstanceId: OZT },
});
const toCollection = (id: InstanceId): GameEvent => ({
  type: "cardMoved",
  instanceId: id,
  cardId: cardId("01070"),
  from: { kind: "playArea", playerId: P1 },
  to: { kind: "scenarioArea", name: "The Collection" },
});
const redirected = (id: InstanceId): GameEvent => ({
  type: "discardRedirected",
  instanceId: id,
  area: "The Collection",
  sourceInstanceId: COLLECTOR,
});

const WORDS: LossCalloutWords = {
  underOne: "{card} went under {host}",
  underMany: "{count} cards went under {host}",
  intoOne: "{card} went into {area}",
  intoMany: "{count} cards went into {area}",
  victoryOne: "{card} went to the victory display",
  victoryMany: "{count} cards went to the victory display",
  inPlayOne: "{card} came into play",
  inPlayMany: "{count} cards came into play",
  leftPlayOne: "{card} left play",
  leftPlayMany: "{count} cards left play",
  countersOnOne: "1 counter placed on {host}",
  countersOnMany: "{count} counters placed on {host}",
  countersOffOne: "1 counter removed from {host}",
  countersOffMany: "{count} counters removed from {host}",
  damage: "{host} took {count} damage",
  threat: "{count} threat placed on {host}",
  count: "{current} of {threshold}: the players lose at {threshold}",
  countDown: "{current} left: the players lose at {threshold}",
  countDownNone: "{current} left: the players lose at 0",
  lastOne: "One more and you lose!",
  lastFew: "{left} more and you lose!",
  leftPlayLastOne: "If one more leaves play, you lose!",
  leftPlayLastFew: "If {left} more leave play, you lose!",
  countersOffLastOne: "If one more counter comes off, you lose!",
  countersOffLastFew: "If {left} more counters come off, you lose!",
  fewerLastOne: "One fewer and you lose!",
  fewerLastFew: "{left} fewer and you lose!",
  sentBy: "Sent there by {card}",
};
const NAMES: Record<string, string> = {
  ozt: "Operation Zero Tolerance",
  storm: "Storm",
  rogue: "Rogue",
  collector: "Collector",
  champion: "The Champion",
  atlas: "Atlas",
  morlockA: "Leech",
  stage1: "The Front Gate",
};
const nameOf = (id: string): string => NAMES[id] ?? id;

describe("lossCalloutsFrom (#1343)", () => {
  it("an ally defeated in play, then tucked from the discard pile, counts as seen (the engine's own order)", () => {
    const DECK = encounterDeckId("main");
    const events: GameEvent[] = [
      {
        type: "cardMoved",
        instanceId: STORM,
        cardId: cardId("32090"),
        from: { kind: "playArea", playerId: P1 },
        to: { kind: "encounterDiscard", deckId: DECK },
      },
      {
        type: "cardMoved",
        instanceId: STORM,
        cardId: cardId("32090"),
        from: { kind: "encounterDiscard", deckId: DECK },
        to: { kind: "tucked", hostInstanceId: OZT },
      },
    ];
    expect(lossCalloutsFrom(events, [tucked([])], [tucked([STORM])])[0]!.moved).toEqual([
      { instanceId: STORM, cardId: "32090", seen: true },
    ]);
  });

  it("makes one callout for the cards that joined a countdown's pile", () => {
    const [callout, ...rest] = lossCalloutsFrom(
      [toOzt(STORM), toOzt(ROGUE)],
      [tucked([])],
      [tucked([STORM, ROGUE])],
      () => true,
    );
    expect(rest).toEqual([]);
    expect(callout).toMatchObject({
      countdownInstanceId: OZT,
      moved: [
        { instanceId: STORM, seen: true },
        { instanceId: ROGUE, seen: true },
      ],
      amount: 2,
      causeInstanceId: null,
      left: 2,
      near: true,
    });
  });

  it("names the card whose rule sent a discard into the area", () => {
    const events = [toCollection(STORM), redirected(STORM)];
    expect(
      lossCalloutsFrom(events, [collection([ROGUE, OZT, SCHEME])], [collection([ROGUE, OZT, SCHEME, STORM])])[0],
    ).toMatchObject({ causeInstanceId: COLLECTOR, left: 1, near: true });
  });

  it("is quiet for setup, with nothing to compare against, when nothing moved toward the loss, and once lost", () => {
    const created: GameEvent = { type: "gameCreated", playerIds: [P1], firstPlayerId: P1, seed: 1 };
    expect(lossCalloutsFrom([created], [tucked([])], [tucked([STORM])])).toEqual([]);
    expect(lossCalloutsFrom([toOzt(STORM)], null, [tucked([STORM])])).toEqual([]);
    expect(lossCalloutsFrom([], [tucked([STORM])], [tucked([STORM])])).toEqual([]);
    expect(lossCalloutsFrom([], [tucked([STORM, ROGUE])], [tucked([STORM])])).toEqual([]);
    expect(lossCalloutsFrom([toOzt(STORM)], [tucked([ROGUE])], [tucked([ROGUE, STORM], 2)])).toEqual([]);
    // A countdown that only now came into play: its card's own text says what it counts.
    expect(lossCalloutsFrom([], [], [ratings(2)])).toEqual([]);
  });

  it("never names a facedown card that left play for a facedown pile: being in play is not being seen", () => {
    // A facedown minion or attachment is in play too (engine visibility.ts, "playArea" and "attachment" arms).
    const facedownOut: GameEvent = {
      type: "cardMoved",
      instanceId: STORM,
      cardId: cardId("32090"),
      from: { kind: "playArea", playerId: P1 },
      to: { kind: "tucked", hostInstanceId: OZT },
    };
    const shownBefore = (id: InstanceId): boolean => id !== STORM;
    expect(lossCalloutsFrom([facedownOut], [tucked([])], [tucked([STORM])], shownBefore)[0]!.moved).toEqual([
      { instanceId: STORM, cardId: "32090", seen: false },
    ]);
    // The same move of a card whose face showed in play names it.
    expect(lossCalloutsFrom([facedownOut], [tucked([])], [tucked([STORM])], () => true)[0]!.moved).toEqual([
      { instanceId: STORM, cardId: "32090", seen: true },
    ]);
  });

  it("marks a card off the top of a deck as not seen in play", () => {
    const fromDeck: GameEvent = {
      type: "cardMoved",
      instanceId: STORM,
      cardId: cardId("01070"),
      from: { kind: "deck", playerId: P1 },
      to: { kind: "tucked", hostInstanceId: OZT },
    };
    expect(lossCalloutsFrom([fromDeck], [tucked([])], [tucked([STORM])])[0]!.moved).toEqual([
      { instanceId: STORM, cardId: "01070", seen: false },
    ]);
  });

  it("counts counters added, with no cards (The Champion's ratings)", () => {
    expect(lossCalloutsFrom([], [ratings(4)], [ratings(6)])[0]).toMatchObject({
      moved: [],
      amount: 2,
      current: 6,
      left: 4,
      near: false,
    });
  });

  it("counts down: the cards that left, toward none (Morlock Siege)", () => {
    expect(lossCalloutsFrom([], [morlocks([MORLOCK_A, MORLOCK_B])], [morlocks([MORLOCK_B])])[0]).toMatchObject({
      direction: "down",
      moved: [{ instanceId: MORLOCK_A }],
      amount: 1,
      current: 1,
      left: 1,
      near: true,
    });
  });

  it("follows the victory display across a main scheme's stages (Mansion Attack)", () => {
    const [callout] = lossCalloutsFrom([], [victory(STAGE_1, [])], [victory(STAGE_2, [STAGE_1])]);
    expect(callout).toMatchObject({ countdownInstanceId: STAGE_2, moved: [{ instanceId: STAGE_1 }], left: 2 });
  });
});

describe("lossCountdownKey", () => {
  it("keys a pile by the pile and an amount by its card, the same across states", () => {
    expect(lossCountdownKey(tucked([]))).toBe(lossCountdownKey(tucked([STORM])));
    expect(lossCountdownKey(victory(STAGE_1, []))).toBe(lossCountdownKey(victory(STAGE_2, [])));
    expect(lossCountdownKey(ratings(1))).not.toBe(lossCountdownKey(growth(1)));
  });
});

describe("mergeLossCallouts", () => {
  it("keeps every card of both and adds the amounts, so a second step does not push the first out", () => {
    const [first] = lossCalloutsFrom([toOzt(STORM)], [tucked([], 6)], [tucked([STORM], 6)]);
    const [later] = lossCalloutsFrom([toOzt(ROGUE)], [tucked([STORM], 6)], [tucked([STORM, ROGUE], 6)]);
    expect(mergeLossCallouts(first!, later!)).toMatchObject({
      moved: [{ instanceId: STORM }, { instanceId: ROGUE }],
      amount: 2,
      current: 2,
      left: 4,
    });
  });
});

describe("lossCalloutLines", () => {
  it("says what went where, the count, the warning and the cause", () => {
    const [callout] = lossCalloutsFrom(
      [toCollection(STORM), redirected(STORM)],
      [collection([ROGUE, OZT, SCHEME])],
      [collection([ROGUE, OZT, SCHEME, STORM])],
    );
    expect(lossCalloutLines(callout!, nameOf, WORDS)).toEqual({
      headline: "Storm went into The Collection",
      detail: "4 of 5: the players lose at 5 · One more and you lose! · Sent there by Collector",
    });
  });

  it("counts several cards, and leaves the warning out while the loss is far", () => {
    const [callout] = lossCalloutsFrom([toOzt(STORM), toOzt(ROGUE)], [tucked([], 6)], [tucked([STORM, ROGUE], 6)]);
    expect(lossCalloutLines(callout!, nameOf, WORDS)).toEqual({
      headline: "2 cards went under Operation Zero Tolerance",
      detail: "2 of 6: the players lose at 6",
    });
  });

  it("names the card counters went on, and the count", () => {
    const [callout] = lossCalloutsFrom([], [growth(7)], [growth(8)]);
    expect(lossCalloutLines(callout!, nameOf, WORDS)).toEqual({
      headline: "1 counter placed on Atlas",
      detail: "8 of 10: the players lose at 10 · 2 more and you lose!",
    });
  });

  it("counts down to none", () => {
    const [callout] = lossCalloutsFrom([], [morlocks([MORLOCK_A, MORLOCK_B])], [morlocks([MORLOCK_B])]);
    expect(lossCalloutLines(callout!, nameOf, WORDS)).toEqual({
      headline: "Leech left play",
      detail: "1 left: the players lose at 0 · If one more leaves play, you lose!",
    });
  });

  it("warns, counting down, about what has to go: counters off, or any card fewer", () => {
    const passage = (current: number): LossCountdown => ({ ...growth(current), direction: "down", threshold: 0 });
    const [counters] = lossCalloutsFrom([], [passage(3)], [passage(2)]);
    expect(lossCalloutLines(counters!, nameOf, WORDS).detail).toBe(
      "2 left: the players lose at 0 · If 2 more counters come off, you lose!",
    );
    const [single] = lossCalloutsFrom([], [passage(2)], [passage(1)]);
    expect(lossCalloutLines(single!, nameOf, WORDS).detail).toContain("If one more counter comes off, you lose!");
    const fewer = (current: number): LossCountdown => ({
      ...growth(current),
      pile: { kind: "damage", instanceId: ATLAS },
      direction: "down",
      threshold: 0,
    });
    const [other] = lossCalloutsFrom([], [fewer(2)], [fewer(1)]);
    expect(lossCalloutLines(other!, nameOf, WORDS).detail).toContain("One fewer and you lose!");
  });

  it("names a main scheme going to the victory display", () => {
    const [callout] = lossCalloutsFrom([], [victory(STAGE_1, [])], [victory(STAGE_2, [STAGE_1])]);
    expect(lossCalloutLines(callout!, nameOf, WORDS).headline).toBe("The Front Gate went to the victory display");
  });
});

describe("lossCalloutLayout", () => {
  const desktop = { x: 0, y: 0, width: 1280, height: 720 };
  const inside =
    (layout: ReturnType<typeof lossCalloutLayout>) => (r: { x: number; y: number; width: number; height: number }) =>
      r.x >= layout.panel.x &&
      r.y >= layout.panel.y &&
      r.x + r.width <= layout.panel.x + layout.panel.width &&
      r.y + r.height <= layout.panel.y + layout.panel.height;

  it("keeps every card inside the panel, the moved cards before the arrow and the why cards after", () => {
    const layout = lossCalloutLayout(desktop, 48, 2, 2, false);
    for (const rect of [...layout.moved, ...layout.why, layout.arrow]) expect(inside(layout)(rect)).toBe(true);
    expect(layout.moved[1]!.x + layout.moved[1]!.width).toBeLessThanOrEqual(layout.arrow.x);
    expect(layout.why[0]!.x).toBeGreaterThanOrEqual(layout.arrow.x + layout.arrow.width);
    expect(layout.panel.y).toBe(48);
  });

  it("draws no moved cards and no arrow for an amount, the why cards centered", () => {
    const layout = lossCalloutLayout(desktop, 48, 0, 2, false);
    expect(layout.moved).toEqual([]);
    expect(layout.arrow.width).toBe(0);
    for (const rect of layout.why) expect(inside(layout)(rect)).toBe(true);
  });

  it("counts the moved cards that do not fit on an iPhone SE", () => {
    const layout = lossCalloutLayout({ x: 0, y: 0, width: 375, height: 667 }, 40, 12, 2, true);
    expect(layout.moved.length + layout.moreCount).toBe(12);
    expect(layout.moreCount).toBeGreaterThan(0);
    expect(layout.more!.x + layout.more!.width).toBeLessThanOrEqual(layout.why[0]!.x);
  });
});

describe("lossCalloutsWanted", () => {
  it("is off when the setting is off or the game is over", () => {
    expect(lossCalloutsWanted(true, false)).toBe(true);
    expect(lossCalloutsWanted(false, false)).toBe(false);
    expect(lossCalloutsWanted(true, true)).toBe(false);
  });
});

describe("reconcileLossCallout", () => {
  const before = collection([ROGUE, OZT, SCHEME]);
  const after = collection([ROGUE, OZT, SCHEME, STORM]);
  const [queued] = lossCalloutsFrom([toCollection(STORM), redirected(STORM)], [before], [after]);
  it("keeps a callout whose count is unchanged", () => {
    expect(reconcileLossCallout(queued!, [after])).toBe(queued);
  });
  it("reads the count again when a card came out before it showed (no longer near)", () => {
    expect(reconcileLossCallout(queued!, [collection([ROGUE, STORM])])).toMatchObject({
      current: 2,
      left: 3,
      near: false,
    });
  });
  it("drops a callout whose loss condition stopped, or whose count is already reached", () => {
    expect(reconcileLossCallout(queued!, [])).toBeNull();
    expect(reconcileLossCallout(queued!, [tucked([])])).toBeNull();
    expect(reconcileLossCallout(queued!, [collection([ROGUE, OZT, SCHEME, STORM, COLLECTOR])])).toBeNull();
  });
});

describe("lossCalloutHovers", () => {
  const rect = { x: 0, y: 0, width: 40, height: 56 };
  const [callout] = lossCalloutsFrom(
    [
      toOzt(STORM),
      {
        type: "cardMoved",
        instanceId: ROGUE,
        cardId: cardId("01070"),
        from: { kind: "deck", playerId: P1 },
        to: { kind: "tucked", hostInstanceId: OZT },
      },
    ],
    [tucked([])],
    [tucked([STORM, ROGUE])],
    (id) => id === STORM,
  );
  it("hovers a seen card that now lies facedown by its card id, and never a card nobody saw", () => {
    const hovers = lossCalloutHovers(callout!, [rect, { ...rect, x: 50 }], [{ ...rect, x: 120, id: OZT }], () => false);
    expect([...hovers.plain.values()]).toEqual([{ ...rect, cardId: "32090" }]);
    expect(hovers.hits).toEqual([{ id: OZT, rect: { ...rect, x: 120 } }]);
  });
  it("hovers a card the game shows as itself", () => {
    const hovers = lossCalloutHovers(callout!, [rect, { ...rect, x: 50 }], [], (id) => id === STORM);
    expect(hovers.hits).toEqual([{ id: STORM, rect }]);
    expect(hovers.plain.size).toBe(0);
  });
});

describe("lossCalloutsFrom: shared and newly active countdowns (#1346 Codex)", () => {
  const ENV = instanceId("env");
  const BOARD = instanceId("board");
  const manhattan = (host: InstanceId, members: readonly InstanceId[]): LossCountdown => ({
    instanceId: host,
    cardId: cardId("27117b"),
    abilityId: abilityId(`${host}.manhattan-constant`),
    pile: { kind: "inPlay" },
    direction: "up",
    current: members.length,
    threshold: 2,
    members,
    measure: '{"kind":"count","query":{"trait":"SYMBIOTE"}}',
  });
  const enters: GameEvent = {
    type: "cardMoved",
    instanceId: ENV,
    cardId: cardId("27120"),
    from: { kind: "encounterDeck", deckId: encounterDeckId("main") } as never,
    to: { kind: "villainArea" },
  };

  it("makes one callout for several cards that count the same thing against the same number", () => {
    const before = [manhattan(OZT, []), manhattan(SCHEME, []), manhattan(COLLECTOR, [])];
    const after = [manhattan(OZT, [ENV]), manhattan(SCHEME, [ENV]), manhattan(COLLECTOR, [ENV])];
    expect(lossCalloutsFrom([enters], before, after)).toHaveLength(1);
  });

  it("warns when a countdown becomes active with the card this command turned (a Board Member flipping)", () => {
    const flipped: GameEvent = { type: "cardFlipped", instanceId: BOARD, flipped: true };
    const [callout] = lossCalloutsFrom([flipped], [], [{ ...manhattan(BOARD, [BOARD]), threshold: 3 }]);
    expect(callout).toMatchObject({ moved: [{ instanceId: BOARD }], amount: 1, current: 1, left: 2 });
  });

  it("stays quiet for a countdown that showed up with its count already standing", () => {
    expect(lossCalloutsFrom([], [], [manhattan(OZT, [ENV])])).toEqual([]);
  });
});
