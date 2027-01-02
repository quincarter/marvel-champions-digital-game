import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ role: "none", replay: null as object | null }));
vi.mock("../platform/room.js", () => ({ roomState: () => ({ role: state.role }) }));
vi.mock("../replay/replay-mode.js", () => ({ activeReplay: () => state.replay }));
const { ownGameOnTable } = await import("./own-game.js");

const gameWith = (active: string, paused = ""): Phaser.Game =>
  ({ scene: { isActive: (key: string) => key === active, isPaused: (key: string) => key === paused } }) as never;

describe("ownGameOnTable", () => {
  it("is the player's own open table, and not a deal, a room or a replay", () => {
    expect(ownGameOnTable(gameWith("Board"))).toBe(true);
    expect(ownGameOnTable(gameWith("", "Board"))).toBe(true);
    expect(ownGameOnTable(gameWith("SetupDeal"))).toBe(false);
    for (const role of ["host", "guest", "watcher"]) {
      state.role = role;
      expect(ownGameOnTable(gameWith("Board"))).toBe(false);
    }
    state.role = "none";
    state.replay = {};
    expect(ownGameOnTable(gameWith("Board"))).toBe(false);
  });
});
