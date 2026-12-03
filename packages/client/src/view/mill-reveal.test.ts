import { describe, expect, test } from "vitest";
import type { CardId } from "@mc/content";
import type { GameEvent, InstanceId, PlayerId, ZoneId } from "@mc/engine";
import type { Rect } from "./layout.js";
import {
  advanceMills,
  millHiddenCount,
  millOverflowEntries,
  millOverflowView,
  type MillReveal,
  type MillStripLayout,
  millRevealsFrom,
  millStripLayout,
  millSummary,
} from "./mill-reveal.js";

const id = (value: string): InstanceId => value as InstanceId;
const p1 = "p1" as PlayerId;
const p2 = "p2" as PlayerId;
const zone = (kind: "deck" | "discard" | "hand", playerId: PlayerId): ZoneId => ({ kind, playerId }) as ZoneId;
const move = (instance: string, from: ZoneId, to: ZoneId): GameEvent =>
  ({ type: "cardMoved", instanceId: id(instance), cardId: `c-${instance}` as CardId, from, to }) as GameEvent;
const resolved = (instance: string): GameEvent =>
  ({ type: "abilityResolved", instanceId: id(instance), abilityId: "a", controllerId: p1 }) as unknown as GameEvent;
const words = { discarded: "Discarded", toHand: "To hand", none: "none" };
const names = (card: { instanceId: InstanceId }): string => String(card.instanceId).toUpperCase();

describe("millRevealsFrom", () => {
  test("Black Cat: two cards discarded, one to hand, named by the ability that resolved", () => {
    const events = [
      move("a", zone("deck", p1), zone("discard", p1)),
      move("b", zone("deck", p1), zone("discard", p1)),
      move("b", zone("discard", p1), zone("hand", p1)),
      resolved("blackcat"),
    ];
    const [reveal, ...rest] = millRevealsFrom(events);
    expect(rest).toEqual([]);
    expect(reveal!.sourceInstanceId).toBe("blackcat");
    expect(reveal!.discarded.map((card) => card.instanceId)).toEqual(["a", "b"]);
    expect(reveal!.toHand.map((card) => card.instanceId)).toEqual(["b"]);
    expect(millSummary(reveal!, names, words)).toBe("Discarded: A, B · To hand: B");
  });

  test("says none when nothing went to hand", () => {
    const [reveal] = millRevealsFrom([move("a", zone("deck", p1), zone("discard", p1)), resolved("x")]);
    expect(millSummary(reveal!, names, words)).toBe("Discarded: A · To hand: none");
  });

  test("a card already in the discard pile that goes to hand is not part of the reveal", () => {
    const [reveal] = millRevealsFrom([
      move("a", zone("deck", p1), zone("discard", p1)),
      move("old", zone("discard", p1), zone("hand", p1)),
    ]);
    expect(reveal!.toHand).toEqual([]);
    expect(reveal!.sourceInstanceId).toBeNull();
  });

  test("two resolutions in one command are two reveals", () => {
    const reveals = millRevealsFrom([
      move("a", zone("deck", p1), zone("discard", p1)),
      resolved("one"),
      move("b", zone("deck", p1), zone("discard", p1)),
      move("b", zone("discard", p1), zone("hand", p1)),
      resolved("two"),
    ]);
    expect(reveals.map((reveal) => [reveal.sourceInstanceId, reveal.toHand.length])).toEqual([
      ["one", 0],
      ["two", 1],
    ]);
  });

  test("another player's deck starts its own reveal", () => {
    const reveals = millRevealsFrom([
      move("a", zone("deck", p1), zone("discard", p1)),
      move("b", zone("deck", p2), zone("discard", p2)),
    ]);
    expect(reveals.map((reveal) => reveal.playerId)).toEqual([p1, p2]);
  });

  test("an encounter deck discard makes no reveal", () => {
    const encounter = (kind: "encounterDeck" | "encounterDiscard"): ZoneId => ({ kind }) as unknown as ZoneId;
    expect(millRevealsFrom([move("a", encounter("encounterDeck"), encounter("encounterDiscard"))])).toEqual([]);
  });

  test("a mill that ends its command at a choice is held and finished by the next command", () => {
    const choice = { type: "choiceRequested", choice: {} } as unknown as GameEvent;
    const first = advanceMills([move("a", zone("deck", p1), zone("discard", p1)), choice], null);
    expect(first.reveals).toEqual([]);
    expect(first.open?.discarded.map((card) => card.instanceId)).toEqual(["a"]);
    const second = advanceMills([move("a", zone("discard", p1), zone("hand", p1)), resolved("luck")], first.open);
    expect(second.open).toBeNull();
    const [reveal] = second.reveals;
    expect(reveal!.sourceInstanceId).toBe("luck");
    expect(reveal!.toHand.map((card) => card.instanceId)).toEqual(["a"]);
  });

  test("a held reveal that the next command does not finish is shown without a source, not held for good", () => {
    const choice = { type: "choiceRequested", choice: {} } as unknown as GameEvent;
    const first = advanceMills([move("a", zone("deck", p1), zone("discard", p1)), choice], null);
    const second = advanceMills([], first.open);
    expect(second.open).toBeNull();
    expect(second.reveals.map((reveal) => reveal.sourceInstanceId)).toEqual([null]);
  });

  test("makes nothing for hand discards, an eliminated player's cards or a game's opening", () => {
    expect(millRevealsFrom([move("a", zone("hand", p1), zone("discard", p1))])).toEqual([]);
    const eliminated = {
      ...move("a", zone("deck", p1), zone("discard", p1)),
      why: { kind: "playerEliminated" },
    } as GameEvent;
    expect(millRevealsFrom([eliminated])).toEqual([]);
    const opening = { type: "gameCreated", playerIds: [p1], firstPlayerId: p1, seed: 1 } as GameEvent;
    expect(millRevealsFrom([opening, move("a", zone("deck", p1), zone("discard", p1))])).toEqual([]);
  });
});

