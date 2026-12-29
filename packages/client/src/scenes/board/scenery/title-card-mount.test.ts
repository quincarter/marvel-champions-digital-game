import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import { seedMojoComposed, type MojoRunStop } from "../../../campaign/dev-fixtures.js";
import type { SessionState } from "../../../store/session-store.js";
import { battlesOf } from "../../../view/battle-story-testing.js";
import { BoardTitleCardMount } from "./title-card-mount.js";

vi.mock("../../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: true } }) }));
vi.mock("../../../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));
vi.mock("../story-mount.js", () => ({
  gameKeyOf: (state: { config: { seed: number } }) => `new-game-${state.config.seed}`,
}));

const { battle } = battlesOf<MojoRunStop>("mojo", seedMojoComposed);
const scene = {} as Phaser.Scene;

describe("the first show's title card", () => {
  it("comes up on the next visit when the Board is left before it starts, and once only after that", async () => {
    const game = { ...(await battle("afterIssue1")), round: 1 };
    const state = { game, config: { scenarioId: "mojo", seed: 1 }, version: 0, resumedHistory: [], commandTrail: [] };
    const visit = (): BoardTitleCardMount => {
      const mount = new BoardTitleCardMount(scene, false);
      mount.observe(state as unknown as SessionState, null);
      return mount;
    };
    expect(visit().debug().playing).toBe(0);
    const second = visit();
    expect(second.debug().playing).toBe(0);
    second.tick(
      16,
      () => false,
      () => {},
    );
    expect(second.debug().playing).toBeGreaterThan(0);
    expect(visit().debug().playing).toBeNull();
  }, 60_000);

  it("still comes up on the Board after a mount that only drew the table", async () => {
    const game = { ...(await battle("afterIssue1")), round: 1 };
    const state = { game, config: { scenarioId: "mojo", seed: 2 }, version: 0, resumedHistory: [], commandTrail: [] };
    new BoardTitleCardMount(scene, true).observe(state as unknown as SessionState, null);
    const board = new BoardTitleCardMount(scene, false);
    board.observe(state as unknown as SessionState, null);
    expect(board.debug().playing).toBe(0);
  }, 60_000);
});
