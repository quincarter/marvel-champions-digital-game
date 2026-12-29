import { describe } from "vitest";
import { sweepOwnTiles } from "../own-tiles-sweep.test-support.js";

describe("a hero's form cards and second decks on a small table", () => {
  sweepOwnTiles("playmat", {
    "412x924, a group open": 1,
  });
});
