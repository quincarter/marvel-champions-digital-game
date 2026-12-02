import { describe, expect, test } from "vitest";
import type { CardId } from "@mc/content";
import type { GameEvent, InstanceId, PlayerId, ZoneId } from "@mc/engine";
import type { Rect } from "./layout.js";
import { advanceMills, millRevealsFrom, millStripLayout, millSummary } from "./mill-reveal.js";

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
    expect(layout.discarded).toHaveLength(d);
    expect(layout.toHand).toHaveLength(h);
    for (const card of [...layout.discarded, ...layout.toHand]) expect(inside(layout.panel, card)).toBe(true);
    expect(layout.panel.y).toBe(52);
    expect(layout.toHandLabel === null).toBe(h === 0);
    if (phone) expect(layout.panel.height).toBeLessThanOrEqual(110);
  });
});
