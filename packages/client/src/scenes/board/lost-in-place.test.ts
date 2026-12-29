import { describe, expect, it } from "vitest";
import { lostInPlace, type EndedTable } from "./lost-in-place.js";

const table = (result: string | null, over: Partial<EndedTable> = {}): EndedTable => ({
  game: { outcome: result === null ? null : { result } } as unknown as EndedTable["game"],
  config: { campaign: { campaignId: "gmw", nodeId: "n" } } as unknown as EndedTable["config"],
  looseCards: true,
  inRoom: false,
  ...over,
});

describe("lostInPlace", () => {
  it("is a lost or conceded campaign issue on a new table", () => {
    expect(lostInPlace(table("loss"))).toBe(true);
    expect(lostInPlace(table("conceded"))).toBe(true);
  });

  it.each([
    ["a won issue", table("win")],
    ["a game still going", table(null)],
    ["the Classic table", table("loss", { looseCards: false })],
    ["an online room", table("loss", { inRoom: true })],
    ["a one-off game", table("loss", { config: {} as EndedTable["config"] })],
  ])("leaves %s to Game over", (_name, ended) => {
    expect(lostInPlace(ended)).toBe(false);
  });
});
