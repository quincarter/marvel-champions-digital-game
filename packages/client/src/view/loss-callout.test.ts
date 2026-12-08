import { cardId } from "@mc/content";
import { encounterDeckId, instanceId, playerId, type GameEvent, type LossCountdown } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  lossCalloutHovers,
  lossCalloutLayout,
  lossCalloutsWanted,
  reconcileLossCallout,
  lossCalloutLines,
  lossCalloutsFrom,
  mayGrowLossPile,
  type LossCalloutWords,
} from "./loss-callout.js";

const P1 = playerId("p1");
const OZT = instanceId("ozt");
const SCHEME = instanceId("scheme");
const COLLECTOR = instanceId("collector");
const STORM = instanceId("storm");
const ROGUE = instanceId("rogue");

const tucked: LossCountdown = {
  instanceId: OZT,
  cardId: cardId("32104"),
  pile: { kind: "tucked", hostInstanceId: OZT },
  current: 2,
  threshold: 4,
};
const collection: LossCountdown = {
  instanceId: SCHEME,
  cardId: cardId("16073a"),
  pile: { kind: "scenarioArea", name: "The Collection" },
  current: 4,
  threshold: 5,
};

const toOzt = (id: typeof STORM): GameEvent => ({
  type: "cardMoved",
  instanceId: id,
  cardId: cardId("32090"),
  from: { kind: "playArea", playerId: P1 },
  to: { kind: "tucked", hostInstanceId: OZT },
});
const toCollection = (id: typeof STORM): GameEvent => ({
  type: "cardMoved",
  instanceId: id,
  cardId: cardId("01070"),
  from: { kind: "playArea", playerId: P1 },
  to: { kind: "scenarioArea", name: "The Collection" },
});

const WORDS: LossCalloutWords = {
  underOne: "{card} went under {host}",
  underMany: "{count} cards went under {host}",
  intoOne: "{card} went into {area}",
  intoMany: "{count} cards went into {area}",
  count: "{current} of {threshold}: the players lose at {threshold}",
  lastOne: "One more and you lose!",
  lastFew: "{left} more and you lose!",
  sentBy: "Sent there by {card}",
};
const NAMES: Record<string, string> = {
  ozt: "Operation Zero Tolerance",
  storm: "Storm",
  rogue: "Rogue",
  collector: "Collector",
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
    expect(lossCalloutsFrom(events, [tucked])[0]!.moved).toEqual([{ instanceId: STORM, cardId: "32090", seen: true }]);
  });

  it("makes one callout for the cards that went under a countdown card", () => {
    const [callout, ...rest] = lossCalloutsFrom([toOzt(STORM), toOzt(ROGUE)], [tucked]);
    expect(rest).toEqual([]);
    expect(callout).toMatchObject({
      countdownInstanceId: OZT,
      moved: [
        { instanceId: STORM, seen: true },
        { instanceId: ROGUE, seen: true },
      ],
      causeInstanceId: null,
      left: 2,
      near: true,
    });
  });

  it("names the card whose rule sent a discard into the area", () => {
    const events: GameEvent[] = [
      toCollection(STORM),
      { type: "discardRedirected", instanceId: STORM, area: "The Collection", sourceInstanceId: COLLECTOR },
    ];
    expect(lossCalloutsFrom(events, [collection])[0]).toMatchObject({
      causeInstanceId: COLLECTOR,
      left: 1,
      near: true,
    });
  });

  it("is quiet for setup, for moves to other piles, and once the game is lost", () => {
    const created: GameEvent = { type: "gameCreated", playerIds: [P1], firstPlayerId: P1, seed: 1 };
    expect(lossCalloutsFrom([created, toCollection(STORM)], [collection])).toEqual([]);
    expect(lossCalloutsFrom([toCollection(STORM)], [tucked])).toEqual([]);
    expect(lossCalloutsFrom([toOzt(STORM)], [{ ...tucked, current: 4 }])).toEqual([]);
  });

  it("marks a card off the top of a deck as not seen in play", () => {
    const fromDeck: GameEvent = {
      type: "cardMoved",
      instanceId: STORM,
      cardId: cardId("01070"),
      from: { kind: "deck", playerId: P1 },
      to: { kind: "tucked", hostInstanceId: OZT },
    };
    expect(lossCalloutsFrom([fromDeck], [tucked])[0]!.moved).toEqual([
      { instanceId: STORM, cardId: "01070", seen: false },
    ]);
  });

  it("is not near while more than two cards are left", () => {
    expect(lossCalloutsFrom([toOzt(STORM)], [{ ...tucked, current: 1 }])[0]).toMatchObject({ left: 3, near: false });
  });

  it("asks for countdowns only when a card went under another or into an area", () => {
    expect(mayGrowLossPile([toOzt(STORM)])).toBe(true);
    expect(mayGrowLossPile([{ type: "roundStarted", round: 2 }])).toBe(false);
  });
});

