import { describe, expect, it } from "vitest";
import type { RoomServerCheck } from "../live/room-server.js";
import {
  answerRoomServerCheck,
  canCheckRoomServer,
  chooseRoomServerMode,
  openRoomServerDialog,
  refuseRoomServerSave,
  roomServerDialogViewOf,
  roomServerSaveOf,
  startRoomServerCheck,
  typeRoomServerText,
} from "./room-server-dialog-model.js";

const OK: RoomServerCheck = { ok: true, url: "https://a.b", info: { name: "Friends", version: "1.0.0" } };

function custom(text: string) {
  return typeRoomServerText(chooseRoomServerMode(openRoomServerDialog(""), "custom"), text);
}

describe("room server dialog state", () => {
  it("opens on the saved server", () => {
    expect(openRoomServerDialog("").mode).toBe("official");
    expect(openRoomServerDialog("https://a.b")).toMatchObject({ mode: "custom", value: "https://a.b" });
  });

  it("checks only Custom text that is not empty and not already being checked", () => {
    expect(canCheckRoomServer(openRoomServerDialog(""))).toBe(false);
    expect(canCheckRoomServer(custom("  "))).toBe(false);
    const started = startRoomServerCheck(custom(" a.b "))!;
    expect(started.text).toBe("a.b");
    expect(started.state.checked).toEqual({ text: "a.b", result: null });
    expect(startRoomServerCheck(started.state)).toBeNull();
  });

  it("keeps Save off until the exact current text has passed", () => {
    const started = startRoomServerCheck(custom("a.b"))!;
    expect(roomServerSaveOf(started.state)).toBeNull();
    const passed = answerRoomServerCheck(started.state, started.id, OK);
    expect(roomServerSaveOf(passed)).toBe("a.b");
    const failed = answerRoomServerCheck(started.state, started.id, { ok: false, reason: "unreachable" });
    expect(roomServerSaveOf(failed)).toBeNull();
  });

  it("clears the check when the text changes, and drops its late answer", () => {
    const started = startRoomServerCheck(custom("a.b"))!;
    const edited = typeRoomServerText(started.state, "a.bc");
    expect(edited.checked).toBeNull();
    expect(answerRoomServerCheck(edited, started.id, OK)).toBe(edited);
    expect(roomServerSaveOf(edited)).toBeNull();
    // Spaces around the same text are not a change.
    const passed = answerRoomServerCheck(started.state, started.id, OK);
    expect(typeRoomServerText(passed, " a.b ").checked).not.toBeNull();
  });

  it("saves Official as the empty address without a check", () => {
    expect(roomServerSaveOf(openRoomServerDialog(""))).toBe("");
  });

  it("shows the leave-first message after a refused save, until the next choice or check", () => {
    const refused = refuseRoomServerSave(custom("a.b"));
    const view = roomServerDialogViewOf(refused, "1.0.0", "Leave first");
    expect(view.notes.at(-1)).toEqual({ tone: "error", text: "Leave first" });
    expect(roomServerDialogViewOf(chooseRoomServerMode(refused, "official"), "1.0.0", "x").notes).toEqual([]);
    expect(startRoomServerCheck(refused)!.state.leaveFirst).toBe(false);
  });

  it("says why Check and Save are off", () => {
    const view = (s: ReturnType<typeof custom>) => roomServerDialogViewOf(s, "1.0.0", "x");
    expect(view(custom("")).checkBlocked).toBe("address");
    expect(view(custom("a.b"))).toMatchObject({ checkBlocked: null, saveBlocked: true });
    expect(view(startRoomServerCheck(custom("a.b"))!.state).checkBlocked).toBe("checking");
    expect(roomServerDialogViewOf(openRoomServerDialog(""), "1.0.0", "x").saveBlocked).toBe(false);
  });
});
