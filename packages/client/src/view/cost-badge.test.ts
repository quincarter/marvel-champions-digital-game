import { describe, expect, it } from "vitest";
import type { AnyCard } from "@mc/content";
import { costBadgeOf } from "./cost-badge.js";

const card = (aspect: string | undefined): AnyCard =>
  ({ id: "x", name: "X", type: "event", aspect }) as unknown as AnyCard;

describe("costBadgeOf", () => {
  it("is the aspect's frame colour with a readable ink", () => {
    expect(costBadgeOf(card("aggression"))).toEqual({ color: "#c62828", ink: "#ffffff" });
    expect(costBadgeOf(card("justice"))?.ink).toBe("#14110d");
  });

  it("is none for a hero's own card or a card with no aspect", () => {
    expect(costBadgeOf(card("hero:01001a"))).toBeNull();
    expect(costBadgeOf(card(undefined))).toBeNull();
  });
});
