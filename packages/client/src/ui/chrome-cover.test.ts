import { describe, expect, it } from "vitest";
import { chromeCovers, onChromeCoverChange, setChromeCover } from "./chrome-cover.js";

describe("what covers the chrome buttons", () => {
  it("keeps one popover's cover when another scene's popover goes", () => {
    const table = {};
    const sheet = {};
    const a = { x: 8, y: 8, width: 272, height: 391 };
    const b = { x: 40, y: 8, width: 200, height: 288 };
    setChromeCover(table, a);
    setChromeCover(sheet, b);
    setChromeCover(sheet, null);
    expect(chromeCovers()).toEqual([a]);
    setChromeCover(table, null);
    expect(chromeCovers()).toEqual([]);
  });

  it("says when a cover appears, moves or goes, and stays quiet while nothing changed", () => {
    const owner = {};
    let changes = 0;
    const stop = onChromeCoverChange(() => (changes += 1));
    setChromeCover(owner, null);
    expect(changes, "a popover that never showed covers nothing").toBe(0);
    setChromeCover(owner, { x: 8, y: 8, width: 100, height: 140 });
    setChromeCover(owner, { x: 8, y: 8, width: 100, height: 140 });
    expect(changes).toBe(1);
    setChromeCover(owner, { x: 9, y: 8, width: 100, height: 140 });
    expect(changes).toBe(2);
    setChromeCover(owner, null);
    expect(changes).toBe(3);
    stop();
  });
});
