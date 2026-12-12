import { describe, expect, it, vi } from "vitest";
import type { ReplayHost } from "../replay/replay-host.js";
import { ReplayOpenError } from "../replay/replay-core.js";
import { loadLiveWatch, loadWatchLink, type WatchLinkDeps, type WatchOpenDeps } from "./watch-open.js";

describe("loadLiveWatch", () => {
  it("opens the watch on the server it started with, even if the setting changes while the packs load (#1395)", async () => {
    let server: string | null = "https://official.example";
    let packsReady = () => {};
    const open = vi.fn(async () => ({}) as ReplayHost);
    const deps: WatchOpenDeps = {
      get syncUrl() {
        return server;
      },
      open,
      packsPending: () => true,
      packsLoaded: () => new Promise<void>((done) => (packsReady = done)),
    };
    const result = loadLiveWatch("room12345678", deps);
    server = null;
    packsReady();
    expect((await result).ok).toBe(true);
    expect(open).toHaveBeenCalledWith("room12345678", "https://official.example", undefined);
  });
});

describe("loadWatchLink (#1456)", () => {
  const OFFICIAL = "https://official.example";
  const MINE = "https://mine.example";
  const THEIRS = "https://theirs.example";
  const ROOM = "room12345678";

  /** `locked`: the server refuses this many times, as one whose password this device has not given. */
  const setUp = ({ inUse = "", locked = 0, answers = [] as boolean[] } = {}) => {
    const ask = vi.fn(async (_server: string) => answers.shift() ?? false);
    const open = vi.fn(async () => {
      if (locked-- > 0) throw new ReplayOpenError("password");
      return {} as ReplayHost;
    });
    const deps: WatchLinkDeps = {
      official: () => OFFICIAL,
      inUse: () => inUse,
      open,
      packsPending: () => false,
      packsLoaded: async () => {},
    };
    const load = (server: string | null) =>
      loadWatchLink({ target: ROOM, server }, { ask, onLoadingMods: () => {} }, deps);
    return { ask, open, load };
  };

  it("opens an official link on the official server, also while the player's rooms use another", async () => {
    const { ask, open, load } = setUp({ inUse: MINE });
    expect(await load(null)).toMatchObject({ ok: true });
    expect(open).toHaveBeenCalledExactlyOnceWith(ROOM, OFFICIAL, undefined);
    expect(ask).not.toHaveBeenCalled();
  });

  it("asks before it connects to a server the player does not use, and not at all to the one they do", async () => {
    const theirs = setUp({ inUse: MINE, answers: [true] });
    theirs.ask.mockImplementationOnce(async () => {
      expect(theirs.open).not.toHaveBeenCalled();
      return true;
    });
    expect(await theirs.load(THEIRS)).toMatchObject({ ok: true });
    expect(theirs.ask).toHaveBeenCalledExactlyOnceWith(THEIRS);
    expect(theirs.open).toHaveBeenCalledExactlyOnceWith(ROOM, THEIRS, undefined);

    const mine = setUp({ inUse: MINE });
    expect(await mine.load(MINE)).toMatchObject({ ok: true });
    expect(mine.ask).not.toHaveBeenCalled();
  });

  it("connects nowhere when the player backs out", async () => {
    const { open, load } = setUp({ answers: [false] });
    expect(await load(THEIRS)).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it("asks for the password of the server in use and then opens the same game, or gives up with the player", async () => {
    const entered = setUp({ inUse: MINE, locked: 1, answers: [true] });
    expect(await entered.load(MINE)).toMatchObject({ ok: true });
    expect(entered.ask).toHaveBeenCalledExactlyOnceWith(MINE);
    expect(entered.open).toHaveBeenCalledTimes(2);

    const cancelled = setUp({ inUse: MINE, locked: 1, answers: [false] });
    expect(await cancelled.load(MINE)).toBeNull();
    expect(cancelled.open).toHaveBeenCalledOnce();
  });

  it("says so when the question can't be shown", async () => {
    const { ask, load } = setUp();
    ask.mockRejectedValueOnce(new Error("chunk"));
    expect(await load(THEIRS)).toEqual({ ok: false, message: "replay.link.offline" });
  });
});
