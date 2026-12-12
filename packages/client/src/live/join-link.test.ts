import { describe, expect, it, vi } from "vitest";
import { holdJoinLink, joinAppLinkOf, joinTargetOf, releaseJoinLink, takeJoinLink } from "./join-link.js";

const at = (hash: string) => {
  const replaceState = vi.fn();
  return {
    location: { hash, pathname: "/", search: "" },
    history: { state: null, replaceState } as never,
    replaceState,
  };
};

describe("takeJoinLink", () => {
  it("reads a code in any case and clears the address", () => {
    const { location, history, replaceState } = at("#join=abc-234");
    expect(takeJoinLink(location, history)).toBe("ABC234");
    expect(replaceState).toHaveBeenCalled();
  });
  it("reads a room id", () => {
    const { location, history } = at(`#join=${"a".repeat(12)}`);
    expect(takeJoinLink(location, history)).toBe("a".repeat(12));
  });
  it("keeps a claim code that moves the player's seat here (#886)", () => {
    const { location, history } = at("#join=abc234-7k4pq2");
    expect(takeJoinLink(location, history)).toBe("ABC234-7K4PQ2");
    expect(joinTargetOf("ABC234 7K4PQ2")).toBe("ABC234-7K4PQ2");
    expect(joinTargetOf("ABC234-7K4P")).toBeNull();
  });
  it("calls anything else invalid, and ignores other hashes", () => {
    expect(takeJoinLink(at("#join=zzz").location, at("").history)).toBe("invalid");
    expect(takeJoinLink(at("#watch=x").location, at("").history)).toBeNull();
    expect(joinTargetOf("AB1234")).toBeNull();
  });
});

describe("joinAppLinkOf", () => {
  it("offers the desktop app's join link on the web version on a desktop", () => {
    expect(joinAppLinkOf("ABC234", true)).toBe("marvelchampions://join/ABC234");
  });
  it("joins at once on a phone, in an app, or for a link that names no room", () => {
    expect(joinAppLinkOf("ABC234", false)).toBeNull();
    expect(joinAppLinkOf("invalid", true)).toBeNull();
    expect(joinAppLinkOf(null, true)).toBeNull();
  });
});

/** A tiny address bar: `replaceState` rewrites the hash the next read sees, as a reload would. */
const address = (hash: string) => {
  const bar = { hash, pathname: "/", search: "" };
  const history = {
    state: null,
    replaceState: (_s: unknown, _t: string, url: string) => {
      bar.hash = url.includes("#") ? url.slice(url.indexOf("#")) : "";
    },
  } as never;
  return { bar, history };
};

describe("the join link while the desktop prompt is up", () => {
  it("survives a reload on the prompt, and Continue then joins and clears it", () => {
    const { bar, history } = address("#join=ABC234");
    const link = takeJoinLink(bar, history);
    expect(bar.hash).toBe("");
    expect(joinAppLinkOf(link, true)).not.toBeNull();
    holdJoinLink(link as string, bar, history);
    expect(bar.hash).toBe("#join=ABC234");
    // The reload: Boot reads the address again and offers the same prompt.
    const again = takeJoinLink(bar, history);
    expect(again).toBe("ABC234");
    expect(joinAppLinkOf(again, true)).toBe("marvelchampions://join/ABC234");
    holdJoinLink(again as string, bar, history);
    // Continue in the browser: the room is joined and the address is clean.
    releaseJoinLink(bar, history);
    expect(bar.hash).toBe("");
  });

  it("stays on the address after Open in the desktop app, so coming back shows the prompt again", () => {
    const { bar, history } = address("#join=ABC234");
    holdJoinLink(takeJoinLink(bar, history) as string, bar, history);
    // Open in the desktop app only hands the link to the system: nothing touches the address.
    expect(takeJoinLink(bar, history)).toBe("ABC234");
  });

  it("holds a room id too, and never holds an invalid link", () => {
    const id = "a".repeat(12);
    const room = address(`#join=${id}`);
    holdJoinLink(takeJoinLink(room.bar, room.history) as string, room.bar, room.history);
    expect(takeJoinLink(room.bar, room.history)).toBe(id);
    const bad = address("#join=zzz");
    const link = takeJoinLink(bad.bar, bad.history);
    expect(link).toBe("invalid");
    // No prompt for it (joinAppLinkOf is null), so Boot holds nothing and the address stays clean.
    expect(joinAppLinkOf(link, true)).toBeNull();
    expect(bad.bar.hash).toBe("");
  });

  it("releasing leaves any other fragment alone", () => {
    const { bar, history } = address("#watch=x");
    releaseJoinLink(bar, history);
    expect(bar.hash).toBe("#watch=x");
  });
});
