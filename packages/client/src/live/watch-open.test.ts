import { describe, expect, it, vi } from "vitest";
import { ReplayOpenError, type ReplayOpenErrorCode } from "../replay/replay-core.js";
import type { ReplayHost } from "../replay/replay-host.js";
import {
  loadLiveWatch,
  loadWatchLink,
  roomPasswordsRequest,
  watchFailureKey,
  watchLinkOptions,
  type WatchHealthMemo,
  type WatchLinkDeps,
  type WatchOpenDeps,
} from "./watch-open.js";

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

  it("names the refused local network only when the server doesn't answer", async () => {
    const deps = (open: WatchOpenDeps["open"], allowed: boolean, answers = false): WatchOpenDeps => ({
      syncUrl: "https://rooms.example.com",
      open,
      leave: async () => allowed,
      answers: async () => answers,
      packsPending: () => false,
      packsLoaded: async () => undefined,
    });
    const fails = (code: ReplayOpenErrorCode) => () => Promise.reject(new ReplayOpenError(code));
    const down = fails("unreachable");
    // This suite runs as a browser page, which no phone setting helps.
    const refused = { ok: false, message: "room.problem.localNetworkBrowser" };
    expect(await loadLiveWatch("room12345678", deps(down, false))).toEqual(refused);
    const gone = { ok: false, message: "watch.link.gone" };
    expect(await loadLiveWatch("room12345678", deps(down, true))).toEqual(gone);
    // Reached through a VPN: the room is what is gone.
    expect(await loadLiveWatch("room12345678", deps(down, false, true))).toEqual(gone);
    expect(await loadLiveWatch("room12345678", deps(fails("missing"), false))).toEqual(gone);
    expect(await loadLiveWatch("room12345678", deps(fails("full"), false))).toEqual({
      ok: false,
      message: "watch.link.full",
    });
    expect(
      (
        await loadLiveWatch(
          "room12345678",
          deps(async () => ({}) as ReplayHost, false),
        )
      ).ok,
    ).toBe(true);
  });
});

