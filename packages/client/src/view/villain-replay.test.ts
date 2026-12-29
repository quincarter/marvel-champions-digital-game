import { describe, expect, it } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import type { GameEvent, GameState, PlayerId } from "@mc/engine";
import {
  decisionReached,
  decisionTitleOf,
  eventsBeforePhase,
  outcomeEndsReplay,
  outcomeReleasable,
  seatHeadingName,
  tableHoldOf,
  totalBeats,
  withDeclaredDefender,
} from "./villain-replay.js";
import { emptyWalkthrough, type Walkthrough, type WalkthroughBeat } from "./villain-walkthrough.js";

const beat = (id: string): WalkthroughBeat => ({ id, text: id, pause: null, activation: null });

/** A walkthrough with `counts[i]` beats in step i. */
function walkthroughOf(counts: readonly number[], round = 1): Walkthrough {
  const base = emptyWalkthrough(round);
  return {
    ...base,
    steps: base.steps.map((step, i) => ({
      ...step,
      beats: Array.from({ length: counts[i] ?? 0 }, (_unused, n) => beat(`s${i}b${n}`)),
    })),
  };
}

describe("decisionReached", () => {
  it("holds a pending decision until the cursor is on the last beat", () => {
    expect(decisionReached(true, 3, 7)).toBe(false);
    expect(decisionReached(true, 7, 7)).toBe(true);
  });
  it("has nothing to hold when no decision is parked in the phase", () => {
    expect(decisionReached(false, 0, 7)).toBe(true);
  });
});

describe("tableHoldOf", () => {
  const walkthrough = walkthroughOf([2, 4, 1]);

  it("keeps the villain phase's round and step on the table while the replay is behind", () => {
    expect(tableHoldOf(walkthrough, 1)).toEqual({ round: 1, stepLabel: "Villain phase · step 1 of 5" });
    expect(tableHoldOf(walkthrough, 4)).toEqual({ round: 1, stepLabel: "Villain phase · step 2 of 5" });
  });

  it("reads in the game's language, the same words as the live label (#1579)", () => {
    useSpanish();
    try {
      expect(tableHoldOf(walkthrough, 1)?.stepLabel).toBe("Fase del villano · paso 1 de 5");
      expect(tableHoldOf(walkthrough, 0)?.stepLabel).toBe("Fase del villano · a punto de empezar");
    } finally {
      useEnglish();
    }
  });

  it("says the phase is about to begin before anything is shown", () => {
    expect(tableHoldOf(walkthrough, 0)?.stepLabel).toBe("Villain phase · about to begin");
  });

  it("lets the live table through once the replay has caught up", () => {
    expect(tableHoldOf(walkthrough, totalBeats(walkthrough))).toBeNull();
    expect(tableHoldOf(emptyWalkthrough(1), 0)).toBeNull();
  });
});

describe("outcomeReleasable", () => {
  it("waits for the last beat", () => {
    expect(outcomeReleasable(5, 9)).toBe(false);
    expect(outcomeReleasable(9, 9)).toBe(true);
    expect(outcomeReleasable(0, 0)).toBe(true);
  });
});

describe("outcomeEndsReplay", () => {
  it("ends the replay at once for a concession, not for an outcome the phase's own beats produced", () => {
    expect(outcomeEndsReplay({ result: "conceded", reason: "playerConceded", byPlayerId: "p1" as PlayerId })).toBe(
      true,
    );
    expect(outcomeEndsReplay({ result: "loss", reason: "allPlayersDefeated" })).toBe(false);
    expect(outcomeEndsReplay({ result: "win", reason: "villainDefeated" })).toBe(false);
  });
});

