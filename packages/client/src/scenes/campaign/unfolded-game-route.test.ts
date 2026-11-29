import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { CampaignRecord } from "../../engine/campaign-storage.js";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const mocks = vi.hoisted(() => ({
  listSaves: vi.fn(),
  resume: vi.fn(),
  state: { status: "ready", game: { outcome: "win" } } as { status: string; game: { outcome: string } | null },
  goToScreen: vi.fn(),
  unfolded: vi.fn(),
}));

vi.mock("../../session.js", () => ({
  appSession: () => ({ store: { listSaves: mocks.listSaves, resume: mocks.resume, state: mocks.state } }),
}));
vi.mock("../../ui/transitions.js", () => ({ goToScreen: mocks.goToScreen }));
vi.mock("../../campaign/unfolded-game.js", () => ({ unfoldedGameOf: mocks.unfolded }));

import { routeUnfoldedGame } from "./unfolded-game-route.js";

const scene = { sys: { isActive: () => true } } as unknown as Phaser.Scene;
const record = { id: "run-1", attempt: {} } as unknown as CampaignRecord;

beforeEach(() => {
  mocks.listSaves.mockReset().mockResolvedValue([]);
  mocks.resume.mockReset().mockResolvedValue(undefined);
  mocks.goToScreen.mockReset();
  mocks.unfolded.mockReset().mockReturnValue({ id: "game-1" });
});

describe("routeUnfoldedGame", () => {
  it("resumes the game and goes to Aftermath for a caller that is still current", async () => {
    expect(await routeUnfoldedGame(scene, record)).toBe(true);
    expect(mocks.resume).toHaveBeenCalledWith("game-1");
    expect(mocks.goToScreen).toHaveBeenCalledTimes(1);
  });

  it("neither resumes nor navigates for a caller superseded while the saves were being listed", async () => {
    const saves = deferred<unknown[]>();
    mocks.listSaves.mockReturnValue(saves.promise);
    let current = true;
    const pending = routeUnfoldedGame(scene, record, () => current);
    current = false;
    saves.resolve([]);
    expect(await pending).toBe(true);
    expect(mocks.resume).not.toHaveBeenCalled();
    expect(mocks.goToScreen).not.toHaveBeenCalled();
  });

  it("does not navigate when the caller was superseded during the resume", async () => {
    const resume = deferred<void>();
    mocks.resume.mockReturnValue(resume.promise);
    let current = true;
    const pending = routeUnfoldedGame(scene, record, () => current);
    await Promise.resolve();
    await Promise.resolve();
    current = false;
    resume.resolve();
    expect(await pending).toBe(true);
    expect(mocks.goToScreen).not.toHaveBeenCalled();
  });

  it("runs two resumes one after the other, and drops the second if it was superseded while it waited", async () => {
    const first = deferred<void>();
    mocks.resume.mockReturnValueOnce(first.promise).mockResolvedValue(undefined);
    let secondCurrent = true;
    const a = routeUnfoldedGame(scene, record);
    const b = routeUnfoldedGame(scene, record, () => secondCurrent);
    await new Promise((resolve) => setTimeout(resolve, 0));
    // Only the first has started resuming; the second waits for it.
    expect(mocks.resume).toHaveBeenCalledTimes(1);
    secondCurrent = false;
    first.resolve();
    await Promise.all([a, b]);
    expect(mocks.resume).toHaveBeenCalledTimes(1);
    expect(mocks.goToScreen).toHaveBeenCalledTimes(1);
  });

  it("leaves a record with no attempt, or no unfolded game, alone", async () => {
    expect(await routeUnfoldedGame(scene, { id: "x" } as unknown as CampaignRecord)).toBe(false);
    mocks.unfolded.mockReturnValue(null);
    expect(await routeUnfoldedGame(scene, record)).toBe(false);
    expect(mocks.resume).not.toHaveBeenCalled();
  });
});
