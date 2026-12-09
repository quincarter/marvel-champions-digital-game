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

/** A host whose `legalTargets` answers only when the test lets it. */
class HeldTargetsHost extends LocalEngineHost {
  release: () => void = () => {};
  override async legalTargets(
    playerId: Parameters<LocalEngineHost["legalTargets"]>[0],
    actions: readonly BasicPowerRef[],
  ) {
    await new Promise<void>((resolve) => (this.release = resolve));
    return super.legalTargets(playerId, actions);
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
async function heroFormAttack(store: SessionStore): Promise<void> {
  await store.start(ULTRON_TWO);
  await settleChoices(store);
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
  const stale = store.state.legal;
  // A newer update lands before the held answer.
  const recover = legalEntriesOf(stale!.actions).find((entry) => entry.action.kind === "basicRecover");
  const end = legalEntriesOf(stale!.actions).find((entry) => entry.action.kind === "endTurn")!;
  const releaseFirst = host.release;
  await store.dispatch((recover ?? end).example);
  const newer: LegalActions | undefined = store.state.legal?.actions;
  releaseFirst();
  host.release();
  await settled();
  // The first answer changed nothing: whatever the store shows is the newer update's, filled or not.
  expect(store.state.legal?.actions).not.toBe(stale?.actions);
  if (newer && pendingBasicPowers(newer).length === 0) expect(store.state.legal?.actions).toBe(newer);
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
