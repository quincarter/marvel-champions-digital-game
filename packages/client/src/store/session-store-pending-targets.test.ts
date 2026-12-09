/**
 * #1365: the engine publishes an update once each basic attack and thwart has one legal target, and the store fills
 * in the rest from `EngineHost.legalTargets`. Ultron puts a Drone in play for each player at setup, so a hero's attack
 * has Ultron and the Drones to aim at.
 */
import type { BasicPowerRef, LegalActions } from "@mc/engine";
import { expect, test } from "vitest";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { pendingBasicPowers } from "../view/pending-targets.js";
import { highlights, legalEntriesOf } from "../view/highlights.js";
import { SessionStore } from "./session-store.js";

const ULTRON_TWO: SessionConfig = {
  scenarioId: "ultron",
  difficulty: "standard",
  players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-black-panther-protection" }],
  seed: 77,
};

/**
 * A host whose `legalTargets` works its answer out when asked, as the worker does, and hands it over only when the test
 * releases it: `releases[i]` lets the i-th answer through.
 */
class HeldTargetsHost extends LocalEngineHost {
  readonly releases: (() => void)[] = [];
  override async legalTargets(
    playerId: Parameters<LocalEngineHost["legalTargets"]>[0],
    actions: readonly BasicPowerRef[],
  ) {
    const answer = await super.legalTargets(playerId, actions);
    await new Promise<void>((resolve) => this.releases.push(resolve));
    return answer;
  }
  /** Lets the newest answer through. */
  release(): void {
    this.releases.at(-1)?.();
  }
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Answers open choices (setup's mulligans, response windows) with the fewest picks allowed. */
async function settleChoices(store: SessionStore): Promise<void> {
  for (let guard = 0; store.state.legal?.actions.kind === "choice"; guard++) {
    if (guard > 20) throw new Error("choices did not settle");
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
}

/** Starts Ultron and changes the first hero to hero form, so their attack has Ultron and the Drones to aim at. */
async function heroFormAttack(store: SessionStore, beforeChange?: () => void): Promise<void> {
  await store.start(ULTRON_TWO);
  await settleChoices(store);
  beforeChange?.();
  const actions = store.state.legal!.actions;
  const change = legalEntriesOf(actions).find((entry) => entry.action.kind === "changeForm");
  expect(change).toBeDefined();
  await store.dispatch(change!.example);
  await settleChoices(store);
}

test("a pending attack shows as loading, then the store fills in every target", async () => {
  const host = new HeldTargetsHost();
  const store = new SessionStore(host);
  await heroFormAttack(store);
  const first = store.state.legal!;
  expect(pendingBasicPowers(first.actions).some((ref) => ref.kind === "basicAttack")).toBe(true);
  const loading = highlights(first.actions).basics.find((basic) => basic.action === "attack")!;
  expect(loading).toMatchObject({ enabled: false, loading: true, targets: [] });

  host.release();
  await settled();
  const filled = store.state.legal!;
  expect(pendingBasicPowers(filled.actions)).toEqual([]);
  // The filled list is the full one the engine gives for this seat.
  expect(filled.actions).toEqual(await host.legalActions(filled.playerId));
  const attack = highlights(filled.actions).basics.find((basic) => basic.action === "attack")!;
  expect(attack.enabled).toBe(true);
  expect(attack.loading).toBeUndefined();
  expect(attack.targets.length).toBeGreaterThan(1);
});

test("an answer for an update the game has moved past is dropped", async () => {
  const host = new HeldTargetsHost();
  const store = new SessionStore(host);
  await heroFormAttack(store);
  const stale = store.state.legal!;
  expect(pendingBasicPowers(stale.actions).length).toBeGreaterThan(0);
  // The answer for this update is worked out now, against this update's state, and held.
  const staleAnswer = host.releases.length - 1;
  // A newer update lands before it: the hero ends the turn.
  const end = legalEntriesOf(stale.actions).find((entry) => entry.action.kind === "endTurn")!;
  await store.dispatch(end.example);
  await settleChoices(store);
  const newer: LegalActions | undefined = store.state.legal?.actions;
  expect(newer).toBeDefined();
  expect(newer).not.toBe(stale.actions);
  // Only the stale answer is let through (any fill for the newer update stays held).
  host.releases[staleAnswer]!();
  await settled();
  expect(store.state.legal?.actions).toBe(newer);
});

test("a fill that fails falls back to the whole list", async () => {
  const host = new LocalEngineHost();
  Object.defineProperty(host, "legalTargets", { value: () => Promise.reject(new Error("worker error")) });
  const store = new SessionStore(host);
  await heroFormAttack(store);
  await settled();
  const filled = store.state.legal!;
  expect(pendingBasicPowers(filled.actions)).toEqual([]);
  expect(filled.actions).toEqual(await host.legalActions(filled.playerId));
});

test("when the whole list fails too, the player is told and the buttons stay held", async () => {
  const host = new LocalEngineHost();
  const store = new SessionStore(host);
  // Both queries fail from the change of form on, whose update has an attack to fill.
  const fail = () => Promise.reject(new Error("worker error"));
  await heroFormAttack(store, () => {
    Object.defineProperty(host, "legalTargets", { value: fail });
    Object.defineProperty(host, "legalActions", { value: fail });
  });
  await settled();
  expect(pendingBasicPowers(store.state.legal!.actions).length).toBeGreaterThan(0);
  expect(store.state.error).toMatch(/targets for Attack and Thwart/);
});

test("a host without legalTargets is asked for the whole list", async () => {
  const host = new LocalEngineHost();
  Object.defineProperty(host, "legalTargets", { value: undefined });
  const store = new SessionStore(host);
  await heroFormAttack(store);
  await settled();
  const filled = store.state.legal!;
  expect(pendingBasicPowers(filled.actions)).toEqual([]);
  expect(filled.actions).toEqual(await host.legalActions(filled.playerId));
});
