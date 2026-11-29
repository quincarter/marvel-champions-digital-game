import { describe, expect, test, vi } from "vitest";
import { LobbyActions, type LobbyActionDeps } from "./lobby-actions.js";

function actions(connection: "open" | "ended") {
  const say = vi.fn();
  const redraw = vi.fn();
  const deps = {
    st: { draft: "kept", room: { connection } },
    api: { say },
    redraw,
    later: vi.fn(),
    field: () => null,
  } as unknown as LobbyActionDeps;
  return { say, redraw, actions: new LobbyActions(deps), deps };
}

describe("LobbyActions.send: whether the compose row may clear its draft", () => {
  test("a line said is accepted (true), once, and its mirror is dropped", () => {
    const { actions: a, say, deps } = actions("open");
    expect(a.send("  hello ", false)).toBe(true);
    expect(say).toHaveBeenCalledExactlyOnceWith("hello");
    expect(deps.st.draft).toBe("");
  });

  test("a room that has ended, or an empty line, is turned away (false), so the draft stays", () => {
    const ended = actions("ended");
    expect(ended.actions.send("hello", false)).toBe(false);
    expect(ended.say).not.toHaveBeenCalled();
    expect(ended.deps.st.draft).toBe("kept");
    expect(actions("open").actions.send("   ", false)).toBe(false);
  });
});
