import { describe, expect, test, vi } from "vitest";
import { keepChatDraft, keptChatDraft } from "../../view/room-chat-draft.js";
import { LobbyActions, type LobbyActionDeps } from "./lobby-actions.js";

function actions(connection: "connected" | "reconnecting" | "ended") {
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
    const { actions: a, say, deps } = actions("connected");
    expect(a.send("  hello ", false)).toBe(true);
    expect(say).toHaveBeenCalledExactlyOnceWith("hello");
    expect(deps.st.draft).toBe("");
  });

  test("while reconnecting a line is not sent, the draft stays and the player is told, and a retry once connected sends it", () => {
    const { actions: a, say, deps } = actions("reconnecting");
    const note = vi.fn();
    (deps as unknown as { say: unknown }).say = note;
    expect(a.send("hello", false)).toBe(false);
    expect(say).not.toHaveBeenCalled();
    expect(deps.st.draft).toBe("kept");
    expect(note).toHaveBeenCalledExactlyOnceWith("Reconnecting, not sent.");
    (deps.st.room as { connection: string }).connection = "connected";
    expect(a.send("hello", false)).toBe(true);
    expect(say).toHaveBeenCalledExactlyOnceWith("hello");
    expect(deps.st.draft).toBe("");
  });

  test("a line the worker did not take (say returned false) is not accepted", () => {
    const { actions: a, say, deps } = actions("connected");
    say.mockReturnValue(false);
    expect(a.send("hello", false)).toBe(false);
    expect(deps.st.draft).toBe("kept");
  });

  test("a room that has ended, or an empty line, is turned away (false), so the draft stays", () => {
    const ended = actions("ended");
    expect(ended.actions.send("hello", false)).toBe(false);
    expect(ended.say).not.toHaveBeenCalled();
    expect(ended.deps.st.draft).toBe("kept");
    expect(actions("connected").actions.send("   ", false)).toBe(false);
  });
});

describe("LobbyActions and the chat's own window", () => {
  test("takes back what is typed there, and a sent line is not kept", () => {
    const { actions: a, deps } = actions("connected");
    Object.assign(deps.st, { popped: false, room: { connection: "connected", roomId: "r1" } });
    a.popoutChanged(true);
    keepChatDraft("r1", "typed out there");
    expect(deps.st.draft).toBe("kept");
    a.popoutChanged(false);
    expect(deps.st.draft).toBe("typed out there");
    a.send("typed out there", false);
    expect(keptChatDraft("r1")).toBe("");
  });
});
