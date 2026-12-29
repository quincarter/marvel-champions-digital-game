import { describe, expect, it } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { STAT_ICON_FRAMES } from "../art/stat-icons/frames.js";
import { handCardTiles, handResourceTiles, multiplyingOf } from "./hand-resources.js";

const cardNamed = (id: string) => {
  const card = POOL_CARDS.find((candidate) => candidate.id === id);
  if (!card) throw new Error(`no card ${id}`);
  return card;
};

describe("what multiplies a hand card's resources", () => {
  it("is the aspect or trait its own text names", () => {
    const named = Object.fromEntries(
      POOL_CARDS.filter((card) => /^The Power (of|in) /.test(card.name)).map((card) => [
        card.name,
        multiplyingOf(card, ["wild"], POOL_DEPS)?.mark,
      ]),
    );
    expect(named).toMatchObject({
      "The Power of Aggression": "aggression-x2",
      "The Power of Justice": "justice-x2",
      "The Power of Leadership": "leadership-x2",
      "The Power of Protection": "protection-x2",
      "The Power in All of Us": "basic-x2",
      "The Power of Flight": "aerial-x2",
      "The Power of the Mind": "psionic-x2",
    });
    for (const mark of Object.values(named)) expect(Object.keys(STAT_ICON_FRAMES)).toContain(`double/${mark}`);
  });

  it("is what Self Confidence makes right now, over the one resource it prints", () => {
    const made = (count: number) =>
      multiplyingOf(
        cardNamed("44025"),
        Array.from({ length: count }, () => "physical" as const),
        POOL_DEPS,
      );
    expect([made(1), made(2), made(3)]).toEqual([
      null,
      { mark: "pool-x2", over: ["physical"] },
      { mark: "pool-x3", over: ["physical"] },
    ]);
  });

  it("is nothing for a plain card, a double resource, a card that adds some, or one that doubles what is spent on it", () => {
    // Uppercut, Energy, Montage with one acceleration token, Lightspeed Flight.
    const marks = ["01053", "01088", "44007", "28004"].map((id) =>
      multiplyingOf(cardNamed(id), ["wild", "wild"], POOL_DEPS),
    );
    expect(marks).toEqual([null, null, null, null]);
  });
});

describe("the tiles down a hand card", () => {
  const room = { x: 10, y: 40, width: 100, height: 120 };

  it("stacks one for each resource, with what multiplies them right under and no wider", () => {
    const two = handResourceTiles(["energy", "energy"], null, 140, room, 40, [])!;
    expect(two.tiles.map((tile) => tile.count)).toEqual([1, 1]);
    expect(two.tiles[1]!.at.y).toBeGreaterThan(two.tiles[0]!.at.y);
    expect(two.multiplier).toBeNull();
    const one = handResourceTiles(["wild"], ["wild"], 140, room, 40, [])!;
    expect(one.multiplier).toMatchObject({ x: one.tiles[0]!.at.x, width: one.tiles[0]!.at.width });
    expect(one.multiplier!.y).toBeGreaterThan(one.tiles[0]!.at.y);
  });

  it("moves beside or below a tag, and never over it", () => {
    const beside = handResourceTiles(["mental"], null, 80, room, 40, [{ x: 10, y: 40, width: 18, height: 120 }])!;
    expect(beside.tiles[0]!.at.x).toBeGreaterThanOrEqual(28);
    const below = handResourceTiles(["mental"], null, 80, room, 40, [{ x: 10, y: 40, width: 100, height: 30 }])!;
    expect(below.tiles[0]!.at.y).toBeGreaterThanOrEqual(70);
  });

  it("starts under the printed cost, and goes above a tag that leaves no room there", () => {
    const from = (taken: { x: number; y: number; width: number; height: number }[]) =>
      handResourceTiles(["mental"], null, 80, room, 70, taken)!.tiles[0]!.at.y;
    expect(from([])).toBe(70);
    expect(from([{ x: 10, y: 60, width: 100, height: 100 }])).toBe(40);
  });

  it("counts on one tile what has no room for a tile each, and draws none where not even that fits", () => {
    const low = { ...room, width: 36, height: 20 };
    const row = handResourceTiles(["wild", "wild"], null, 80, low, 40, [])!.tiles;
    expect([row.length, row[0]!.at.y === row[1]!.at.y]).toEqual([2, true]);
    expect(handResourceTiles(["wild", "wild", "wild"], null, 80, low, 40, [])!.tiles.map((tile) => tile.count)).toEqual(
      [3],
    );
    expect(handResourceTiles(["wild"], null, 80, { ...room, height: 10 }, 40, [])).toBeNull();
    expect(handResourceTiles([], null, 80, room, 40, [])).toBeNull();
  });

  it("gives up the multiplier, never what the card makes, where the two do not fit", () => {
    const low = { ...room, height: 20 };
    const promised = handResourceTiles(["wild"], ["wild"], 80, low, 40, [])!;
    expect([promised.tiles.length, promised.multiplier]).toEqual([1, null]);
    // Three made of the one printed: all three are told again without the x3.
    const made = handResourceTiles(["mental", "mental", "mental"], ["mental"], 80, low, 40, [])!;
    expect([made.tiles.length, made.multiplier]).toEqual([3, null]);
    const strip = { ...room, width: 16 };
    expect(handResourceTiles(["wild"], ["wild"], 80, strip, 40, [])!.multiplier).not.toBeNull();
  });
});

describe("where the tiles go on a hand card", () => {
  const face = { x: 0, y: 0, width: 50, height: 70 };
  const shown = { ...face, width: 48 };
  const sideways = { x: 0, y: 25, width: 27, height: 45 };
  const at = (costs: boolean, strip: typeof face, taken: (typeof face)[]) =>
    handCardTiles(["energy"], null, { costs, ally: false }, face, strip, taken)?.tiles[0]!.at;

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

  it("leaves an ally's THW and ATK in sight: beside them, under them in a fan, over them only as a last resort", () => {
    const ally = (strip: typeof face) =>
      handCardTiles(["energy"], null, { costs: true, ally: true }, face, strip, [])!.tiles[0]!.at;
    expect(ally(shown)).toMatchObject({ x: 10, y: 20 });
    // The next card of the fan lies over all but the left edge.
    expect(ally({ ...face, width: 14 })).toMatchObject({ x: 0, y: 39.5 });
    expect(ally({ ...face, width: 14, height: 38 })).toMatchObject({ x: 0, y: 20 });
  });

  it("has the top free on a card that prints no cost", () => {
    expect(at(false, { ...face, width: 34 }, [sideways])).toMatchObject({ x: 0, y: 2 });
  });
});
