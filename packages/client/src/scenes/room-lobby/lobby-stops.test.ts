import { describe, expect, it } from "vitest";
import { firstSeatAction } from "./lobby-stops.js";

describe("firstSeatAction", () => {
  it("is the first seat's Take, after the seat count's buttons", () => {
    expect(
      firstSeatAction([
        "back",
        "setup",
        "seats:less",
        "seats:more",
        "seat:s1",
        "give:s1",
        "deck:s1",
        "seat:s2",
        "deck:s2",
      ]),
    ).toBe("seat:s1");
  });

  it("falls to the seat's next action when it has no Take, and to nothing with no seats", () => {
    expect(firstSeatAction(["seats:less", "seats:more", "give:s1", "deck:s1"])).toBe("give:s1");
    expect(firstSeatAction(["seats:less", "seats:more", "start"])).toBeNull();
  });
});
