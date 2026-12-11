import { describe, expect, it, vi } from "vitest";
import {
  followAsGuest,
  mustFollowAsGuest,
  resumeAsHost,
  type FollowAsGuestDeps,
  type HostTakeoverDeps,
} from "./host-takeover.js";

function deps(over: Partial<HostTakeoverDeps> = {}): HostTakeoverDeps & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    hold: () => void calls.push("hold"),
    leaveGuestView: () => void calls.push("leave"),
    resume: vi.fn(async () => {
      calls.push("resume");
      return "Board";
    }),
    alive: () => true,
    open: (screen) => void calls.push(`open:${screen}`),
    ...over,
  };
}

describe("resumeAsHost", () => {
  it("puts the guest view away before resuming the save, then opens the screen it names", async () => {
    const d = deps();
    expect(await resumeAsHost("g1", d)).toBe("opened");
    expect(d.calls).toEqual(["hold", "leave", "resume", "open:Board"]);
    expect(d.resume).toHaveBeenCalledWith("g1");
  });

  it("opens nothing when another open took the session, or the scene is gone", async () => {
    const lost = deps({ resume: async () => false });
    expect(await resumeAsHost("g1", lost)).toBe("skipped");
    expect(lost.calls).not.toContain("open:null");
    const gone = deps({ alive: () => false });
    expect(await resumeAsHost("g1", gone)).toBe("skipped");
    expect(gone.calls).toEqual([]);
  });

  it("reports a save that could not be resumed", async () => {
    const d = deps({ resume: async () => null });
    expect(await resumeAsHost("g1", d)).toBe("failed");
    expect(d.calls.at(-1)).toBe("open:null");
  });
});

describe("mustFollowAsGuest", () => {
  const room = { role: "guest", started: true, gameOver: false, seats: [{}] };
  it("follows when a board running its own host game is demoted in a live game", () => {
    expect(mustFollowAsGuest(room, true)).toBe(true);
  });
  it("leaves alone a host, a seat, a finished or unstarted game, and an Epic table", () => {
    expect(mustFollowAsGuest({ ...room, role: "host" }, true)).toBe(false);
    expect(mustFollowAsGuest(room, false)).toBe(false);
    expect(mustFollowAsGuest({ ...room, gameOver: true }, true)).toBe(false);
    expect(mustFollowAsGuest({ ...room, started: false }, true)).toBe(false);
    expect(mustFollowAsGuest({ ...room, epic: {} }, true)).toBe(false);
    // Before the welcome's seats arrive the board would open as a watch.
    expect(mustFollowAsGuest({ ...room, seats: [] }, true)).toBe(false);
  });
});

describe("followAsGuest", () => {
  const base = (over: Partial<FollowAsGuestDeps> = {}) => {
    const calls: string[] = [];
    const d: FollowAsGuestDeps = {
      hold: () => void calls.push("hold"),
      openRoomGame: async () => "seat",
      alive: () => true,
      restart: () => void calls.push("restart"),
      toTitle: () => void calls.push("title"),
      ...over,
    };
    return { d, calls };
  };
  it("restarts the board on the seat it entered", async () => {
    const { d, calls } = base();
    expect(await followAsGuest(d)).toBe("seat");
    expect(calls).toEqual(["hold", "restart"]);
  });
  it("leaves a watch as handed over, and goes to the Title when nothing opens", async () => {
    const watch = base({ openRoomGame: async () => "watch" });
    expect(await followAsGuest(watch.d)).toBe("watch");
    expect(watch.calls).toEqual(["hold"]);
    const none = base({ openRoomGame: async () => null });
    expect(await followAsGuest(none.d)).toBe("failed");
    expect(none.calls).toEqual(["hold", "title"]);
  });
});
