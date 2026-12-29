/**
 * #1365: a press on Attack while its targets are still being worked out (the keyboard, the pad, a click on the
 * greyed button, or a guided hint's safe action, all `chooseBasic`) waits for them and then goes ahead, once, and only if
 * the player has not moved on. Ultron puts a Drone in play for each player, so the hero's attack has several enemies.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { BasicPowerRef, InstanceId, PlayerId } from "@mc/engine";
import { LocalEngineHost } from "../../engine/local-host.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import { SessionStore } from "../../store/session-store.js";
import type { BoardModel } from "../../view/board-model.js";
import type { Highlights } from "../../view/highlights.js";
import { legalEntriesOf } from "../../view/highlights.js";
import { pendingBasicPowers } from "../../view/pending-targets.js";
import { BoardController, type BoardControllerHost } from "./controller.js";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

/** Answers `legalTargets` only when the test lets it, and counts the asks. */
class HeldTargetsHost extends LocalEngineHost {
  readonly releases: (() => void)[] = [];
  asks = 0;
  override async legalTargets(playerId: PlayerId, actions: readonly BasicPowerRef[]) {
    this.asks++;
    const answer = await super.legalTargets(playerId, actions);
    await new Promise<void>((resolve) => this.releases.push(resolve));
    return answer;
  }
  release(): void {
    this.releases.at(-1)?.();
  }
}

let host: HeldTargetsHost;
let store: SessionStore;

