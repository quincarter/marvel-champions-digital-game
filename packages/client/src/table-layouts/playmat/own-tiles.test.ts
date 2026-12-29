import { describe } from "vitest";
import { sweepOwnTiles } from "../own-tiles-sweep.test-support.js";

describe("a hero's form cards and second decks on a small table", () => {
  // The smallest leave a hero of three or four 70 px beside his card for his allies and three tiles.
  sweepOwnTiles("playmat", {
    "568x320": { press: 25, allies: 1 },
    "600x440": { press: 29, allies: 1 },
    "667x375": { allies: 2 },
  });
});
