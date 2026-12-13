import { describe, expect, it, vi } from "vitest";
import {
  holdJoinLink,
  joinAppLinkOf,
  joinLinkOf,
  joinTargetOf,
  releaseJoinLink,
  shareableJoinLink,
  takeJoinLink,
  type JoinLink,
} from "./join-link.js";
import { OFFICIAL_SERVER } from "./link-server.js";
import { gameFragmentOf } from "../platform/app-links.js";

const room = (target: string, server: string | null = null): JoinLink => ({ target, server });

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
    expect(takeJoinLink(location, history)).toEqual(room("ABC234"));
    expect(replaceState).toHaveBeenCalled();
  });
  it("reads a room id", () => {
    const { location, history } = at(`#join=${"a".repeat(12)}`);
    expect(takeJoinLink(location, history)).toEqual(room("a".repeat(12)));
  });
  it("keeps a claim code that moves the player's seat here (#886)", () => {
    const { location, history } = at("#join=abc234-7k4pq2");
    expect(takeJoinLink(location, history)).toEqual(room("ABC234-7K4PQ2"));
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
    expect(joinAppLinkOf(room("ABC234"), true)).toBe("marvelchampions://join/ABC234");
  });
  it("joins at once on a phone, in an app, or for a link that names no room", () => {
    expect(joinAppLinkOf(room("ABC234"), false)).toBeNull();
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
    holdJoinLink(link as JoinLink, bar, history);
    expect(bar.hash).toBe("#join=ABC234");
    // The reload: Boot reads the address again and offers the same prompt.
    const again = takeJoinLink(bar, history);
    expect(again).toEqual(room("ABC234"));
    expect(joinAppLinkOf(again, true)).toBe("marvelchampions://join/ABC234");
    holdJoinLink(again as JoinLink, bar, history);
    // Continue in the browser: the room is joined and the address is clean.
    releaseJoinLink(bar, history);
    expect(bar.hash).toBe("");
  });

  it("stays on the address after Open in the desktop app, so coming back shows the prompt again", () => {
    const { bar, history } = address("#join=ABC234");
    holdJoinLink(takeJoinLink(bar, history) as JoinLink, bar, history);
    // Open in the desktop app only hands the link to the system: nothing touches the address.
    expect(takeJoinLink(bar, history)).toEqual(room("ABC234"));
  });

  it("holds a room id too, and never holds an invalid link", () => {
    const id = "a".repeat(12);
    const held = address(`#join=${id}`);
    holdJoinLink(takeJoinLink(held.bar, held.history) as JoinLink, held.bar, held.history);
    expect(takeJoinLink(held.bar, held.history)).toEqual(room(id));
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

describe("a link to a room on a self-hosted server (#1456)", () => {
  const OFFICIAL = "https://sync.example";
  const WEB = "https://marvel.champions-digital-game.com/#join=ABC234";

  it("names the server, and reads back to the same room and server", () => {
    for (const server of [
      "https://rooms.example.com",
      "http://192.168.1.5:8787",
      "https://example.com/rooms",
      // A name on a private network that reads like the official server's mark.
      "https://official",
      "http://official",
    ]) {
      const link = shareableJoinLink(WEB, server, OFFICIAL);
      const { bar, history } = address(link.slice(link.indexOf("#")));
      const read = takeJoinLink(bar, history) as JoinLink;
      expect(read).toEqual(room("ABC234", server));
      const app = address(gameFragmentOf(joinAppLinkOf(read, true)!)!);
      expect(takeJoinLink(app.bar, app.history)).toEqual(read);
    }
  });
  it("names the official server too, so the code is never looked up on the reader's own", () => {
    const link = shareableJoinLink(WEB, OFFICIAL, OFFICIAL);
    expect(link).toBe(`${WEB}&server=official`);
    const { bar, history } = address(link.slice(link.indexOf("#")));
    const read = takeJoinLink(bar, history) as JoinLink;
    expect(read).toEqual(room("ABC234", OFFICIAL_SERVER));
    const app = address(gameFragmentOf(joinAppLinkOf(read, true)!)!);
    expect(takeJoinLink(app.bar, app.history)).toEqual(read);
  });
  it("leaves the link alone while the room's server is not known", () => {
    expect(shareableJoinLink(WEB, null, OFFICIAL)).toBe(WEB);
  });
  it("survives the desktop prompt's reload and the hand-off to the installed app", () => {
    const { bar, history } = address("#join=ABC234&server=rooms.example.com%3A8443");
    const link = takeJoinLink(bar, history) as JoinLink;
    holdJoinLink(link, bar, history);
    expect(takeJoinLink(bar, history)).toEqual(link);
    const app = address(gameFragmentOf(joinAppLinkOf(link, true)!)!);
    expect(takeJoinLink(app.bar, app.history)).toEqual(link);
  });
  it("refuses a server that is not a plain web address, rather than joining elsewhere", () => {
    for (const bad of ["javascript:alert(1)", "https://user:pass@x.test", "%E0%A4%A", ""]) {
      expect(joinLinkOf(`ABC234&server=${bad}`)).toBeNull();
    }
  });
});