describe("lossCalloutLines", () => {
  it("says what went where, the count, the warning and the cause", () => {
    const [callout] = lossCalloutsFrom(
      [
        toCollection(STORM),
        { type: "discardRedirected", instanceId: STORM, area: "The Collection", sourceInstanceId: COLLECTOR },
      ],
      [collection],
    );
    expect(lossCalloutLines(callout!, nameOf, WORDS)).toEqual({
      headline: "Storm went into The Collection",
      detail: "4 of 5: the players lose at 5 · One more and you lose! · Sent there by Collector",
    });
  });

  it("counts several cards, and leaves the warning out while the loss is far", () => {
    const [callout] = lossCalloutsFrom([toOzt(STORM), toOzt(ROGUE)], [{ ...tucked, threshold: 6 }]);
    expect(lossCalloutLines(callout!, nameOf, WORDS)).toEqual({
      headline: "2 cards went under Operation Zero Tolerance",
      detail: "2 of 6: the players lose at 6",
    });
  });
});

describe("lossCalloutLayout", () => {
  const desktop = { x: 0, y: 0, width: 1280, height: 720 };
  it("keeps every card inside the panel, the moved cards before the arrow and the why cards after", () => {
    const layout = lossCalloutLayout(desktop, 48, 2, 2, false);
    const inside = (r: { x: number; y: number; width: number; height: number }) =>
      r.x >= layout.panel.x &&
      r.y >= layout.panel.y &&
      r.x + r.width <= layout.panel.x + layout.panel.width &&
      r.y + r.height <= layout.panel.y + layout.panel.height;
    for (const rect of [...layout.moved, ...layout.why, layout.arrow]) expect(inside(rect)).toBe(true);
    expect(layout.moved[1]!.x + layout.moved[1]!.width).toBeLessThanOrEqual(layout.arrow.x);
    expect(layout.why[0]!.x).toBeGreaterThanOrEqual(layout.arrow.x + layout.arrow.width);
    expect(layout.panel.y).toBe(48);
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
    expect(lossCalloutsWanted(true, false, [toOzt(STORM)])).toBe(true);
    expect(lossCalloutsWanted(false, false, [toOzt(STORM)])).toBe(false);
    expect(lossCalloutsWanted(true, true, [toOzt(STORM)])).toBe(false);
  });
});

describe("reconcileLossCallout", () => {
  const [queued] = lossCalloutsFrom(
    [
      toCollection(STORM),
      { type: "discardRedirected", instanceId: STORM, area: "The Collection", sourceInstanceId: COLLECTOR },
    ],
    [collection],
  );
  it("keeps a callout whose pile is unchanged", () => {
    expect(reconcileLossCallout(queued!, [collection])).toBe(queued);
  });
  it("reads the count again when a card came out before it showed (no longer near)", () => {
    expect(reconcileLossCallout(queued!, [{ ...collection, current: 2 }])).toMatchObject({
      current: 2,
      left: 3,
      near: false,
    });
  });
  it("drops a callout whose loss condition stopped, or whose pile is already full", () => {
    expect(reconcileLossCallout(queued!, [])).toBeNull();
    expect(reconcileLossCallout(queued!, [tucked])).toBeNull();
    expect(reconcileLossCallout(queued!, [{ ...collection, current: 5 }])).toBeNull();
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
    [tucked],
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