async function settleChoices(): Promise<void> {
  for (let step = 0; step < 20 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(async () => {
  host = new HeldTargetsHost();
  store = new SessionStore(host);
  await store.start({
    scenarioId: "ultron",
    difficulty: "standard",
    players: [{ starterDeckId: "core-she-hulk-aggression" }, { starterDeckId: "core-black-panther-protection" }],
    seed: 77,
  });
  for (const release of host.releases) release();
  await settleChoices();
  const flip = legalEntriesOf(store.state.legal!.actions).find((entry) => entry.action.kind === "changeForm")!;
  await store.dispatch(flip.example);
  await settleChoices();
  (appSession() as unknown as { store: SessionStore }).store = store;
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
  // The hero's attack is still loading: its fill is held.
  expect(pendingBasicPowers(store.state.legal!.actions).some((ref) => ref.kind === "basicAttack")).toBe(true);
});
afterEach(() => vi.restoreAllMocks());

const boardHost = (): BoardControllerHost => ({
  model: (): BoardModel | null => ({ hand: [] }) as unknown as BoardModel,
  marks: (): Highlights | null => ({ playable: new Set() }) as unknown as Highlights,
  smallScreen: (): boolean => false,
  redraw: (): void => {},
  inspect: vi.fn<(id: InstanceId) => void>(),
  confirmEndTurn: vi.fn(),
  holdOn: vi.fn(),
});

test("a press while loading aims nothing, then opens the target choice once the targets are in", async () => {
  const controller = new BoardController(boardHost());
  controller.chooseBasic("attack");
  expect(controller.selection.kind).toBe("idle");
  host.release();
  await flush();
  expect(pendingBasicPowers(store.state.legal!.actions)).toEqual([]);
  expect(controller.selection.kind).toBe("targeting");
});

test("several presses while loading go ahead once, and ask the worker once", async () => {
  const controller = new BoardController(boardHost());
  const asked = host.asks;
  const aim = vi.spyOn(controller, "chooseBasic");
  controller.chooseBasic("attack");
  controller.chooseBasic("attack");
  controller.chooseBasic("attack");
  expect(host.asks).toBe(asked);
  host.release();
  await flush();
  // Three presses, and one more call: the queued press going ahead.
  expect(aim).toHaveBeenCalledTimes(4);
  expect(controller.selection.kind).toBe("targeting");
});

test("a press the player backed out of, or moved on from, is dropped", async () => {
  const controller = new BoardController(boardHost());
  controller.chooseBasic("attack");
  controller.cancel();
  host.release();
  await flush();
  expect(pendingBasicPowers(store.state.legal!.actions)).toEqual([]);
  expect(controller.selection.kind).toBe("idle");
});

test("a press when the game moved on before the targets came is dropped", async () => {
  const controller = new BoardController(boardHost());
  controller.chooseBasic("attack");
  const end = legalEntriesOf(store.state.legal!.actions).find((entry) => entry.action.kind === "endTurn")!;
  await store.dispatch(end.example);
  for (const release of host.releases) release();
  await flush();
  expect(controller.selection.kind).toBe("idle");
});

/**
 * Plays card 01028 from She-Hulk's opening hand (seed 77), which touches no enemy, so the next state's attack still has
 * all three targets to fill in.
 */
async function playACard(): Promise<void> {
  const game = store.state.game!;
  const entry = legalEntriesOf(store.state.legal!.actions).find(
    (e) => e.action.kind === "playCard" && game.instances[e.action.instanceId]?.cardId === "01028",
  )!;
  expect(await store.dispatch(entry.example)).toBe(true);
  await settleChoices();
}

test("an older wait answering after a newer press never takes it (out-of-order fills)", async () => {
  const controller = new BoardController(boardHost());
  const firstFill = host.releases.length; // the fill the first press waits on is the next one released
  controller.chooseBasic("attack"); // waits on the held fill for this state
  await playACard(); // the game moves on: a new update, its own fill held too
  expect(pendingBasicPowers(store.state.legal!.actions).some((ref) => ref.kind === "basicAttack")).toBe(true);
  controller.chooseBasic("attack"); // the newer press, on the newer state
  // The older fill answers first, then the newer one.
  host.releases[firstFill - 1]!();
  await flush();
  expect(controller.selection.kind).toBe("idle");
  host.release();
  await flush();
  expect(controller.selection.kind).toBe("targeting");
});

test("a press is dropped when another seat is shown before the targets come", async () => {
  const controller = new BoardController(boardHost());
  controller.chooseBasic("attack");
  const other = store.state.game!.players.find((player) => player.playerId !== store.state.legal!.playerId)!;
  expect(store.peekAtSeat(other.playerId)).toBe(true);
  host.release();
  await flush();
  expect(controller.selection.kind).toBe("idle");
});

test("Escape / B (dropQueuedPress) takes back a press waiting for its targets", async () => {
  const controller = new BoardController(boardHost());
  controller.chooseBasic("attack");
  expect(controller.hasQueuedPress()).toBe(true);
  expect(controller.dropQueuedPress()).toBe(true);
  expect(controller.hasQueuedPress()).toBe(false);
  expect(controller.dropQueuedPress()).toBe(false);
  host.release();
  await flush();
  expect(pendingBasicPowers(store.state.legal!.actions)).toEqual([]);
  expect(controller.selection.kind).toBe("idle");
});

test("a press is dropped when an overlay owns the board's input as the targets come in", async () => {
  const blocked = { on: false };
  const controller = new BoardController({ ...boardHost(), inputBlocked: () => blocked.on });
  controller.chooseBasic("attack");
  blocked.on = true; // Pause, Inspect or a sheet opened over the board
  host.release();
  await flush();
  expect(controller.selection.kind).toBe("idle");
  expect(controller.hasQueuedPress()).toBe(false);
});

test("a press is dropped when the player looks at another seat and comes back before the targets come", async () => {
  const controller = new BoardController(boardHost());
  controller.chooseBasic("attack");
  const other = store.state.game!.players.find((player) => player.playerId !== store.state.legal!.playerId)!;
  expect(store.peekAtSeat(other.playerId)).toBe(true);
  store.endSeatPeek();
  expect(store.state.peekSeat).toBeNull(); // the same seat is shown again
  host.release();
  await flush();
  expect(pendingBasicPowers(store.state.legal!.actions)).toEqual([]);
  expect(controller.selection.kind).toBe("idle");
});
