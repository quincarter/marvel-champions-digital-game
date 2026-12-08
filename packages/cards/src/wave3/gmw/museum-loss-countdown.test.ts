import { type GameEvent, lossCountdowns } from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  P1,
  patchInstance,
  runWith,
  settle,
  stackEncounterDeck,
} from "../../testing/harness.js";
import { driveEvents } from "../../testing/staging.js";
import { wave3Scenario } from "../setup.js";
import { startWave3Game, WAVE3_DEPS } from "../testing.js";

/** Issue #1343: The Collection's loss condition, and the card whose rule sent a discard there. */
const museum = () =>
  startWave3Game(
    wave3Scenario("infiltrate-the-museum", { players: [{ starterDeckId: "groot-protection" }], seed: 2026 }),
  );

describe("lossCountdowns: The Grand Collection 1B (16073b)", () => {
  it("counts The Collection against 5 per hero", () => {
    const state = museum();
    const countdowns = lossCountdowns(state, WAVE3_DEPS);
    expect(countdowns).toHaveLength(1);
    expect(countdowns[0]).toMatchObject({
      cardId: "16073a", // the instance's card; its 1B face is the one showing
      pile: { kind: "scenarioArea", name: "The Collection" },
      current: 1,
      threshold: 5,
    });
  });
});

describe("discardRedirected (Collector I, 16070)", () => {
  it("names the villain whose rule put a defeated minion into The Collection", () => {
    const state = settle(
      runWith(WAVE3_DEPS, stackEncounterDeck(museum(), "01186", "16135"), { type: "endTurn", playerId: P1 }),
      firstLegal,
      undefined,
      WAVE3_DEPS,
    );
    const ghost = instancesOf(state, "16135").find((id) => inst(state, id).engagedWith === P1)!;
    const heroForm = {
      ...state,
      players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
    };
    const near = patchInstance(heroForm, ghost, { damage: 999 });
    const { events } = driveEvents(WAVE3_DEPS, near, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(near, P1),
      targetInstanceId: ghost,
    });
    const collector = instancesOf(near, "16070")[0];
    const redirected = events.filter(
      (e): e is Extract<GameEvent, { type: "discardRedirected" }> => e.type === "discardRedirected",
    );
    expect(redirected).toEqual([
      { type: "discardRedirected", instanceId: ghost, area: "The Collection", sourceInstanceId: collector },
    ]);
    const moved = events.findIndex((e) => e.type === "cardMoved" && e.instanceId === ghost);
    expect(moved).toBeGreaterThanOrEqual(0);
    expect(moved).toBeLessThan(events.indexOf(redirected[0]!));
  });
});
