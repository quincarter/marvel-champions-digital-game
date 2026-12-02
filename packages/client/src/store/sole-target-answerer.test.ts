/**
 * The sole-target auto-answer loop against a real `SessionStore` (#1135 review): a store that refuses republishes its
 * state before `resolveChoice` returns, which re-enters the subscriber that called the answerer.
 */
import type { ChoiceId, Command, FrameId, InstanceId, PendingChoice, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import type { EngineUpdate, SessionConfig, UpdateListener } from "../engine/host.js";
import { SoleTargetAnswerer, type SoleTargetOutcome } from "../view/sole-target-answer.js";
import { SessionStore } from "./session-store.js";

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 2026,
};

class FakeHost extends LocalEngineHost {
  dispatched: Command[] = [];
  accept = false;
  gate: Promise<void> | null = null;
  #last: EngineUpdate | null = null;
  #listener: UpdateListener | null = null;
  override subscribe(listener: UpdateListener): () => void {
    return super.subscribe((update: EngineUpdate) => {
      this.#listener = listener;
      this.#last = update;
      listener(update);
    });
  }
  override async dispatch(command: Command) {
    this.dispatched.push(command);
    if (this.gate) await this.gate;
    if (this.accept) {
      // Accepted: the choice is gone in the update that follows.
      const last = this.#last!;
      const update = {
        ...last,
        state: { ...last.state, pendingChoice: null },
        version: last.version + 1,
      } as EngineUpdate;
      this.#listener!(update);
      return { ok: true, update } as never;
    }
    return { ok: false, error: { message: "refused" } } as never;
  }
  /** Shows the table with a one-candidate mandatory pick pending. */
  ask(): void {
    const last = this.#last!;
    const choice = {
      choiceId: "c1" as ChoiceId,
      playerId: last.state.firstPlayerId as PlayerId,
      prompt: { kind: "chooseTarget", slot: "target", abilityId: null },
      minSelections: 1,
      maxSelections: 1,
      options: [{ optionId: "m1", label: "m1", ref: { kind: "card", instanceId: "m1" as InstanceId } }],
      frameId: "f1" as FrameId,
      ordered: false,
      soleDecider: false,
      authority: "player",
    } as unknown as PendingChoice;
    this.#listener!({
      ...last,
      state: { ...last.state, pendingChoice: choice },
      version: last.version + 1,
    } as EngineUpdate);
  }
}

const situation = { leaving: false, replay: false, villainPhaseOpen: false, local: true };
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setup() {
  const host = new FakeHost();
  const store = new SessionStore(host);
  await store.start(CONFIG);
  const outcomes: SoleTargetOutcome[] = [];
  const run = (): void => {
    const state = store.state;
    const choice = state.game?.pendingChoice;
    if (choice) outcomes.push(answerer.sync(choice, state.version, situation, store));
  };
  const answerer = new SoleTargetAnswerer(run);
  store.subscribe(run);
  outcomes.length = 0;
  return { host, store, answerer, outcomes };
}

describe("SoleTargetAnswerer on a real SessionStore", () => {
  test("a refused answer is sent once and the sheet decides", async () => {
    const { host, answerer, outcomes } = await setup();
    host.ask();
    await settle();
    expect(host.dispatched).toHaveLength(1);
    expect(outcomes.at(-1)).toBe("manual");
    expect(answerer.isAnswered("c1")).toBe(false);
  });

  test("an accepted answer is sent once and remembered as answered", async () => {
    const { host, answerer } = await setup();
    host.accept = true;
    host.ask();
    await settle();
    expect(host.dispatched).toHaveLength(1);
    expect(answerer.isAnswered("c1")).toBe(true);
  });

  test("while the answer is in flight, a second sync waits and sends nothing", async () => {
    const { host, store, answerer, outcomes } = await setup();
    let release!: () => void;
    host.gate = new Promise<void>((resolve) => (release = resolve));
    host.accept = true;
    host.ask();
    expect(store.state.inFlight).toBe(true);
    const choice = store.state.game!.pendingChoice!;
    expect(answerer.sync(choice, store.state.version, situation, store)).toBe("wait");
    expect(host.dispatched).toHaveLength(1);
    expect(outcomes.filter((o) => o === "sent")).toHaveLength(1);
    release();
    await settle();
    expect(host.dispatched).toHaveLength(1);
  });
});