/** A reveal of `d` cards, the first `h` of which went to hand (the hand run of a real reveal is a subset). */
const revealOf = (d: number, h: number): MillReveal => {
  const discarded = Array.from({ length: d }, (_, n) => ({ instanceId: id(`i${n}`), cardId: `c${n}` as CardId }));
  return { playerId: p1, sourceInstanceId: null, discarded, toHand: discarded.slice(0, h) };
};
const hiddenOf = (d: number, h: number, layout: MillStripLayout): number => millHiddenCount(revealOf(d, h), layout);

describe("millStripLayout", () => {
  const inside = (outer: Rect, inner: Rect): boolean =>
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height;

  test.each([
    [375, true, 2, 1],
    [375, true, 9, 4],
    [1280, false, 2, 1],
    [768, false, 6, 0],
    [860, true, 2, 1],
  ])("fits the panel and every card inside a %i wide screen (phone %s, %i + %i cards)", (width, phone, d, h) => {
    const area = { x: 0, y: 0, width, height: 700 };
    const layout = millStripLayout(area, 52, d, h, phone);
    expect(inside(area, layout.panel)).toBe(true);
    // Past the narrowest card the rest fold into the "+N more" tile; nothing is lost from the count.
    expect(hiddenOf(d, h, layout)).toBe(d - Math.max(layout.discarded.length, layout.toHand.length));
    if (hiddenOf(d, h, layout) === 0) expect(layout.toHand).toHaveLength(h);
    expect(layout.toHand).toHaveLength(h);
    for (const card of [...layout.discarded, ...layout.toHand]) expect(inside(layout.panel, card)).toBe(true);
    expect(layout.panel.y).toBe(52);
    expect(layout.toHandLabel === null).toBe(h === 0);
    if (phone) expect(layout.panel.height).toBeLessThanOrEqual(110);
  });

  test.each([
    [375, 667, true],
    [412, 924, true],
    [860, 360, true],
    [1280, 800, false],
  ])("25 milled and 2 to hand keep every rect in a %i x %i viewport", (width, height, phone) => {
    const area = { x: 0, y: 0, width, height };
    const layout = millStripLayout(area, 52, 25, 2, phone);
    const rects = [...layout.discarded, ...layout.toHand, ...(layout.more ? [layout.more] : [])];
    for (const rect of [layout.panel, layout.title, layout.discardedLabel, ...rects]) {
      expect(inside(area, rect)).toBe(true);
      expect(inside(layout.panel, rect)).toBe(true);
    }
    if (layout.toHandLabel) expect(inside(layout.panel, layout.toHandLabel)).toBe(true);
    // Both cards that went to hand stay shown; the long run folds into the tile that opens the rest.
    expect(layout.toHand).toHaveLength(2);
    expect(layout.more !== null).toBe(hiddenOf(25, 2, layout) > 0);
    expect(hiddenOf(25, 2, layout)).toBe(25 - layout.discarded.length);
    for (const a of rects)
      for (const b of rects) if (a !== b) expect(a.x + a.width <= b.x || b.x + b.width <= a.x).toBe(true);
    if (phone) expect(layout.panel.height).toBeLessThanOrEqual(110);
  });

  test("a hand run too long for the strip is capped inside the panel too", () => {
    const area = { x: 0, y: 0, width: 375, height: 667 };
    const layout = millStripLayout(area, 52, 40, 40, true);
    for (const rect of [...layout.discarded, ...layout.toHand, layout.more!])
      expect(inside(layout.panel, rect)).toBe(true);
  });

  test("SE: 7 discarded and all 7 to hand hide no card, but the capped discarded row keeps the tile", () => {
    const layout = millStripLayout({ x: 0, y: 0, width: 375, height: 667 }, 52, 7, 7, true);
    expect(layout.toHand).toHaveLength(7);
    expect(hiddenOf(7, 7, layout)).toBe(0);
    expect(layout.more).not.toBeNull();
    const rects = [...layout.discarded, ...layout.toHand];
    for (const rect of rects) expect(inside(layout.panel, rect)).toBe(true);
    for (const a of layout.discarded)
      for (const b of rects) if (a !== b) expect(a.x + a.width <= b.x || b.x + b.width <= a.x).toBe(true);
  });

  test.each([
    ["B..J then A (A's return is the one cut off)", [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]],
    ["reversed", [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]],
    ["mixed", [4, 0, 9, 2, 7, 1, 8, 3, 6, 5]],
  ])(
    "SE, 10 discarded and all returned (%s): every id is visible yet the capped hand row keeps the tile",
    (_name, order) => {
      const base = revealOf(10, 10);
      const reveal = { ...base, toHand: order.map((n) => base.discarded[n]!) };
      const layout = millStripLayout({ x: 0, y: 0, width: 375, height: 667 }, 52, 10, 10, true);
      expect(layout.toHand.length).toBeLessThan(10);
      expect(layout.more).not.toBeNull();
      const seen = new Set([
        ...reveal.discarded.slice(0, layout.discarded.length),
        ...reveal.toHand.slice(0, layout.toHand.length),
      ]);
      // Whatever is unseen is counted once; the overflow view still lists and tags all ten.
      expect(millHiddenCount(reveal, layout)).toBe(10 - seen.size);
      const view = millOverflowView(reveal, "To hand");
      expect(view.ids).toHaveLength(10);
      expect(Object.keys(view.tags)).toHaveLength(10);
    },
  );

  test("the 40 + 40 strip's N is the distinct cards shown in neither row", () => {
    const layout = millStripLayout({ x: 0, y: 0, width: 375, height: 667 }, 52, 40, 40, true);
    const cards = Array.from({ length: 40 }, (_, n) => ({
      instanceId: `i${n}` as InstanceId,
      cardId: `c${n}` as CardId,
    }));
    const reveal = { playerId: p1, sourceInstanceId: null, discarded: cards, toHand: cards };
    const shown = new Set([...cards.slice(0, layout.discarded.length), ...cards.slice(0, layout.toHand.length)]);
    const n = millHiddenCount(reveal, layout);
    expect(n).toBe(40 - shown.size);
    expect(n).toBeLessThanOrEqual(millOverflowEntries(reveal).length - shown.size);
  });
});

