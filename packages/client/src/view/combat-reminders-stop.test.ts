/**
 * The attacked-enemy mark when the engine's preview stops before the attack's damage (#1424): a window or a hidden card
 * ahead means the preview says nothing of the hit, so the mark is the plain "Being attacked", never a 0-damage claim.
 */
import { describe, expect, test, vi } from "vitest";
import {
  hasKeyword,
  maxHitPoints,
  playerAttackInProgress,
  preview,
  type GameEvent,
  type GameState,
  type InstanceId,
  type OutcomePreview,
  type PendingChoice,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startAttackersGame } from "../store/dev-attackers-game.js";
import { startSidearmAttackGame, withWhiplash } from "../store/dev-combat-reminders-game.js";
import { SessionStore } from "../store/session-store.js";
import { attackedEnemyNotesOf, retaliateWarningOf } from "./combat-reminders.js";

const { preview: realPreview } = await vi.importActual<typeof import("@mc/engine")>("@mc/engine");

vi.mock("@mc/engine", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@mc/engine")>();
  return { ...actual, preview: vi.fn(actual.preview) };
});

const stopped = (stop: OutcomePreview["stop"]): OutcomePreview => ({ stop, events: [], counters: [], outcome: null });

test.each([
  ["a choice", "choice"],
  ["hidden information", "hiddenInformation"],
])(
  "a preview that stops at %s before the damage gives the plain mark",
  async (_name, kind) => {
    const store = new SessionStore(new LocalEngineHost());
    expect(await startSidearmAttackGame(store)).toBe(true);
    const state = store.state.game!;
    const choice = state.pendingChoice!;
    const stop: OutcomePreview["stop"] =
      kind === "choice"
        ? { kind: "choice", playerId: choice.playerId, prompt: choice.prompt, soleDecider: false }
        : { kind: "hiddenInformation", at: "cardMoved" };
    vi.mocked(preview).mockReturnValueOnce(stopped(stop));
    const notes = [...attackedEnemyNotesOf(state, choice, POOL_DEPS).values()];
    expect(notes).toEqual([{ level: "warn", note: "Being attacked", shorter: ["Attacked"] }]);
  },
  120_000,
);

/** The real engine preview of the pick, with its events passed through `change`: what a later effect would add. */
function realPreviewThen(change: (events: OutcomePreview["events"]) => OutcomePreview["events"]): void {
  vi.mocked(preview).mockImplementationOnce((state, command, deps) => {
    const real = realPreview(state, command, deps);
    return { ...real, events: change(real.events) };
  });
}

const sidearmGame = async () => {
  const store = new SessionStore(new LocalEngineHost());
  expect(await startSidearmAttackGame(store)).toBe(true);
  const state = store.state.game!;
  const choice = state.pendingChoice!;
  const attacked = playerAttackInProgress(state.stack)!.event.targetInstanceId!;
  return { state, choice, attacked };
};
const noteOf = (state: GameState, choice: PendingChoice) =>
  [...attackedEnemyNotesOf(state, choice, POOL_DEPS).values()].map((entry) => entry.note);
const damageOn = (target: InstanceId, amount: number, fromAttack: boolean, parentFrameId?: string): GameEvent[] =>
  [
    { type: "damageDealt", targetInstanceId: target, amount, sourceInstanceId: null },
    {
      type: "triggerEvent",
      phase: "resolved",
      event: {
        kind: "dealDamage",
        targetInstanceId: target,
        amount,
        sourceInstanceId: null,
        fromAttack,
        ...(parentFrameId ? { parentFrameId } : {}),
        dealt: amount,
        taken: amount,
      },
    },
  ] as never;

describe("the attacked-enemy mark counts only the attack's own damage (#1449 review)", () => {
  test("an interrupt effect that also damages the attacked enemy is not the attack's damage", async () => {
    const { state, choice, attacked } = await sidearmGame();
    realPreviewThen((events) => [...damageOn(attacked, 1, false), ...events]);
    expect(noteOf(state, choice)).toEqual(["Being attacked: 2 damage"]);
  }, 120_000);

  test("a response after the attack that damages the enemy is not the attack's damage", async () => {
    const { state, choice, attacked } = await sidearmGame();
    realPreviewThen((events) => [...events, ...damageOn(attacked, 1, false)]);
    expect(noteOf(state, choice)).toEqual(["Being attacked: 2 damage"]);
  }, 120_000);

  test("a nested attack's damage is another attack frame's", async () => {
    const { state, choice, attacked } = await sidearmGame();
    realPreviewThen((events) => [...events, ...damageOn(attacked, 1, true, "another-attack-frame")]);
    expect(noteOf(state, choice)).toEqual(["Being attacked: 2 damage"]);
  }, 120_000);

  test("a preview that never reaches the attack's own damage gives the plain mark, whatever else landed", async () => {
    const { state, choice, attacked } = await sidearmGame();
    realPreviewThen(() => damageOn(attacked, 2, false));
    expect(noteOf(state, choice)).toEqual(["Being attacked"]);
  }, 120_000);

  test("picks that disagree about the attack's own damage give the plain mark", async () => {
    const { state, choice } = await sidearmGame();
    const first = choice.options[0]!;
    // A third enemy on offer, whose pick (as the engine ran it) leaves the attack's damage 1 lower.
    const extra = { ...first, optionId: "extra-pick", ref: { kind: "card", instanceId: "extra-enemy" } } as never;
    const widened = { ...choice, options: [...choice.options, extra] } as PendingChoice;
    const lower = (events: OutcomePreview["events"]) =>
      events.map((event) =>
        event.type === "triggerEvent" && event.event.kind === "dealDamage" && event.event.fromAttack
          ? { ...event, event: { ...event.event, taken: 1, dealt: 1 } }
          : event,
      ) as OutcomePreview["events"];
    realPreviewThen((events) => events);
    realPreviewThen(lower);
    expect(noteOf(state, widened)).toEqual(["Being attacked"]);
  }, 120_000);
});

