import { describe } from "vitest";
import { sweepOwnTiles } from "../own-tiles-sweep.test-support.js";

describe("a hero's form cards and second decks on a small table", () => {
  // The lowest leave all of a hero's cards one row of 30 px.
  sweepOwnTiles("face-off", {
    "568x320": { press: 30, allies: 1 },
    "600x440": { press: 28, allies: 1 },
    "667x375": { allies: 2 },
  });
});
