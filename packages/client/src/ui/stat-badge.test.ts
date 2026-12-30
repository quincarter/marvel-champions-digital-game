import type Phaser from "phaser";
import { describe, expect, test, vi } from "vitest";
import { McStatBadge, type McStatBadgeOptions } from "./widgets.js";

vi.mock("phaser", () => {
  class Vector2 {
    constructor(
      readonly x: number,
      readonly y: number,
    ) {}
  }
  return { default: { Math: { Vector2 }, Scene: class {}, Scenes: { Events: {} } }, Scene: class {} };
});
vi.mock("./rex.js", () => ({}));

/** A Phaser object as far as a badge uses one: what it was told, and the rectangles it filled since its last clear. */
class Drawn {
  name = "";
  text = "";
  x = 0;
  y = 0;
  width = 10;
  height = 10;
  visible = true;
  readonly style = { fontSize: "8px" };
  destroyed = false;
  rects: number[][] = [];
  list: Drawn[] = [];
  constructor(readonly scene: unknown) {}
  setText(text: string): this {
    this.text = text;
    this.width = text.length * 8;
    return this;
  }
  setName(name: string): this {
    this.name = name;
    return this;
  }
  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
  setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }
  clear(): this {
    this.rects = [];
    return this;
  }
  fillRect(...rect: number[]): this {
    this.rects.push(rect);
    return this;
  }
  /** A picture's size on the sheet; the badge scales it. */
  setFrame(): this {
    return this;
  }
  addAt(objects: Drawn[], index: number): this {
    this.list.splice(index, 0, ...objects);
    return this;
  }
  add(objects: Drawn[]): this {
    this.list.push(...objects);
    return this;
  }
  destroy(): void {
    this.destroyed = true;
  }
  #same = (): this => this;
  setOrigin = this.#same;
  setFontSize = this.#same;
  setColor = this.#same;
  setStroke = this.#same;
  setScale = this.#same;
  setAlpha = this.#same;
  fillStyle = this.#same;
  lineStyle = this.#same;
  strokeRect = this.#same;
  fillRoundedRect = this.#same;
  strokeRoundedRect = this.#same;
  fillPoints = this.#same;
  strokePoints = this.#same;
}

function badgeOf(options: Partial<McStatBadgeOptions>): { badge: McStatBadge; parts: () => Drawn[] } {
  const scene = {
    add: {
      graphics: () => new Drawn(scene),
      text: () => new Drawn(scene),
      image: () => new Drawn(scene),
      container: (_x: number, _y: number, list: Drawn[]) => new Drawn(scene).add(list),
    },
  };
  const badge = new McStatBadge(scene as unknown as Phaser.Scene, {
    cx: 50,
    cy: 60,
    size: 40,
    stat: "atk",
    value: "2",
    ...options,
  });
  const container = badge.container as unknown as Drawn;
  return { badge, parts: () => container.list.filter((part) => !part.destroyed) };
}

const plates = (parts: readonly Drawn[]): Drawn[] => parts.filter((part) => part.name.startsWith("combat-"));

describe("McStatBadge's consequential damage plate", () => {
  test("is part of the badge, under the name the board is read by", () => {
    for (const [stat, name] of [
      ["atk", "combat-consequential-ATK"],
      ["thw", "combat-consequential-THW"],
    ] as const) {
      const { parts } = badgeOf({ stat, bonus: 1, consequential: 1 });
      expect(plates(parts()).map(({ name: at, text }) => [at, text])).toEqual([[name, "1"]]);
      // The "+1" is still there, and the plate's number is not on it.
      const bonus = parts().find((part) => part.text === "+1")!;
      expect(bonus.visible).toBe(true);
      expect(plates(parts())[0]!.y).toBeGreaterThan(bonus.y);
    }
  });

  test("is a free plate for 0, none for null, and follows an update", () => {
    const { badge, parts } = badgeOf({ consequential: 0 });
    expect(plates(parts()).map(({ name, text }) => [name, text])).toEqual([["combat-free-ATK", "0"]]);
    badge.update({ consequential: 2 });
    expect(plates(parts()).map((part) => part.text)).toEqual(["2"]);
    badge.update({ consequential: 1 });
    expect(plates(parts()).map((part) => part.text)).toEqual(["1"]);
    badge.update({ consequential: 0 });
    expect(plates(parts()).map((part) => part.name)).toEqual(["combat-free-ATK"]);
    badge.update({ consequential: null });
    expect(plates(parts())).toEqual([]);
  });

  test("a badge told nothing about consequential damage (a hero's, an enemy's) has no plate", () => {
    expect(plates(badgeOf({}).parts())).toEqual([]);
  });
});

describe("McStatBadge drawn from the icon sheet", () => {
  const pictures = (parts: readonly Drawn[]): string[] =>
    parts.filter((part) => part.visible && part.name.startsWith("icon:")).map((part) => part.name.slice(5));
  const texts = (parts: readonly Drawn[]): string[] =>
    parts.filter((part) => part.visible && part.text !== "").map((part) => part.text);

  test("says its number once, as a picture, and an enemy's SCH stands in a burst of its own", () => {
    const { parts } = badgeOf({ pictured: true, stat: "sch", value: "2" });
    expect(pictures(parts())).toEqual(["burst/SCH", "number/2"]);
    expect(texts(parts())).toEqual(["SCH"]);
  });

  test("writes a number there is no picture of, and goes back to the picture after", () => {
    const { badge, parts } = badgeOf({ pictured: true, value: "16" });
    expect(pictures(parts())).toEqual(["burst/ATK"]);
    expect(texts(parts())).toEqual(["16", "ATK"]);
    badge.update({ value: "15" });
    expect(pictures(parts())).toEqual(["burst/ATK", "number/15"]);
    expect(texts(parts())).toEqual(["ATK"]);
  });

  test("a printed star is in the number's picture, or goes with the bonus chip", () => {
    const { badge, parts } = badgeOf({ pictured: true, star: true });
    expect(pictures(parts())).toEqual(["burst/ATK", "number-star/2"]);
    badge.update({ bonus: 1 });
    expect(pictures(parts())).toEqual(["burst/ATK", "number/2"]);
    expect(texts(parts())).toEqual(["ATK", "+1"]);
  });
});
