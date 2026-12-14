import type { GameState, InstanceId, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { handOwnerOf, liveHandOf } from "./siblings.js";

const id = (s: string) => s as InstanceId;
const game = (hands: Record<string, string[]>): GameState =>
  ({
    players: Object.entries(hands).map(([playerId, hand]) => ({ playerId: playerId as PlayerId, hand: hand.map(id) })),
  }) as unknown as GameState;

describe("handOwnerOf (#1498)", () => {
  test("names the player whose hand the list is, in any order", () => {
    expect(handOwnerOf(game({ p1: ["a", "b", "c"], p2: ["d"] }), [id("c"), id("a"), id("b")])).toBe("p1");
  });

  test("a pile, tucked cards or part of a hand is no one's hand", () => {
    const g = game({ p1: ["a", "b", "c"] });
    expect(handOwnerOf(g, [id("a"), id("b")])).toBeNull();
    expect(handOwnerOf(g, [id("x"), id("y"), id("z")])).toBeNull();
    expect(handOwnerOf(g, [])).toBeNull();
    expect(handOwnerOf(null, [id("a")])).toBeNull();
  });
});

describe("liveHandOf (#1498)", () => {
  test("follows the hand as it changes after the card view opened", () => {
    const opened = game({ p1: ["a", "b", "c"] });
    const owner = handOwnerOf(opened, opened.players[0]!.hand)!;
    expect(liveHandOf(game({ p1: ["a", "c", "e", "f"] }), owner)).toEqual(["a", "c", "e", "f"]);
    expect(liveHandOf(game({}), owner)).toEqual([]);
  });
});