describe("decisionTitleOf", () => {
  it("names the deciding seat and the activation when there are several seats", () => {
    expect(
      decisionTitleOf({ seatCount: 3, deciderName: "She-Hulk", activation: "Electro attacks You", subject: null }),
    ).toBe("She-Hulk — Electro attacks You");
  });
  it("says 'Your decision' with one seat", () => {
    expect(
      decisionTitleOf({ seatCount: 1, deciderName: "Spider-Man", activation: null, subject: "Golden Horse" }),
    ).toBe("Your decision — Golden Horse");
  });
  it("falls back to the phase when nothing is being narrated", () => {
    expect(decisionTitleOf({ seatCount: 2, deciderName: "Hulk", activation: null, subject: null })).toBe(
      "Hulk — The villain phase",
    );
  });
});

describe("seatHeadingName", () => {
  it("drops the alter-ego in brackets", () => {
    expect(seatHeadingName("Spider-Man (Peter Parker)")).toBe("Spider-Man");
    expect(seatHeadingName("She-Hulk")).toBe("She-Hulk");
  });
});

describe("eventsBeforePhase", () => {
  const stepOf = (name: string) => {
    const [phase, kind = name === "villain" ? "placeThreat" : "turn"] = name.split("/");
    return { phase, kind };
  };
  const at = (name: string) => ({ step: stepOf(name) }) as unknown as GameState;
  const step = (from: string, to: string) =>
    ({ type: "stepChanged", from: stepOf(from), to: stepOf(to) }) as unknown as GameEvent;
  const hit = { type: "damageDealt", targetInstanceId: "i1", amount: 1 } as unknown as GameEvent;
  const ready = { type: "cardReadied", instanceId: "i2" } as unknown as GameEvent;

  it("leaves a turn's own events alone, also while another seat still has the phase's recap open", () => {
    const events = [hit, ready];
    expect(eventsBeforePhase(events, at("player"), null)).toBe(events);
    expect(eventsBeforePhase(events, at("player"), "telling")).toBe(events);
  });
  it("keeps the end of the player phase and leaves out the phase it opens and the round after it", () => {
    const events = [ready, step("player", "villain"), hit, step("villain", "player"), ready];
    expect(eventsBeforePhase(events, at("player"), null)).toEqual([ready]);
  });
  it("leaves out a phase already going, whether or not this command ends it", () => {
    expect(eventsBeforePhase([hit], at("villain"), "telling")).toEqual([]);
    expect(eventsBeforePhase([hit, step("villain", "player"), ready], at("player"), "telling")).toEqual([]);
  });
  it("shows the rest of a phase whose replay was skipped", () => {
    expect(eventsBeforePhase([hit], at("villain"), null)).toEqual([hit]);
  });
  it("leaves out everything while the table is held back for the replay", () => {
    expect(eventsBeforePhase([hit], at("player"), "behind")).toEqual([]);
  });
  it("leaves the end of the round alone when a card skips the whole phase", () => {
    const events = [step("player", "villain/endOfRound"), hit, step("villain/endOfRound", "player")];
    expect(eventsBeforePhase(events, at("player"), null)).toBe(events);
    expect(eventsBeforePhase([hit], at("villain/endOfRound"), "telling")).toEqual([hit]);
  });
  it("keeps a team's handover, and leaves out the phase that follows it", () => {
    const events = [hit, step("villain/teamHandover", "villain/placeThreat"), ready];
    expect(eventsBeforePhase(events, at("villain"), null)).toEqual([hit]);
  });
});

describe("the defender of the step being shown", () => {
  it("is turned on the replay's table as soon as the running game has it exhausted", () => {
    const table = (exhausted: boolean) =>
      ({ instances: { h: { instanceId: "h", exhausted } }, mainScheme: null }) as unknown as GameState;
    const held = table(false);
    const shown = withDeclaredDefender(held, table(true), "h" as never);
    expect(shown.instances["h" as never]!.exhausted).toBe(true);
    expect(withDeclaredDefender(held, table(true), "h" as never)).toBe(shown);
    expect(withDeclaredDefender(held, table(false), "h" as never)).toBe(held);
    expect(withDeclaredDefender(held, table(true), null)).toBe(held);
  });
});
