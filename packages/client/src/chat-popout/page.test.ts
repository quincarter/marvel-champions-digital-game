// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PopoutToRoom, RoomToPopout } from "../live/chat-popout-protocol.js";

/** The window's page against a channel the test is the other end of: what it does with the unsent line. */
const posted: PopoutToRoom[] = [];
let room: (message: RoomToPopout) => void;

const snapshot: RoomToPopout = {
  kind: "snapshot",
  snapshot: { code: "ABC123", lines: [], live: 0, chatOn: true, ended: false },
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  posted.length = 0;
  vi.stubGlobal(
    "BroadcastChannel",
    class {
      set onmessage(listener: (event: { data: RoomToPopout }) => void) {
        room = (data) => listener({ data });
      }
      postMessage(message: PopoutToRoom): void {
        posted.push(message);
      }
      close(): void {}
    },
  );
  history.replaceState(null, "", "/chat-popout.html?room=r1&token=0123456789abcdef0123456789abcdef");
  document.body.innerHTML = `<div id="chat"></div>`;
  await import("./page.js");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const field = (): HTMLInputElement => document.querySelector("input")!;
const drafts = (): string[] => posted.flatMap((m) => (m.kind === "draft" ? [m.text] : []));
const type = (value: string): void => {
  field().value = value;
  field().dispatchEvent(new Event("input"));
};

describe("the chat window's unsent line", () => {
  it("fills an empty field with the game's line, and never writes over typed words", () => {
    room(snapshot);
    room({ kind: "draft", text: "from the game" });
    expect(field().value).toBe("from the game");
    type("typed here");
    room({ kind: "draft", text: "older" });
    expect(field().value).toBe("typed here");
  });

  it("says nothing of an empty field", () => {
    room(snapshot);
    expect(drafts()).toEqual([]);
  });

  it("tells a game that answers a new hello what is in the field, once", () => {
    room(snapshot);
    type("still typing");
    posted.length = 0;
    room(snapshot);
    expect(drafts()).toEqual([]);
    // The game reloads: it goes quiet, the window says hello again and the new one answers.
    vi.advanceTimersByTime(20_000);
    expect(posted).toContainEqual({ kind: "hello" });
    room(snapshot);
    room(snapshot);
    expect(drafts()).toEqual(["still typing"]);
  });

  it("clears the game's copy once the line is sent", () => {
    room(snapshot);
    type("a line");
    document.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(posted).toContainEqual({ kind: "say", text: "a line" });
    expect(drafts().at(-1)).toBe("");
  });
});
