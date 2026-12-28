import type { GameState, InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { startTeamBuildingPayGame } from "../store/dev-team-building-pay-game.js";
import { SessionStore } from "../store/session-store.js";
import { comingNoteOf } from "./coming-activations.js";

describe("what End turn says is coming", () => {
  const store = new SessionStore(new LocalEngineHost());
  let game: GameState;
  beforeAll(async () => {
    await startTeamBuildingPayGame(store);
    const table = store.state.game!;
    // Controller's own attack brings a facedown minion in, so nothing is said while he is engaged.
    const controller = (id: InstanceId) => table.instances[id]?.cardId === "50030";
    expect(comingNoteOf(table, table.players[0]!.playerId, gameDeps())).toBeNull();
    const players = table.players.map((p) => ({ ...p, playArea: p.playArea.filter((id) => !controller(id)) }));
    game = { ...table, players };
  }, 120_000);

  it("counts attacks on a hero, and says nothing outside the player's own turn", () => {
    const [me] = game.players;
    expect(comingNoteOf(game, me!.playerId, gameDeps())![0]).toMatch(/^(1 attack|([2-9]|\d\d+) attacks) coming$/);
    const alterEgo = { ...me!, identity: { ...me!.identity, form: "alterEgo" as const } };
    expect(comingNoteOf({ ...game, players: [alterEgo] }, me!.playerId, gameDeps())![0]).toMatch(
      /^(1 scheme|([2-9]|\d\d+) schemes) coming$/,
    );
    const villainPhase = { ...game, step: { phase: "villain", kind: "placeThreat" } } as GameState;
    expect(comingNoteOf(villainPhase, me!.playerId, gameDeps())).toBeNull();
  });
});
