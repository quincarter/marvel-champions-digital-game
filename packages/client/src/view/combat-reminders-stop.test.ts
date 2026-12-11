/**
 * The attacked-enemy mark when the engine's preview stops before the attack's damage (#1424): a window or a hidden card
 * ahead means the preview says nothing of the hit, so the mark is the plain "Being attacked", never a 0-damage claim.
 */
import { expect, test, vi } from "vitest";
import { preview, type OutcomePreview } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startSidearmAttackGame } from "../store/dev-combat-reminders-game.js";
import { SessionStore } from "../store/session-store.js";
import { attackedEnemyNotesOf } from "./combat-reminders.js";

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
    expect(notes).toEqual([{ level: "warn", note: "Being attacked" }]);
  },
  120_000,
);
