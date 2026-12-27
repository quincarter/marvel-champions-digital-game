/** The three callers while an outcome is not known yet, and that the words are the engine's once it is. */
import { afterEach, describe, expect, test } from "vitest";
import { legalActions, preview, type GameState, type InstanceId, type PendingChoice } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startAttackersGame } from "../store/dev-attackers-game.js";
import { startSidearmAttackGame, withWhiplash } from "../store/dev-combat-reminders-game.js";
import { startStatusAttackGame } from "../store/dev-status-target-game.js";
import { SessionStore } from "../store/session-store.js";
import { startThreatPopupGame } from "../store/dev-threat-popup-game.js";
import { choiceTileBarsOf } from "./choice-tile-bars.js";
import { attackedEnemyNotesOf } from "./combat-reminders.js";
import { PREVIEW_PENDING, PREVIEW_UNAVAILABLE, setPreviewSource, type PreviewAsk } from "./previews.js";
import { targetingPanelOf } from "./targeting-panel.js";

afterEach(() => setPreviewSource());
const unknown = () => setPreviewSource(() => null);

describe("while an outcome is not known yet", () => {
  test("every target is offered at once, its words held, and they arrive as they read today", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startStatusAttackGame(store);
    const game = store.state.game!;
    const turn = store.state.legal!.actions;
    const hero = game.players[0]!.identity.instanceId;
    const attack =
      turn.kind === "turn"
        ? turn.legal.find((entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === hero)!
        : undefined;
    const example = attack!.example;
    if (example.type !== "basicAttack") throw new Error("expected a basic attack");
    const panel = () =>
      targetingPanelOf(
        game,
        attack!,
        { label: "Attack", name: "Iron Man", instanceId: hero },
        (target) => ({ ...example, targetInstanceId: target }),
        POOL_DEPS,
      );
    const known = panel();
    unknown();
    const pending = panel();
    // Then the answers come, as the service delivers them: the words are the engine's own.
    setPreviewSource(((state, command, deps) => preview(state, command, deps)) satisfies PreviewAsk);
    expect(panel()).toEqual(known);
    setPreviewSource(() => PREVIEW_UNAVAILABLE);
    for (const option of panel().options) {
      expect(option.unavailable).toBe(true);
      expect(option.pendingLines).toBeUndefined();
      expect(option.lines).not.toContain(PREVIEW_PENDING);
    }
    expect(pending.options.map((option) => option.instanceId)).toEqual(known.options.map((o) => o.instanceId));
    for (const option of pending.options) {
      expect(option.lines.at(-1)).toBe(PREVIEW_PENDING);
      expect(option.pendingLines).toBeGreaterThan(0);
      expect(option.burst).toBeUndefined();
    }
    for (const option of known.options) expect(option.pendingLines).toBeUndefined();
  }, 120_000);

  test("the attacked enemy is marked as attacked, with no number", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startSidearmAttackGame(store);
    const game = store.state.game!;
    unknown();
    const notes = [...attackedEnemyNotesOf(game, game.pendingChoice!, POOL_DEPS).values()];
    expect(notes).toEqual([{ level: "warn", note: "Being attacked", shorter: ["Attacked"] }]);
  }, 120_000);

  test("a picked tile keeps its plain bar", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startThreatPopupGame(store);
    const turn = store.state.legal!.actions;
    const ability = turn.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "useAbility")! : undefined;
    await store.dispatch(ability!.example);
    const game = store.state.game!;
    const choice = game.pendingChoice as PendingChoice;
    const picked = [choice.options[0]!.optionId];
    let asked = 0;
    setPreviewSource(() => {
      asked += 1;
      return null;
    });
    const bars = choiceTileBarsOf(game, choice, picked, POOL_DEPS);
    expect(asked).toBe(1);
    expect(bars.size).toBeGreaterThan(0);
    expect([...bars.values()].every((bar) => bar.after === null)).toBe(true);
    setPreviewSource(preview);
    expect([...choiceTileBarsOf(game, choice, picked, POOL_DEPS).values()].some((bar) => bar.after !== null)).toBe(
      true,
    );
  }, 120_000);
});

describe("an ally aiming at a Retaliate enemy", () => {
  /** Spider-Woman (01011) beside an engaged Whiplash (Retaliate 1), and the panel of her basic attack. */
  async function allyAttack(adjust: (state: GameState, ally: InstanceId) => GameState = (state) => state) {
    const store = new SessionStore(new LocalEngineHost());
    await startAttackersGame(store);
    const base = withWhiplash(store.state.game!);
    const ally = base.players[0]!.playArea.find((id) => base.instances[id]?.cardId === "01011")!;
    const game = adjust(base, ally);
    const turn = legalActions(game, game.players[0]!.playerId, POOL_DEPS);
    const attack =
      turn.kind === "turn"
        ? turn.legal.find((entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === ally)!
        : undefined;
    const example = attack!.example;
    if (example.type !== "basicAttack") throw new Error("expected a basic attack");
    return () =>
      targetingPanelOf(
        game,
        attack!,
        { label: "Attack", name: "Spider-Woman", instanceId: ally },
        (target) => ({ ...example, targetInstanceId: target }),
        POOL_DEPS,
      ).options.find((option) => option.instanceId === ("whiplash" as InstanceId))!;
  }

  test("warns before the preview is known, so one tap cannot miss it, and still when there is none", async () => {
    const whiplash = await allyAttack();
    unknown();
    expect(whiplash().warning).toBe("Retaliate 1: Spider-Woman may take damage");
    expect(whiplash().pendingLines).toBeGreaterThan(0);
    setPreviewSource(() => PREVIEW_UNAVAILABLE);
    expect(whiplash().warning).toBe("Retaliate 1: Spider-Woman may take damage");
    expect(whiplash().pendingLines).toBeUndefined();
    setPreviewSource();
    expect(whiplash().warning).toBe("Retaliate 1: Spider-Woman takes 1 damage and is defeated");
  }, 120_000);

  test("says nothing for an ally already known to have ranged", async () => {
    // War Machine (04020) has ranged by his own constant ability.
    const whiplash = await allyAttack((game, id) => ({
      ...game,
      instances: { ...game.instances, [id]: { ...game.instances[id]!, cardId: "04020" as never } },
    }));
    unknown();
    expect(whiplash().warning).toBeUndefined();
  }, 120_000);
});
