import { describe } from "vitest";
import { sweepOwnTiles } from "../own-tiles-sweep.test-support.js";

describe("a hero's form cards and second decks on a small table", () => {
  sweepOwnTiles("face-off", {
    "375x667, a group open": 2,
    "412x924, a group open": 1,
    "667x375, at rest": 1,
    "667x375, a group open": 1,
    "860x360, at rest": 1,
    "860x360, a group open": 1,
    "1024x560, a group open": 1,
    "1280x540, a group open": 1,
  });
});