describe("loadWatchLink (#1456)", () => {
  const OFFICIAL = "https://official.example";
  const MINE = "https://mine.example";
  const THEIRS = "https://theirs.example";
  const ROOM = "room12345678";

  /** `locked`: the server refuses this many times, as one whose password this device has not given. */
  const setUp = ({ inUse = "", locked = 0, answers = [] as boolean[], lan = "" } = {}) => {
    const ask = vi.fn(async (_server: string) => answers.shift() ?? false);
    const open = vi.fn(async () => {
      if (locked-- > 0) throw new ReplayOpenError("password");
      return {} as ReplayHost;
    });
    const staying = vi.fn(async () => {});
    const isLan = vi.fn(async (server: string) => {
      expect(staying, "no server is looked at before the player goes on here").toHaveBeenCalled();
      return server === lan;
    });
    const deps: WatchLinkDeps = {
      official: () => OFFICIAL,
      inUse: () => inUse,
      isLan,
      open,
      packsPending: () => false,
      packsLoaded: async () => {},
    };
    const load = (server: string | null) =>
      loadWatchLink({ target: ROOM, server }, { staying, ask, onLoadingMods: () => {} }, deps);
    return { ask, open, load };
  };

  it("opens an official link on the official server, also while the player's rooms use another", async () => {
    const { ask, open, load } = setUp({ inUse: MINE });
    expect(await load(null)).toMatchObject({ ok: true });
    expect(open).toHaveBeenCalledExactlyOnceWith(ROOM, OFFICIAL, undefined, undefined, {});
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
    expect(theirs.open).toHaveBeenCalledExactlyOnceWith(ROOM, THEIRS, undefined, undefined, {});

    const mine = setUp({ inUse: MINE });
    expect(await mine.load(MINE)).toMatchObject({ ok: true });
    expect(mine.ask).not.toHaveBeenCalled();
  });

  it("opens a LAN game's link on its server, for that game alone, without asking", async () => {
    const { ask, open, load } = setUp({ inUse: MINE, lan: THEIRS });
    expect(await load(THEIRS)).toMatchObject({ ok: true });
    expect(ask).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledExactlyOnceWith(ROOM, THEIRS, undefined, undefined, {});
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

  describe("a locked room (#1454)", () => {
    const lockedRoom = (right: string) => {
      const open = vi.fn(async (_id: string, _server: string, _table?: string, password?: string) => {
        if (password !== right) throw new ReplayOpenError("room-password");
        return {} as ReplayHost;
      });
      const askRoomPassword = vi.fn(
        async (_server: string, _wrong: boolean, _room?: string): Promise<string | null> => null,
      );
      const deps: WatchLinkDeps = {
        official: () => OFFICIAL,
        inUse: () => MINE,
        isLan: async () => false,
        open,
        packsPending: () => false,
        packsLoaded: async () => {},
      };
      const load = () =>
        loadWatchLink(
          { target: ROOM, server: null },
          { staying: async () => {}, ask: async () => true, onLoadingMods: () => {}, askRoomPassword },
          deps,
        );
      return { open, askRoomPassword, load };
    };

    it("asks for the room's password, tries again with it and says when it was wrong", async () => {
      const { open, askRoomPassword, load } = lockedRoom("right");
      askRoomPassword.mockResolvedValueOnce("wrong").mockResolvedValueOnce("right");
      expect(await load()).toMatchObject({ ok: true });
      expect(askRoomPassword.mock.calls).toEqual([
        [OFFICIAL, false, ROOM],
        [OFFICIAL, true, ROOM],
      ]);
      expect(open.mock.calls.map((call) => call[3])).toEqual([undefined, "wrong", "right"]);
    });

    it("gives up with the player, and says so without a way to ask", async () => {
      const { open, load } = lockedRoom("right");
      expect(await load()).toBeNull();
      expect(open).toHaveBeenCalledOnce();
      expect(
        await loadLiveWatch("room12345678", {
          syncUrl: OFFICIAL,
          open,
          packsPending: () => false,
          packsLoaded: async () => {},
        }),
      ).toEqual({ ok: false, message: "watch.link.roomPassword" });
    });
  });
});

describe("the cap request for a server (#1454)", () => {
  const OFFICIAL = "https://official.example";

  it("asks nothing of the official server, reads a new one's health, and passes a known answer on", () => {
    expect(roomPasswordsRequest(OFFICIAL, OFFICIAL)).toBeUndefined();
    expect(roomPasswordsRequest(OFFICIAL, OFFICIAL, "yes")).toBeUndefined();
    expect(roomPasswordsRequest("https://new.example", OFFICIAL)).toBe("ask");
    // A LAN game's server is read like any other: it answers 200 without the field, which the worker reads as no.
    expect(roomPasswordsRequest("http://192.168.1.2:8787", OFFICIAL)).toBe("ask");
    expect(roomPasswordsRequest("https://new.example", OFFICIAL, "yes")).toBe("yes");
    expect(roomPasswordsRequest("https://new.example", OFFICIAL, "no")).toBe("no");
    expect(roomPasswordsRequest("https://new.example", null)).toBe("ask");
  });

  it("hands each retry of one link the memo the previous try left, as the open function wrote it", async () => {
    const memo: WatchHealthMemo[] = [];
    const open = vi.fn(
      async (_id: string, _server: string, _table?: string, password?: string, health?: WatchHealthMemo) => {
        memo.push({ ...health });
        // The worker's first read says the server knows room passwords.
        if (health) health.known = "yes";
        if (password !== "right") throw new ReplayOpenError("room-password");
        return {} as ReplayHost;
      },
    );
    const askRoomPassword = vi.fn(async (): Promise<string | null> => "right");
    const deps: WatchLinkDeps = {
      official: () => "https://official.example",
      inUse: () => "https://mine.example",
      isLan: async () => false,
      open,
      packsPending: () => false,
      packsLoaded: async () => {},
    };
    const result = await loadWatchLink(
      { target: "room12345678", server: "https://mine.example" },
      { staying: async () => {}, ask: async () => true, onLoadingMods: () => {}, askRoomPassword },
      deps,
    );
    expect(result).toMatchObject({ ok: true });
    expect(memo).toEqual([{}, { known: "yes" }]);
  });

  it("fills the link's memo from the worker's health answer, and only the memo of the link that asked", () => {
    const memo: WatchHealthMemo = {};
    const options = watchLinkOptions({ roomPasswords: "ask", health: memo });
    expect(options.roomPasswords).toBe("ask");
    options.onHealth?.("yes");
    expect(memo).toEqual({ known: "yes" });
    options.onHealth?.("no");
    expect(memo).toEqual({ known: "no" });
    // No memo (the official server): nothing to report to.
    expect(watchLinkOptions({}).onHealth).toBeUndefined();
  });

  it("passes the room-busy report on to the screen, and clears it when the opening ends", async () => {
    const busy: boolean[] = [];
    const open = vi.fn(
      async (
        _id: string,
        _s: string,
        _t?: string,
        _p?: string,
        _h?: WatchHealthMemo,
        onBusy?: (b: boolean) => void,
      ) => {
        onBusy?.(true);
        throw new ReplayOpenError("room-password");
      },
    );
    const result = await loadLiveWatch(
      "room12345678",
      { syncUrl: "https://mine.example", open, packsPending: () => false, packsLoaded: async () => {} },
      undefined,
      undefined,
      {},
      (on) => busy.push(on),
    );
    expect(result).toEqual({ ok: false, message: "watch.link.roomPassword" });
    expect(busy).toEqual([true, false]);
  });

  it("names a refused password try as its own failure", () => {
    expect(watchFailureKey(new ReplayOpenError("rate-limited"))).toBe("watch.link.rateLimited");
    expect(watchFailureKey(new ReplayOpenError("room-busy"))).toBe("watch.link.roomBusy");
  });
});