describe("the Retaliate line when the preview stopped first (#1449 review)", () => {
  async function allyOnWhiplash(adjust: (state: GameState, ally: InstanceId) => GameState = (state) => state) {
    const store = new SessionStore(new LocalEngineHost());
    await startAttackersGame(store);
    const base = withWhiplash(store.state.game!);
    const ally = base.players[0]!.playArea.find((id) => base.instances[id]?.cardId === "01011")!;
    return { state: adjust(base, ally), ally };
  }
  const halted: OutcomePreview = {
    stop: { kind: "hiddenInformation", at: "cardMoved" },
    events: [],
    counters: [],
    outcome: null,
  };
  const retaliateHit = (ally: InstanceId): GameEvent =>
    ({
      type: "damageDealt",
      targetInstanceId: ally,
      amount: 1,
      sourceInstanceId: "whiplash",
      retaliate: true,
    }) as never;

  test("an ordinary ally gets a conditional line: no amount, no defeat", async () => {
    const { state, ally } = await allyOnWhiplash();
    const warning = retaliateWarningOf(state, POOL_DEPS, ally, "whiplash" as InstanceId, halted)!;
    expect(warning.certain).toBe(false);
    expect(warning.text).toBe("Retaliate 1: Spider-Woman may take damage");
  }, 120_000);

  test("a ranged ally attacking is not retaliated against: no line", async () => {
    // War Machine (04020) has ranged by his own constant ability.
    const { state, ally } = await allyOnWhiplash((game, id) => ({
      ...game,
      instances: { ...game.instances, [id]: { ...game.instances[id]!, cardId: "04020" as never } },
    }));
    expect(hasKeyword(state, ally, "ranged", POOL_DEPS)).toBe(true);
    expect(retaliateWarningOf(state, POOL_DEPS, ally, "whiplash" as InstanceId, halted)).toBeNull();
  }, 120_000);

  test("an ally whose attacks gain ranged from another card is not retaliated against: no line", async () => {
    // Sidearm (23035), attached: "its attacks gain ranged", a rule on the attacks, not a keyword the ally has.
    const { state, ally } = await allyOnWhiplash((game, id) => {
      const sidearm = "sidearm" as InstanceId;
      const host = game.instances[id]!;
      return {
        ...game,
        instances: {
          ...game.instances,
          [id]: { ...host, attachments: [...host.attachments, sidearm] },
          [sidearm]: { ...host, instanceId: sidearm, cardId: "23035" as never, attachedTo: id, attachments: [] },
        },
      };
    });
    expect(hasKeyword(state, ally, "ranged", POOL_DEPS)).toBe(false);
    expect(retaliateWarningOf(state, POOL_DEPS, ally, "whiplash" as InstanceId, halted)).toBeNull();
  }, 120_000);

  test("an ally with a tough status gets the conditional line, never an exact amount or a defeat", async () => {
    const { state, ally } = await allyOnWhiplash((game, id) => ({
      ...game,
      instances: {
        ...game.instances,
        [id]: { ...game.instances[id]!, statuses: { stunned: 0, confused: 0, tough: 1 } },
      },
    }));
    const warning = retaliateWarningOf(state, POOL_DEPS, ally, "whiplash" as InstanceId, halted)!;
    expect(warning.certain).toBe(false);
    expect(warning.defeated).toBe(false);
    expect(warning.text).toMatch(/may take damage$/);
  }, 120_000);

  test("a one-hit-point ally is not called defeated by a preview that has not reached the Retaliate", async () => {
    const { state, ally } = await allyOnWhiplash((game, id) => ({
      ...game,
      instances: {
        ...game.instances,
        [id]: { ...game.instances[id]!, damage: (maxHitPoints(game, id, POOL_DEPS) ?? 1) - 1 },
      },
    }));
    expect(retaliateWarningOf(state, POOL_DEPS, ally, "whiplash" as InstanceId, halted)!.text).not.toMatch(/defeated/);
  }, 120_000);

  test("an enemy that retaliates and then falls to a later effect is still warned of; one that falls first is not", async () => {
    const { state, ally } = await allyOnWhiplash();
    const falls = { type: "characterDefeated", instanceId: "whiplash" } as never;
    const warningOf = (events: GameEvent[]) =>
      retaliateWarningOf(state, POOL_DEPS, ally, "whiplash" as InstanceId, {
        ...halted,
        stop: { kind: "complete" } as never,
        events,
      });
    expect(warningOf([retaliateHit(ally), falls])!.text).toBe("Retaliate 1: Spider-Woman takes 1 damage");
    expect(warningOf([falls])).toBeNull();
  }, 120_000);

  test("a stopped preview that holds the Retaliate damage event stays definite", async () => {
    const { state, ally } = await allyOnWhiplash();
    const warning = retaliateWarningOf(state, POOL_DEPS, ally, "whiplash" as InstanceId, {
      ...halted,
      events: [retaliateHit(ally)],
    })!;
    expect(warning.certain).toBe(true);
    expect(warning.text).toBe("Retaliate 1: Spider-Woman takes 1 damage");
  }, 120_000);
});
