import { describe, expect, it } from "vitest";
import { campaignSeatsHeldHere } from "./campaign-seat-mine.js";

const seat = (id: string, mine: boolean) => ({ id, mine }) as never;

describe("the campaign seats this device plays", () => {
  it("is every seat with no room open (an offline run)", () => {
    const held = campaignSeatsHeldHere({ seats: [] });
    expect([held(1), held(2)]).toEqual([true, true]);
  });

  it("is the room seats this device holds, so a guest's seat is not the host's", () => {
    const held = campaignSeatsHeldHere({ seats: [seat("h1", true), seat("h2", false)] });
    expect([held(1), held(2), held(3)]).toEqual([true, false, false]);
  });
});
