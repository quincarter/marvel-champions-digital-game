import { describe, expect, test } from "vitest";
import { abilityId, type AbilityId } from "@mc/content";
import type { EngineDeps } from "@mc/engine";
import { abilityLimitNote, abilityLineWithLimit } from "./ability-limit-note.js";

const depsOf = (limits: Record<string, unknown>): EngineDeps =>
  ({
    abilities: Object.fromEntries(Object.entries(limits).map(([id, limit]) => [id, { limit }])),
  }) as unknown as EngineDeps;

const deps = depsOf({
  round: { count: 1, period: "round" },
  twice: { count: 2, period: "turn" },
  event: { count: 1, period: "round", per: "triggeringEvent" },
  phase: { count: 1, period: "phase" },
  thrice: { count: 3, period: "round" },
  player: { count: 1, period: "round", per: "player" },
  eventPlayer: { count: 1, period: "round", per: "eventPlayer" },
  aspect: { count: 1, period: "round", per: "aspectOfEventCard" },
  card: { count: 1, period: "round", per: "paidCard" },
  none: undefined,
});
const id = (name: string): AbilityId => abilityId(name);

describe("abilityLimitNote", () => {
  test("words the limit's count and period", () => {
    expect(abilityLimitNote(deps, id("round"))).toBe("once per round");
    expect(abilityLimitNote(deps, id("twice"))).toBe("twice per turn");
  });
  test("words a phase limit and a count of three or more", () => {
    expect(abilityLimitNote(deps, id("phase"))).toBe("once per phase");
    expect(abilityLimitNote(deps, id("thrice"))).toBe("3 times per round");
  });
  test("keeps the per qualifier", () => {
    expect(abilityLimitNote(deps, id("player"))).toBe("once per round per player");
    expect(abilityLimitNote(deps, id("eventPlayer"))).toBe("once per round per player");
    expect(abilityLimitNote(deps, id("aspect"))).toBe("once per round for each aspect");
  });
  test("says nothing for no limit, a per-event limit or an unknown ability", () => {
    expect(abilityLimitNote(deps, id("none"))).toBeNull();
    expect(abilityLimitNote(deps, id("event"))).toBeNull();
    expect(abilityLimitNote(deps, id("card"))).toBeNull();
    expect(abilityLimitNote(deps, id("missing"))).toBeNull();
  });
});

describe("abilityLineWithLimit", () => {
  test("appends the limit to a single ready ability", () => {
    expect(abilityLineWithLimit("▶ spend [energy]", deps, [id("round")])).toBe("▶ spend [energy] · once per round");
  });
  test("leaves a multi-ability line, a limitless one and no line alone", () => {
    expect(abilityLineWithLimit("▶ 2 abilities", deps, [id("round"), id("twice")])).toBe("▶ 2 abilities");
    expect(abilityLineWithLimit("▶ use", deps, [id("none")])).toBe("▶ use");
    expect(abilityLineWithLimit(null, deps, [id("round")])).toBeNull();
  });
});
