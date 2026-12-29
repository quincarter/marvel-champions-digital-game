import type { CardId } from "@mc/content";
import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import type { Removal } from "./table-changes.js";
import { holderRect, TableMoments } from "./table-moments.js";

const id = (name: string): InstanceId => name as InstanceId;
const removal = (name: string): Removal => ({
  instanceId: id(name),
  cardId: name as unknown as CardId,
  playerId: "p1" as PlayerId,
  zone: "removedFromGame",
});
const move = (to: string) => ({
  instanceId: id("stone"),
  cardId: "16149" as unknown as CardId,
  from: id("a"),
  to: id(to),
});

describe("cards changing holder (issue #1655)", () => {
  test("only the newest move of a card is shown", () => {
    const moments = new TableMoments();
    moments.addHandOver(move("b"));
    moments.addHandOver(move("c"));
    expect(moments.handOver(0, 1000, true)!.handOver.to).toBe("c");
  });

  test("one covered part way through starts again, and one seen to its end is gone", () => {
    const moments = new TableMoments();
    moments.addHandOver(move("b"));
    const entry = moments.handOver(0, 1000, true);
    entry!.startedAt = 0;
    expect(moments.handOver(900, 1000, false)!.startedAt).toBeNull();
    expect(moments.handOver(5000, 1000, true)).toBe(entry);
    entry!.startedAt = 5000;
    expect(moments.handOver(6000, 1000, true)).toBeNull();
  });

  test("two cards passing between the same holders are shown one after the other", () => {
    const moments = new TableMoments();
    moments.addHandOver(move("b"));
    moments.addHandOver({ ...move("b"), instanceId: id("other") });
    const first = moments.handOver(0, 1000, true)!;
    expect(first.handOver.instanceId).toBe("stone");
    first.startedAt = 0;
    expect(moments.handOver(500, 1000, true)).toBe(first);
    expect(moments.handOver(1000, 1000, true)!.handOver.instanceId).toBe("other");
  });
});

describe("cards removed from the game (issue #1655)", () => {
  test("a strip takes in later cards, on screen too, and starts its time over; one put away does not", () => {
    const moments = new TableMoments();
    moments.addRemovals("removedFromGame", [removal("one")]);
    moments.addRemovals("removedFromGame", [removal("two")]);
    const strip = moments.removal(0, 5000, true)!;
    expect(strip.cards.map((card) => card.instanceId)).toEqual(["one", "two"]);
    strip.shownAt = 0;
    moments.addRemovals("removedFromGame", [removal("three")]);
    expect(moments.removal(100, 5000, true)).toBe(strip);
    expect(strip.cards.map((card) => card.instanceId)).toEqual(["one", "two", "three"]);
    // Only the third is new on screen, and it gets the strip's whole time.
    expect(strip).toMatchObject({ seen: 2, shownAt: null });
    moments.dismiss(strip);
    moments.addRemovals("removedFromGame", [removal("four")]);
    expect(moments.removal(200, 5000, true)!.cards.map((card) => card.instanceId)).toEqual(["four"]);
  });

  test("a dismissed strip does not come back once the table is uncovered", () => {
    const moments = new TableMoments();
    moments.addRemovals("removedFromGame", [removal("one")]);
    moments.dismiss(moments.removal(0, 5000, true)!);
    expect(moments.removal(100, 5000, false)).toBeNull();
    expect(moments.removal(200, 5000, true)).toBeNull();
  });
});

describe("where a holder is, when it has no place of its own on screen (issue #1655)", () => {
  const zone = (x: number) => ({ x, y: 0, width: 10, height: 10 });
  const zones = { me: zone(1), playArea: zone(2), team: zone(3), threat: zone(4), enemies: zone(5), villain: null };
  const player = (name: string) => ({
    playerId: name,
    identity: { instanceId: `${name}-hero` },
    playArea: [`${name}-ally`],
  });
  const game = {
    players: [player("p1"), player("p2")],
    instances: {
      scheme: { cardId: "s" },
      minion: { cardId: "m" },
      boss: { cardId: "v" },
      gone: { cardId: "a", ownerId: "p1" },
    },
    villainArea: ["scheme", "boss"],
    cardPool: { s: { type: "side_scheme" }, m: { type: "minion" }, v: { type: "villain" }, a: { type: "ally" } },
  } as unknown as GameState;
  const nothing = { hitRects: new Map(), focusRects: new Map() };
  const at = (name: string, seat = "p1") => holderRect(game, id(name), nothing, zones, seat as PlayerId);

  test("an ally scrolled out of view is in the play area, not on the hero", () => {
    expect(at("p1-ally")).toBe(zones.playArea);
    expect(at("p1-hero")).toBe(zones.me);
  });

  test("while a teammate's side is drawn, my cards are on the team's rail", () => {
    expect(at("p1-ally", "p2")).toBe(zones.team);
    expect(at("p2-hero", "p2")).toBe(zones.me);
  });

  test("an ally that has left play was on its owner's side, not the villain's", () => {
    expect(at("gone")).toBe(zones.playArea);
    expect(at("gone", "p2")).toBe(zones.team);
  });

  test("a scheme is with the schemes, and an enemy with the enemies", () => {
    expect(at("scheme")).toBe(zones.threat);
    expect(at("minion")).toBe(zones.enemies);
  });

  test("the villain is in its own spot on a table that has one, and among the enemies on one that does not", () => {
    expect(at("boss")).toBe(zones.enemies);
    const apart = { ...zones, villain: zone(6) };
    expect(holderRect(game, id("boss"), nothing, apart, "p1" as PlayerId)).toBe(apart.villain);
  });
});
