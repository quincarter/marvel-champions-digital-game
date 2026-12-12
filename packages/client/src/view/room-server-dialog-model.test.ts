import { describe, expect, it } from "vitest";
import type { RoomServerCheck } from "../live/room-server.js";
import {
  answerRoomServerCheck,
  answerRoomServerEntry,
  canCheckRoomServer,
  chooseRoomServerMode,
  openRoomServerDialog,
  refuseRoomServerSave,
  roomServerDialogViewOf,
  roomServerSaveOf,
  roomServerSaveSwitches,
  startRoomServerCheck,
  startRoomServerEntry,
  typeRoomServerPassword,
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

  it("leaves the server in use alone when only a room's own server wanted its password", () => {
    const locked = { address: "https://a.b", locked: "room" };
    expect(roomServerSaveSwitches("https://a.b", locked)).toBe(false);
    expect(roomServerSaveSwitches("https://c.d", locked), "another one typed").toBe(true);
    expect(roomServerSaveSwitches("https://a.b", { address: "https://a.b" }), "a join link").toBe(true);
    expect(roomServerSaveSwitches("https://a.b", undefined)).toBe(true);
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
    expect(view(custom("a.b"))).toMatchObject({ checkBlocked: null, saveBlocked: "check" });
    expect(view(startRoomServerCheck(custom("a.b"))!.state).checkBlocked).toBe("checking");
    expect(roomServerDialogViewOf(openRoomServerDialog(""), "1.0.0", "x").saveBlocked).toBeNull();
  });
});

describe("a room server's password", () => {
  const view = (s: ReturnType<typeof custom>) => roomServerDialogViewOf(s, "1.0.0", "x");
  const found = (password?: "entered" | "needed") => {
    const started = startRoomServerCheck(custom("a.b"))!;
    const info = { name: "Friends", version: "1.0.0", ...(password ? { password } : {}) };
    return answerRoomServerCheck(started.state, started.id, { ok: true, url: "https://a.b", info });
  };

  it("is asked for only when the server has one this device did not give yet", () => {
    expect(view(found())).toMatchObject({ password: false, saveBlocked: null });
    expect(view(found("entered"))).toMatchObject({ password: false, saveBlocked: null });
    const needed = found("needed");
    expect(view(needed)).toMatchObject({ password: true, saveBlocked: "password" });
    expect(roomServerSaveOf(needed), "nothing is saved without it").toBeNull();
    expect(startRoomServerEntry(typeRoomServerPassword(needed, "  "))).toBeNull();
  });

  it("goes to the checked server once, and the address can be saved when it was right", () => {
    const started = startRoomServerEntry(typeRoomServerPassword(found("needed"), "friday night"))!;
    expect(started.url).toBe("https://a.b");
    expect(view(started.state).saveBlocked).toBe("asking");
    expect(startRoomServerEntry(started.state)).toBeNull();
    expect(typeRoomServerPassword(started.state, "other")).toBe(started.state);
    const entered = answerRoomServerEntry(started.state, started.id, null);
    expect(entered).toMatchObject({ password: "", entry: null });
    expect(roomServerSaveOf(entered)).toBe("a.b");
  });

  it("says why it was not taken until it is typed again, and drops a late answer for another address", () => {
    const started = startRoomServerEntry(typeRoomServerPassword(found("needed"), "guess"))!;
    const wrong = answerRoomServerEntry(started.state, started.id, "wrong");
    expect(view(wrong).notes.at(-1)!.tone).toBe("error");
    expect(roomServerSaveOf(wrong)).toBeNull();
    expect(view(typeRoomServerPassword(wrong, "guess 2")).notes.some((note) => note.tone === "error")).toBe(false);
    const moved = typeRoomServerText(started.state, "other.example");
    expect(moved).toMatchObject({ password: "", entry: null });
    expect(answerRoomServerEntry(moved, started.id, null)).toBe(moved);
  });
});
