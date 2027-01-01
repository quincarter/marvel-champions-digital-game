import { expect, test } from "vitest";
import { liveDecksOf } from "./live-decks.js";

test("a saved deck and a precon on offer are live; a removed one of either is not (#1827)", () => {
  const isLive = liveDecksOf([{ id: "d1" }], ["core-a"]);
  expect(["custom:d1", "starter:core-a", "starter:pack-gone", "custom:gone", "loose:a:"].map(isLive)).toEqual([
    true,
    true,
    false,
    false,
    false,
  ]);
});
