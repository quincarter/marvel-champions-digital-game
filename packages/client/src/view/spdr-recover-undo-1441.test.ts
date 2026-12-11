/**
 * Issue #1441: SP//dr (Peni Parker) went into round 8 exhausted, because Inherited Burden's "Exhaust Peni Parker" was
 * chosen in round 7's villain phase and nothing readies her until the end of the next player phase (RRG 1.8 "End of
 * Player Phase", step 3). Recovering exhausts the alter-ego (RRG 1.8 "Recover, Recovery"), so Recover was rightly
 * greyed; the player changed form instead, and Undo would not take that change back, since flipping SP//dr's second
 * identity card was treated as turning a hidden face up. This replays the reporter's game to that turn.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { applyCommands, getInstance, legalActions, type Command, type GameState, type PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import type { BackOutTrailEntry } from "./back-out.js";
import { highlights } from "./highlights.js";
import { undoOf } from "./undo.js";

const replay = JSON.parse(readFileSync(new URL("./fixtures/issue-1441-replay.json", import.meta.url), "utf8")) as {
  readonly config: Parameters<EngineSessionCore["start"]>[0];
  readonly commands: readonly { readonly command: Command }[];
};

const PENI = "p2" as PlayerId;

/** The reporter's game at the start of their round 8 turn, before they changed form (the last two commands). */
async function atTheTurnStart(): Promise<GameState> {
  const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
  await core.start(replay.config);
  let state = core.save().initialState;
  for (const { command } of replay.commands.slice(0, -2)) {
    const result = applyCommands(state, [command], POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  return state;
}

describe("issue #1441: SP//dr's exhausted Peni Parker and the change of form", () => {
  test("Recover is greyed because Peni Parker is exhausted, and the button says so", async () => {
    const state = await atTheTurnStart();
    const peni = getInstance(state, state.players.find((p) => p.playerId === PENI)!.identity.instanceId)!;
    expect(peni.exhausted).toBe(true);
    const recover = highlights(legalActions(state, PENI, POOL_DEPS)).basics.find((b) => b.action === "recover")!;
    expect(recover.enabled).toBe(false);
    expect(recover.code).toBe("already_exhausted");
    expect(recover.reason).toMatch(/alter-ego is exhausted.*normally readies at the end of the player phase/);
  });

  test("Undo takes back the change of form to SP//dr", async () => {
    const state = await atTheTurnStart();
    const command = replay.commands.at(-2)!.command;
    expect(command.type).toBe("changeForm");
    const changed = applyCommands(state, [command], POOL_DEPS);
    if (!changed.ok) throw new Error(changed.error.message);
    expect(changed.events.some((event) => event.type === "separatedCardFlipped")).toBe(true);
    const trail: BackOutTrailEntry[] = [
      {
        playerId: PENI,
        command,
        events: changed.events,
        rngDraws: { before: state.rng.draws, after: changed.state.rng.draws },
      },
    ];
    expect(undoOf(trail, changed.state, PENI)).toEqual({ kind: "available", target: 0, command });
  });
});
