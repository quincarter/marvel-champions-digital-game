import type { CardId } from "@mc/content";
import type { InstanceId, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import type { Removal } from "./table-changes.js";
import { TableMoments } from "./table-moments.js";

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
    expect(moments.handOvers(0, 1000, true).map((entry) => entry.handOver.to)).toEqual(["c"]);
  });

  test("one covered part way through starts again, and one seen to its end is gone", () => {
    const moments = new TableMoments();
    moments.addHandOver(move("b"));
    const [entry] = moments.handOvers(0, 1000, true);
    entry!.startedAt = 0;
    expect(moments.handOvers(900, 1000, false)[0]!.startedAt).toBeNull();
    expect(moments.handOvers(5000, 1000, true)).toHaveLength(1);
    entry!.startedAt = 5000;
    expect(moments.handOvers(6000, 1000, true)).toEqual([]);
  });
});

describe("cards removed from the game (issue #1655)", () => {
  test("a strip not shown yet takes in later cards; one on screen does not", () => {
    const moments = new TableMoments();
    moments.addRemovals("removedFromGame", [removal("one")]);
    moments.addRemovals("removedFromGame", [removal("two")]);
    const strip = moments.removal(0, 5000, true)!;
    expect(strip.cards.map((card) => card.instanceId)).toEqual(["one", "two"]);
    strip.shownAt = 0;
    moments.addRemovals("removedFromGame", [removal("three")]);
    expect(moments.removal(100, 5000, true)).toBe(strip);
    expect(moments.removal(5000, 5000, true)!.cards.map((card) => card.instanceId)).toEqual(["three"]);
  });

  test("a dismissed strip does not come back once the table is uncovered", () => {
    const moments = new TableMoments();
    moments.addRemovals("removedFromGame", [removal("one")]);
    moments.dismiss(moments.removal(0, 5000, true)!);
    expect(moments.removal(100, 5000, false)).toBeNull();
    expect(moments.removal(200, 5000, true)).toBeNull();
  });
});
