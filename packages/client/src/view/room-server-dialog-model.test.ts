import { describe, expect, it } from "vitest";
import type { RoomServerCheck } from "../live/room-server.js";
import {
  answerRoomServerCheck,
  answerRoomServerEntry,
  canCheckRoomServer,
  chooseRoomServerMode,
  lanServerOf,
  openRoomServerDialog,
  refuseRoomServerSave,
  roomServerDialogViewOf,
  roomServerSaveOf,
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

  it("keeps Save off until the exact current text has passed", () => {
    const started = startRoomServerCheck(custom("a.b"))!;
    expect(roomServerSaveOf(started.state)).toBeNull();
    const passed = answerRoomServerCheck(started.state, started.id, OK);
    expect(roomServerSaveOf(passed)).toBe("a.b");
    const failed = answerRoomServerCheck(started.state, started.id, { ok: false, reason: "unreachable" });
    expect(roomServerSaveOf(failed)).toBeNull();
  });

  it("tells a LAN game's server, which has no password, from one to save", () => {
    const started = startRoomServerCheck(custom("192.168.1.5:8790"))!;
    expect(lanServerOf(started.state)).toBeNull();
    const url = "http://192.168.1.5:8790";
    const lan = { ok: true, url, info: { name: "LAN", version: "1.0.0", open: true } } as const;
    const passed = answerRoomServerCheck(started.state, started.id, lan);
    expect(lanServerOf(passed)).toBe(url);
    expect(lanServerOf(typeRoomServerText(passed, "a.b"))).toBeNull();
    expect(lanServerOf(answerRoomServerCheck(started.state, started.id, OK))).toBeNull();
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

  it("has the player get a code or an account before the password, where the server asks for one", () => {
    const id = "5e".repeat(16);
    const checked = (via: "code" | "account" | null) => {
      const started = startRoomServerCheck(custom("a.b"))!;
      const asks = { join: "code", id, with: via } as const;
      const info = { name: "Friends", version: "1.0.0", password: "needed", asks } as const;
      return answerRoomServerCheck(started.state, started.id, { ok: true, url: "https://a.b", info });
    };
    const without = typeRoomServerPassword(checked(null), "friday night");
    expect(roomServerDialogViewOf(without, "1.0.0", "")).toMatchObject({
      saveBlocked: "join",
      password: false,
      lacks: "code",
      privacy: true,
    });
    expect(startRoomServerEntry(without)).toBeNull();

    const having = typeRoomServerPassword(checked("account"), "friday night");
    const view = roomServerDialogViewOf(having, "1.0.0", "");
    expect(view).toMatchObject({ saveBlocked: null, password: true, lacks: null, privacy: true });
    expect(view.notes.at(-1)!.text).toContain("an account");
    const entry = startRoomServerEntry(having)!;
    expect(entry.server).toBe(id);
    const entered = answerRoomServerEntry(entry.state, entry.id, null);
    expect(roomServerDialogViewOf(entered, "1.0.0", "")).toMatchObject({
      password: false,
      lacks: null,
      privacy: false,
    });
  });
});
