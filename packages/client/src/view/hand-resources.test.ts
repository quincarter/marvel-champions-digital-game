import { describe, expect, it } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { doublingOf, handCardTiles, handResourceTiles } from "./hand-resources.js";

const doubling = (id: string, made = 1) => {
  const card = POOL_CARDS.find((candidate) => candidate.id === id);
  if (!card) throw new Error(`no card ${id}`);
  return doublingOf(card, made, POOL_DEPS);
};

describe("what a hand card's resources can double for", () => {
  it("is the aspect its own text names", () => {
    const named = Object.fromEntries(
      POOL_CARDS.filter((card) => /^The Power (of|in) /.test(card.name)).map((card) => [
        card.name,
        doublingOf(card, 1, POOL_DEPS),
      ]),
    );
    expect(named).toMatchObject({
      "The Power of Aggression": "aggression",
      "The Power of Justice": "justice",
      "The Power of Leadership": "leadership",
      "The Power of Protection": "protection",
      "The Power in All of Us": "basic",
      // For a trait, which has no colour of its own.
      "The Power of Flight": "other",
      "The Power of the Mind": "other",
    });
  });

  it("is 'Pool for Self Confidence, until it doubles by itself", () => {
    expect(doubling("44025", 1)).toBe("pool");
    expect(doubling("44025", 2)).toBeNull();
    expect(doubling("44025", 3)).toBeNull();
  });

  it("is nothing for a plain card, a double resource, or a card that doubles what is spent on it", () => {
    // Uppercut, Energy, Lightspeed Flight.
    expect(["01053", "01088", "28004"].map((id) => doubling(id))).toEqual([null, null, null]);
  });
});

describe("the tiles down a hand card", () => {
  const room = { x: 10, y: 40, width: 100, height: 120 };

  it("stacks one for each resource, and grows only sideways for a doubling", () => {
    const two = handResourceTiles(["energy", "energy"], false, 140, room, 40, [])!;
    expect(two.tiles.map((tile) => tile.count)).toEqual([1, 1]);
    expect(two.tiles[1]!.at.y).toBeGreaterThan(two.tiles[0]!.at.y);
    expect(two.doubling).toBeNull();
    const one = handResourceTiles(["wild"], true, 140, room, 40, [])!;
    expect(one.doubling!.x).toBeGreaterThan(one.tiles[0]!.at.x);
  });

  it("moves beside or below a tag, and never over it", () => {
    const beside = handResourceTiles(["mental"], false, 80, room, 40, [{ x: 10, y: 40, width: 18, height: 120 }])!;
    expect(beside.tiles[0]!.at.x).toBeGreaterThanOrEqual(28);
    const below = handResourceTiles(["mental"], false, 80, room, 40, [{ x: 10, y: 40, width: 100, height: 30 }])!;
    expect(below.tiles[0]!.at.y).toBeGreaterThanOrEqual(70);
  });

  it("starts under the printed cost, and goes above a tag that leaves no room there", () => {
    const from = (taken: { x: number; y: number; width: number; height: number }[]) =>
      handResourceTiles(["mental"], false, 80, room, 70, taken)!.tiles[0]!.at.y;
    expect(from([])).toBe(70);
    expect(from([{ x: 10, y: 60, width: 100, height: 100 }])).toBe(40);
  });

  it("counts on one tile what has no room for a tile each, and draws none where not even that fits", () => {
    const low = { ...room, width: 36, height: 20 };
    const row = handResourceTiles(["wild", "wild"], false, 80, low, 40, [])!.tiles;
    expect([row.length, row[0]!.at.y === row[1]!.at.y]).toEqual([2, true]);
    expect(
      handResourceTiles(["wild", "wild", "wild"], false, 80, low, 40, [])!.tiles.map((tile) => tile.count),
    ).toEqual([3]);
    expect(handResourceTiles(["wild"], false, 80, { ...room, height: 10 }, 40, [])).toBeNull();
    expect(handResourceTiles([], false, 80, room, 40, [])).toBeNull();
  });

  it("gives up what it could double to, never what it makes, where the two do not fit", () => {
    const narrow = handResourceTiles(["wild"], true, 80, { ...room, width: 20 }, 40, [])!;
    expect([narrow.tiles.length, narrow.doubling]).toEqual([1, null]);
    const strip = { ...room, width: 36 };
    expect(handResourceTiles(["wild"], true, 80, strip, 40, [])!.doubling).not.toBeNull();
    const tagged = handResourceTiles(["wild"], true, 80, strip, 40, [{ x: 10, y: 40, width: 18, height: 120 }])!;
    expect([tagged.tiles.length, tagged.doubling]).toEqual([1, null]);
  });
});

describe("where the tiles go on a hand card", () => {
  const face = { x: 0, y: 0, width: 50, height: 70 };
  const shown = { ...face, width: 48 };
  const sideways = { x: 0, y: 25, width: 27, height: 45 };
  const at = (costs: boolean, strip: typeof face, taken: (typeof face)[]) =>
    handCardTiles(["energy"], false, costs, face, strip, taken)?.tiles[0]!.at;

  it("is under the cost while anything fits there, beside a sideways tag too", () => {
    expect(at(true, shown, [])!.y).toBeGreaterThanOrEqual(20);
    expect(at(true, shown, [sideways])).toMatchObject({ x: 28, y: 20 });
  });

  it("is beside the cost where a sideways tag leaves no room under it", () => {
    const tile = at(true, { ...face, width: 34 }, [sideways])!;
    expect(tile.x).toBeGreaterThanOrEqual(10);
    expect(tile.y + tile.height).toBeLessThanOrEqual(sideways.y);
  });

  it("is never over a changed price, even where that leaves no place at all", () => {
    const price = { x: 0, y: 0, width: 30, height: 18 };
    expect(at(true, { ...face, width: 34 }, [sideways, price])).toBeUndefined();
  });

  it("has the top free on a card that prints no cost", () => {
    expect(at(false, { ...face, width: 34 }, [sideways])).toMatchObject({ x: 0, y: 2 });
  });
});
