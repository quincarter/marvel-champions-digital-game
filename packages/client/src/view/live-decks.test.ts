import { expect, test } from "vitest";
import { communityDeckIdOf } from "./community-deck-id.js";
import { liveDecksOf } from "./live-decks.js";
import { testedCatalog } from "./seatable-decks.js";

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

test("a tested community deck is live though nothing stores it (#1827)", () => {
  const id = communityDeckIdOf(testedCatalog()[0]!.marvelcdbId);
  expect(liveDecksOf([], [])(`custom:${id}`)).toBe(true);
});