describe("millOverflowEntries", () => {
  const card = (n: number): { instanceId: InstanceId; cardId: CardId } => ({
    instanceId: `i${n}` as InstanceId,
    cardId: `c${n}` as CardId,
  });
  test("lists every discarded card once and marks every returned one", () => {
    const discarded = Array.from({ length: 40 }, (_, n) => card(n));
    const toHand = discarded.filter((_, n) => n % 2 === 0);
    const entries = millOverflowEntries({ playerId: "p1" as PlayerId, sourceInstanceId: null, discarded, toHand });
    expect(entries.map((entry) => entry.instanceId)).toEqual(discarded.map((c) => c.instanceId));
    expect(entries.filter((entry) => entry.toHand).map((entry) => entry.instanceId)).toEqual(
      toHand.map((c) => c.instanceId),
    );
    expect(entries.filter((entry) => !entry.toHand)).toHaveLength(20);
  });
  test("N for the even-returned case counts each hidden card once", () => {
    const discarded = Array.from({ length: 40 }, (_, n) => card(n));
    const toHand = discarded.filter((_, n) => n % 2 === 0);
    const reveal = { playerId: p1, sourceInstanceId: null, discarded, toHand };
    const layout = millStripLayout({ x: 0, y: 0, width: 375, height: 667 }, 52, 40, 20, true);
    const shown = new Set([...discarded.slice(0, layout.discarded.length), ...toHand.slice(0, layout.toHand.length)]);
    expect(millHiddenCount(reveal, layout)).toBe(40 - shown.size);
  });

  test("the overflow view carries every id and tags exactly the returned ones", () => {
    const reveal = revealOf(40, 40);
    const view = millOverflowView(reveal, "To hand");
    expect(view.ids).toEqual(reveal.discarded.map((c) => c.instanceId));
    expect(Object.keys(view.tags).sort()).toEqual([...view.ids].sort());
    const partial = millOverflowView(revealOf(6, 2), "To hand");
    expect(partial.tags).toEqual({ i0: "To hand", i1: "To hand" });
  });
});
